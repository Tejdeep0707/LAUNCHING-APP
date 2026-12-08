import { describe, expect, it } from 'vitest';
import { canAddWebsite, getPlanDefinition, isIntervalAllowed } from '@/lib/plans';

describe('Subscription plans & limits', () => {
  it('enforces website limits per plan', () => {
    expect(canAddWebsite('free', 2)).toBe(true);
    expect(canAddWebsite('free', 3)).toBe(false);

    expect(canAddWebsite('starter', 14)).toBe(true);
    expect(canAddWebsite('starter', 15)).toBe(false);

    expect(canAddWebsite('agency', 49)).toBe(true);
    expect(canAddWebsite('agency', 50)).toBe(false);
  });

  it('enforces minimum check interval per plan', () => {
    expect(isIntervalAllowed('free', 15)).toBe(true);
    expect(isIntervalAllowed('free', 5)).toBe(false);

    expect(isIntervalAllowed('starter', 5)).toBe(true);
    expect(isIntervalAllowed('starter', 1)).toBe(false);

    expect(isIntervalAllowed('agency', 1)).toBe(true);
  });

  it('exposes middle-class-friendly INR and USD pricing', () => {
    const starter = getPlanDefinition('starter');
    expect(starter.priceInrMonthly).toBe(299);
    expect(starter.priceUsdMonthly).toBe(5);
  });
});
