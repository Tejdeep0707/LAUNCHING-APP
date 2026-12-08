'use client';

import { useActionState } from 'react';
import { createTaskAction, type TaskActionState } from '@/features/tasks/actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import type { Website } from '@/types/database';

const initialState: TaskActionState = {};

export function NewTaskForm({ websites }: { websites: Pick<Website, 'id' | 'name'>[] }) {
  const [state, formAction, isPending] = useActionState(createTaskAction, initialState);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log / Schedule Task</CardTitle>
        <CardDescription>
          Completed tasks automatically appear in your monthly client PDF reports.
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
            <Label htmlFor="websiteId">Website</Label>
            <select
              id="websiteId"
              name="websiteId"
              required
              className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900"
            >
              <option value="">Select website...</option>
              {websites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="title">Task Title</Label>
            <Input
              id="title"
              name="title"
              required
              placeholder="Updated dependencies & tested checkout"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="description">Details (optional)</Label>
            <Input
              id="description"
              name="description"
              placeholder="Verified forms, backups, and Core Web Vitals"
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="dueDate">Due Date</Label>
            <Input id="dueDate" name="dueDate" type="date" />
          </div>

          <Button type="submit" className="w-full" disabled={isPending || websites.length === 0}>
            {isPending ? 'Saving...' : 'Create task'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
