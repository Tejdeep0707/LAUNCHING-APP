import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { checkWebsite } from '@/server/monitoring/checker';
import { deliverNotification } from '@/server/alerts/resend-mailer';

export interface WorkerRunSummary {
  checkedCount: number;
  incidentsOpened: number;
  incidentsResolved: number;
  alertsSent: number;
  errors: string[];
}

type Claim = { site_id: string; claim: string; address: string };
type Admin = ReturnType<typeof createAdminSupabaseClient>;

async function drainMail(admin: Admin, summary: WorkerRunSummary, deadline: number) {
  for (let batch = 0; batch < 10 && Date.now() < deadline; batch++) {
    const { data, error } = await admin.rpc('claim_notifications', { batch_size: 5 });
    if (error || !data) {
      summary.errors.push('Notification queue unavailable');
      break;
    }
    const deliveries = await Promise.allSettled(
      data.map((row: Parameters<typeof deliverNotification>[1]) => deliverNotification(admin, row))
    );
    for (const item of deliveries) {
      if (item.status === 'fulfilled' && item.value) summary.alertsSent++;
      else summary.errors.push('Notification delivery unconfirmed');
    }
    if (data.length < 5) break;
  }
}

async function run(limit: number, target?: string): Promise<WorkerRunSummary> {
  const admin = createAdminSupabaseClient();
  const started = Date.now();
  const summary: WorkerRunSummary = {
    checkedCount: 0, incidentsOpened: 0, incidentsResolved: 0, alertsSent: 0, errors: [],
  };
  if (!target) {
    await admin.from('monitor_health').upsert({
      id: true, started_at: new Date(started).toISOString(),
    }).throwOnError();
  }

  // Claim only the checks that can start immediately. Lost leases are reclaimable.
  let remaining = limit;
  while (remaining > 0 && Date.now() - started < 34_000) {
    const size = Math.min(12, remaining);
    const { data, error } = await admin.rpc('claim_checks', { batch_size: size, target: target ?? null });
    if (error || !data) {
      summary.errors.push('Monitoring queue unavailable');
      break;
    }
    const jobs = data as Claim[];
    remaining -= jobs.length;
    await Promise.all(jobs.map(async job => {
      try {
        const result = await checkWebsite(job.address);
        const { data: event, error } = await admin.rpc('finish_check', {
          p_site: job.site_id, p_token: job.claim, result,
        });
        if (error || !event) throw new Error('Check not committed');
        summary.checkedCount++;
        if (event === 'downtime') summary.incidentsOpened++;
        if (event === 'recovery') summary.incidentsResolved++;
      } catch {
        summary.errors.push('Check could not be committed');
      }
    }));
    if (jobs.length < size) break;
  }

  if (!target) {
    await drainMail(admin, summary, started + 49_000);
    const { data: overdue, error } = await admin.rpc('overdue_checks');
    if (error || overdue == null) summary.errors.push('Backlog unavailable');
    else if (overdue > 0) summary.errors.push('Overdue checks: ' + overdue);
    const finished = new Date().toISOString();
    await admin.from('monitor_health').update({
      finished_at: finished, summary,
      ...(summary.errors.length ? {} : { last_success: finished }),
    }).eq('id', true).eq('started_at', new Date(started).toISOString()).throwOnError();
  }
  return summary;
}

export function runSingleWebsiteCheck(websiteId: string) {
  return run(1, websiteId);
}

export function runDueWebsiteChecks(limit = 240) {
  return run(limit);
}
