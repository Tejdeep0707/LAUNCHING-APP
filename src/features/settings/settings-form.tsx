'use client';

import { useActionState } from 'react';
import { updateAgencySettingsAction, type SettingsActionState } from '@/features/settings/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import type { Agency } from '@/types/database';

const initialState: SettingsActionState = {};

export function SettingsForm({ agency, isOwner }: { agency: Agency; isOwner: boolean }) {
  const [state, formAction, isPending] = useActionState(updateAgencySettingsAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agency Profile & Notifications</CardTitle>
        <CardDescription>
          Branding and alert preferences used across monitoring emails and monthly PDF reports.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="name">Agency Name</Label>
              <Input id="name" name="name" defaultValue={agency.name} required disabled={!isOwner} />
            </div>

            <div className="space-y-1">
              <Label htmlFor="logoUrl">Logo URL (optional)</Label>
              <Input
                id="logoUrl"
                name="logoUrl"
                type="url"
                defaultValue={agency.logo_url ?? ''}
                placeholder="https://youragency.com/logo.png"
                disabled={!isOwner}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="notificationEmail">Alert Email</Label>
              <Input
                id="notificationEmail"
                name="notificationEmail"
                type="email"
                defaultValue={agency.notification_email ?? ''}
                required
                disabled={!isOwner}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="timezone">Timezone</Label>
              <select
                id="timezone"
                name="timezone"
                defaultValue={agency.timezone}
                disabled={!isOwner}
                className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="alertOnDown"
                defaultChecked={agency.alert_on_down}
                disabled={!isOwner}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Alert on downtime
            </label>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                name="alertOnRecovery"
                defaultChecked={agency.alert_on_recovery}
                disabled={!isOwner}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Alert on recovery
            </label>

            <div className="flex items-center gap-2">
              <Label htmlFor="alertOnSslDays" className="whitespace-nowrap">
                SSL warn (days)
              </Label>
              <Input
                id="alertOnSslDays"
                name="alertOnSslDays"
                type="number"
                min={1}
                max={90}
                defaultValue={agency.alert_on_ssl_days}
                disabled={!isOwner}
                className="w-20"
              />
            </div>
          </div>

          {isOwner && (
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Saving...' : 'Save settings'}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
