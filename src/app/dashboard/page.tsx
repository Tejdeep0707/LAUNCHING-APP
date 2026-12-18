import { formatUptime } from '@/lib/utils';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Globe, Plus, ShieldAlert } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { calculateUptimePercentage, isOverdue } from '@/server/monitoring/incident-engine';
import { daysUntil, formatDuration, formatRelativeTime } from '@/lib/utils';
import { ResponseTimeChart, type LatencyPoint } from '@/components/charts/response-time-chart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { Incident, MonitoringCheck, Website } from '@/types/database';

export default async function DashboardOverviewPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const [
    { data: websites, error: siteError },
    { data: incidents },
    { data: checks, error: checkError },
    { data: activity },
  ] = await Promise.all([
    supabase
      .from('websites')
      .select('*')
      .eq('agency_id', tenant.agency.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('incidents')
      .select('*')
      .eq('agency_id', tenant.agency.id)
      .order('started_at', { ascending: false })
      .limit(5),
    supabase
      .from('monitoring_checks')
      .select('website_id, status, response_time_ms, checked_at')
      .eq('agency_id', tenant.agency.id)
      .order('checked_at', { ascending: false })
      .limit(30),
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, created_at')
      .eq('agency_id', tenant.agency.id)
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  if (siteError || checkError) throw new Error('Monitoring data unavailable');
  const siteList = (websites ?? []) as Website[];
  const incidentList = (incidents ?? []) as Incident[];
  const checkList = (checks ?? []) as Pick<
    MonitoringCheck,
    'website_id' | 'status' | 'response_time_ms' | 'checked_at'
  >[];
  const delayed = siteList.filter((site) => isOverdue(site));
  const siteMap = new Map(siteList.map((s) => [s.id, s]));

  const totalSites = siteList.length;
  const healthySites = siteList.filter((s) => s.status === 'up').length;
  const downSites = siteList.filter((s) => s.status === 'down').length;
  const avgUptime = calculateUptimePercentage(checkList);
  const sslWarnings = siteList.filter((s) => {
    const days = daysUntil(s.ssl_expires_at);
    return days !== null && days <= tenant.agency.alert_on_ssl_days;
  }).length;

  const chartData: LatencyPoint[] = [...checkList]
    .reverse()
    .filter((c) => typeof c.response_time_ms === 'number')
    .map((c) => ({
      time: new Date(c.checked_at).toISOString().slice(11, 16),
      site: siteMap.get(c.website_id)?.name ?? 'Website',
      id: c.website_id,
      ms: c.response_time_ms as number,
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Overview</h1>
          <p className="text-sm text-slate-500">
            Website health, SSL status and recent incidents for {tenant.agency.name}.
          </p>
        </div>
        <Link className="cta self-start" href="/dashboard/websites/new">
          <Plus size={17} /> Add website
        </Link>
      </div>

      {delayed.length > 0 && (
        <aside
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <h2 className="font-semibold">
              Monitoring delayed for {delayed.length}{' '}
              {delayed.length === 1 ? 'website' : 'websites'}
            </h2>
            <p className="mt-1">
              Two check intervals have passed without a result. The last recorded status may be
              outdated.
            </p>
            <div className="mt-2 flex flex-wrap gap-3">
              {delayed.slice(0, 3).map((site) => (
                <Link
                  key={site.id}
                  className="underline underline-offset-2"
                  href={`/dashboard/websites/${site.id}`}
                >
                  {site.name}
                </Link>
              ))}
              {delayed.length > 3 && (
                <Link href="/dashboard/websites" className="underline">
                  View all websites
                </Link>
              )}
            </div>
          </div>
        </aside>
      )}

      <div className="metrics grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Websites</span>
              <Globe className="h-4 w-4 text-slate-400" />
            </CardDescription>
            <CardTitle className="text-3xl">{totalSites}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">
              {checkList.length ? (
                <>
                  Uptime · {formatUptime(avgUptime, checkList.length)} ({checkList.length} checks)
                </>
              ) : (
                'Awaiting checks'
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Healthy</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </CardDescription>
            <CardTitle className="text-3xl text-emerald-600">{healthySites}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">Last status up</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>Down</span>
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            </CardDescription>
            <CardTitle className="text-3xl text-rose-600">{downSites}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">Last status down</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center justify-between">
              <span>SSL Warnings</span>
              <ShieldAlert className="h-4 w-4 text-amber-500" />
            </CardDescription>
            <CardTitle className="text-3xl text-amber-600">{sslWarnings}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-500">
              Expiring within {tenant.agency.alert_on_ssl_days} days
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Response time</CardTitle>
          <CardDescription>Recorded times from the latest checks · UTC</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponseTimeChart data={chartData} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Monitored Websites</CardTitle>
              <CardDescription>Latest check status and response latency</CardDescription>
            </div>
            <Link
              href="/dashboard/websites"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {siteList.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
                <p className="text-sm font-medium text-slate-700">No websites monitored yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Add your first client website to start uptime & SSL checks.
                </p>
                <Link href="/dashboard/websites/new" className="mt-3 inline-block">
                  <Button size="sm">Add your first website</Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {siteList.slice(0, 6).map((site) => (
                  <Link
                    key={site.id}
                    href={`/dashboard/websites/${site.id}`}
                    className="flex items-center justify-between py-3 hover:bg-slate-50 -mx-2 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{site.name}</p>
                      <p className="truncate text-xs text-slate-500">{site.normalized_url}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs text-slate-500">
                        {site.last_response_time_ms ? `${site.last_response_time_ms}ms` : '—'}
                      </span>
                      <Badge
                        variant={
                          site.status === 'up'
                            ? 'success'
                            : site.status === 'down'
                              ? 'danger'
                              : 'muted'
                        }
                      >
                        {site.status.toUpperCase()}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Incidents</CardTitle>
              <CardDescription>Detected outages and recovery durations</CardDescription>
            </CardHeader>
            <CardContent>
              {incidentList.length === 0 ? (
                <p className="text-sm text-slate-500">No incidents recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {incidentList.map((inc) => {
                    const site = siteMap.get(inc.website_id);
                    return (
                      <div key={inc.id} className="flex items-center justify-between py-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {site?.name ?? 'Website'}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {inc.cause ?? 'Connection failure'} ·{' '}
                            {formatRelativeTime(inc.started_at)}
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
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Audit trail of workspace actions</CardDescription>
            </CardHeader>
            <CardContent>
              {(activity ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">No recent activity yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {(activity ?? []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between py-2 text-xs">
                      <span className="font-medium text-slate-700">{item.action}</span>
                      <span className="text-slate-400">{formatRelativeTime(item.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
