'use server';

import { revalidatePath } from 'next/cache';
import { encodeLogo } from '@/server/reports/logo';
import { getServerEnv } from '@/lib/env';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';

const settingsSchema = z.object({
  name: z.string().min(2, 'Agency name must be at least 2 characters.').max(120),
  timezone: z.string().min(2).max(80),
  notificationEmail: z.string().email('Enter a valid notification email.'),
  alertOnDown: z.boolean(),
  alertOnRecovery: z.boolean(),
  alertOnSsl: z.boolean(),
  alertOnSslDays: z.coerce.number().int().min(1).max(90),
});

export type SettingsActionState = {
  error?: string;
  success?: string;
};

export async function updateAgencySettingsAction(
  _prev: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  const tenant = await requireTenantContext();
  if (formData.get('workspace') !== tenant.agency.id)
    return { error: 'Workspace changed. Reload before making changes.' };
  if (tenant.role !== 'owner') {
    return { error: 'Only agency owners can update workspace settings.' };
  }

  const parsed = settingsSchema.safeParse({
    name: formData.get('name'),
    timezone: formData.get('timezone') || 'Asia/Kolkata',
    notificationEmail: formData.get('notificationEmail'),
    alertOnDown: formData.get('alertOnDown') === 'on',
    alertOnRecovery: formData.get('alertOnRecovery') === 'on',
    alertOnSsl: formData.get('alertOnSsl') === 'on',
    alertOnSslDays: formData.get('alertOnSslDays') || 14,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid settings input.' };
  }

  let logo: string | null | undefined;
  if (formData.get('removeLogo') === 'on') logo = null;
  const file = formData.get('logo');
  if (file instanceof File && file.size > 0) {
    if (tenant.planId !== 'agency') return { error: 'Custom logos require the Agency plan.' };
    try {
      logo = await encodeLogo(file);
    } catch {
      return { error: 'Use a PNG or JPEG up to 512 KB and 4 megapixels.' };
    }
  }
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('agencies')
    .update({
      name: parsed.data.name.trim(),
      ...(logo !== undefined ? { logo_url: logo } : {}),
      timezone: parsed.data.timezone,
      notification_email: parsed.data.notificationEmail.trim(),
      alert_on_down: parsed.data.alertOnDown,
      alert_on_recovery: parsed.data.alertOnRecovery,
      alert_on_ssl: parsed.data.alertOnSsl,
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
  formData: FormData,
): Promise<SettingsActionState> {
  const tenant = await requireTenantContext();
  if (formData.get('workspace') !== tenant.agency.id)
    return { error: 'Workspace changed. Reload before making changes.' };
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

  if (parsed.data.role === 'owner' && formData.get('confirmOwner') !== 'on') {
    return { error: 'Confirm that this person should have full owner permissions.' };
  }
  const db = await createServerSupabaseClient();
  const address = parsed.data.email.trim().toLowerCase();
  const { data: id, error } = await db.rpc('invite_teammate', {
    workspace: tenant.agency.id,
    address,
    requested_role: parsed.data.role,
  });
  if (error || !id) {
    const reason = error?.message;
    if (reason === 'Team limit reached')
      return { error: 'Your team has no available seats. Pending invitations reserve seats.' };
    if (reason === 'Already a member' || error?.code === '23505')
      return { error: 'This address is already a member or has a pending invitation.' };
    return { error: 'Could not create the invitation. Check your permissions and try again.' };
  }
  revalidatePath('/dashboard/settings');
  const { appUrl, resendApiKey, resendFromEmail } = getServerEnv();
  if (resendApiKey && appUrl.startsWith('https://')) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(7000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + resendApiKey,
          'Idempotency-Key': 'invitation/' + id,
        },
        body: JSON.stringify({
          from: resendFromEmail,
          to: [address],
          subject: 'SiteCare workspace invitation',
          text:
            'You have been invited to a SiteCare workspace as ' +
            parsed.data.role +
            '. Sign in with this address to review the invitation within seven days. ' +
            new URL('/workspaces', appUrl).href,
        }),
      });
      if (response.ok && (await response.json()).id)
        return { success: 'Invitation created and accepted by the email provider.' };
    } catch {
      /* Remains available in the verified account inbox. */
    }
  }
  return {
    success:
      'Invitation saved. Email delivery is unconfirmed. Ask your teammate to sign in and open Workspaces within seven days.',
  };
}
