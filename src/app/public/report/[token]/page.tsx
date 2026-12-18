import { embeddedLogo } from '@/server/reports/logo';
import Image from 'next/image';
import { formatUptime } from '@/lib/utils';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { isSupabaseConfigured } from '@/lib/env';
import { formatDuration } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { ReportSummary } from '@/server/reports/calculator';

async function PublicReportContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  if (!isSupabaseConfigured() || !token || token.length < 16) {
    notFound();
  }

  const admin = createAdminSupabaseClient();
  const { data: report } = await admin
    .from('reports')
    .select('title, is_public_revoked, summary_json')
    .eq('public_token', token)
    .maybeSingle();

  if (!report || report.is_public_revoked) {
    notFound();
  }

  const summary = report.summary_json as ReportSummary;
  const logo = embeddedLogo(summary.agencyLogoUrl);

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 font-semibold text-sm">
                {logo ? <Image unoptimized src={logo} alt="" width={104} height={44} className="h-11 w-auto max-w-28 object-contain"/> : <ShieldCheck className="h-4 w-4" />}
                {summary.agencyName}
              </div>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{report.title}</h1>
              <p className="text-sm text-slate-500">
                {summary.clientName ? `Prepared for ${summary.clientName} · ` : ''}
                {summary.periodStart.slice(0, 10)} to {summary.periodEnd.slice(0, 10)}
              </p>
            </div>
            <Badge variant="success">Verified Care Report</Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Uptime</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{formatUptime(summary.uptimePercentage, summary.totalChecks)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Downtime</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatDuration(summary.totalDowntimeSeconds)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Avg Response</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {summary.avgResponseTimeMs !== null ? `${summary.avgResponseTimeMs} ms` : '—'}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Tasks Completed</p>
              <p className="mt-1 text-2xl font-bold text-indigo-600">
                {summary.completedTasks.length}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Completed Maintenance Work</CardTitle>
          </CardHeader>
          <CardContent>
            {summary.completedTasks.length === 0 ? (
              <p className="text-sm text-slate-500">No maintenance tasks logged in this period.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.completedTasks.map((task, idx) => (
                  <div key={idx} className="flex items-start justify-between py-3 gap-4">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{task.title}</p>
                        <p className="text-xs text-slate-500">
                          {task.websiteName}
                          {task.workNotes ? ` — ${task.workNotes}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-slate-400 shrink-0">
                      {task.completedAt ? task.completedAt.slice(0, 10) : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monitored Websites & SSL Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100">
              {summary.websites.map((site, idx) => (
                <div key={idx} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{site.name}</p>
                    <p className="text-xs text-slate-500">{site.url}</p>
                  </div>
                  <div className="text-xs text-slate-600">
                    {site.status.toUpperCase()}
                    {site.sslDaysRemaining !== null ? ` · SSL ${site.sslDaysRemaining}d` : ''}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-400">
          Powered by SiteCare · {summary.totalChecks} automated checks analyzed
        </p>
      </div>
    </div>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
          Loading report...
        </div>
      }
    >
      <PublicReportContent params={params} />
    </Suspense>
  );
}
