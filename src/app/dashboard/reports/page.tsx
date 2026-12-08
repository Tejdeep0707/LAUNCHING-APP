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
  summary_json: ReportSummary;
  created_at: string;
}

export default async function ReportsPage() {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const [{ data: reports }, { data: clients }] = await Promise.all([
    supabase
      .from('reports')
      .select('*')
      .eq('agency_id', tenant.agency.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('clients')
      .select('id, name')
      .eq('agency_id', tenant.agency.id)
      .order('name', { ascending: true }),
  ]);

  const reportList = (reports ?? []) as ReportRow[];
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
                  !rep.is_public_revoked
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
                          Uptime: {rep.summary_json?.uptimePercentage ?? 100}% · Tasks:{' '}
                          {rep.summary_json?.completedTasks?.length ?? 0} · Incidents:{' '}
                          {rep.summary_json?.incidents?.length ?? 0}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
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
