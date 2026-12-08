import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { checkWebsite } from '@/server/monitoring/checker';
import {
  evaluateCheckOutcome,
  getSslDaysRemaining,
  shouldAlertSslExpiry,
} from '@/server/monitoring/incident-engine';
import { enqueueAndSendAlert } from '@/server/alerts/resend-mailer';
import type { Agency, Website } from '@/types/database';

export interface WorkerRunSummary {
  checkedCount: number;
  incidentsOpened: number;
  incidentsResolved: number;
  alertsSent: number;
  errors: string[];
}

async function processWebsite(website: Website, agency: Agency): Promise<{
  incidentOpened: boolean;
  incidentResolved: boolean;
  alertSent: boolean;
}> {
  const admin = createAdminSupabaseClient();
  const result = await checkWebsite(website.normalized_url);
  const nowIso = new Date().toISOString();

  await admin.from('monitoring_checks').insert({
    agency_id: website.agency_id,
    website_id: website.id,
    status: result.status,
    status_code: result.statusCode,
    response_time_ms: result.responseTimeMs,
    ssl_expires_at: result.sslExpiresAt,
    error_message: result.errorMessage,
    checked_at: nowIso,
  });

  const evaluation = evaluateCheckOutcome({
    previousStatus: website.status,
    consecutiveFailures: website.consecutive_failures,
    failureThreshold: website.failure_threshold,
    checkSucceeded: result.status === 'up',
  });

  await admin
    .from('websites')
    .update({
      status: evaluation.nextStatus,
      consecutive_failures: evaluation.nextConsecutiveFailures,
      last_checked_at: nowIso,
      last_status_code: result.statusCode,
      last_response_time_ms: result.responseTimeMs,
      ssl_expires_at: result.sslExpiresAt ?? website.ssl_expires_at,
      ssl_issuer: result.sslIssuer ?? website.ssl_issuer,
    })
    .eq('id', website.id);

  let incidentOpened = false;
  let incidentResolved = false;
  let alertSent = false;

  const recipientEmail = agency.notification_email;

  if (evaluation.shouldOpenIncident) {
    const { data: openIncident } = await admin
      .from('incidents')
      .insert({
        agency_id: website.agency_id,
        website_id: website.id,
        status: 'open',
        started_at: nowIso,
        cause: result.errorMessage ?? 'Website check failed',
      })
      .select('id')
      .maybeSingle();

    if (openIncident) {
      incidentOpened = true;
      if (agency.alert_on_down && recipientEmail) {
        const res = await enqueueAndSendAlert({
          agencyId: agency.id,
          websiteId: website.id,
          incidentId: openIncident.id,
          type: 'downtime',
          recipientEmail,
          dedupeKey: `downtime:${openIncident.id}`,
          subject: `[DOWN] ${website.name} is unreachable`,
          html: `<p><strong>${website.name}</strong> (${website.normalized_url}) failed ${website.failure_threshold} consecutive checks.</p><p>Cause: ${result.errorMessage ?? 'Unknown error'}</p>`,
        });
        if (res.delivered) alertSent = true;
      }
    }
  }

  if (evaluation.shouldResolveIncident) {
    const { data: openIncident } = await admin
      .from('incidents')
      .select('id, started_at')
      .eq('website_id', website.id)
      .eq('status', 'open')
      .maybeSingle();

    if (openIncident) {
      const durationSeconds = Math.max(
        0,
        Math.floor((Date.now() - new Date(openIncident.started_at).getTime()) / 1000)
      );
      await admin
        .from('incidents')
        .update({
          status: 'resolved',
          resolved_at: nowIso,
          duration_seconds: durationSeconds,
        })
        .eq('id', openIncident.id);

      incidentResolved = true;

      if (agency.alert_on_recovery && recipientEmail) {
        const res = await enqueueAndSendAlert({
          agencyId: agency.id,
          websiteId: website.id,
          incidentId: openIncident.id,
          type: 'recovery',
          recipientEmail,
          dedupeKey: `recovery:${openIncident.id}`,
          subject: `[RECOVERED] ${website.name} is back online`,
          html: `<p><strong>${website.name}</strong> (${website.normalized_url}) is back online.</p><p>Total downtime: ${durationSeconds} seconds.</p>`,
        });
        if (res.delivered) alertSent = true;
      }
    }
  }

  const sslExpiresAt = result.sslExpiresAt ?? website.ssl_expires_at;
  if (
    recipientEmail &&
    shouldAlertSslExpiry(sslExpiresAt, agency.alert_on_ssl_days)
  ) {
    const daysLeft = getSslDaysRemaining(sslExpiresAt);
    const expiryDateKey = sslExpiresAt ? sslExpiresAt.slice(0, 10) : 'unknown';
    const res = await enqueueAndSendAlert({
      agencyId: agency.id,
      websiteId: website.id,
      type: 'ssl_expiry',
      recipientEmail,
      dedupeKey: `ssl:${website.id}:${expiryDateKey}`,
      subject: `[SSL WARNING] ${website.name} certificate expires in ${daysLeft} days`,
      html: `<p>The SSL certificate for <strong>${website.name}</strong> (${website.normalized_url}) expires in <strong>${daysLeft}</strong> days (${expiryDateKey}).</p>`,
    });
    if (res.delivered) alertSent = true;
  }

  return { incidentOpened, incidentResolved, alertSent };
}

