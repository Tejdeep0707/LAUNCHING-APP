'use client';

import { useActionState, useState } from 'react';
import { addTeamMemberAction, type SettingsActionState } from '@/features/settings/actions';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const initialState: SettingsActionState = {};

export function AddMemberForm({ workspace }: { workspace: string }) {
  const [owner, setOwner] = useState(false);
  const [state, formAction, isPending] = useActionState(addTeamMemberAction, initialState);

  return (
    <form action={formAction} className="space-y-2 pt-3 border-t border-slate-100">
      <input name="workspace" type="hidden" value={workspace} />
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
          aria-label="Invitation role"
          value={owner ? 'owner' : 'member'}
          onChange={(e) => setOwner(e.target.value === 'owner')}
          className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
        >
          <option value="member">Member</option>
          <option value="owner">Owner</option>
        </select>
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? 'Inviting...' : 'Invite'}
        </Button>
      </div>
      {owner && (
        <label className="block text-xs text-amber-800">
          <input type="checkbox" name="confirmOwner" required /> Grant full control of billing, team
          access and workspace settings.
        </label>
      )}
      <p className="text-xs text-slate-500">
        Invitations expire after seven days and reserve a seat until accepted, declined or revoked.
      </p>
    </form>
  );
}
