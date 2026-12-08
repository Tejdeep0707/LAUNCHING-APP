'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getPublicEnv, isSupabaseConfigured } from '@/lib/env';
import { slugify } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

const signupSchema = z.object({
  fullName: z.string().min(2, 'Full name is required.').max(100),
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

const forgotSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

const onboardingSchema = z.object({
  agencyName: z.string().min(2, 'Agency name must be at least 2 characters.').max(120),
  timezone: z.string().min(2).max(80).default('Asia/Kolkata'),
  currency: z.enum(['INR', 'USD']).default('INR'),
  notificationEmail: z.string().email('Enter a valid alert email.'),
});

export type ActionState = {
  error?: string;
  success?: string;
};

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured. Copy .env.example to .env.local first.' };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid credentials.' };
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: error.message };
  }

  redirect('/dashboard');
}

export async function signupAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured. Copy .env.example to .env.local first.' };
  }

  const parsed = signupSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid signup details.' };
  }

  const { appUrl } = getPublicEnv();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback?next=/onboarding`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }

  if (data.session) {
    redirect('/onboarding');
  }

  return {
    success: 'Account created! Check your email inbox to confirm your address before signing in.',
  };
}

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const parsed = forgotSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Enter a valid email.' };
  }

  const { appUrl } = getPublicEnv();
  const supabase = await createServerSupabaseClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl}/auth/callback?next=/dashboard`,
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success: 'If an account exists for that email, a password reset link has been sent.',
  };
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  redirect('/login');
}

export async function completeOnboardingAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { error: 'Supabase is not configured.' };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect('/login');
  }

  const parsed = onboardingSchema.safeParse({
    agencyName: formData.get('agencyName'),
    timezone: formData.get('timezone') || 'Asia/Kolkata',
    currency: formData.get('currency') || 'INR',
    notificationEmail: formData.get('notificationEmail') || user.email,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid workspace details.' };
  }

  const admin = createAdminSupabaseClient();
  const baseSlug = slugify(parsed.data.agencyName);
  const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: agency, error: agencyError } = await admin
    .from('agencies')
    .insert({
      name: parsed.data.agencyName.trim(),
      slug: uniqueSlug,
      timezone: parsed.data.timezone,
      notification_email: parsed.data.notificationEmail,
    })
    .select('id')
    .single();

  if (agencyError || !agency) {
    return { error: agencyError?.message || 'Could not create agency workspace.' };
  }

  await admin.from('agency_members').insert({
    agency_id: agency.id,
    user_id: user.id,
    role: 'owner',
  });

  await admin.from('profiles').upsert({
    id: user.id,
    email: user.email,
    full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
    default_agency_id: agency.id,
  });

  await admin.from('subscriptions').insert({
    agency_id: agency.id,
    provider: 'local_dev',
    plan: 'free',
    status: 'active',
    currency: parsed.data.currency,
  });

  await admin.from('audit_logs').insert({
    agency_id: agency.id,
    actor_user_id: user.id,
    action: 'agency.created',
    entity_type: 'agency',
    entity_id: agency.id,
    metadata: { currency: parsed.data.currency },
  });

  redirect('/dashboard');
}
