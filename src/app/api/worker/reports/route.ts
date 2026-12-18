import { scheduled } from '@/server/operations/jobs';
import { deliverNext } from '@/server/reports/delivery';
export const maxDuration = 60;
export async function POST(request: Request) {
  return scheduled(request, 'reports', async () => {
    const start = Date.now();
    const results: string[] = [];
    while (results.length < 5 && Date.now() - start < 30000) {
      const state = await deliverNext();
      if (state === 'empty') break;
      results.push(state);
    }
    return { ok: results.every((result) => result === 'sent'), results };
  });
}
export const GET = POST;
