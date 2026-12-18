import { expect, it, vi } from 'vitest';
import { deliverNotification } from '../resend-mailer';

vi.mock('@/lib/env', () => ({ getServerEnv: () => ({
  resendApiKey: 'fixture', resendFromEmail: 'sender@example.org',
}) }));

it('requires confirmation and keeps the delivery key stable across retries', async () => {
  const send = vi.fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ id: 'receipt' }));
  vi.stubGlobal('fetch', send);
  const chain = { eq: () => chain, select: () => chain, single: () => chain, throwOnError: async () => ({}) };
  const update = vi.fn(() => chain);
  const admin = { from: () => ({ update }) } as unknown as Parameters<typeof deliverNotification>[0];
  const row = { id: 'sample', recipient_email: 'client@example.org', message: 'Mock alert',
    attempts: 1, type: 'downtime' as const };
  try {
    expect(await deliverNotification(admin, row)).toBe(false);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
    expect(await deliverNotification(admin, { ...row, attempts: 2 })).toBe(true);
    expect(update).toHaveBeenLastCalledWith(expect.objectContaining({
      status: 'sent', provider_message_id: 'receipt', next_attempt: null,
    }));
    expect(send.mock.calls.map(c => c[1].headers['Idempotency-Key'])).toEqual(['sitecare/sample','sitecare/sample']);
  } finally {
    vi.unstubAllGlobals();
  }
});
