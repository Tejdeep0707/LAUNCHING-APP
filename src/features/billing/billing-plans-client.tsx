'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { Check } from 'lucide-react';
import { PLANS } from '@/lib/plans';
import { changePlanAction, type BillingActionState } from '@/features/billing/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CurrencyCode, PaymentProviderId, PlanId } from '@/types/database';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

const initialState: BillingActionState = {};

export function BillingPlansClient({
  currentPlan,
  initialCurrency,
  isLocalSimulator,
  provider,
  isLiveRazorpay,
}: {
  currentPlan: PlanId;
  initialCurrency: CurrencyCode;
  isLocalSimulator: boolean;
  provider: PaymentProviderId;
  isLiveRazorpay: boolean;
}) {
  const router = useRouter();
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [state, formAction, isPending] = useActionState(changePlanAction, initialState);
  const [rzpError, setRzpError] = useState<string | null>(null);
  const [rzpSuccess, setRzpSuccess] = useState<string | null>(null);
  const [rzpLoading, setRzpLoading] = useState<PlanId | null>(null);

  async function handleRazorpayCheckout(planId: 'starter' | 'agency') {
    setRzpError(null);
    setRzpSuccess(null);
    setRzpLoading(planId);

    try {
      const orderRes = await fetch('/api/billing/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, currency }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        setRzpError(orderData.error || 'Could not start Razorpay checkout.');
        setRzpLoading(null);
        return;
      }

      if (!window.Razorpay) {
        setRzpError('Razorpay checkout script failed to load. Please refresh and try again.');
        setRzpLoading(null);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: 'SiteCare',
        description: `${PLANS[planId].name} Plan (${orderData.agencyName})`,
        order_id: orderData.orderId,
        prefill: {
          email: orderData.userEmail,
        },
        theme: {
          color: '#4f46e5',
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch('/api/billing/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              planId,
              currency,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            setRzpError(verifyData.error || 'Payment verification failed.');
          } else {
            setRzpSuccess(`Payment confirmed! Upgraded to ${PLANS[planId].name} plan.`);
            router.refresh();
          }
          setRzpLoading(null);
        },
        modal: {
          ondismiss: () => setRzpLoading(null),
        },
      });

      rzp.open();
    } catch {
      setRzpError('Network error while connecting to Razorpay.');
      setRzpLoading(null);
    }
  }

  return (
    <div className="space-y-6">
      {isLiveRazorpay && (
        <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      )}

      {isLocalSimulator && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Local Development Billing Simulator Active:</strong> Real payment keys are not
          configured (provider: <code>{provider}</code>). Plan switches are simulated locally and
          automatically disabled in production.
        </div>
      )}

      {(state.error || rzpError) && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {rzpError || state.error}
        </div>
      )}
      {(state.success || rzpSuccess) && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {rzpSuccess || state.success}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Pay via <strong>UPI (GPay, PhonePe, Paytm, BHIM)</strong>, Cards, or NetBanking.
        </p>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setCurrency('INR')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              currency === 'INR' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            INR (₹)
          </button>
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              currency === 'USD' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            USD ($)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {Object.values(PLANS).map((plan) => {
          const isCurrent = currentPlan === plan.id;
          const priceLabel =
            currency === 'INR' ? `₹${plan.priceInrMonthly}` : `$${plan.priceUsdMonthly}`;

          return (
            <Card
              key={plan.id}
              className={isCurrent ? 'border-indigo-500 ring-1 ring-indigo-500' : ''}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {isCurrent && <Badge variant="default">Current</Badge>}
                </div>
                <CardDescription>{plan.tagline}</CardDescription>
                <div className="pt-2">
                  <span className="text-3xl font-bold text-slate-900">{priceLabel}</span>
                  <span className="text-sm text-slate-500"> / month</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm text-slate-600">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                {isLiveRazorpay && plan.id !== 'free' && !isCurrent ? (
                  <Button
                    type="button"
                    className="w-full"
                    disabled={rzpLoading === plan.id}
                    onClick={() => handleRazorpayCheckout(plan.id as 'starter' | 'agency')}
                  >
                    {rzpLoading === plan.id
                      ? 'Opening Razorpay UPI...'
                      : `Pay ${priceLabel} via UPI / Card`}
                  </Button>
                ) : (
                  <form action={formAction}>
                    <input type="hidden" name="planId" value={plan.id} />
                    <input type="hidden" name="currency" value={currency} />
                    <Button
                      type="submit"
                      className="w-full"
                      variant={isCurrent ? 'outline' : 'default'}
                      disabled={isPending || isCurrent}
                    >
                      {isCurrent ? 'Active Plan' : `Switch to ${plan.name}`}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
