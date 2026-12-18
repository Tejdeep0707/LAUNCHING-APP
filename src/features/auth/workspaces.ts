'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';

export async function workspaceAction(form: FormData) {
  const parsed = z
    .object({
      operation: z.enum(['switch', 'accept', 'decline', 'revoke', 'remove']),
      item: z.uuid(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect('/workspaces?error=invalid');
  const { operation, item } = parsed.data;
  const manage = operation === 'revoke' || operation === 'remove';
  const tenant = manage ? await requireTenantContext() : null;
  if (tenant && tenant.role !== 'owner') redirect('/workspaces?error=invalid');
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.rpc('workspace_access', {
    workspace: tenant?.agency.id ?? (operation === 'switch' ? item : null),
    operation,
    item: operation === 'switch' ? null : item,
  });
  if (error) redirect('/workspaces?error=unavailable');
  revalidatePath('/', 'layout');
  redirect(manage ? '/dashboard/settings' : operation === 'decline' ? '/workspaces' : '/dashboard');
}
