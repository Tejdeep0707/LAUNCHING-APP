import crypto from 'node:crypto';
import { getPlanDefinition } from '@/lib/plans';
import type { CurrencyCode, PlanId } from '@/types/database';

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
}

export function getPlanAmountInSmallestUnit(planId: PlanId, currency: CurrencyCode): number {
  const plan = getPlanDefinition(planId);
  if (currency === 'INR') {
    return plan.priceInrMonthly * 100; // paise
  }
  return plan.priceUsdMonthly * 100; // cents
}

export async function createRazorpayOrder(input: {
  planId: Exclude<PlanId, 'free'>;
  currency: CurrencyCode;
  agencyId: string;
  userId: string;
}): Promise<RazorpayOrderResponse> {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  if (!keyId || !keySecret) {
    throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured.');
  }

  const amount = getPlanAmountInSmallestUnit(input.planId, input.currency);
  const receipt = `sc_${input.agencyId.slice(0, 8)}_${Date.now()}`;
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: input.currency,
      receipt,
      notes: {
        agencyId: input.agencyId,
        planId: input.planId,
        currency: input.currency,
        userId: input.userId,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay order creation failed (${response.status}): ${errText}`);
  }

  return (await response.json()) as RazorpayOrderResponse;
}

export function verifyRazorpayPaymentSignature(input: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!input.orderId || !input.paymentId || !input.signature || !input.keySecret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', input.keySecret)
    .update(`${input.orderId}|${input.paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(input.signature.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
