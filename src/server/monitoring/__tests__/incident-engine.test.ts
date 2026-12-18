import { describe, expect, it } from 'vitest';
import {
  calculateUptimePercentage,
  evaluateCheckOutcome,
  getSslDaysRemaining,
  shouldAlertSslExpiry,
} from '@/server/monitoring/incident-engine';

describe('Incident & monitoring engine', () => {
  it('opens an incident only after consecutive failures reach threshold', () => {
    const firstFail = evaluateCheckOutcome({
      previousStatus: 'up',
      consecutiveFailures: 0,
      failureThreshold: 2,
      checkSucceeded: false,
    });
    expect(firstFail.nextStatus).toBe('up');
    expect(firstFail.nextConsecutiveFailures).toBe(1);
    expect(firstFail.shouldOpenIncident).toBe(false);

    const secondFail = evaluateCheckOutcome({
      previousStatus: 'up',
      consecutiveFailures: firstFail.nextConsecutiveFailures,
      failureThreshold: 2,
      checkSucceeded: false,
    });
    expect(secondFail.nextStatus).toBe('down');
    expect(secondFail.nextConsecutiveFailures).toBe(2);
    expect(secondFail.shouldOpenIncident).toBe(true);

    // Subsequent failure while already down must NOT open a duplicate incident
    const thirdFail = evaluateCheckOutcome({
      previousStatus: 'down',
      consecutiveFailures: secondFail.nextConsecutiveFailures,
      failureThreshold: 2,
      checkSucceeded: false,
    });
    expect(thirdFail.nextStatus).toBe('down');
    expect(thirdFail.shouldOpenIncident).toBe(false);
  });

  it('resolves incident and resets failure count on recovery', () => {
    const recovery = evaluateCheckOutcome({
      previousStatus: 'down',
      consecutiveFailures: 3,
      failureThreshold: 2,
      checkSucceeded: true,
    });
    expect(recovery.nextStatus).toBe('up');
    expect(recovery.nextConsecutiveFailures).toBe(0);
    expect(recovery.shouldResolveIncident).toBe(true);
  });

  it('computes uptime percentage accurately', () => {
    expect(calculateUptimePercentage([])).toBe(null);
    expect(
      calculateUptimePercentage([
        { status: 'up' },
        { status: 'up' },
        { status: 'down' },
        { status: 'up' },
      ])
    ).toBe(75);
  });

  it('detects SSL expiry within threshold days', () => {
    const now = new Date('2026-01-01T00:00:00.000Z');
    const in10Days = '2026-01-11T00:00:00.000Z';
    const in30Days = '2026-01-31T00:00:00.000Z';

    expect(getSslDaysRemaining(in10Days, now)).toBe(10);
    expect(shouldAlertSslExpiry(in10Days, 14, now)).toBe(true);
    expect(shouldAlertSslExpiry(in30Days, 14, now)).toBe(false);
  });
});

import { isOverdue } from '@/server/monitoring/incident-engine';

it('flags missed checks after two intervals and excludes paused sites', () => {
  const site = { is_paused: false, created_at: '2026-01-01T00:00Z', last_checked_at: null, check_interval_minutes: 5 };
  const now = Date.parse('2026-01-01T00:10Z');
  expect(isOverdue(site, now)).toBe(true);
  expect(isOverdue(site, now - 1)).toBe(false);
  expect(isOverdue({ ...site, is_paused: true }, now)).toBe(false);
});
