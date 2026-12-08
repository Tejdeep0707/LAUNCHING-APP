'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';

const clientSchema = z.object({
  name: z.string().min(1, 'Client name is required.').max(120),
  contactName: z.string().max(120).optional(),
  contactEmail: z
    .string()
    .email('Invalid contact email.')
    .optional()
    .or(z.literal('')),
  contactPhone: z.string().max(40).optional(),
  notes: z.string().max(1000).optional(),
});

export type ClientActionState = {
  error?: string;
  success?: string;
};

export async function createClientAction(
  _prev: ClientActionState,
  formData: FormData
): Promise<ClientActionState> {
  const tenant = await requireTenantContext();
  const parsed = clientSchema.safeParse({
    name: formData.get('name'),
    contactName: formData.get('contactName') || undefined,
    contactEmail: formData.get('contactEmail') || '',
    contactPhone: formData.get('contactPhone') || undefined,
    notes: formData.get('notes') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid client details.' };
  }

  const supabase = await createServerSupabaseClient();
  const { data: created, error } = await supabase
    .from('clients')
    .insert({
      agency_id: tenant.agency.id,
      name: parsed.data.name.trim(),
      contact_name: parsed.data.contactName?.trim() || null,
      contact_email: parsed.data.contactEmail?.trim() || null,
      contact_phone: parsed.data.contactPhone?.trim() || null,
      notes: parsed.data.notes?.trim() || null,
    })
    .select('id')
    .single();

  if (error) {
    return { error: error.message };
  }

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'client.created',
    entity_type: 'client',
    entity_id: created.id,
  });

  revalidatePath('/dashboard/clients');
  return { success: 'Client added.' };
}

export async function deleteClientAction(clientId: string) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from('clients')
    .delete()
    .eq('id', clientId)
    .eq('agency_id', tenant.agency.id);

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'client.deleted',
    entity_type: 'client',
    entity_id: clientId,
  });

  revalidatePath('/dashboard/clients');
  revalidatePath('/dashboard/websites');
}

export async function assignWebsiteClientAction(formData: FormData) {
  const tenant = await requireTenantContext();
  const websiteId = String(formData.get('websiteId') || '');
  const clientId = String(formData.get('clientId') || '') || null;

  if (!websiteId) return;

  const supabase = await createServerSupabaseClient();
  await supabase
    .from('websites')
    .update({ client_id: clientId })
    .eq('id', websiteId)
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard/clients');
  revalidatePath('/dashboard/websites');
  revalidatePath(`/dashboard/websites/${websiteId}`);
}
