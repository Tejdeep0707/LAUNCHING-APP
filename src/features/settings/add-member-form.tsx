'use client';

import { useActionState } from 'react';
import { addTeamMemberAction, type SettingsActionState } from '@/features/settings/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const initialState: SettingsActionState = {};

export function AddMemberForm() {
  const [state, formAction, isPending] = useActionState(addTeamMemberAction, initialState);

  return (
    <form action={formAction} className="space-y-2 pt-3 border-t border-slate-100">
      {state.error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {state.error}
        </div>
      )}
      {state.success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {state.success}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Input
          name="email"
          type="email"
          required
          placeholder="teammate@agency.com"
          className="flex-1 min-w-[180px]"
        />
        <select
          name="role"
          defaultValue="member"
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
        >
          <option value="member">Member</option>
          <option value="owner">Owner</option>
        </select>
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? 'Adding...' : 'Add member'}
        </Button>
      </div>
    </form>
  );
}
