import { renderToBuffer } from '@react-pdf/renderer';
import { z } from 'zod';
import { getServerEnv } from '@/lib/env';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { prepareReport } from './prepare';
import { SiteCareReportPdf } from './pdf-document';

interface Job {
  id: string;
  agency_id: string;
  client_id: string;
  recipient: string;
  due_at: string;
  site_ids: string[];
  claim: string;
  attempts: number;
  attachment: string | null;
}

export function previousMonth(iso: string) {
  const due = new Date(iso);
  return new Date(Date.UTC(due.getUTCFullYear(), due.getUTCMonth() - 1, 1))
    .toISOString()
    .slice(0, 7);
}

export async function sendAttachment(job: Job, content: string) {
  const { resendApiKey, resendFromEmail } = getServerEnv();
  if (!resendApiKey || !resendFromEmail || !z.email().safeParse(job.recipient).success)
    throw new Error('Email unavailable');
  const month = previousMonth(job.due_at);
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + resendApiKey,
      'Idempotency-Key': 'care-report/' + job.id + '/' + month,
    },
    body: JSON.stringify({
      from: resendFromEmail,
      to: [job.recipient],
      subject: 'Monthly website care report · ' + month,
      text:
        'Your attached PDF summarizes monitoring, incidents and maintenance for ' +
        month +
        ' (UTC).',
      attachments: [{ filename: 'website-care-' + month + '.pdf', content }],
    }),
  });
  if (!result.ok) throw new Error('Delivery not accepted');
  return z
    .string()
    .min(1)
    .parse((await result.json()).id);
}

export async function deliverNext() {
  const admin = createAdminSupabaseClient();
  const claim = await admin.rpc('claim_monthly_report').maybeSingle().throwOnError();
  const job = claim.data as Job | null;
  if (!job) return 'empty';
  const keys = { job: job.id, token: job.claim };
  const allowed = async () =>
    (await admin.rpc('report_delivery_allowed', keys).throwOnError()).data === true;
  const update = async (patch: Record<string, unknown>) =>
    admin
      .from('report_schedules')
      .update({ ...patch, claim: null })
      .eq('id', job.id)
      .eq('claim', job.claim)
      .select('id')
      .single()
      .throwOnError();
  const block = async () => {
    await update({ state: 'failed', attachment: null });
    return 'failed';
  };
  try {
    if (!(await allowed())) return await block();
    const month = previousMonth(job.due_at);
    let pdf = job.attachment;
    if (!pdf) {
      const { data: agency } = await admin
        .from('agencies')
        .select('id,name,logo_url')
        .eq('id', job.agency_id)
        .single()
        .throwOnError();
      const { data: sub } = await admin
        .from('subscriptions')
        .select('plan')
        .eq('agency_id', job.agency_id)
        .single()
        .throwOnError();
      const prepared = await prepareReport(
        admin,
        agency,
        month,
        job.client_id,
        false,
        sub.plan === 'agency',
        true,
      );
      if (!prepared.summary) throw new Error('Incomplete data');
      if (prepared.siteIds.sort().join() !== job.site_ids.join()) return await block();
      const snapshot = prepared.summary;
      // Keep machine diagnostics out of unattended client mail.
      snapshot.incidents = snapshot.incidents.map((i) => ({
        ...i,
        cause: 'Availability incident',
      }));
      const title = 'Monthly website care report';
      const bytes = await renderToBuffer(SiteCareReportPdf({ title, summary: snapshot }));
      if (bytes.length > 3000000) return await block();
      pdf = bytes.toString('base64');
      await admin
        .rpc('save_monthly_report', { ...keys, report_title: title, snapshot, pdf })
        .throwOnError();
    }
    if (!(await allowed())) return await block();
    const provider_id = await sendAttachment(job, pdf);
    const now = new Date();
    await update({
      state: 'sent',
      sent_at: now.toISOString(),
      provider_id,
      attachment: null,
      attempts: 0,
      retry_at: null,
      first_attempt: null,
      due_at: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 8)).toISOString(),
    });
    return 'sent';
  } catch {
    if (job.attempts >= 4) return await block();
    await update({ state: 'retry' });
    return 'retry';
  }
}
