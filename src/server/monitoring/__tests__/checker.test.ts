import { expect, it, vi } from 'vitest';
import { resolveAndValidateTarget } from '@/lib/ssrf';
import { checkWebsite } from '../checker';
import http from 'node:http';

vi.mock('@/lib/ssrf', () => ({ resolveAndValidateTarget: vi.fn() }));
vi.mock('node:http', () => ({ default: { get: vi.fn() } }));

it('bounds DNS wait without making a request', async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(resolveAndValidateTarget).mockReturnValueOnce(new Promise(() => {}));
    const pending = checkWebsite('https://example.org');
    await vi.advanceTimersByTimeAsync(10001);
    expect((await pending).errorMessage).toBe('Check timed out');
  } finally {
    vi.useRealTimers();
  }
});

it('validates redirect destinations and uses the approved address', async () => {
  const url = new URL('http://example.org/');
  vi.mocked(resolveAndValidateTarget)
    .mockResolvedValueOnce({ url, resolvedIp: '192.0.2.1', family: 4 })
    .mockRejectedValueOnce(new Error('blocked'));
  const lookup = vi.fn();
  vi.mocked(http.get).mockImplementationOnce(((_url: URL, options: http.RequestOptions, respond: (res: unknown) => void) => {
    options.lookup?.('example.org', {}, lookup);
    respond({ statusCode: 302, headers: { location: '/next' }, destroy: vi.fn() });
    return { on: vi.fn() };
  }) as unknown as typeof http.get);
  expect((await checkWebsite(url.href)).status).toBe('down');
  expect(lookup).toHaveBeenCalledWith(null, '192.0.2.1', 4);
  expect(resolveAndValidateTarget).toHaveBeenLastCalledWith('http://example.org/next');
  expect(http.get).toHaveBeenCalledTimes(1);
});
