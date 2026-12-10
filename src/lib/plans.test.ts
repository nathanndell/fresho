import { describe, expect, it } from "vitest";
import { PLANS, annualSaving, formatGBP, isPaidPlan, offerForPosition } from "./plans";

describe("offerForPosition (Multi-Site early bird)", () => {
  it("gives 3 months free to the first 20", () => {
    expect(offerForPosition(1)).toBe(3);
    expect(offerForPosition(20)).toBe(3);
  });
  it("gives 1 month free to positions 21-50", () => {
    expect(offerForPosition(21)).toBe(1);
    expect(offerForPosition(50)).toBe(1);
  });
  it("gives no free months after position 50", () => {
    expect(offerForPosition(51)).toBe(0);
    expect(offerForPosition(500)).toBe(0);
  });
});

describe("plan registry", () => {
  it("has the agreed Premium pricing", () => {
    expect(PLANS.premium.monthlyPrice).toBe(14.99);
    expect(PLANS.premium.annualPrice).toBe(149);
    expect(formatGBP(PLANS.premium.monthlyPrice!)).toBe("£14.99");
    expect(annualSaving(PLANS.premium)).toBe(30.88);
  });
  it("keeps Multi-Site as a waitlist plan with 3 sites", () => {
    expect(PLANS.multi_site.status).toBe("waitlist");
    expect(PLANS.multi_site.monthlyPrice).toBeNull();
    expect(PLANS.multi_site.maxSites).toBe(3);
    expect(PLANS.multi_site.maxSeats).toBeGreaterThan(PLANS.premium.maxSeats!);
  });
  it("treats every non-free plan as paid (site/seat limits come from the registry)", () => {
    expect(isPaidPlan("free")).toBe(false);
    expect(isPaidPlan("premium")).toBe(true);
    expect(isPaidPlan("multi_site")).toBe(true);
  });
});
