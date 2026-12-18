import { scheduled } from '@/server/operations/jobs';
import { runDueWebsiteChecks } from '@/worker/run-checks';
export const maxDuration = 60;
export async function POST(request: Request) {
  return scheduled(request, 'run', async () => {
    const summary = await runDueWebsiteChecks();
    return { ok: summary.errors.length === 0, summary };
  });
}
export const GET = POST;
