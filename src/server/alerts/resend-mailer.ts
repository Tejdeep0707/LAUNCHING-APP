import { getServerEnv } from '@/lib/env';
import type { createAdminSupabaseClient } from '@/lib/supabase/admin';

type Notification = {
  id: string;
  recipient_email: string;
  message: string;
  attempts: number;
  type: 'downtime' | 'recovery' | 'ssl_expiry';
};

const titles = {
  downtime: 'Website unreachable',
  recovery: 'Website recovered',
  ssl_expiry: 'Certificate expiry warning',
};

export async function deliverNotification(
  admin: ReturnType<typeof createAdminSupabaseClient>, alert: Notification
) {
  const { resendApiKey, resendFromEmail } = getServerEnv();
  let messageId: string | undefined;
  try {
    if (!resendApiKey || !resendFromEmail) throw new Error('Mail configuration missing');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + resendApiKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'sitecare/' + alert.id,
      },
      body: JSON.stringify({
        from: resendFromEmail, to: [alert.recipient_email],
        subject: '[SiteCare] ' + titles[alert.type], text: alert.message,
      }),
    });
    if (response.ok) {
      const body = await response.json();
      if (typeof body.id === 'string' && body.id) messageId = body.id;
    }
  } catch {
    // The claim transaction already scheduled the retry, including on process loss.
  }
  const patch = messageId
    ? { status: 'sent', sent_at: new Date().toISOString(), provider_message_id: messageId,
        last_error: null, next_attempt: null }
    : { status: 'failed', last_error: alert.attempts >= 5
        ? `Delivery unconfirmed after ${alert.attempts} attempts.` : 'Delivery unconfirmed. Retry scheduled.' };
  await admin.from('alerts').update(patch).eq('id', alert.id).eq('attempts', alert.attempts)
    .select('id').single().throwOnError();
  return Boolean(messageId);
}
