import type { WebsiteStatus } from '@/types/database';

export interface CheckEvaluationInput {
  previousStatus: WebsiteStatus;
  consecutiveFailures: number;
  failureThreshold: number;
  checkSucceeded: boolean;
}

export interface CheckEvaluationResult {
  nextStatus: 'up' | 'down';
  nextConsecutiveFailures: number;
  shouldOpenIncident: boolean;
  shouldResolveIncident: boolean;
}

/**
 * Pure state-transition logic for consecutive-failure downtime detection
 * and recovery detection.
 */
export function evaluateCheckOutcome(input: CheckEvaluationInput): CheckEvaluationResult {
  const threshold = Math.max(1, input.failureThreshold);

  if (input.checkSucceeded) {
    return {
      nextStatus: 'up',
      nextConsecutiveFailures: 0,
      shouldOpenIncident: false,
      shouldResolveIncident: input.previousStatus === 'down',
    };
  }

  const nextFailures = input.consecutiveFailures + 1;
  const reachedThreshold = nextFailures >= threshold;

  return {
    nextStatus: reachedThreshold ? 'down' : input.previousStatus === 'down' ? 'down' : 'up',
    nextConsecutiveFailures: nextFailures,
    shouldOpenIncident: reachedThreshold && input.previousStatus !== 'down',
    shouldResolveIncident: false,
  };
}

export function getSslDaysRemaining(
  sslExpiresAt: string | Date | null | undefined,
  now: Date = new Date()
): number | null {
  if (!sslExpiresAt) return null;
  const expiry = sslExpiresAt instanceof Date ? sslExpiresAt : new Date(sslExpiresAt);
  if (Number.isNaN(expiry.getTime())) return null;
  return Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function shouldAlertSslExpiry(
  sslExpiresAt: string | Date | null | undefined,
  thresholdDays: number,
  now: Date = new Date()
): boolean {
  const days = getSslDaysRemaining(sslExpiresAt, now);
  if (days === null) return false;
  return days <= thresholdDays;
}

export function calculateUptimePercentage(
  checks: ReadonlyArray<{ status: 'up' | 'down' }>
): number {
  if (checks.length === 0) return 100;
  const upCount = checks.filter((c) => c.status === 'up').length;
  return Number(((upCount / checks.length) * 100).toFixed(2));
}
