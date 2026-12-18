'use server';

import { cookies } from 'next/headers';
import { recoveryCookie, recoverySession } from '@/server/recovery';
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
  formData: FormData,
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

  const { data: pending } = await supabase.rpc('pending_workspace_invites');
  redirect(pending?.length ? '/workspaces' : '/dashboard');
}

export async function signupAction(
  _prevState: ActionState,
  formData: FormData,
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
    const { data: pending } = await supabase.rpc('pending_workspace_invites');
    redirect(pending?.length ? '/workspaces' : '/onboarding');
  }

  return {
    success: 'Account created! Check your email inbox to confirm your address before signing in.',
  };
}

export async function forgotPasswordAction(
  _prevState: ActionState,
  formData: FormData,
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
    redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
  });

  if (error && error.status !== 400 && error.status !== 422) {
    return { error: 'Could not request a reset. Please wait a few minutes and retry.' };
  }

  return {
    success: 'If the account exists, check its inbox. Open the latest link in this browser.',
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
  formData: FormData,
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

  const { data, error } = await admin.rpc('create_sitecare_workspace', {
    p_user: user.id,
    p_email: user.email,
    p_name: parsed.data.agencyName.trim(),
    p_slug: uniqueSlug,
    p_timezone: parsed.data.timezone,
    p_notify: parsed.data.notificationEmail,
    p_currency: parsed.data.currency,
    p_full_name: user.user_metadata?.full_name ?? null,
  });
  if (error || !data) {
    return { error: 'Workspace setup could not finish. Please retry or contact support.' };
  }
  redirect('/dashboard');
}

export async function updatePasswordAction(
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const password = z.string().min(12).max(128).safeParse(form.get('password'));
  if (!password.success) return { error: 'Use 12 to 128 characters.' };
  if (password.data !== form.get('confirm')) return { error: 'Passwords do not match.' };
  const db = await recoverySession();
  if (!db) return { error: 'Your reset session expired. Request a new link.' };
  const { error } = await db.auth.updateUser({ password: password.data });
  if (error)
    return {
      error: 'Password could not be changed. Try a different password or request another link.',
    };
  (await cookies()).delete(recoveryCookie);
  const result = await db.auth.signOut({ scope: 'global' });
  if (result.error) await db.auth.signOut({ scope: 'local' });
  redirect('/login?reset=done');
}

export async function signOutOthers() {
  const db = await createServerSupabaseClient();
  const { error } = await db.auth.signOut({ scope: 'others' });
  redirect('/dashboard/settings?sessions=' + (error ? 'failed' : 'closed'));
}
