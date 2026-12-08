import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { verifyHmacWebhookSignature } from '@/server/billing/provider';

const genericWebhookSchema = z.object({
  eventId: z.string().min(1),
  type: z.enum(['subscription.activated', 'subscription.updated', 'subscription.canceled']),
  agencyId: z.string().uuid(),
  plan: z.enum(['free', 'starter', 'agency']).optional(),
  currency: z.enum(['USD', 'INR']).optional(),
  providerSubscriptionId: z.string().optional(),
  currentPeriodEnd: z.string().optional(),
});

const razorpayWebhookSchema = z.object({
  event: z.string(),
  payload: z.object({
    payment: z
      .object({
        entity: z.object({
          id: z.string(),
          notes: z
            .object({
              agencyId: z.string().uuid().optional(),
              planId: z.enum(['free', 'starter', 'agency']).optional(),
              currency: z.enum(['USD', 'INR']).optional(),
            })
            .optional(),
        }),
      })
      .optional(),
  }),
});

export async function POST(request: Request) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET || '';
  if (!secret) {
    return NextResponse.json(
      { error: 'PAYMENT_WEBHOOK_SECRET is not configured.' },
      { status: 503 }
    );
  }

  const rawBody = await request.text();
  const signature =
    request.headers.get('x-razorpay-signature') ||
    request.headers.get('x-sitecare-signature') ||
    request.headers.get('x-signature');

  if (!verifyHmacWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const admin = createAdminSupabaseClient();

  // Check if this is a Razorpay webhook payload
  const rzpParsed = razorpayWebhookSchema.safeParse(json);
  if (rzpParsed.success && rzpParsed.data.payload.payment?.entity) {
    const payment = rzpParsed.data.payload.payment.entity;
    const agencyId = payment.notes?.agencyId;
    const planId = payment.notes?.planId;
    const currency = payment.notes?.currency ?? 'INR';

    if (!agencyId || !planId) {
      return NextResponse.json({ ok: true, ignored: 'Missing agency/plan notes' });
    }

    const eventId = `rzp:${rzpParsed.data.event}:${payment.id}`;
    const { data: existing } = await admin
      .from('audit_logs')
      .select('id')
      .eq('agency_id', agencyId)
      .eq('action', 'billing.webhook_processed')
      .eq('entity_id', eventId)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ ok: true, idempotent: true });
    }

    if (rzpParsed.data.event === 'payment.captured' || rzpParsed.data.event === 'order.paid') {
      const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      await admin
        .from('subscriptions')
        .update({
          provider: 'razorpay',
          provider_subscription_id: payment.id,
          plan: planId,
          currency,
          status: 'active',
          current_period_end: periodEnd,
          cancel_at_period_end: false,
        })
        .eq('agency_id', agencyId);
    }

    await admin.from('audit_logs').insert({
      agency_id: agencyId,
      action: 'billing.webhook_processed',
      entity_type: 'billing_event',
      entity_id: eventId,
      metadata: { event: rzpParsed.data.event, planId },
    });

    return NextResponse.json({ ok: true });
  }

  const parsed = genericWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid webhook schema' }, { status: 400 });
  }

  const { eventId, type, agencyId, plan, currency, providerSubscriptionId, currentPeriodEnd } =
    parsed.data;

  const { data: existing } = await admin
    .from('audit_logs')
    .select('id')
    .eq('agency_id', agencyId)
    .eq('action', 'billing.webhook_processed')
    .eq('entity_id', eventId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ ok: true, idempotent: true });
  }

  if (type === 'subscription.canceled') {
    await admin
      .from('subscriptions')
      .update({
        status: 'canceled',
        plan: 'free',
        cancel_at_period_end: false,
      })
      .eq('agency_id', agencyId);
  } else {
    await admin
      .from('subscriptions')
      .update({
        status: 'active',
        plan: plan ?? 'starter',
        ...(currency ? { currency } : {}),
        ...(providerSubscriptionId ? { provider_subscription_id: providerSubscriptionId } : {}),
        ...(currentPeriodEnd ? { current_period_end: currentPeriodEnd } : {}),
        cancel_at_period_end: false,
      })
      .eq('agency_id', agencyId);
  }

  await admin.from('audit_logs').insert({
    agency_id: agencyId,
    action: 'billing.webhook_processed',
    entity_type: 'billing_event',
    entity_id: eventId,
    metadata: { type, plan },
  });

  return NextResponse.json({ ok: true });
}
