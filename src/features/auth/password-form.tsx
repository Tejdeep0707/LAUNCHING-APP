'use client';
import { useActionState } from 'react';
import { updatePasswordAction } from './actions';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import Link from 'next/link';

export function PasswordForm() {
  const [state, submit, pending] = useActionState(updatePasswordAction, {});
  return (
    <form action={submit} className="space-y-4">
      <p className="text-sm text-slate-600">
        Use at least 12 characters. After saving, sign in again on your devices.
      </p>
      {state.error && (
        <p role="alert" className="text-sm text-rose-700">
          {state.error}
        </p>
      )}
      {['password', 'confirm'].map((name) => (
        <div key={name}>
          <Label htmlFor={name}>
            {name === 'password' ? 'New password' : 'Repeat new password'}
          </Label>
          <Input
            name={name}
            id={name}
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
          />
        </div>
      ))}
      <Button disabled={pending} type="submit" className="w-full">
        {pending ? 'Saving…' : 'Save password'}
      </Button>
      <Link className="text-sm text-indigo-700" href="/forgot-password">
        Request another link
      </Link>
    </form>
  );
}
