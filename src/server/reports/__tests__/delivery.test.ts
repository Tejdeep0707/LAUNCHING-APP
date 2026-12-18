import { afterEach, expect, it, vi } from 'vitest';
import { previousMonth, sendAttachment } from '../delivery';
import { encodeLogo, embeddedLogo } from '../logo';

vi.mock('@/lib/env', () => ({
  getServerEnv: () => ({ resendApiKey: 'fixture', resendFromEmail: 'test@example.org' }),
}));
const job = {
  id: 'example',
  agency_id: 'agency',
  client_id: 'client',
  recipient: 'client@example.org',
  due_at: '2026-01-01T08:00:00Z',
  claim: 'one',
  attempts: 1,
  site_ids: ['s'],
  attachment: null,
};
afterEach(() => vi.unstubAllGlobals());
it('selects the last complete UTC month across a year boundary', () => {
  expect(previousMonth(job.due_at)).toBe('2025-12');
  expect(previousMonth('2024-03-01T08:00:00Z')).toBe('2024-02');
});
it('requires a receipt and reuses the delivery key and attachment', async () => {
  const send = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ id: 'accepted' }));
  vi.stubGlobal('fetch', send);
  await expect(sendAttachment(job, 'mock')).rejects.toThrow();
  expect(await sendAttachment({ ...job, claim: 'two', attempts: 2 }, 'mock')).toBe('accepted');
  expect(send.mock.calls[0][1].headers['Idempotency-Key']).toBe('care-report/example/2025-12');
  expect(send.mock.calls[0][1].body).toEqual(send.mock.calls[1][1].body);
  const body = JSON.parse(send.mock.calls[0][1].body);
  expect(body.to).toEqual(['client@example.org']);
  expect(body.attachments[0].content).toBe('mock');
});
it('rejects invalid recipients before contacting the provider', async () => {
  const send = vi.fn();
  vi.stubGlobal('fetch', send);
  await expect(sendAttachment({ ...job, recipient: 'invalid' }, 'fake')).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
});
it('does not render remote logo URLs or accept disguised SVG uploads', async () => {
  expect(embeddedLogo('https://example.org/logo.png')).toBeNull();
  await expect(encodeLogo(new File(['<svg/>'], 'image.jpg'))).rejects.toThrow();
});
