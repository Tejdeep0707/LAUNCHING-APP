import { DeleteDialog } from '@/features/websites/delete-dialog';
import { ResponseTimeChart } from '@/components/charts/response-time-chart';
import { formatUptime } from '@/lib/utils';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Pause, Play, RefreshCw } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { calculateUptimePercentage } from '@/server/monitoring/incident-engine';
import { assignWebsiteClientAction } from '@/features/clients/actions';
import {
  deleteWebsiteAction,
  togglePauseWebsiteAction,
  triggerCheckNowAction,
} from '@/features/websites/actions';
import { daysUntil, formatDuration, formatRelativeTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Incident, MonitoringCheck, Website } from '@/types/database';

export default async function WebsiteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const { data: website } = await supabase
    .from('websites')
    .select('*')
    .eq('id', id)
    .eq('agency_id', tenant.agency.id)
    .maybeSingle();

  if (!website) {
    notFound();
  }

  const site = website as Website;

  const [{ data: checks }, { data: incidents }, { data: clients }] = await Promise.all([
    supabase
      .from('monitoring_checks')
      .select('*')
      .eq('website_id', site.id)
      .eq('agency_id', tenant.agency.id)
      .order('checked_at', { ascending: false })
      .limit(20),
    supabase
      .from('incidents')
      .select('*')
      .eq('website_id', site.id)
      .eq('agency_id', tenant.agency.id)
      .order('started_at', { ascending: false })
      .limit(10),
    supabase
      .from('clients')
      .select('id, name')
      .eq('agency_id', tenant.agency.id)
      .order('name', { ascending: true }),
  ]);

  const checkList = (checks ?? []) as MonitoringCheck[];
  const incidentList = (incidents ?? []) as Incident[];
  const uptime = calculateUptimePercentage(checkList);
  const sslDays = daysUntil(site.ssl_expires_at);

  const checkNow = triggerCheckNowAction.bind(null, site.id);
  const togglePause = togglePauseWebsiteAction.bind(null, site.id, !site.is_paused);
  const deleteSite = deleteWebsiteAction.bind(null, site.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/dashboard/websites"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to websites
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{site.name}</h1>
            <Badge
              variant={
                site.status === 'up' ? 'success' : site.status === 'down' ? 'danger' : 'muted'
              }
            >
              {site.status.toUpperCase()}
            </Badge>
          </div>
          <p className="text-sm text-slate-500">{site.normalized_url}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            action={assignWebsiteClientAction}
            className="flex min-w-0 max-w-full items-center gap-1.5"
          >
            <input type="hidden" name="websiteId" value={site.id} />
            <select
              name="clientId"
              defaultValue={site.client_id ?? ''}
              aria-label="Assign client"
              className="min-w-0 flex-1 h-10 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
            >
              <option value="">No client assigned</option>
              {(clients ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <Button type="submit" variant="outline" size="sm">
              Link client
            </Button>
          </form>
          <form action={checkNow}>
            <Button type="submit" variant="outline" size="sm">
              <RefreshCw className="h-3.5 w-3.5" />
              Check now
            </Button>
          </form>
          <form action={togglePause}>
            <Button type="submit" variant="outline" size="sm">
              {site.is_paused ? (
                <>
                  <Play className="h-3.5 w-3.5" /> Resume
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" /> Pause
                </>
              )}
            </Button>
          </form>
          <DeleteDialog name={site.name} action={deleteSite} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Recent Uptime</CardDescription>
            <CardTitle className="text-2xl">{formatUptime(uptime, checkList.length)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">Last {checkList.length} checks</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Response Time</CardDescription>
            <CardTitle className="text-2xl">
              {site.last_response_time_ms !== null ? `${site.last_response_time_ms} ms` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">
              HTTP {site.last_status_code ?? '—'} · Every {site.check_interval_minutes}m
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>SSL Certificate</CardDescription>
            <CardTitle className="text-2xl">{sslDays !== null ? `${sslDays} days` : '—'}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="truncate text-xs text-slate-500">
              {site.ssl_issuer ?? 'HTTPS certificate status'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Last Checked</CardDescription>
            <CardTitle className="text-2xl">{formatRelativeTime(site.last_checked_at)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">Threshold: {site.failure_threshold} failures</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Response time</CardTitle>
          <CardDescription>Latest check responses · UTC</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponseTimeChart
            data={[...checkList].reverse().flatMap((check) =>
              check.response_time_ms === null
                ? []
                : [
                    {
                      time: new Date(check.checked_at).toISOString().slice(11, 16),
                      ms: check.response_time_ms,
                    },
                  ],
            )}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Checks</CardTitle>
            <CardDescription>Most recent HTTP & TLS probes</CardDescription>
          </CardHeader>
          <CardContent>
            {checkList.length === 0 ? (
              <p className="text-sm text-slate-500">No checks recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {checkList.map((chk) => (
                  <div key={chk.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <Badge variant={chk.status === 'up' ? 'success' : 'danger'}>
                        {chk.status.toUpperCase()}
                      </Badge>
                      <span className="ml-2 text-xs text-slate-500">
                        {chk.status_code ? `HTTP ${chk.status_code}` : chk.error_message}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {chk.response_time_ms !== null ? `${chk.response_time_ms}ms · ` : ''}
                      {formatRelativeTime(chk.checked_at)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Incident History</CardTitle>
            <CardDescription>Outages detected for this website</CardDescription>
          </CardHeader>
          <CardContent>
            {incidentList.length === 0 ? (
              <p className="text-sm text-slate-500">No incidents recorded.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {incidentList.map((inc) => (
                  <div key={inc.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {inc.cause ?? 'Downtime detected'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Started {formatRelativeTime(inc.started_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {inc.duration_seconds !== null && (
                        <span className="text-xs text-slate-500">
                          {formatDuration(inc.duration_seconds)}
                        </span>
                      )}
                      <Badge variant={inc.status === 'open' ? 'danger' : 'success'}>
                        {inc.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
