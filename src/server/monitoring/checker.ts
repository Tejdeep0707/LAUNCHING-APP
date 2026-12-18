import type { TLSSocket } from "node:tls";
import http from "node:http";
import https from "node:https";
import { resolveAndValidateTarget } from '@/lib/ssrf';

export interface SiteCheckResult {
  status: 'up' | 'down';
  statusCode: number | null;
  responseTimeMs: number | null;
  sslExpiresAt: string | null;
  sslIssuer: string | null;
  errorMessage: string | null;
}

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;

type Target = Awaited<ReturnType<typeof resolveAndValidateTarget>>;

function probe(target: Target, signal: AbortSignal) {
  const secure = target.url.protocol === 'https:';
  const transport = secure ? https : http;
  return new Promise<{
    code: number; location?: string; expiry: string | null; issuer: string | null;
  }>((resolve, reject) => {
    // Keep the original Host and TLS identity but connect only to the validated address.
    const request = transport.get(target.url, {
      signal, agent: false, family: target.family,
      lookup: (_host, _options, callback) => callback(null, target.resolvedIp, target.family),
      headers: { 'User-Agent': 'SiteCareMonitor/1.0', Accept: '*/*' },
    }, response => {
      const cert = secure ? (response.socket as TLSSocket).getPeerCertificate() : null;
      const expiry = Date.parse(cert?.valid_to ?? '');
      const issuer = cert?.issuer?.O ?? cert?.issuer?.CN;
      resolve({
        code: response.statusCode ?? 0, location: response.headers.location,
        expiry: Number.isFinite(expiry) ? new Date(expiry).toISOString() : null,
        issuer: typeof issuer === 'string' ? issuer : null,
      });
      // Availability measures time to response headers. Never buffer a page body.
      response.destroy();
    });
    request.on('error', reject);
  });
}

export async function checkWebsite(rawUrl: string): Promise<SiteCheckResult> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const deadline = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(new Error('Timeout')), { once: true });
  });
  try {
    let url = rawUrl;
    for (let i = 0; i <= MAX_REDIRECTS; i++) {
      const target = await Promise.race([resolveAndValidateTarget(url), deadline]);
      const result = await probe(target, controller.signal);
      if ([301, 302, 303, 307, 308].includes(result.code)) {
        if (!result.location) throw new Error('Missing location');
        url = new URL(result.location, target.url).href;
        continue;
      }
      const up = result.code >= 200 && result.code < 400;
      return {
        status: up ? 'up' : 'down', statusCode: result.code, responseTimeMs: Date.now() - start,
        sslExpiresAt: result.expiry, sslIssuer: result.issuer,
        errorMessage: up ? null : 'HTTP ' + result.code,
      };
    }
    throw new Error('Redirect limit');
  } catch {
    return {
      status: 'down', statusCode: null, responseTimeMs: Date.now() - start,
      sslExpiresAt: null, sslIssuer: null,
      errorMessage: controller.signal.aborted ? 'Check timed out' : 'Network, TLS or redirect check failed',
    };
  } finally {
    clearTimeout(timer);
  }
}
