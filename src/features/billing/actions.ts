'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { requireTenantContext } from '@/server/tenant';
import {
  getActivePaymentProvider,
  resolveCheckoutMode,
} from '@/server/billing/provider';

const changePlanSchema = z.object({
  planId: z.enum(['free', 'starter', 'agency']),
  currency: z.enum(['INR', 'USD']),
});

export type BillingActionState = {
  error?: string;
  success?: string;
};

export async function changePlanAction(
  _prev: BillingActionState,
  formData: FormData
): Promise<BillingActionState> {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') {
    return { error: 'Only agency owners can manage billing and subscriptions.' };
  }

  const parsed = changePlanSchema.safeParse({
    planId: formData.get('planId'),
    currency: formData.get('currency') || tenant.subscription.currency,
  });

  if (!parsed.success) {
    return { error: 'Invalid plan or currency selection.' };
  }

  const provider = getActivePaymentProvider();
  const mode = resolveCheckoutMode(provider);

  if (mode === 'unconfigured') {
    return {
      error: `Payment provider (${provider}) credentials are not configured for production. Set provider API keys in environment variables.`,
    };
  }

  if (mode === 'live_redirect') {
    return {
      error: `Live ${provider} checkout redirect requires configured price IDs for ${parsed.data.planId} (${parsed.data.currency}).`,
    };
  }

  // Local development simulator ONLY (blocked when NODE_ENV=production)
  const admin = createAdminSupabaseClient();
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  await admin
    .from('subscriptions')
    .update({
      provider: 'local_dev',
      plan: parsed.data.planId,
      currency: parsed.data.currency,
      status: 'active',
      current_period_end: periodEnd,
      cancel_at_period_end: false,
    })
    .eq('agency_id', tenant.agency.id);

  await admin.from('audit_logs').insert({
    agency_id: tenant.agency.id,
    actor_user_id: tenant.user.id,
    action: 'billing.local_dev_simulated_upgrade',
    entity_type: 'subscription',
    entity_id: tenant.subscription.id,
    metadata: parsed.data,
  });

  revalidatePath('/dashboard/billing');
  revalidatePath('/dashboard/websites');
  return {
    success: `Local Dev Simulator: Switched plan to ${parsed.data.planId.toUpperCase()} (${parsed.data.currency}).`,
  };
}

export async function cancelSubscriptionAction() {
  const tenant = await requireTenantContext();
  if (tenant.role !== 'owner') return;

  const admin = createAdminSupabaseClient();
  await admin
    .from('subscriptions')
    .update({ cancel_at_period_end: true })
    .eq('agency_id', tenant.agency.id);

  revalidatePath('/dashboard/billing');
}
