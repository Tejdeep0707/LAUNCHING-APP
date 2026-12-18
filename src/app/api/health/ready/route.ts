import { denyUnauthorized, json, staleJobs } from '@/server/operations/jobs';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getServerEnv, isSupabaseConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const denied = denyUnauthorized(request, 'health');
  if (denied) return denied;
  try {
    const env = getServerEnv();
    if (
      !isSupabaseConfigured() ||
      !env.supabaseServiceRoleKey ||
      !env.resendApiKey.trim() ||
      !env.resendFromEmail.includes('@') ||
      env.resendFromEmail.includes('.local') ||
      !env.appUrl.startsWith('https://')
    )
      return json({ ok: false, reason: 'configuration' }, 503);
    const { data, error } = await createAdminSupabaseClient()
      .from('worker_heartbeats')
      .select('job,last_success')
      .abortSignal(AbortSignal.timeout(3000));
    if (error || !data) return json({ ok: false, reason: 'database' }, 503);
    const stale = staleJobs(data, Date.now());
    return stale.length ? json({ ok: false, stale }, 503) : json({ ok: true });
  } catch {
    return json({ ok: false, reason: 'database' }, 503);
  }
}
