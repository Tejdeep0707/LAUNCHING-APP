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

  const inline = new URL(_request.url).searchParams.get('preview') === '1';
  const pdfBuffer = await renderToBuffer(
    SiteCareReportPdf({
      title: report.title,
      summary: report.summary_json as ReportSummary,
    })
  ).catch(() => null);
  if (!pdfBuffer) return NextResponse.json({error:'Unable to render this report.'},{status:500});

  const safeFilename = report.title.replace(/[^a-zA-Z0-9-_]+/g, '-').toLowerCase();

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeFilename || 'sitecare-report'}.pdf"`,
    },
  });
}
