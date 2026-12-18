import { timingSafeEqual, createHash } from 'node:crypto';
import { getServerEnv } from '@/lib/env';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

const limits = { run: 3, reports: 15, storage: 15 };
type Job = keyof typeof limits;
const digest = (s: string) => createHash('sha256').update(s).digest();

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export function denyUnauthorized(request: Request, scope: 'worker' | 'health') {
  const workerKeys = [getServerEnv().workerCronSecret, process.env.CRON_SECRET].filter(
    (s): s is string => !!s?.trim(),
  );
  const health = process.env.HEALTH_CHECK_SECRET?.trim();
  // Reject accidental reuse in both directions.
  if (health && workerKeys.some((key) => key.trim() === health)) return json({ ok: false }, 503);
  const keys = scope === 'worker' ? workerKeys : health ? [health] : [];
  if (!keys.length) return json({ ok: false }, 503);
  const supplied = digest(request.headers.get('authorization') ?? '');
  if (!keys.some((key) => timingSafeEqual(supplied, digest('Bearer ' + key))))
    return json({ ok: false }, 401);
}

export async function scheduled(
  request: Request,
  job: Job,
  execute: () => Promise<{ ok: boolean }>,
) {
  const denied = denyUnauthorized(request, 'worker');
  if (denied) return denied;
  const start = Date.now();
  let outcome = 'execution_error';
  try {
    const result = await execute();
    if (!result.ok) {
      outcome = 'incomplete';
      return json(result, 503);
    }
    outcome = 'heartbeat_error';
    const { error } = await createAdminSupabaseClient()
      .from('worker_heartbeats')
      .upsert({ job, last_success: new Date().toISOString() })
      .abortSignal(AbortSignal.timeout(2500));
    if (error) return json({ ok: false }, 503);
    outcome = 'success';
    return json(result);
  } catch {
    return json({ ok: false }, 503);
  } finally {
    console.info(
      JSON.stringify({ event: 'scheduled_job', job, outcome, durationMs: Date.now() - start }),
    );
  }
}

export function staleJobs(rows: { job: string; last_success: string }[], now: number) {
  return (Object.keys(limits) as Job[]).filter((job) => {
    const age = now - Date.parse(rows.find((r) => r.job === job)?.last_success ?? '');
    return !Number.isFinite(age) || age < -60000 || age > limits[job] * 60000;
  });
}
