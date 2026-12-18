'use client';
import { useActionState, useState } from 'react';
import { scheduleAction } from './schedule-action';
import { Button } from '@/components/ui/button';

interface Contact {
  id: string;
  name: string;
  contact_email: string | null;
}
interface Schedule {
  client_id: string;
  recipient: string;
  state: string;
  due_at: string;
  sent_at: string | null;
}
interface Site {
  client_id: string | null;
  name: string;
  id: string;
}

export function SchedulePanel({
  clients,
  sites,
  schedules,
  eligible,
}: {
  clients: Contact[];
  sites: Site[];
  schedules: Schedule[];
  eligible: boolean;
}) {
  const [id, setId] = useState('');
  const [message, action, pending] = useActionState(scheduleAction, '');
  const client = clients.find((c) => c.id === id);
  const assigned = sites.filter((s) => s.client_id === id);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
      <h2 className="font-bold text-lg">Monthly email delivery</h2>
      <p className="mt-1 text-slate-600">
        Send a private PDF for the previous UTC month starting at 08:00 UTC on the first. Work notes
        and diagnostic messages are excluded. Email attachments cannot be revoked.
      </p>
      {schedules.map((s) => (
        <form
          key={s.client_id}
          action={action}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 py-4"
        >
          <input type="hidden" name="client" value={s.client_id} />
          <div>
            <strong>
              {clients.find((c) => c.id === s.client_id)?.name} · {s.recipient}
            </strong>
            <p className="text-xs text-slate-600">
              {s.state === 'failed'
                ? 'Stopped after a failed check or delivery. Remove and review before restarting.'
                : s.state + ' · Due ' + s.due_at.slice(0, 10)}
              {s.sent_at ? ' · Last accepted ' + s.sent_at.slice(0, 10) : ''}
            </p>
          </div>
          <Button variant="outline" type="submit" name="action" value="stop" disabled={pending}>
            Stop delivery
          </Button>
        </form>
      ))}
      {eligible ? (
        <form action={action} className="mt-4 space-y-3">
          <select
            name="client"
            required
            aria-label="Schedule client"
            value={id}
            onChange={(e) => setId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 p-2"
          >
            <option value="">Select a client to schedule</option>
            {clients
              .filter((c) => !schedules.some((s) => s.client_id === c.id))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
          {client &&
            (client.contact_email && assigned.length ? (
              <div key={id} className="space-y-3">
                <input type="hidden" name="recipient" value={client.contact_email} />
                <input type="hidden" name="sites" value={assigned.map((s) => s.id).join()} />
                <p>Included websites · {assigned.map((s) => s.name).join(', ')}</p>
                <label className="block">
                  <input type="checkbox" name="approve" required /> I authorize sending these
                  reports to <strong>{client.contact_email}</strong>, including task titles and
                  incident dates.
                </label>
                <Button type="submit" disabled={pending}>
                  Enable monthly delivery
                </Button>
              </div>
            ) : (
              <p>Add a client email and link at least one website first.</p>
            ))}
        </form>
      ) : (
        <p className="mt-3">Available with Starter and Agency.</p>
      )}
      <p role="status" className="mt-2 font-semibold">
        {message}
      </p>
    </section>
  );
}
