'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';

const settingsSchema = z.object({
  name: z.string().min(2, 'Agency name must be at least 2 characters.').max(120),
  logoUrl: z.string().url('Enter a valid image URL.').optional().or(z.literal('')),
  timezone: z.string().min(2).max(80),
  notificationEmail: z.string().email('Enter a valid notification email.'),
  alertOnDown: z.boolean(),
  alertOnRecovery: z.boolean(),
  alertOnSslDays: z.coerce.number().int().min(1).max(90),
});

export type SettingsActionState = {
  error?: string;
  success?: string;
};

export async function updateAgencySettingsAction(
  _prev: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') {
    return { error: 'Only agency owners can update workspace settings.' };
  }

  const parsed = settingsSchema.safeParse({
    name: formData.get('name'),
    logoUrl: formData.get('logoUrl') || '',
    timezone: formData.get('timezone') || 'Asia/Kolkata',
    notificationEmail: formData.get('notificationEmail'),
    alertOnDown: formData.get('alertOnDown') === 'on',
    alertOnRecovery: formData.get('alertOnRecovery') === 'on',
    alertOnSslDays: formData.get('alertOnSslDays') || 14,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid settings input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('agencies')
    .update({
      name: parsed.data.name.trim(),
      logo_url: parsed.data.logoUrl?.trim() || null,
      timezone: parsed.data.timezone,
      notification_email: parsed.data.notificationEmail.trim(),
      alert_on_down: parsed.data.alertOnDown,
      alert_on_recovery: parsed.data.alertOnRecovery,
      alert_on_ssl_days: parsed.data.alertOnSslDays,
    })
    .eq('id', tenant.agency.id);

  if (error) {
    return { error: error.message };
  }

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'agency.settings_updated',
    entity_type: 'agency',
    entity_id: tenant.agency.id,
  });

  revalidatePath('/dashboard/settings');
  revalidatePath('/dashboard');
  return { success: 'Workspace settings saved.' };
}

const addMemberSchema = z.object({
  email: z.string().email('Enter a valid member email.'),
  role: z.enum(['member', 'owner']).default('member'),
});

export async function addTeamMemberAction(
  _prev: SettingsActionState,
  formData: FormData
): Promise<SettingsActionState> {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') {
    return { error: 'Only agency owners can add team members.' };
  }

  const parsed = addMemberSchema.safeParse({
    email: formData.get('email'),
    role: formData.get('role') || 'member',
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid email.' };
  }

  const { createAdminSupabaseClient } = await import('@/lib/supabase/admin');
  const { getPlanDefinition } = await import('@/lib/plans');
  const admin = createAdminSupabaseClient();
  const plan = getPlanDefinition(tenant.planId);

  const { count } = await admin
    .from('agency_members')
    .select('id', { count: 'exact', head: true })
    .eq('agency_id', tenant.agency.id);

  if ((count ?? 0) >= plan.maxTeamMembers) {
    return {
      error: `Your ${plan.name} plan allows up to ${plan.maxTeamMembers} team member(s). Upgrade to add more.`,
    };
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('id, email')
    .ilike('email', parsed.data.email.trim())
    .maybeSingle();

  if (!profile) {
    return {
      error: 'No SiteCare user found with that email. Ask them to sign up first, then add them here.',
    };
  }

  const { error } = await admin.from('agency_members').insert({
    agency_id: tenant.agency.id,
    user_id: profile.id,
    role: parsed.data.role,
  });

  if (error) {
    if (error.code === '23505') {
      return { error: 'That user is already a member of this workspace.' };
    }
    return { error: error.message };
  }

  await admin.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'member.added',
    entity_type: 'agency_member',
    entity_id: profile.id,
    metadata: { email: profile.email, role: parsed.data.role },
  });

  revalidatePath('/dashboard/settings');
  return { success: `Added ${profile.email} to ${tenant.agency.name}.` };
}

export async function removeTeamMemberAction(memberId: string) {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') return;

  const supabase = await createServerSupabaseClient();
  await supabase
    .from('agency_members')
    .delete()
    .eq('id', memberId)
    .eq('agency_id', tenant.agency.id)
    .neq('user_id', tenant.user.id);

  revalidatePath('/dashboard/settings');
}
