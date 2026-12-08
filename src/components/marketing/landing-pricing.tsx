'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { PLANS } from '@/lib/plans';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { CurrencyCode } from '@/types/database';

export function LandingPricing() {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setBillingCycle('monthly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              billingCycle === 'monthly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle('yearly')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              billingCycle === 'yearly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Yearly <span className="text-emerald-600 font-semibold">(2 months free)</span>
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setCurrency('INR')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              currency === 'INR'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            INR (₹)
          </button>
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              currency === 'USD'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            USD ($)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3 text-left">
        {Object.values(PLANS).map((plan) => {
          const isPopular = plan.id === 'starter';
          const monthlyInr = plan.priceInrMonthly;
          const monthlyUsd = plan.priceUsdMonthly;
          // Yearly = 10 months price (2 months free)
          const yearlyInrMonthlyEq = Math.round((monthlyInr * 10) / 12);
          const yearlyUsdMonthlyEq = Number(((monthlyUsd * 10) / 12).toFixed(2));

          const displayPrice =
            currency === 'INR'
              ? `₹${billingCycle === 'yearly' ? yearlyInrMonthlyEq : monthlyInr}`
              : `$${billingCycle === 'yearly' ? yearlyUsdMonthlyEq : monthlyUsd}`;

          const yearlyTotal =
            currency === 'INR' ? `₹${monthlyInr * 10}/yr` : `$${monthlyUsd * 10}/yr`;

          return (
            <Card
              key={plan.id}
              className={
                isPopular ? 'border-indigo-500 ring-1 ring-indigo-500 relative' : 'relative'
              }
            >
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-lg text-slate-900">{plan.name}</h3>
                  {isPopular && <Badge variant="default">Most popular</Badge>}
                </div>

                <p className="text-xs text-slate-500">{plan.tagline}</p>

                <div>
                  <span className="text-3xl font-bold text-slate-900">{displayPrice}</span>
                  <span className="text-sm text-slate-500"> / month</span>
                  {billingCycle === 'yearly' && monthlyInr > 0 && (
                    <p className="mt-0.5 text-xs text-emerald-600">
                      Billed {yearlyTotal} (2 months free)
                    </p>
                  )}
                </div>

                <ul className="space-y-2 text-xs text-slate-600">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <Link href="/signup" className="block pt-2">
                  <Button
                    className="w-full"
                    variant={isPopular ? 'default' : 'outline'}
                    size="sm"
                  >
                    {plan.id === 'free' ? 'Start free' : `Choose ${plan.name}`}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-center text-xs text-slate-500">
        Cancel anytime. No credit card for Free.
      </p>
    </div>
  );
}

