import { calculateUptimePercentage } from '@/server/monitoring/incident-engine';
import { daysUntil } from '@/lib/utils';

export interface ReportSummary {
  agencyName: string;
  agencyLogoUrl: string | null;
  clientName: string | null;
  periodStart: string;
  periodEnd: string;
  totalChecks: number;
  uptimePercentage: number | null;
  totalDowntimeSeconds: number;
  avgResponseTimeMs: number | null;
  p95ResponseTimeMs: number | null;
  websites: Array<{
    name: string;
    url: string;
    status: string;
    sslDaysRemaining: number | null;
  }>;
  incidents: Array<{
    websiteName: string;
    startedAt: string;
    resolvedAt: string | null;
    durationSeconds: number | null;
    cause: string | null;
  }>;
  completedTasks: Array<{
    websiteName: string;
    title: string;
    completedAt: string | null;
    workNotes: string | null;
  }>;
}

export interface ReportCalculationInput {
  stats?: Pick<ReportSummary, 'totalChecks' | 'uptimePercentage' | 'avgResponseTimeMs' | 'p95ResponseTimeMs'>;
  agencyName: string;
  agencyLogoUrl: string | null;
  clientName: string | null;
  periodStart: string;
  periodEnd: string;
  websites: Array<{
    id: string;
    name: string;
    normalized_url: string;
    status: string;
    ssl_expires_at: string | null;
  }>;
  checks: Array<{
    status: 'up' | 'down';
    response_time_ms: number | null;
  }>;
  incidents: Array<{
    website_id: string;
    started_at: string;
    resolved_at: string | null;
    duration_seconds: number | null;
    cause: string | null;
  }>;
  completedTasks: Array<{
    website_id: string;
    title: string;
    completed_at: string | null;
    work_notes: string | null;
  }>;
}

export function buildReportSummary(input: ReportCalculationInput): ReportSummary {
  const siteMap = new Map(input.websites.map((w) => [w.id, w.name]));

  const responseTimes = input.checks
    .map((c) => c.response_time_ms)
    .filter((ms): ms is number => typeof ms === 'number' && ms >= 0)
    .sort((a, b) => a - b);

  const avgResponseTimeMs =
    responseTimes.length > 0
      ? Math.round(responseTimes.reduce((sum, v) => sum + v, 0) / responseTimes.length)
      : null;

  const p95ResponseTimeMs =
    responseTimes.length > 0
      ? responseTimes[Math.min(responseTimes.length - 1, Math.ceil(responseTimes.length * 0.95) - 1)]
      : null;

  const incidents = clipIncidents(input.incidents, input.periodStart, input.periodEnd);
  const totalDowntimeSeconds = incidents.reduce((sum, inc) => sum + inc.duration_seconds, 0);

  return {
    agencyName: input.agencyName,
    agencyLogoUrl: input.agencyLogoUrl,
    clientName: input.clientName,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    totalChecks: input.checks.length,
    uptimePercentage: calculateUptimePercentage(input.checks),
    totalDowntimeSeconds,
    avgResponseTimeMs,
    p95ResponseTimeMs,
    ...input.stats,
    websites: input.websites.map((w) => ({
      name: w.name,
      url: w.normalized_url,
      status: w.status,
      sslDaysRemaining: daysUntil(w.ssl_expires_at),
    })),
    incidents: incidents.map((inc) => ({
      websiteName: siteMap.get(inc.website_id) ?? 'Website',
      startedAt: inc.started_at,
      resolvedAt: inc.resolved_at,
      durationSeconds: inc.duration_seconds,
      cause: inc.cause,
    })),
    completedTasks: input.completedTasks.map((t) => ({
      websiteName: siteMap.get(t.website_id) ?? 'Website',
      title: t.title,
      completedAt: t.completed_at,
      workNotes: t.work_notes,
    })),
  };
}

export function clipIncidents(
  rows: ReportCalculationInput['incidents'], start: string, end: string, now = Date.now()
) {
  const cutoff = Math.min(Date.parse(end) + 1, now);
  return rows.map(row => {
    const from = Math.max(Date.parse(start), Date.parse(row.started_at));
    const to = Math.min(cutoff, row.resolved_at ? Date.parse(row.resolved_at) : now);
    return { ...row, duration_seconds: Math.max(0, Math.floor((to - from) / 1000)) };
  });
}
