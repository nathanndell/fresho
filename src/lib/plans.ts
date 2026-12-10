import type { Plan } from "./types";

/**
 * Single source of truth for Fresho pricing and plan capabilities.
 *
 * Launching Multi-Site later should be close to a config exercise:
 *  - `businesses.plan` already accepts 'multi_site' (DB check constraint)
 *  - the free-limit trigger already treats every non-free plan as unlimited
 *  - capabilities (sites, seats) are read from here, not hard-coded in the UI
 *  - demand is being validated via the multi_site_waitlist + join RPC
 */
export interface PlanDef {
  id: Plan;
  name: string;
  tagline: string;
  monthlyPrice: number | null; // GBP, null = not on sale yet
  annualPrice: number | null;
  maxSites: number;
  maxSeats: number | null; // null = unlimited/fair-use
  features: string[];
  status: "live" | "waitlist";
}

export const PLANS: Record<Plan, PlanDef> = {
  free: {
    id: "free",
    name: "Free",
    tagline: "For trying Fresho with one small stock list.",
    monthlyPrice: 0,
    annualPrice: 0,
    maxSites: 1,
    maxSeats: 3,
    features: ["10 active ingredients", "Expiry alerts (expired / today / 3 days)", "Barcode scanning", "1 location"],
    status: "live",
  },
  premium: {
    id: "premium",
    name: "Fresho Premium",
    tagline: "Everything a single site needs to stop wasting food.",
    monthlyPrice: 14.99,
    annualPrice: 149,
    maxSites: 1,
    maxSeats: 10,
    features: [
      "Unlimited ingredients",
      "Expiry alerts (expired / today / 3 days)",
      "Barcode scanning with product database",
      "Team invites (up to 10 seats)",
      "Activity log & waste history",
    ],
    status: "live",
  },
  multi_site: {
    id: "multi_site",
    name: "Fresho Multi-Site",
    tagline: "Premium for groups running more than one kitchen.",
    monthlyPrice: null,
    annualPrice: null,
    maxSites: 3,
    maxSeats: 50,
    features: [
      "Everything in Premium",
      "Multiple locations under one account (up to 3 sites, extra sites available at an additional cost)",
      "Group dashboard showing expiring items and waste across all sites",
      "Cross-site waste comparison — see which branch wastes the most",
      "Roles & permissions: staff see their own site, owners and area managers see everything",
      "Consolidated reports and exports covering all locations",
      "Team invites across sites (up to 50 seats)",
      "Priority support",
    ],
    status: "waitlist",
  },
};

export const PLAN_ORDER: Plan[] = ["free", "premium", "multi_site"];

export function isPaidPlan(plan: Plan): boolean {
  return plan !== "free";
}

export function formatGBP(amount: number): string {
  return `£${amount.toFixed(2)}`;
}

/** Yearly saving of annual vs 12× monthly, in GBP. */
export function annualSaving(plan: PlanDef): number {
  if (!plan.monthlyPrice || !plan.annualPrice) return 0;
  return Math.round((plan.monthlyPrice * 12 - plan.annualPrice) * 100) / 100;
}

/** Early-bird waitlist offer: first 20 joiners → 3 months free, next 30 → 1 month free. */
export function offerForPosition(position: number): number {
  if (position <= 20) return 3;
  if (position <= 50) return 1;
  return 0;
}

export function offerMessage(position: number): string {
  const months = offerForPosition(position);
  if (months === 3) return "That earns you your first 3 months of Multi-Site free when it launches.";
  if (months === 1) return "That earns you your first month of Multi-Site free when it launches.";
  return "You're on the launch list — we'll email you the moment Multi-Site opens.";
}
