import dns from 'node:dns/promises';
import net from 'node:net';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);
const BLOCKED_PORTS = new Set([
  21, 22, 23, 25, 53, 110, 111, 135, 139, 143, 445, 465, 587, 993, 995,
  1433, 1521, 2049, 2375, 2376, 3306, 3389, 5432, 5900, 6379, 8086, 9000,
  9200, 11211, 27017,
]);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.goog',
  '169.254.169.254',
  'instance-data',
]);

export class SsrfValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SsrfValidationError';
  }
}

/**
 * Normalizes and validates an external website URL before saving or fetching.
 * Rejects non-HTTP(S) protocols, credentials in URL, unsafe ports, and obvious internal hostnames.
 */
export function normalizeAndValidateUrl(rawInput: string): {
  url: URL;
  normalizedUrl: string;
} {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new SsrfValidationError('URL is required.');
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const withScheme = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new SsrfValidationError('Invalid URL format.');
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new SsrfValidationError('Only HTTP and HTTPS protocols are allowed.');
  }

  if (parsed.username || parsed.password) {
    throw new SsrfValidationError('URLs with embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new SsrfValidationError('Internal or reserved hostnames are not allowed.');
  }

  if (parsed.port) {
    const portNum = Number(parsed.port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535 || BLOCKED_PORTS.has(portNum)) {
      throw new SsrfValidationError(`Port ${parsed.port} is not permitted for monitoring.`);
    }
  }

  // Strip hash fragment and normalize trailing slash for root URLs
  parsed.hash = '';
  if (parsed.pathname === '') {
    parsed.pathname = '/';
  }

  return {
    url: parsed,
    normalizedUrl: parsed.toString(),
  };
}

/**
 * Checks whether an IPv4 address belongs to loopback, private, link-local,
 * multicast, CGNAT, or reserved/metadata ranges.
 */
export function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8 (RFC1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC1918)
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && parts[2] === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (a === 203 && b === 0 && parts[2] === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (a >= 224) return true; // 224.0.0.0/4 multicast + 240.0.0.0/4 reserved

  return false;
}

/**
 * Checks whether an IPv6 address is loopback, unspecified, ULA, link-local,
 * multicast, or IPv4-mapped to a blocked IPv4 address.
 */
export function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0];
  if (ip === '::' || ip === '::1') return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:169.254.169.254
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIPv4(mapped)) {
      return isBlockedIpv4(mapped);
    }
    // Hex-encoded IPv4-mapped e.g. ::ffff:7f00:1
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIpv4(ipv4);
    }
  }

  // Unique local addresses fc00::/7 (fc.. or fd..)
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true;

  // Link-local fe80::/10 (fe80..febf)
  if (/^fe[89ab][0-9a-f]:/.test(ip) || ip === 'fe80::') return true;

  // Multicast ff00::/8
  if (ip.startsWith('ff')) return true;

  // Documentation 2001:db8::/32
  if (ip.startsWith('2001:db8:')) return true;

  return false;
}

export function isBlockedIp(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isBlockedIpv4(ip);
  if (kind === 6) return isBlockedIpv6(ip);
  return true;
}

/**
 * Resolves DNS for a URL's hostname and ensures every returned IP is public.
 * Returns the first safe resolved IP so callers can pin or verify connections.
 */
export async function resolveAndValidateTarget(rawUrl: string): Promise<{
  url: URL;
  resolvedIp: string;
  family: 4 | 6;
}> {
  const { url } = normalizeAndValidateUrl(rawUrl);
  const host = url.hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      throw new SsrfValidationError(`Blocked target IP address: ${host}`);
    }
    return {
      url,
      resolvedIp: host,
      family: net.isIPv6(host) ? 6 : 4,
    };
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new SsrfValidationError(`DNS resolution failed for host: ${host}`);
  }

  if (!records.length) {
    throw new SsrfValidationError(`No DNS records found for host: ${host}`);
  }

  for (const record of records) {
    if (isBlockedIp(record.address)) {
      throw new SsrfValidationError(
        `Resolved IP ${record.address} for ${host} is in a restricted range.`
      );
    }
  }

  return {
    url,
    resolvedIp: records[0].address,
    family: records[0].family === 6 ? 6 : 4,
  };
}
