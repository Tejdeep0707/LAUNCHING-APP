import { Resend } from 'resend';
import { getServerEnv } from '@/lib/env';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import type { AlertType } from '@/types/database';

export interface EnqueueAlertInput {
  agencyId: string;
  websiteId: string;
  incidentId?: string | null;
  type: AlertType;
  recipientEmail: string;
  dedupeKey: string;
  subject: string;
  html: string;
}

/**
 * Inserts a deduplicated alert record and attempts delivery via Resend.
 * Never marks status='sent' unless Resend returns a confirmed message ID.
 */
export async function enqueueAndSendAlert(input: EnqueueAlertInput): Promise<{
  delivered: boolean;
  skippedDuplicate?: boolean;
  error?: string;
}> {
  const admin = createAdminSupabaseClient();

  const { data: inserted, error: insertError } = await admin
    .from('alerts')
    .insert({
      agency_id: input.agencyId,
      website_id: input.websiteId,
      incident_id: input.incidentId ?? null,
      type: input.type,
      recipient_email: input.recipientEmail,
      status: 'pending',
      dedupe_key: input.dedupeKey,
    })
    .select('id')
    .single();

  if (insertError) {
    // Unique constraint violation on dedupe_key -> already queued/sent
    if (insertError.code === '23505') {
      return { delivered: false, skippedDuplicate: true };
    }
    return { delivered: false, error: insertError.message };
  }

  const { resendApiKey, resendFromEmail } = getServerEnv();
  if (!resendApiKey) {
    await admin
      .from('alerts')
      .update({
        status: 'failed',
        attempts: 1,
        last_error: 'RESEND_API_KEY is not configured.',
      })
      .eq('id', inserted.id);
    return { delivered: false, error: 'RESEND_API_KEY is not configured.' };
  }

  try {
    const resend = new Resend(resendApiKey);
    const { data, error } = await resend.emails.send({
      from: resendFromEmail,
      to: input.recipientEmail,
      subject: input.subject,
      html: input.html,
    });

    if (error || !data?.id) {
      const msg = error?.message || 'Resend did not return a delivery ID.';
      await admin
        .from('alerts')
        .update({
          status: 'failed',
          attempts: 1,
          last_error: msg,
        })
        .eq('id', inserted.id);
      return { delivered: false, error: msg };
    }

    await admin
      .from('alerts')
      .update({
        status: 'sent',
        attempts: 1,
        provider_message_id: data.id,
        sent_at: new Date().toISOString(),
        last_error: null,
      })
      .eq('id', inserted.id);

    return { delivered: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected Resend error';
    await admin
      .from('alerts')
      .update({
        status: 'failed',
        attempts: 1,
        last_error: msg,
      })
      .eq('id', inserted.id);
    return { delivered: false, error: msg };
  }
}
