import { describe, expect, it } from 'vitest';
import { buildReportSummary } from '@/server/reports/calculator';

describe('Monthly report summary calculator', () => {
  it('computes uptime, downtime, response-time stats, and omits private client contact fields', () => {
    const summary = buildReportSummary({
      agencyName: 'PixelCraft Studio',
      agencyLogoUrl: null,
      clientName: 'Acme Dental',
      periodStart: '2026-11-01T00:00:00.000Z',
      periodEnd: '2026-11-30T23:59:59.999Z',
      websites: [
        {
          id: 'w1',
          name: 'Acme Main',
          normalized_url: 'https://acmedental.com/',
          status: 'up',
          ssl_expires_at: null,
        },
      ],
      checks: [
        { status: 'up', response_time_ms: 120 },
        { status: 'up', response_time_ms: 180 },
        { status: 'down', response_time_ms: null },
        { status: 'up', response_time_ms: 300 },
      ],
      incidents: [
        {
          website_id: 'w1',
          started_at: '2026-11-10T10:00:00.000Z',
          resolved_at: '2026-11-10T10:05:00.000Z',
          duration_seconds: 300,
          cause: 'HTTP 502',
        },
      ],
      completedTasks: [
        {
          website_id: 'w1',
          title: 'Updated Next.js & ran security audit',
          completed_at: '2026-11-15T12:00:00.000Z',
          work_notes: 'All forms tested.',
        },
      ],
    });

    expect(summary.totalChecks).toBe(4);
    expect(summary.uptimePercentage).toBe(75);
    expect(summary.totalDowntimeSeconds).toBe(300);
    expect(summary.avgResponseTimeMs).toBe(200);
    expect(summary.p95ResponseTimeMs).toBe(300);
    expect(summary.completedTasks).toHaveLength(1);
    expect(summary.incidents[0]?.websiteName).toBe('Acme Main');
    // Ensure no email/phone fields exist on public report summary
    expect(JSON.stringify(summary)).not.toContain('contact_email');
  });
});