export async function runSingleWebsiteCheck(websiteId: string): Promise<WorkerRunSummary> {
  const admin = createAdminSupabaseClient();
  const { data: website, error } = await admin
    .from('websites')
    .select('*')
    .eq('id', websiteId)
    .single();

  if (error || !website) {
    return {
      checkedCount: 0,
      incidentsOpened: 0,
      incidentsResolved: 0,
      alertsSent: 0,
      errors: [error?.message || 'Website not found'],
    };
  }

  const { data: agency } = await admin
    .from('agencies')
    .select('*')
    .eq('id', website.agency_id)
    .single();

  if (!agency) {
    return {
      checkedCount: 0,
      incidentsOpened: 0,
      incidentsResolved: 0,
      alertsSent: 0,
      errors: ['Agency not found'],
    };
  }

  const outcome = await processWebsite(website as Website, agency as Agency);
  return {
    checkedCount: 1,
    incidentsOpened: outcome.incidentOpened ? 1 : 0,
    incidentsResolved: outcome.incidentResolved ? 1 : 0,
    alertsSent: outcome.alertSent ? 1 : 0,
    errors: [],
  };
}

export async function runDueWebsiteChecks(limit = 25): Promise<WorkerRunSummary> {
  const admin = createAdminSupabaseClient();
  const summary: WorkerRunSummary = {
    checkedCount: 0,
    incidentsOpened: 0,
    incidentsResolved: 0,
    alertsSent: 0,
    errors: [],
  };

  const { data: websites, error } = await admin
    .from('websites')
    .select('*')
    .eq('is_paused', false)
    .order('last_checked_at', { ascending: true, nullsFirst: true })
    .limit(limit * 2);

  if (error || !websites) {
    summary.errors.push(error?.message || 'Failed to load websites');
    return summary;
  }

  const now = Date.now();
  const due = (websites as Website[])
    .filter((site) => {
      if (!site.last_checked_at) return true;
      const elapsedMs = now - new Date(site.last_checked_at).getTime();
      return elapsedMs >= site.check_interval_minutes * 60_000;
    })
    .slice(0, limit);

  if (due.length === 0) return summary;

  const agencyIds = [...new Set(due.map((w) => w.agency_id))];
  const { data: agencies } = await admin
    .from('agencies')
    .select('*')
    .in('id', agencyIds);

  const agencyMap = new Map<string, Agency>(
    ((agencies ?? []) as Agency[]).map((a) => [a.id, a])
  );

  for (const site of due) {
    const agency = agencyMap.get(site.agency_id);
    if (!agency) continue;
    try {
      const outcome = await processWebsite(site, agency);
      summary.checkedCount += 1;
      if (outcome.incidentOpened) summary.incidentsOpened += 1;
      if (outcome.incidentResolved) summary.incidentsResolved += 1;
      if (outcome.alertSent) summary.alertsSent += 1;
    } catch (err) {
      summary.errors.push(
        `Site ${site.id}: ${err instanceof Error ? err.message : 'Check failed'}`
      );
    }
  }

  return summary;
}
