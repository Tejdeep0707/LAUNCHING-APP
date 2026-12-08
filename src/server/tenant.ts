import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/env';
import type { Agency, AgencyRole, PlanId, Subscription } from '@/types/database';

export interface TenantContext {
  user: {
    id: string;
    email: string;
  };
  agency: Agency;
  role: AgencyRole;
  subscription: Subscription;
  planId: PlanId;
}

/**
 * Resolves the authenticated user and their server-verified agency workspace.
 * Never trusts client-supplied tenant IDs or roles.
 */
export async function requireTenantContext(): Promise<TenantContext> {
  if (!isSupabaseConfigured()) {
    redirect('/login?error=supabase_not_configured');
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('default_agency_id')
    .eq('id', user.id)
    .maybeSingle();

  let agencyId = profile?.default_agency_id ?? null;

  if (!agencyId) {
    const { data: firstMembership } = await supabase
      .from('agency_members')
      .select('agency_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    agencyId = firstMembership?.agency_id ?? null;
  }

  if (!agencyId) {
    redirect('/onboarding');
  }

  const [{ data: membership }, { data: agency }, { data: subscription }] = await Promise.all([
    supabase
      .from('agency_members')
      .select('role')
      .eq('agency_id', agencyId)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('agencies').select('*').eq('id', agencyId).maybeSingle(),
    supabase.from('subscriptions').select('*').eq('agency_id', agencyId).maybeSingle(),
  ]);

  if (!membership || !agency) {
    redirect('/onboarding');
  }

  const fallbackSubscription: Subscription = subscription ?? {
    id: 'default-free',
    agency_id: agency.id,
    provider: 'local_dev',
    provider_customer_id: null,
    provider_subscription_id: null,
    plan: 'free',
    status: 'active',
    currency: 'USD',
    current_period_end: null,
    cancel_at_period_end: false,
    created_at: agency.created_at,
    updated_at: agency.updated_at,
  };

  return {
    user: {
      id: user.id,
      email: user.email,
    },
    agency: agency as Agency,
    role: membership.role as AgencyRole,
    subscription: fallbackSubscription,
    planId: fallbackSubscription.status === 'canceled' ? 'free' : (fallbackSubscription.plan as PlanId),
  };
}
