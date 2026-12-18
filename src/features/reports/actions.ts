'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getPlanDefinition } from '@/lib/plans';
import { requireTenantContext } from '@/server/tenant';
import { prepareReport } from '@/server/reports/prepare';

const generateReportSchema = z.object({
  title: z.string().min(2, 'Report title is required.').max(140),
  clientId: z.string().optional(),
  month: z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/, 'Select a valid month (YYYY-MM).'),
});

export type ReportActionState = {
  error?: string;
  success?: string;
};

export async function generateReportAction(
  _prev: ReportActionState,
  formData: FormData,
): Promise<ReportActionState> {
  const tenant = await requireTenantContext();
  const includeNotes = formData.get('includeNotes') === 'on';

  const parsed = generateReportSchema.safeParse({
    title: formData.get('title'),
    clientId: formData.get('clientId') || undefined,
    month: formData.get('month'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid report options.' };
  }

  const supabase = await createServerSupabaseClient();
  const prepared = await prepareReport(
    supabase,
    tenant.agency,
    parsed.data.month,
    parsed.data.clientId,
    includeNotes,
    tenant.planId === 'agency',
    getPlanDefinition(tenant.planId).brandedPdfReports,
  );
  if (!prepared.summary) return { error: prepared.error };
  const { summary } = prepared;
  const { periodStart, periodEnd } = summary;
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
      is_public_revoked: true,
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
  return { success: 'Private report saved. Review the PDF before sharing.' };
}

export async function toggleReportPublicLinkAction(reportId: string, revoke: boolean) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  if (!revoke && !getPlanDefinition(tenant.planId).publicReportLinks) return;
  await supabase
    .from('reports')
    .update({ is_public_revoked: revoke })
    .eq('id', reportId)
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard/reports');
}
