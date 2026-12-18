import { it, expect, vi, afterEach } from 'vitest';
import { scheduled, staleJobs } from '../jobs';
import { GET } from '@/app/api/health/ready/route';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({
    from: () => ({
      upsert: () => ({ abortSignal: query }),
      select: () => ({ abortSignal: query }),
    }),
  }),
}));
vi.mock('@/lib/env', () => ({
  isSupabaseConfigured: () => true,
  getServerEnv: () => ({
    supabaseServiceRoleKey: 'fixture',
    resendApiKey: 'fixture',
    resendFromEmail: 'mail@example.org',
    appUrl: 'https://example.org',
  }),
}));
const request = () =>
  new Request('https://example.org', { headers: { Authorization: 'Bearer fixture' } });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  query.mockReset();
});
it('rejects missing configuration and invalid credentials before work', async () => {
  const execute = vi.fn();
  vi.stubEnv('CRON_SECRET', '');
  expect((await scheduled(request(), 'run', execute)).status).toBe(503);
  vi.stubEnv('CRON_SECRET', 'other');
  vi.stubEnv('HEALTH_CHECK_SECRET', 'read');
  expect((await scheduled(request(), 'run', execute)).status).toBe(401);
  expect((await GET(request())).status).toBe(401);
  expect(execute).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});
it('records only successful jobs and detects missing confirmations', async () => {
  vi.stubEnv('CRON_SECRET', 'fixture');
  vi.spyOn(console, 'info').mockImplementation(() => {});
  const run = (ok: boolean) => scheduled(request(), 'storage', async () => ({ ok }));
  expect((await run(false)).status).toBe(503);
  expect(query).not.toHaveBeenCalled();
  query.mockResolvedValueOnce({ error: true }).mockResolvedValueOnce({ error: null });
  expect((await run(true)).status).toBe(503);
  expect((await run(true)).status).toBe(200);
});
it('does not expose provider diagnostics', async () => {
  vi.stubEnv('HEALTH_CHECK_SECRET', 'fixture');
  vi.stubEnv('CRON_SECRET', 'other');
  query.mockRejectedValueOnce(new Error('private data'));
  const result = await GET(request());
  expect(result.status).toBe(503);
  expect(await result.json()).toEqual({ ok: false, reason: 'database' });
});
it('detects missing, invalid and stale heartbeats', () => {
  const now = Date.now();
  const row = (job: string, minutes: number) => ({
    job,
    last_success: new Date(now - minutes * 60000).toISOString(),
  });
  expect(staleJobs([row('run', 3), row('reports', 15), row('storage', 15)], now)).toEqual([]);
  expect(staleJobs([row('run', 4), row('reports', 16)], now)).toEqual([
    'run',
    'reports',
    'storage',
  ]);
  expect(
    staleJobs([row('run', -5), { job: 'reports', last_success: 'bad' }, row('storage', 1)], now),
  ).toEqual(['run', 'reports']);
});
it('reports readiness only with all schedules current', async () => {
  vi.stubEnv('HEALTH_CHECK_SECRET', 'fixture');
  vi.stubEnv('CRON_SECRET', 'other');
  query
    .mockResolvedValueOnce({ data: [] })
    .mockResolvedValueOnce({
      data: ['run', 'reports', 'storage'].map((job) => ({
        job,
        last_success: new Date().toISOString(),
      })),
    });
  expect((await GET(request())).status).toBe(503);
  const ready = await GET(request());
  expect(ready.status).toBe(200);
  expect(ready.headers.get('Cache-Control')).toContain('no-store');
});
it('isolates readiness from worker execution and rejects reused secrets', async () => {
  const execute = vi.fn();
  vi.stubEnv('CRON_SECRET', 'fixture');
  vi.stubEnv('HEALTH_CHECK_SECRET', '');
  expect((await GET(request())).status).toBe(503);
  vi.stubEnv('HEALTH_CHECK_SECRET', 'read');
  expect((await GET(request())).status).toBe(401);
  vi.stubEnv('HEALTH_CHECK_SECRET', 'fixture');
  expect((await GET(request())).status).toBe(503);
  expect((await scheduled(request(), 'run', execute)).status).toBe(503);
  vi.stubEnv('CRON_SECRET', 'worker');
  expect((await scheduled(request(), 'run', execute)).status).toBe(401);
  expect(execute).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
});
