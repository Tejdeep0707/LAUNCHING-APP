import tls from 'node:tls';
import { resolveAndValidateTarget, SsrfValidationError } from '@/lib/ssrf';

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
const MAX_BODY_BYTES = 65_536;

async function inspectTlsCertificate(
  hostname: string,
  port: number,
  resolvedIp: string
): Promise<{ expiresAt: string | null; issuer: string | null; error?: string }> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      {
        host: resolvedIp,
        port,
        servername: hostname,
        rejectUnauthorized: true,
        timeout: 5_000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || !cert.valid_to) {
            resolve({ expiresAt: null, issuer: null });
            return;
          }
          const validTo = new Date(cert.valid_to);
          const issuer =
            typeof cert.issuer?.O === 'string'
              ? cert.issuer.O
              : typeof cert.issuer?.CN === 'string'
                ? cert.issuer.CN
                : null;
          resolve({
            expiresAt: Number.isNaN(validTo.getTime()) ? null : validTo.toISOString(),
            issuer,
          });
        } catch {
          socket.destroy();
          resolve({ expiresAt: null, issuer: null });
        }
      }
    );

    socket.on('error', (err) => {
      socket.destroy();
      resolve({ expiresAt: null, issuer: null, error: err.message });
    });

    socket.on('timeout', () => {
      socket.destroy();
      resolve({ expiresAt: null, issuer: null, error: 'TLS handshake timeout' });
    });
  });
}

async function drainBoundedBody(body: ReadableStream<Uint8Array> | null): Promise<void> {
  if (!body) return;
  const reader = body.getReader();
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value?.byteLength ?? 0;
      if (total >= MAX_BODY_BYTES) {
        await reader.cancel();
        break;
      }
    }
  } catch {
    // Ignore stream cancellation errors
  }
}

/**
 * Performs an SSRF-safe HTTP(S) availability check and TLS certificate inspection.
 * Revalidates every redirect target and resolved IP before connecting.
 */
export async function checkWebsite(rawUrl: string): Promise<SiteCheckResult> {
  const startedAt = Date.now();
  let currentUrl = rawUrl;
  let lastValidated: Awaited<ReturnType<typeof resolveAndValidateTarget>> | null = null;

  try {
    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
      const target = await resolveAndValidateTarget(currentUrl);
      lastValidated = target;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      let response: Response;
      try {
        response = await fetch(target.url.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': 'SiteCareMonitor/1.0 (+https://sitecare.app)',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
          },
        });
      } finally {
        clearTimeout(timer);
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        await drainBoundedBody(response.body);
        if (!location) {
          break;
        }
        if (redirectCount === MAX_REDIRECTS) {
          return {
            status: 'down',
            statusCode: response.status,
            responseTimeMs: Date.now() - startedAt,
            sslExpiresAt: null,
            sslIssuer: null,
            errorMessage: 'Too many redirects',
          };
        }
        currentUrl = new URL(location, target.url).toString();
        continue;
      }

      await drainBoundedBody(response.body);
      const responseTimeMs = Date.now() - startedAt;

      let sslExpiresAt: string | null = null;
      let sslIssuer: string | null = null;
      if (target.url.protocol === 'https:') {
        const port = target.url.port ? Number(target.url.port) : 443;
        const tlsInfo = await inspectTlsCertificate(
          target.url.hostname,
          port,
          target.resolvedIp
        );
        sslExpiresAt = tlsInfo.expiresAt;
        sslIssuer = tlsInfo.issuer;
      }

      const isHealthyStatus = response.status >= 200 && response.status < 400;
      return {
        status: isHealthyStatus ? 'up' : 'down',
        statusCode: response.status,
        responseTimeMs,
        sslExpiresAt,
        sslIssuer,
        errorMessage: isHealthyStatus ? null : `HTTP ${response.status} ${response.statusText}`.trim(),
      };
    }

    return {
      status: 'down',
      statusCode: null,
      responseTimeMs: Date.now() - startedAt,
      sslExpiresAt: null,
      sslIssuer: null,
      errorMessage: 'Redirect loop or empty redirect location',
    };
  } catch (err) {
    const responseTimeMs = Date.now() - startedAt;
    const message =
      err instanceof SsrfValidationError
        ? err.message
        : err instanceof Error && err.name === 'AbortError'
          ? `Request timed out after ${REQUEST_TIMEOUT_MS}ms`
          : err instanceof Error
            ? err.message
            : 'Unknown network error';

    void lastValidated;
    return {
      status: 'down',
      statusCode: null,
      responseTimeMs,
      sslExpiresAt: null,
      sslIssuer: null,
      errorMessage: message,
    };
  }
}
