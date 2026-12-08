import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import {
  isLocalBillingSimulatorAllowed,
  resolveCheckoutMode,
  verifyHmacWebhookSignature,
} from '@/server/billing/provider';
import {
  getPlanAmountInSmallestUnit,
  verifyRazorpayPaymentSignature,
} from '@/server/billing/razorpay';

describe('Billing provider abstraction & Razorpay UPI security', () => {
  it('blocks local development billing simulator in production', () => {
    expect(isLocalBillingSimulatorAllowed('development')).toBe(true);
    expect(isLocalBillingSimulatorAllowed('test')).toBe(true);
    expect(isLocalBillingSimulatorAllowed('production')).toBe(false);
    expect(resolveCheckoutMode('local_dev', 'production')).toBe('unconfigured');
  });

  it('verifies HMAC-SHA256 webhook signatures securely', () => {
    const secret = 'whsec_test_secret';
    const payload = JSON.stringify({ event: 'subscription.activated', agencyId: 'ag_1' });
    const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

    expect(verifyHmacWebhookSignature(payload, validSig, secret)).toBe(true);
    expect(verifyHmacWebhookSignature(payload, `sha256=${validSig}`, secret)).toBe(true);
    expect(verifyHmacWebhookSignature(payload, 'invalid', secret)).toBe(false);
    expect(verifyHmacWebhookSignature(payload, null, secret)).toBe(false);
  });

  it('computes Razorpay paise/cents amounts and verifies payment signatures', () => {
    expect(getPlanAmountInSmallestUnit('starter', 'INR')).toBe(29900);
    expect(getPlanAmountInSmallestUnit('agency', 'INR')).toBe(79900);
    expect(getPlanAmountInSmallestUnit('starter', 'USD')).toBe(500);

    const keySecret = 'rzp_test_secret_key';
    const orderId = 'order_ABC123';
    const paymentId = 'pay_XYZ789';
    const sig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId,
        signature: sig,
        keySecret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({
        orderId,
        paymentId,
        signature: 'tampered',
        keySecret,
      })
    ).toBe(false);
  });
});
