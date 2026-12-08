import { describe, expect, it } from 'vitest';
import {
  isBlockedIp,
  isBlockedIpv4,
  isBlockedIpv6,
  normalizeAndValidateUrl,
  SsrfValidationError,
} from '@/lib/ssrf';

describe('SSRF protection & URL normalization', () => {
  it('normalizes valid external URLs', () => {
    const res = normalizeAndValidateUrl('example.com');
    expect(res.normalizedUrl).toBe('https://example.com/');

    const withPath = normalizeAndValidateUrl('https://example.com/status#section');
    expect(withPath.normalizedUrl).toBe('https://example.com/status');
  });

  it('rejects non-HTTP(S) protocols and embedded credentials', () => {
    expect(() => normalizeAndValidateUrl('file:///etc/passwd')).toThrow(SsrfValidationError);
    expect(() => normalizeAndValidateUrl('ftp://example.com')).toThrow(SsrfValidationError);
    expect(() => normalizeAndValidateUrl('https://user:pass@example.com')).toThrow(
      SsrfValidationError
    );
  });

  it('rejects localhost, internal hostnames, and unsafe ports', () => {
    expect(() => normalizeAndValidateUrl('http://localhost:3000')).toThrow(SsrfValidationError);
    expect(() => normalizeAndValidateUrl('http://metadata.google.internal')).toThrow(
      SsrfValidationError
    );
    expect(() => normalizeAndValidateUrl('https://example.com:6379')).toThrow(SsrfValidationError);
    expect(() => normalizeAndValidateUrl('https://example.com:22')).toThrow(SsrfValidationError);
  });

  it('blocks private, loopback, link-local, CGNAT, and cloud metadata IPv4 ranges', () => {
    expect(isBlockedIpv4('127.0.0.1')).toBe(true);
    expect(isBlockedIpv4('10.0.0.5')).toBe(true);
    expect(isBlockedIpv4('172.16.0.1')).toBe(true);
    expect(isBlockedIpv4('192.168.1.1')).toBe(true);
    expect(isBlockedIpv4('169.254.169.254')).toBe(true);
    expect(isBlockedIpv4('100.64.0.1')).toBe(true);
    expect(isBlockedIpv4('224.0.0.1')).toBe(true);
    expect(isBlockedIpv4('0.0.0.0')).toBe(true);

    expect(isBlockedIpv4('1.1.1.1')).toBe(false);
    expect(isBlockedIpv4('93.184.216.34')).toBe(false);
  });

  it('blocks loopback, ULA, link-local, and IPv4-mapped IPv6 ranges', () => {
    expect(isBlockedIpv6('::1')).toBe(true);
    expect(isBlockedIpv6('::')).toBe(true);
    expect(isBlockedIpv6('fc00::1')).toBe(true);
    expect(isBlockedIpv6('fd12:3456::1')).toBe(true);
    expect(isBlockedIpv6('fe80::1')).toBe(true);
    expect(isBlockedIpv6('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedIpv6('::ffff:169.254.169.254')).toBe(true);

    expect(isBlockedIp('2606:4700:4700::1111')).toBe(false);
  });
});
