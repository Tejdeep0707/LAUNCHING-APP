'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { PLANS } from '@/lib/plans';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CurrencyCode } from '@/types/database';

export default function PricingPage() {
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-lg font-bold tracking-tight">SiteCare</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign in</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Start Free</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Pricing built for solo freelancers & agencies
          </h1>
          <p className="mt-3 text-slate-600">
            Start free with 3 websites. Upgrade with UPI, Cards, or NetBanking as your retainers grow.
          </p>

          <div className="mt-6 inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setCurrency('INR')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium ${
                currency === 'INR' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              India (INR ₹)
            </button>
            <button
              type="button"
              onClick={() => setCurrency('USD')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium ${
                currency === 'USD' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Global (USD $)
            </button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {Object.values(PLANS).map((plan) => {
            const price =
              currency === 'INR' ? `₹${plan.priceInrMonthly}` : `$${plan.priceUsdMonthly}`;
            return (
              <Card
                key={plan.id}
                className={plan.id === 'starter' ? 'border-indigo-500 ring-1 ring-indigo-500' : ''}
              >
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.tagline}</CardDescription>
                  <div className="pt-3">
                    <span className="text-3xl font-bold">{price}</span>
                    <span className="text-sm text-slate-500"> / month</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5">
                  <ul className="space-y-2 text-sm text-slate-600">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href="/signup" className="block">
                    <Button
                      className="w-full"
                      variant={plan.id === 'starter' ? 'default' : 'outline'}
                    >
                      Get started with {plan.name}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
