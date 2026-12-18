import Link from 'next/link';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { formatRelativeTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Alert } from '@/types/database';

const path = '/dashboard/alerts';
const types = { downtime: 'Downtime', recovery: 'Recovery', ssl_expiry: 'Certificate expiry' };
const filters = ['All', 'Queued', 'Accepted', 'Failed', 'Suppressed'];
const stamp = (iso: string) => new Date(iso).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
function mayRetry(a: Alert) {
  return (
    a.status === 'failed' &&
    !a.next_attempt &&
    a.attempts === 5 &&
    !a.retry_requested_at &&
    a.last_attempt_at &&
    Date.parse(a.last_attempt_at) <= Date.now() - 60000 &&
    Date.parse(a.created_at) > Date.now() - 72000000
  );
}

async function retry(form: FormData) {
  'use server';
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') redirect(path);
  const db = await createServerSupabaseClient();
  const { data, error } = await db.rpc('retry_alert', {
    workspace: tenant.agency.id,
    notification: String(form.get('id')),
  });
  revalidatePath(path);
  redirect(path + '?result=' + (error ? 'error' : data ? 'queued' : 'unavailable'));
}

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string; result?: string }>;
}) {
  const params = await searchParams;
  const filter = filters.find((f) => f === params.filter) ?? 'All';
  const page = Math.max(1, Math.min(100000, parseInt(params.page ?? '1', 10) || 1));
  const tenant = await requireTenantContext();
  const db = await createServerSupabaseClient();
  const agency = tenant.agency.id;
  let query = db
    .from('alerts')
    .select(
      'id,website_id,type,status,recipient_email,attempts,last_error,sent_at,created_at,last_attempt_at,next_attempt,retry_requested_at,provider_message_id',
    )
    .eq('agency_id', agency);
  if (filter === 'Queued')
    query = query.or('status.eq.pending,and(status.eq.failed,next_attempt.not.is.null)');
  if (filter === 'Failed') query = query.eq('status', 'failed').is('next_attempt', null);
  if (filter === 'Accepted') query = query.eq('status', 'sent');
  if (filter === 'Suppressed') query = query.eq('status', 'suppressed');
  const start = (page - 1) * 20;
  const [history, incidents] = await Promise.all([
    query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(start, start + 20),
    db
      .from('incidents')
      .select('id,website_id,started_at,cause', { count: 'exact' })
      .eq('agency_id', agency)
      .eq('status', 'open')
      .order('started_at')
      .limit(10),
  ]);
  if (history.error || incidents.error) throw new Error('Unable to load alert history');
  const alerts = history.data.slice(0, 20) as Alert[];
  const ids = [...new Set([...alerts, ...incidents.data].map((row) => row.website_id))];
  const names = new Map<string, string>();
  if (ids.length) {
    const sites = await db.from('websites').select('id,name').eq('agency_id', agency).in('id', ids);
    if (sites.error) throw new Error('Unable to load websites');
    for (const site of sites.data) names.set(site.id, site.name);
  }
  const link = (id: string) => (
    <Link
      className="break-words font-semibold text-indigo-700 hover:underline"
      href={'/dashboard/websites/' + id}
    >
      {names.get(id) ?? 'View website'}
    </Link>
  );
  return (
    <div className="space-y-6 text-sm text-slate-600">
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Alerts</h1>
          <p>
            Notifications go to {tenant.agency.notification_email ?? 'no configured recipient'}.
          </p>
        </div>
        <Link href="/dashboard/settings" className="font-semibold text-indigo-700">
          Notification settings →
        </Link>
      </header>
      {params.result && (
        <p role="status" className="rounded-lg bg-indigo-50 p-3">
          {params.result === 'queued'
            ? 'Retry queued for the next worker run.'
            : params.result === 'error'
              ? 'Could not confirm the retry. Refresh history before trying again.'
              : 'Retry unavailable. Check the current incident and notification settings.'}
        </p>
      )}
      <Card>
        <CardContent className="space-y-3 py-5">
          <h2 className="font-semibold text-slate-900">Open incidents · {incidents.count}</h2>
          {!incidents.data.length && <p>No open incidents.</p>}
          {(incidents.count ?? 0) > 10 && (
            <p>
              Showing the 10 oldest incidents.{' '}
              <Link href="/dashboard/websites" className="underline">
                All websites
              </Link>
            </p>
          )}
          {incidents.data.map((i) => (
            <div key={i.id} className="border-l-2 border-rose-400 pl-3 break-words">
              {link(i.website_id)} · Started {formatRelativeTime(i.started_at)}
              <p>{i.cause || 'Repeated checks failed.'}</p>
            </div>
          ))}
        </CardContent>
      </Card>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">Email history</h2>
        <p>Accepted means the email provider confirmed receipt. Inbox delivery is unverified.</p>
        <nav aria-label="Filter email history" className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <Link
              key={f}
              aria-current={f === filter ? 'page' : undefined}
              href={path + '?filter=' + f}
              className={
                'rounded-full px-3 py-1.5 font-medium ' +
                (f === filter ? 'bg-indigo-700 text-white' : 'bg-white border border-slate-200')
              }
            >
              {f}
            </Link>
          ))}
        </nav>
        <Card>
          <ul className="divide-y divide-slate-100">
            {!alerts.length && <li className="p-6 text-center">No notifications in this view.</li>}
            {alerts.map((a) => {
              const queued = a.status === 'pending' || !!a.next_attempt;
              const accepted = a.status === 'sent';
              const failed = a.status === 'failed' && !queued;
              return (
                <li key={a.id} className="flex flex-wrap justify-between gap-3 p-5">
                  <div className="min-w-0 space-y-1 break-words">
                    {link(a.website_id)} · {types[a.type]}
                    <p>{a.recipient_email}</p>
                    <p className="text-xs">
                      Created {stamp(a.created_at)} · Attempts {a.attempts}
                    </p>
                    {a.last_attempt_at && (
                      <p className="text-xs">Last attempt {stamp(a.last_attempt_at)}</p>
                    )}
                    {a.sent_at && <p>Accepted {stamp(a.sent_at)}</p>}
                    {a.provider_message_id && (
                      <details className="text-xs">
                        <summary className="cursor-pointer">Provider reference</summary>
                        {a.provider_message_id}
                      </details>
                    )}
                    {a.last_error && <p>{a.last_error}</p>}
                    {a.next_attempt && <p>Next eligible run {stamp(a.next_attempt)}</p>}
                    {failed && !a.last_error && (
                      <p>Final attempt unconfirmed. Refresh in a minute.</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Badge
                      variant={
                        accepted ? 'success' : queued ? 'warning' : failed ? 'danger' : 'muted'
                      }
                    >
                      {accepted ? 'Accepted' : queued ? 'Queued' : failed ? 'Failed' : 'Suppressed'}
                    </Badge>
                    {tenant.role === 'owner' && mayRetry(a) && (
                      <form action={retry}>
                        <input type="hidden" name="id" value={a.id} />
                        <button
                          className="rounded-lg border px-3 py-2 font-medium text-indigo-700"
                          type="submit"
                        >
                          Retry once
                        </button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
        <nav className="flex gap-4 text-indigo-700" aria-label="History pages">
          {page > 1 && (
            <Link href={path + '?filter=' + filter + '&page=' + (page - 1)}>← Newer</Link>
          )}
          {history.data.length > 20 && (
            <Link href={path + '?filter=' + filter + '&page=' + (page + 1)}>Older →</Link>
          )}
        </nav>
      </section>
    </div>
  );
}
