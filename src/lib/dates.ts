export type ExpiryStatus = "expired" | "today" | "soon" | "ok";

export function isoOffset(days: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
}

/** Whole days from today (local) until an ISO yyyy-mm-dd date. Negative = past. */
export function daysLeft(expiryISO: string, today = new Date()): number {
  const [y, m, d] = expiryISO.split("-").map(Number);
  const expiry = new Date(y, (m ?? 1) - 1, d ?? 1);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((expiry.getTime() - start.getTime()) / 86_400_000);
}

export function expiryStatus(days: number): ExpiryStatus {
  if (days < 0) return "expired";
  if (days === 0) return "today";
  if (days <= 3) return "soon";
  return "ok";
}

export function expiryLabel(days: number): string {
  if (days < 0) return `Expired ${-days} ${days === -1 ? "day" : "days"} ago`;
  if (days === 0) return "Use today";
  if (days === 1) return "Tomorrow";
  return `In ${days} days`;
}

export function alertLabel(days: number): string {
  if (days < 0) return `Expired ${-days} ${days === -1 ? "day" : "days"} ago`;
  if (days === 0) return "Expires today";
  return `Expires in ${days} ${days === 1 ? "day" : "days"}`;
}

/** 2026-12-07 -> 07/12/2026 (en-GB short date, as in the prototype) */
export function formatGB(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

export function longDateGB(d = new Date()): string {
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
