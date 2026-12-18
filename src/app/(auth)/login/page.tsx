'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useActionState } from 'react';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { loginAction, type ActionState } from '@/features/auth/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';

function AccountNotice() {
  const query = useSearchParams();
  if (query.get('reset') === 'done')
    return (
      <p role="status" className="mb-4 text-sm text-emerald-700">
        Password updated. Sign in with your new password.
      </p>
    );
  if (query.get('error') === 'auth_callback_failed')
    return (
      <p role="alert" className="mb-4 text-sm text-rose-700">
        The link has expired or could not be verified. Request a new one.
      </p>
    );
  return null;
}

const initialState: ActionState = {};

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  return (
    <div className="auth-screen min-h-screen flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <Link href="/" className="brand justify-center">
          <ShieldCheck size={36} />
          SiteCare
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Sign in to your agency</CardTitle>
            <CardDescription>
              Monitor client websites, SSL certificates, and monthly care reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Suspense>
              <AccountNotice />
            </Suspense>
            <form action={formAction} className="space-y-4">
              {state.error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
                  {state.error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Work email</Label>
                <Input id="email" name="email" type="email" required placeholder="you@agency.com" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link href="/forgot-password" className="text-xs text-indigo-600 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>

            <p className="mt-4 text-center text-sm text-slate-600">
              New to SiteCare?{' '}
              <Link href="/signup" className="font-medium text-indigo-600 hover:underline">
                Create free account
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
