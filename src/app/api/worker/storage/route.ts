import { scheduled } from '@/server/operations/jobs';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
export const maxDuration = 60;
export async function POST(request: Request) {
  return scheduled(request, 'storage', async () => {
    const { data, error } = await createAdminSupabaseClient()
      .rpc('compact_checks', { batch_limit: 10000 })
      .abortSignal(AbortSignal.timeout(45000));
    if (error || !data) return { ok: false };
    return { ...data, ok: true };
  });
}
export const GET = POST;
