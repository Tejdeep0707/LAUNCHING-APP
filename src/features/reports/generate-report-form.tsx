'use client';

import { useActionState } from 'react';
import { generateReportAction, type ReportActionState } from '@/features/reports/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import type { Client } from '@/types/database';

const initialState: ReportActionState = {};

export function GenerateReportForm({
  clients,
  defaultMonth,
}: {
  clients: Pick<Client, 'id' | 'name'>[];
  defaultMonth: string;
}) {
  const [state, formAction, isPending] = useActionState(generateReportAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generate Monthly Report</CardTitle>
        <CardDescription>
          Built from real uptime checks, incidents, SSL status, and completed maintenance tasks.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-3">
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

          <div className="space-y-1">
            <Label htmlFor="title">Report Title</Label>
            <Input
              id="title"
              name="title"
              required
              defaultValue={`Monthly Website Care Report (${defaultMonth})`}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="month">Month</Label>
            <Input id="month" name="month" type="month" required defaultValue={defaultMonth} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="clientId">Client Scope</Label>
            <select
              id="clientId"
              name="clientId"
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">All agency websites</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            <input type="checkbox" name="includeNotes" className="mt-1 accent-indigo-600" />
            <span>Include work notes in the PDF and shared report
              <span className="mt-1 block text-xs text-slate-500">Leave unchecked to share task titles without internal notes. Reports start private.</span>
            </span>
          </label>

          <Button type="submit"  className="w-full" disabled={isPending}>
            {isPending ? 'Generating...' : 'Generate report'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
