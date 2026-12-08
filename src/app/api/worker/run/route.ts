import { NextResponse } from 'next/server';
import { getServerEnv } from '@/lib/env';
import { runDueWebsiteChecks } from '@/worker/run-checks';

async function handleWorkerRun(request: Request) {
  const { workerCronSecret } = getServerEnv();
  const vercelCronSecret = process.env.CRON_SECRET || '';
  const authHeader = request.headers.get('authorization');

  const isAuthorized =
    (workerCronSecret && authHeader === `Bearer ${workerCronSecret}`) ||
    (vercelCronSecret && authHeader === `Bearer ${vercelCronSecret}`);

  if (!workerCronSecret && !vercelCronSecret) {
    return NextResponse.json(
      { error: 'WORKER_CRON_SECRET or CRON_SECRET is not configured on the server.' },
      { status: 503 }
    );
  }

  if (!isAuthorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const summary = await runDueWebsiteChecks(25);
  return NextResponse.json({ ok: true, summary });
}

export async function GET(request: Request) {
  return handleWorkerRun(request);
}

export async function POST(request: Request) {
  return handleWorkerRun(request);
}
