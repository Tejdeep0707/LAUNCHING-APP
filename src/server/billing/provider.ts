import crypto from 'node:crypto';
import type { CurrencyCode, PaymentProviderId, PlanId } from '@/types/database';

export interface CheckoutSessionInput {
  agencyId: string;
  planId: PlanId;
  currency: CurrencyCode;
  customerEmail: string;
}

export interface CheckoutSessionResult {
  mode: 'live_redirect' | 'local_simulator' | 'unconfigured';
  checkoutUrl?: string;
  message: string;
}

export function getActivePaymentProvider(
  envProvider: string | undefined = process.env.PAYMENT_PROVIDER
): PaymentProviderId {
  const allowed: PaymentProviderId[] = ['local_dev', 'razorpay', 'dodo', 'lemon_squeezy', 'stripe'];
  if (envProvider && allowed.includes(envProvider as PaymentProviderId)) {
    return envProvider as PaymentProviderId;
  }
  return 'local_dev';
}

export function isLocalBillingSimulatorAllowed(
  nodeEnv: string | undefined = process.env.NODE_ENV
): boolean {
  return nodeEnv !== 'production';
}

export function verifyHmacWebhookSignature(
  payload: string,
  signatureHeader: string | null,
  secret: string
): boolean {
  if (!signatureHeader || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const provided = signatureHeader.replace(/^sha256=/i, '').trim();
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function resolveCheckoutMode(
  provider: PaymentProviderId,
  nodeEnv: string | undefined = process.env.NODE_ENV
): CheckoutSessionResult['mode'] {
  if (provider === 'local_dev') {
    return isLocalBillingSimulatorAllowed(nodeEnv) ? 'local_simulator' : 'unconfigured';
  }

  const hasCredential =
    (provider === 'razorpay' && Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)) ||
    (provider === 'dodo' && Boolean(process.env.DODO_PAYMENTS_API_KEY)) ||
    (provider === 'lemon_squeezy' && Boolean(process.env.LEMON_SQUEEZY_API_KEY)) ||
    (provider === 'stripe' && Boolean(process.env.STRIPE_SECRET_KEY));

  if (hasCredential) {
    return 'live_redirect';
  }

  return isLocalBillingSimulatorAllowed(nodeEnv) ? 'local_simulator' : 'unconfigured';
}
