import { expect, it, vi } from 'vitest';
import { runDueWebsiteChecks } from '../run-checks';
import { checkWebsite } from '@/server/monitoring/checker';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: vi.fn() }));
vi.mock('@/server/monitoring/checker', () => ({ checkWebsite: vi.fn() }));

it('processes 50 due sites with bounded concurrency and isolates persistence failures', async () => {
  let active = 0;
  let peak = 0;
  const jobs = Array.from({ length: 50 }, (_, id) => ({ site_id: id, claim: id, address: 'mock' }));
  const chain = { eq: () => chain, throwOnError: async () => ({}) };
  const admin = {
    from: () => ({ upsert: () => chain, update: () => chain }),
    rpc: async (name: string, args: { batch_size: number; p_site: number }) => {
      if (name === 'claim_checks') return { data: jobs.splice(0, args.batch_size) };
      if (name === 'claim_notifications') return { data: [] };
      if (name === 'overdue_checks') return { data: 0 };
      return args.p_site === 7 ? { error: true } : { data: 'none' };
    },
  };
  vi.mocked(createAdminSupabaseClient).mockReturnValue(admin as unknown as ReturnType<typeof createAdminSupabaseClient>);
  vi.mocked(checkWebsite).mockImplementation(async () => {
    peak = Math.max(peak, ++active);
    await Promise.resolve();
    active--;
    return { status: 'up', statusCode: 200, responseTimeMs: 30, sslExpiresAt: null, sslIssuer: null, errorMessage: null };
  });
  const summary = await runDueWebsiteChecks();
  expect(peak).toBe(12);
  expect(checkWebsite).toHaveBeenCalledTimes(50);
  expect(summary.checkedCount).toBe(49);
  expect(summary.errors).toHaveLength(1);
});
