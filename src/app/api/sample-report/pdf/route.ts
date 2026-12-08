import { NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { SiteCareReportPdf } from '@/server/reports/pdf-document';
import type { ReportSummary } from '@/server/reports/calculator';

const SAMPLE_SUMMARY: ReportSummary = {
  agencyName: 'Your Agency Name (Sample)',
  agencyLogoUrl: null,
  clientName: 'Sample Client Co.',
  periodStart: '2026-11-01T00:00:00.000Z',
  periodEnd: '2026-11-30T23:59:59.999Z',
  totalChecks: 8640,
  uptimePercentage: 99.98,
  totalDowntimeSeconds: 120,
  avgResponseTimeMs: 142,
  p95ResponseTimeMs: 260,
  websites: [
    {
      name: 'Main Marketing Site',
      url: 'https://sampleclient.com/',
      status: 'up',
      sslDaysRemaining: 64,
    },
    {
      name: 'Client Storefront',
      url: 'https://shop.sampleclient.com/',
      status: 'up',
      sslDaysRemaining: 48,
    },
  ],
  incidents: [
    {
      websiteName: 'Main Marketing Site',
      startedAt: '2026-11-14T04:12:00.000Z',
      resolvedAt: '2026-11-14T04:14:00.000Z',
      durationSeconds: 120,
      cause: 'Temporary origin timeout (HTTP 504)',
    },
  ],
  completedTasks: [
    {
      websiteName: 'Main Marketing Site',
      title: 'Updated packages & verified contact forms',
      completedAt: '2026-11-08T10:00:00.000Z',
      workNotes: 'All forms and SSL redirects tested.',
    },
    {
      websiteName: 'Client Storefront',
      title: 'Verified checkout flow & mobile speed',
      completedAt: '2026-11-22T15:30:00.000Z',
      workNotes: 'Test order and webhook delivery confirmed.',
    },
  ],
};

export async function GET() {
  const pdfBuffer = await renderToBuffer(
    SiteCareReportPdf({
      title: 'Monthly Website Care Report — Sample',
      summary: SAMPLE_SUMMARY,
    })
  );

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="sitecare-sample-report.pdf"',
    },
  });
}
