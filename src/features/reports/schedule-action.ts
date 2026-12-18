'use server';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireTenantContext } from '@/server/tenant';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getPlanDefinition } from '@/lib/plans';

export async function scheduleAction(_previous: string, form: FormData): Promise<string> {
  const tenant = await requireTenantContext();
  const clientId = z.uuid().safeParse(form.get('client'));
  if (!clientId.success || tenant.role !== 'owner')
    return 'Select an eligible client as workspace owner.';
  const admin = createAdminSupabaseClient();
  const agency = tenant.agency.id;
  if (form.get('action') === 'stop') {
    const { error } = await admin
      .from('report_schedules')
      .delete()
      .eq('agency_id', agency)
      .eq('client_id', clientId.data);
    if (error) return 'Could not stop delivery. Please retry.';
    revalidatePath('/dashboard/reports');
    return 'Future deliveries stopped.';
  }
  if (!getPlanDefinition(tenant.planId).brandedPdfReports || form.get('approve') !== 'on')
    return 'Confirm delivery on a paid plan.';
  const { data: client } = await admin
    .from('clients')
    .select('contact_email')
    .eq('agency_id', agency)
    .eq('id', clientId.data)
    .single();
  const { data: sites } = await admin
    .from('websites')
    .select('id')
    .eq('agency_id', agency)
    .eq('client_id', clientId.data)
    .order('id');
  if (
    !sites?.length ||
    !z.email().safeParse(client?.contact_email).success ||
    client?.contact_email !== form.get('recipient') ||
    sites.map((s) => s.id).join() !== form.get('sites')
  )
    return 'Client or website details changed. Reload and review before scheduling.';
  const { error } = await admin
    .from('report_schedules')
    .insert({
      agency_id: agency,
      client_id: clientId.data,
      recipient: client.contact_email,
      site_ids: sites.map((s) => s.id),
      approved_by: tenant.user.id,
    });
  if (error) return 'Could not enable delivery. Check for an existing schedule and retry.';
  revalidatePath('/dashboard/reports');
  return 'Scheduled for the first day of next month.';
}
