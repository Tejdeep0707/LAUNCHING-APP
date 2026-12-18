import { SchedulePanel } from '@/features/reports/schedule-panel';
import { formatUptime } from '@/lib/utils';
import { getPlanDefinition } from '@/lib/plans';
import Link from 'next/link';
import { Download, ExternalLink, FileText, Lock, Unlock } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { toggleReportPublicLinkAction } from '@/features/reports/actions';
import { GenerateReportForm } from '@/features/reports/generate-report-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { Client } from '@/types/database';
import type { ReportSummary } from '@/server/reports/calculator';

interface ReportRow {
  id: string;
  title: string;
  period_start: string;
  period_end: string;
  public_token: string;
  is_public_revoked: boolean;
  uptime: number | null;
  checks: number;
  tasks: ReportSummary['completedTasks'];
  incidents: ReportSummary['incidents'];
  created_at: string;
}

export default async function ReportsPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const [{ data: reports }, { data: clients }] = await Promise.all([
    supabase
      .from('reports')
      .select(
        'id,title,period_start,period_end,public_token,is_public_revoked,created_at,uptime:summary_json->uptimePercentage,checks:summary_json->totalChecks,tasks:summary_json->completedTasks,incidents:summary_json->incidents',
      )
      .eq('agency_id', tenant.agency.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('clients')
      .select('id, name')
      .eq('agency_id', tenant.agency.id)
      .order('name', { ascending: true }),
  ]);

  const delivery =
    tenant.role === 'owner'
      ? await Promise.all([
          supabase
            .from('clients')
            .select('id,name,contact_email')
            .eq('agency_id', tenant.agency.id)
            .order('name'),
          supabase
            .from('websites')
            .select('id,name,client_id')
            .eq('agency_id', tenant.agency.id)
            .order('id'),
          supabase
            .from('report_schedules')
            .select('client_id,recipient,due_at,state,sent_at')
            .eq('agency_id', tenant.agency.id),
        ])
      : null;
  const reportList = (reports ?? []) as unknown as ReportRow[];
  const clientList = (clients ?? []) as Pick<Client, 'id' | 'name'>[];
  const defaultMonth = new Date().toISOString().slice(0, 7);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Monthly Reports</h1>
        <p className="text-sm text-slate-500">
          Download branded PDF reports or share revocable public links with your clients.
        </p>
      </div>

      {delivery &&
        (delivery.some((r) => r.error) ? (
          <p role="alert">Delivery schedules could not be loaded.</p>
        ) : (
          <SchedulePanel
            clients={delivery[0].data ?? []}
            sites={delivery[1].data ?? []}
            schedules={delivery[2].data ?? []}
            eligible={getPlanDefinition(tenant.planId).brandedPdfReports}
          />
        ))}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <GenerateReportForm clients={clientList} defaultMonth={defaultMonth} />
        </div>

        <div className="space-y-4 lg:col-span-2">
          {reportList.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <FileText className="h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-700">No reports generated yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Generate your first monthly report to download a client-ready PDF.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {reportList.map((rep) => {
                const toggleAction = toggleReportPublicLinkAction.bind(
                  null,
                  rep.id,
                  !rep.is_public_revoked,
                );
                return (
                  <Card key={rep.id}>
                    <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-semibold text-slate-900">{rep.title}</p>
                          <Badge variant={rep.is_public_revoked ? 'muted' : 'success'}>
                            {rep.is_public_revoked ? 'Private' : 'Public link active'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          Uptime: {formatUptime(rep.uptime, rep.checks ?? 0)} · Tasks:{' '}
                          {rep.tasks?.length ?? 0} · Incidents: {rep.incidents?.length ?? 0}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          className="text-sm font-semibold text-indigo-700"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={`/api/reports/${rep.id}/pdf?preview=1`}
                        >
                          Preview
                        </a>
                        <a href={`/api/reports/${rep.id}/pdf`}>
                          <Button size="sm" variant="default">
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </Button>
                        </a>

                        {!rep.is_public_revoked && (
                          <Link href={`/public/report/${rep.public_token}`} target="_blank">
                            <Button size="sm" variant="outline">
                              <ExternalLink className="h-3.5 w-3.5" />
                              View
                            </Button>
                          </Link>
                        )}

                        {(getPlanDefinition(tenant.planId).publicReportLinks ||
                          !rep.is_public_revoked) && (
                          <form action={toggleAction}>
                            <Button size="sm" variant="ghost" type="submit">
                              {rep.is_public_revoked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" /> Enable link
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" /> Revoke link
                                </>
                              )}
                            </Button>
                          </form>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
