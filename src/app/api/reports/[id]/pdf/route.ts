import { NextResponse } from 'next/server';
import { renderToBuffer } from '@react-pdf/renderer';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { requireTenantContext } from '@/server/tenant';
import { SiteCareReportPdf } from '@/server/reports/pdf-document';
import type { ReportSummary } from '@/server/reports/calculator';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const tenant = await requireTenantContext();
  const supabase = await createServerSupabaseClient();

  const { data: report } = await supabase
    .from('reports')
    .select('id, title, summary_json')
    .eq('id', id)
    .eq('agency_id', tenant.agency.id)
    .maybeSingle();

  if (!report) {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }

  const pdfBuffer = await renderToBuffer(
    SiteCareReportPdf({
      title: report.title,
      summary: report.summary_json as ReportSummary,
    })
  );

  const safeFilename = report.title.replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase();

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFilename || 'sitecare-report'}.pdf"`,
    },
  });
}
