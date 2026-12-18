import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getServerEnv, isSupabaseConfigured } from '@/lib/env';
import { recoveryCookie, recoveryLifetime, recoveryProof } from '@/server/recovery';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const { origin } = new URL(getServerEnv().appUrl);
  const code = searchParams.get('code');
  const flowId = searchParams.get('sb_flow_id');
  const next = searchParams.get('next');
  const expired = () => NextResponse.redirect(origin + '/reset-password?expired=1');
  if (code && isSupabaseConfigured()) {
    const db = await createServerSupabaseClient();
    const { data, error } = await db.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    if (!error && data.session) {
      if ('redirectType' in data && data.redirectType === 'recovery') {
        const key = getServerEnv().supabaseServiceRoleKey;
        if (!key) return expired();
        const response = NextResponse.redirect(origin + '/reset-password');
        response.cookies.set(
          recoveryCookie,
          recoveryProof(data.session.access_token, key, Date.now() + 1000 * recoveryLifetime),
          {
            maxAge: recoveryLifetime,
            httpOnly: true,
            secure: origin.startsWith('https:'),
            sameSite: 'lax',
            path: '/',
          },
        );
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
      }
      if (next === '/reset-password') return expired();
      const { data: pending } = await db.rpc('pending_workspace_invites');
      return NextResponse.redirect(
        origin +
          (pending?.length ? '/workspaces' : next === '/onboarding' ? '/onboarding' : '/dashboard'),
      );
    }
  }
  return next === '/reset-password'
    ? expired()
    : NextResponse.redirect(origin + '/login?error=auth_callback_failed');
}
