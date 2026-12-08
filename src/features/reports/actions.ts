'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { buildReportSummary } from '@/server/reports/calculator';
import type { Website } from '@/types/database';

const generateReportSchema = z.object({
  title: z.string().min(2, 'Report title is required.').max(140),
  clientId: z.string().optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Select a valid month (YYYY-MM).'),
});

export type ReportActionState = {
  error?: string;
  success?: string;
};

export async function generateReportAction(
  _prev: ReportActionState,
  formData: FormData
): Promise<ReportActionState> {
  const tenant = await requireTenantContext();
  const plan = getPlanDefinition(tenant.planId);

  const parsed = generateReportSchema.safeParse({
    title: formData.get('title'),
    clientId: formData.get('clientId') || undefined,
    month: formData.get('month'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid report options.' };
  }

  const [year, monthNum] = parsed.data.month.split('-').map(Number);
  const periodStart = new Date(Date.UTC(year, monthNum - 1, 1, 0, 0, 0)).toISOString();
  const periodEnd = new Date(Date.UTC(year, monthNum, 0, 23, 59, 59, 999)).toISOString();

  const supabase = await createServerSupabaseClient();

  let websitesQuery = supabase
    .from('websites')
    .select('id, name, normalized_url, status, ssl_expires_at, client_id')
    .eq('agency_id', tenant.agency.id);

  if (parsed.data.clientId) {
    websitesQuery = websitesQuery.eq('client_id', parsed.data.clientId);
  }

  const { data: websites } = await websitesQuery;
  const siteList = (websites ?? []) as Array<
    Pick<Website, 'id' | 'name' | 'normalized_url' | 'status' | 'ssl_expires_at' | 'client_id'>
  >;
  const siteIds = siteList.map((w) => w.id);

  let clientName: string | null = null;
  if (parsed.data.clientId) {
    const { data: client } = await supabase
      .from('clients')
      .select('name')
      .eq('id', parsed.data.clientId)
      .eq('agency_id', tenant.agency.id)
      .maybeSingle();
    clientName = client?.name ?? null;
  }

  const [checksRes, incidentsRes, tasksRes] =
    siteIds.length > 0
      ? await Promise.all([
          supabase
            .from('monitoring_checks')
            .select('status, response_time_ms')
            .eq('agency_id', tenant.agency.id)
            .in('website_id', siteIds)
            .gte('checked_at', periodStart)
            .lte('checked_at', periodEnd),
          supabase
            .from('incidents')
            .select('website_id, started_at, resolved_at, duration_seconds, cause')
            .eq('agency_id', tenant.agency.id)
            .in('website_id', siteIds)
            .gte('started_at', periodStart)
            .lte('started_at', periodEnd),
          supabase
            .from('maintenance_tasks')
            .select('website_id, title, completed_at, work_notes')
            .eq('agency_id', tenant.agency.id)
            .eq('status', 'completed')
            .in('website_id', siteIds)
            .gte('completed_at', periodStart)
            .lte('completed_at', periodEnd),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  const summary = buildReportSummary({
    agencyName: tenant.agency.name,
    agencyLogoUrl: tenant.agency.logo_url,
    clientName,
    periodStart,
    periodEnd,
    websites: siteList,
    checks: (checksRes.data ?? []) as Array<{ status: 'up' | 'down'; response_time_ms: number | null }>,
    incidents: (incidentsRes.data ?? []) as Array<{
      website_id: string;
      started_at: string;
      resolved_at: string | null;
      duration_seconds: number | null;
      cause: string | null;
    }>,
    completedTasks: (tasksRes.data ?? []) as Array<{
      website_id: string;
      title: string;
      completed_at: string | null;
      work_notes: string | null;
    }>,
  });

  const publicToken = crypto.randomBytes(24).toString('hex');

  const { data: created, error } = await supabase
    .from('reports')
    .insert({
      agency_id: tenant.agency.id,
      client_id: parsed.data.clientId || null,
      title: parsed.data.title.trim(),
      period_start: periodStart,
      period_end: periodEnd,
      public_token: publicToken,
      is_public_revoked: !plan.publicReportLinks,
      summary_json: summary,
      created_by: tenant.user.id,
    })
    .select('id')
    .single();

  if (error) {
    return { error: error.message };
  }

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'report.generated',
    entity_type: 'report',
    entity_id: created.id,
  });

  revalidatePath('/dashboard/reports');
  return { success: 'Monthly report generated from live database records.' };
}

export async function toggleReportPublicLinkAction(reportId: string, revoke: boolean) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from('reports')
    .update({ is_public_revoked: revoke })
    .eq('id', reportId)
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard/reports');
}
