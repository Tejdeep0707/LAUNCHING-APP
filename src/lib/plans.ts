import type { PlanId } from '@/types/database';

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  priceUsdMonthly: number;
  priceInrMonthly: number;
  maxWebsites: number;
  minCheckIntervalMinutes: number;
  maxTeamMembers: number;
  brandedPdfReports: boolean;
  publicReportLinks: boolean;
  features: string[];
}

/**
 * Middle-class-friendly pricing with Purchasing Power Parity (INR + USD)
 * so solo freelancers in India and emerging markets can afford it easily
 * while agencies globally get clear ROI.
 */
export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    tagline: 'Try SiteCare on your own or first client sites',
    priceUsdMonthly: 0,
    priceInrMonthly: 0,
    maxWebsites: 3,
    minCheckIntervalMinutes: 15,
    maxTeamMembers: 1,
    brandedPdfReports: false,
    publicReportLinks: false,
    features: [
      'Up to 3 monitored websites',
      '15-minute uptime & SSL checks',
      'Email downtime & recovery alerts',
      'Basic maintenance task log',
    ],
  },
  starter: {
    id: 'starter',
    name: 'Starter',
    tagline: 'Built for solo freelancers & growing devs',
    priceUsdMonthly: 5,
    priceInrMonthly: 299,
    maxWebsites: 15,
    minCheckIntervalMinutes: 5,
    maxTeamMembers: 2,
    brandedPdfReports: true,
    publicReportLinks: true,
    features: [
      'Up to 15 monitored websites',
      '5-minute uptime & SSL checks',
      'Branded monthly PDF client reports',
      'Shareable public report links',
      'UPI, Cards & NetBanking supported',
    ],
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    tagline: 'For web agencies managing client retainers',
    priceUsdMonthly: 15,
    priceInrMonthly: 799,
    maxWebsites: 50,
    minCheckIntervalMinutes: 1,
    maxTeamMembers: 10,
    brandedPdfReports: true,
    publicReportLinks: true,
    features: [
      'Up to 50 monitored websites',
      '1-minute priority uptime & SSL checks',
      'Custom agency logo on PDF & public reports',
      'Up to 10 team members',
      'Priority alert delivery & 90-day history',
    ],
  },
};

export function getPlanDefinition(planId: PlanId): PlanDefinition {
  return PLANS[planId] ?? PLANS.free;
}

export function canAddWebsite(planId: PlanId, currentWebsiteCount: number): boolean {
  const plan = getPlanDefinition(planId);
  return currentWebsiteCount < plan.maxWebsites;
}

export function isIntervalAllowed(planId: PlanId, intervalMinutes: number): boolean {
  const plan = getPlanDefinition(planId);
  return intervalMinutes >= plan.minCheckIntervalMinutes;
}
