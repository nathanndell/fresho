import { describe, expect, it } from "vitest";
import { alertLabel, daysLeft, expiryLabel, expiryStatus, formatGB, isoOffset } from "./dates";

const today = new Date(2026, 11, 7); // 7 Dec 2026, local

describe("daysLeft", () => {
  it("is 0 for today, negative for past, positive for future", () => {
    expect(daysLeft("2026-12-07", today)).toBe(0);
    expect(daysLeft("2026-12-06", today)).toBe(-1);
    expect(daysLeft("2026-12-25", today)).toBe(18);
  });
  it("handles month boundaries", () => {
    expect(daysLeft("2027-01-02", today)).toBe(26);
  });
});

describe("expiryStatus", () => {
  it("maps day ranges to statuses", () => {
    expect(expiryStatus(-2)).toBe("expired");
    expect(expiryStatus(0)).toBe("today");
    expect(expiryStatus(3)).toBe("soon");
    expect(expiryStatus(4)).toBe("ok");
  });
});

describe("labels", () => {
  it("uses singular/plural correctly", () => {
    expect(expiryLabel(-1)).toBe("Expired 1 day ago");
    expect(expiryLabel(-4)).toBe("Expired 4 days ago");
    expect(expiryLabel(0)).toBe("Use today");
    expect(expiryLabel(1)).toBe("Tomorrow");
    expect(alertLabel(1)).toBe("Expires in 1 day");
  });
  it("formats GB dates", () => {
    expect(formatGB("2026-12-07")).toBe("07/12/2026");
    expect(isoOffset(1, today)).toBe("2026-12-08");
  });
});
