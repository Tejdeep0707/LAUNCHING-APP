import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { requireTenantContext } from '@/server/tenant';
import { verifyRazorpayPaymentSignature } from '@/server/billing/razorpay';

const verifySchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().min(1),
  planId: z.enum(['starter', 'agency']),
  currency: z.enum(['INR', 'USD']),
});

export async function POST(request: Request) {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payment verification payload.' }, { status: 400 });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const valid = verifyRazorpayPaymentSignature({
    orderId: parsed.data.orderId,
    paymentId: parsed.data.paymentId,
    signature: parsed.data.signature,
    keySecret,
  });

  if (!valid) {
    return NextResponse.json({ error: 'Invalid Razorpay payment signature.' }, { status: 401 });
  }

  const admin = createAdminSupabaseClient();
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await admin
    .from('subscriptions')
    .update({
      provider: 'razorpay',
      provider_subscription_id: parsed.data.paymentId,
      plan: parsed.data.planId,
      currency: parsed.data.currency,
      status: 'active',
      current_period_end: periodEnd,
      cancel_at_period_end: false,
    })
    .eq('agency_id', tenant.agency.id);

  await admin.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'billing.razorpay_payment_verified',
    entity_type: 'subscription',
    entity_id: parsed.data.paymentId,
    metadata: {
      orderId: parsed.data.orderId,
      planId: parsed.data.planId,
      currency: parsed.data.currency,
    },
  });

  return NextResponse.json({ ok: true });
}
