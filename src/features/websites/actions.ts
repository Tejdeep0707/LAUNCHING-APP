'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { canAddWebsite, getPlanDefinition, isIntervalAllowed } from '@/lib/plans';
import {
  normalizeAndValidateUrl,
  resolveAndValidateTarget,
  SsrfValidationError,
} from '@/lib/ssrf';
import { requireTenantContext } from '@/server/tenant';
import { runSingleWebsiteCheck } from '@/worker/run-checks';

const createWebsiteSchema = z.object({
  name: z.string().min(2, 'Website name must be at least 2 characters.').max(120),
  url: z.string().min(3, 'Website URL is required.').max(500),
  checkIntervalMinutes: z.coerce.number().int().refine((v) => [1, 5, 10, 15, 30, 60].includes(v), {
    message: 'Invalid check interval.',
  }),
  failureThreshold: z.coerce.number().int().min(1).max(10).default(2),
});

export type WebsiteActionState = {
  error?: string;
};

export async function createWebsiteAction(
  _prevState: WebsiteActionState,
  formData: FormData
): Promise<WebsiteActionState> {
  const tenant = await requireTenantContext();
  const parsed = createWebsiteSchema.safeParse({
    name: formData.get('name'),
    url: formData.get('url'),
    checkIntervalMinutes: formData.get('checkIntervalMinutes') ?? 15,
    failureThreshold: formData.get('failureThreshold') ?? 2,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid website input.' };
  }

  const supabase = await createServerSupabaseClient();
  const { count } = await supabase
    .from('websites')
    .select('id', { count: 'exact', head: true })
    .eq('agency_id', tenant.agency.id);

  if (!canAddWebsite(tenant.planId, count ?? 0)) {
    const plan = getPlanDefinition(tenant.planId);
    return {
      error: `Your ${plan.name} plan allows up to ${plan.maxWebsites} websites. Upgrade to add more.`,
    };
  }

  if (!isIntervalAllowed(tenant.planId, parsed.data.checkIntervalMinutes)) {
    const plan = getPlanDefinition(tenant.planId);
    return {
      error: `Your ${plan.name} plan requires a check interval of at least ${plan.minCheckIntervalMinutes} minutes.`,
    };
  }

  let normalizedUrl: string;
  try {
    const normalized = normalizeAndValidateUrl(parsed.data.url);
    await resolveAndValidateTarget(normalized.normalizedUrl);
    normalizedUrl = normalized.normalizedUrl;
  } catch (err) {
    if (err instanceof SsrfValidationError) {
      return { error: err.message };
    }
    return { error: 'Could not validate website URL.' };
  }

  const { data: created, error } = await supabase
    .from('websites')
    .insert({
      agency_id: tenant.agency.id,
      name: parsed.data.name.trim(),
      url: parsed.data.url.trim(),
      normalized_url: normalizedUrl,
      status: 'pending',
      check_interval_minutes: parsed.data.checkIntervalMinutes,
      failure_threshold: parsed.data.failureThreshold,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      return { error: 'This website URL is already monitored in your workspace.' };
    }
    return { error: error.message };
  }

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'website.created',
    entity_type: 'website',
    entity_id: created.id,
    metadata: { normalizedUrl },
  });

  // Run an initial check immediately so the user sees live status right away
  await runSingleWebsiteCheck(created.id).catch(() => null);

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/websites');
  redirect(`/dashboard/websites/${created.id}`);
}

export async function togglePauseWebsiteAction(websiteId: string, shouldPause: boolean) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from('websites')
    .update({
      is_paused: shouldPause,
      status: shouldPause ? 'paused' : 'pending',
    })
    .eq('id', websiteId)
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/websites');
  revalidatePath(`/dashboard/websites/${websiteId}`);
}

export async function triggerCheckNowAction(websiteId: string) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const { data: site } = await supabase
    .from('websites')
    .select('id')
    .eq('id', websiteId)
    .eq('agency_id', tenant.agency.id)
    .maybeSingle();

  if (!site) return;

  await runSingleWebsiteCheck(site.id);
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/websites');
  revalidatePath(`/dashboard/websites/${websiteId}`);
}

export async function deleteWebsiteAction(websiteId: string) {
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  await supabase
    .from('websites')
    .delete()
    .eq('id', websiteId)
    .eq('agency_id', tenant.agency.id);

  await supabase.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'website.deleted',
    entity_type: 'website',
    entity_id: websiteId,
  });

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/websites');
  redirect('/dashboard/websites');
}
