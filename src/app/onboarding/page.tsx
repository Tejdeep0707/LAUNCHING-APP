'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { completeOnboardingAction, type ActionState } from '@/features/auth/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';

const initialState: ActionState = {};

export default function OnboardingPage() {
  const [state, formAction, isPending] = useActionState(completeOnboardingAction, initialState);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-6">
        <div className="flex items-center justify-center gap-2 text-slate-900">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="text-xl font-bold tracking-tight">SiteCare</span>
        </div>

        <Link
          href="/workspaces"
          className="block text-center text-sm font-semibold text-indigo-700"
        >
          Invited to a team? Review invitations
        </Link>
        <Card>
          <CardHeader>
            <CardTitle>Set up your agency workspace</CardTitle>
            <CardDescription>
              This name appears on your client maintenance reports and alert emails.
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
                <Label htmlFor="agencyName">Agency or Freelancer Name</Label>
                <Input
                  id="agencyName"
                  name="agencyName"
                  required
                  placeholder="PixelCraft Web Studio"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="notificationEmail">Downtime & SSL Alert Email</Label>
                <Input
                  id="notificationEmail"
                  name="notificationEmail"
                  type="email"
                  required
                  placeholder="alerts@pixelcraft.in"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="currency">Billing Currency</Label>
                  <select
                    id="currency"
                    name="currency"
                    defaultValue="INR"
                    className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <option value="INR">INR (₹299 / ₹799 UPI & Cards)</option>
                    <option value="USD">USD (\$5 / \$15 Global)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="timezone">Timezone</Label>
                  <select
                    id="timezone"
                    name="timezone"
                    defaultValue="Asia/Kolkata"
                    className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                    <option value="Europe/London">Europe/London (GMT)</option>
                  </select>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? 'Creating workspace...' : 'Launch my workspace'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
