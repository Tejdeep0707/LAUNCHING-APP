import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantContext } from '@/server/tenant';
import { createRazorpayOrder } from '@/server/billing/razorpay';

const orderRequestSchema = z.object({
  planId: z.enum(['starter', 'agency']),
  currency: z.enum(['INR', 'USD']).default('INR'),
});

export async function POST(request: Request) {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') {
    return NextResponse.json(
      { error: 'Only agency owners can upgrade billing.' },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = orderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid plan or currency.' }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID || '';
  if (!keyId || !process.env.RAZORPAY_KEY_SECRET) {
    return NextResponse.json(
      { error: 'Razorpay credentials are not configured on the server.' },
      { status: 503 }
    );
  }

  try {
    const order = await createRazorpayOrder({
      planId: parsed.data.planId,
      currency: parsed.data.currency,
      agencyId: tenant.agency.id,
      userId: tenant.user.id,
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      agencyName: tenant.agency.name,
      userEmail: tenant.user.email,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create Razorpay order.' },
      { status: 502 }
    );
  }
}
