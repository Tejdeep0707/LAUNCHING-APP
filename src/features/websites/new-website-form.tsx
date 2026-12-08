'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createWebsiteAction, type WebsiteActionState } from '@/features/websites/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';

const initialState: WebsiteActionState = {};

export function NewWebsiteForm({
  minIntervalMinutes,
  planName,
}: {
  minIntervalMinutes: number;
  planName: string;
}) {
  const [state, formAction, isPending] = useActionState(createWebsiteAction, initialState);

  const intervals = [1, 5, 10, 15, 30, 60];

  return (
    <Card className="max-w-xl">
      <CardHeader>
        <CardTitle>Add a monitored website</CardTitle>
        <CardDescription>
          We normalize the URL, block private/internal networks (SSRF protection), and run an initial check immediately.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {state.error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {state.error}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="name">Display Name</Label>
            <Input id="name" name="name" required placeholder="Acme Dental Clinic" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="url">Website URL</Label>
            <Input id="url" name="url" required placeholder="https://acmedental.com" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="checkIntervalMinutes">Check Interval</Label>
              <select
                id="checkIntervalMinutes"
                name="checkIntervalMinutes"
                defaultValue={Math.max(15, minIntervalMinutes)}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {intervals.map((mins) => (
                  <option key={mins} value={mins} disabled={mins < minIntervalMinutes}>
                    Every {mins} min{mins < minIntervalMinutes ? ` (${planName} min: ${minIntervalMinutes}m)` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="failureThreshold">Failures before incident</Label>
              <select
                id="failureThreshold"
                name="failureThreshold"
                defaultValue="2"
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <option value="1">1 failure (immediate)</option>
                <option value="2">2 consecutive failures (recommended)</option>
                <option value="3">3 consecutive failures</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Adding & checking...' : 'Add website'}
            </Button>
            <Link href="/dashboard/websites">
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
