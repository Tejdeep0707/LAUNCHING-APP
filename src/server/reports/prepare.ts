import type { SupabaseClient } from '@supabase/supabase-js';
import type { Agency, Website } from '@/types/database';
import { embeddedLogo } from './logo';
import { buildReportSummary } from './calculator';

export async function prepareReport(
  supabase: SupabaseClient,
  agency: Pick<Agency, 'id' | 'name' | 'logo_url'>,
  month: string,
  clientId: string | undefined,
  includeNotes: boolean,
  branding: boolean,
  branded: boolean,
) {
  const [year, monthNum] = month.split('-').map(Number);
  const periodStart = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0)).toISOString();
  const periodEnd = new Date(Date.UTC(year, monthNum, 0, 23, 59, 59, 999)).toISOString();

  const until = new Date(Date.UTC(year, monthNum, 1)).toISOString();

  let websitesQuery = supabase
    .from('websites')
    .select('id, name, normalized_url, status, ssl_expires_at, client_id')
    .eq('agency_id', agency.id);

  if (clientId) {
    websitesQuery = websitesQuery.eq('client_id', clientId);
  }

  const { data: websites, error: siteError } = await websitesQuery;
  if (siteError || !websites?.length) {
    return { error: 'No websites available. Check the client selection and try again.' };
  }
  const siteList = (websites ?? []) as Array<
    Pick<Website, 'id' | 'name' | 'normalized_url' | 'status' | 'ssl_expires_at' | 'client_id'>
  >;
  const siteIds = siteList.map((w) => w.id);

  let clientName: string | null = null;
  if (clientId) {
    const { data: client } = await supabase
      .from('clients')
      .select('name')
      .eq('id', clientId)
      .eq('agency_id', agency.id)
      .maybeSingle();
    if (!client) return { error: 'Could not load the selected client.' };
    clientName = client.name;
  }

  const [checksRes, incidentsRes, tasksRes] = await Promise.all([
    supabase.rpc('sitecare_check_stats', {
      p_agency: agency.id,
      p_sites: siteIds,
      p_start: periodStart,
      p_end: until,
    }),
    supabase
      .from('incidents')
      .select('website_id, started_at, resolved_at, duration_seconds, cause', { count: 'exact' })
      .eq('agency_id', agency.id)
      .in('website_id', siteIds)
      .lt('started_at', until)
      .or(`resolved_at.is.null,resolved_at.gt.${periodStart}`),
    supabase
      .from('maintenance_tasks')
      .select('website_id, title, completed_at, work_notes', { count: 'exact' })
      .eq('agency_id', agency.id)
      .eq('status', 'completed')
      .in('website_id', siteIds)
      .gte('completed_at', periodStart)
      .lt('completed_at', until),
  ]);
  if (
    checksRes.error ||
    !checksRes.data ||
    [incidentsRes, tasksRes].some((r) => r.error || !r.data || r.data.length !== r.count)
  ) {
    return { error: 'Report data is incomplete. No report was saved. Retry or contact support.' };
  }

  const summary = buildReportSummary({
    agencyName: branded ? agency.name : 'SiteCare',
    agencyLogoUrl: branding ? embeddedLogo(agency.logo_url) : null,
    clientName,
    periodStart,
    periodEnd,
    websites: siteList.map((site) => {
      const url = new URL(site.normalized_url);
      return { ...site, normalized_url: url.origin };
    }),
    checks: [],
    stats: checksRes.data,
    incidents: (incidentsRes.data ?? []) as Array<{
      website_id: string;
      started_at: string;
      resolved_at: string | null;
      duration_seconds: number | null;
      cause: string | null;
    }>,
    completedTasks: (tasksRes.data ?? []).map((task) => ({
      ...task,
      work_notes: includeNotes ? task.work_notes : null,
    })) as Array<{
      website_id: string;
      title: string;
      completed_at: string | null;
      work_notes: string | null;
    }>,
  });

  return { summary, siteIds };
}
