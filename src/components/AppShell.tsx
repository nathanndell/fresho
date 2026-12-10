"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFresho } from "./AppContext";
import { AddIngredientDialog, UpgradeDialog } from "./AddIngredientDialog";
import { Brand, Icons } from "./Branding";
import { PLANS } from "@/lib/plans";
import { FREE_LIMIT } from "@/lib/types";

const TABS = [
  { href: "/today", label: "Today", icon: Icons.check },
  { href: "/stock", label: "Stock", icon: Icons.stock },
  { href: "/alerts", label: "Alerts", icon: Icons.bell },
  { href: "/settings", label: "Settings", icon: Icons.gear },
];

export function Meter() {
  const { activeCount, business, setDialog } = useFresho();
  const paidPlan = business && business.plan !== "free" ? business.plan : null;
  const pct = paidPlan ? 100 : Math.min(100, (activeCount / FREE_LIMIT) * 100);
  return (
    <button
      className={`meter${!paidPlan && activeCount >= FREE_LIMIT ? " full" : ""}`}
      onClick={() => setDialog({ kind: "upgrade" })}
      aria-label={
        paidPlan
          ? `${activeCount} ingredients tracked on ${PLANS[paidPlan].name}`
          : `${activeCount} of ${FREE_LIMIT} free ingredients used. See plans`
      }
    >
      <i>
        <b style={{ width: `${pct}%` }} />
      </i>
      {paidPlan ? `${activeCount} tracked · ${PLANS[paidPlan].name.replace("Fresho ", "")}` : `${activeCount} / ${FREE_LIMIT} free`}
    </button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { setDialog, unreadAlerts, loading, error, business, signOut } = useFresho();

  const nav = TABS.map((t) => {
    const current = pathname === t.href || pathname.startsWith(`${t.href}/`);
    return (
      <Link key={t.href} href={t.href} className="tab" aria-current={current ? "page" : undefined}>
        {t.icon}
        {t.label}
        {t.href === "/alerts" && unreadAlerts > 0 && <span className="badge">{unreadAlerts}</span>}
      </Link>
    );
  });

  return (
    <div className="app">
      <aside className="rail">
        <Brand />
        {nav}
        <div className="spacer" />
        {business && <p className="help" style={{ padding: "0 var(--s3)" }}>{business.name}</p>}
        <button className="tab" onClick={() => void signOut()} style={{ justifyContent: "flex-start", padding: "0 var(--s3)" }}>
          Sign out
        </button>
      </aside>
      <div>
        <main>
          <div className="top">
            <Brand />
            <Meter />
          </div>
          {loading ? (
            <div aria-busy="true" aria-label="Loading your stock">
              <div className="skel" style={{ minHeight: 120 }} />
              <div className="skel" />
              <div className="skel" />
            </div>
          ) : error ? (
            <div className="notice error" role="alert">
              <b>We couldn&apos;t load your stock.</b>
              <p className="help">{error}</p>
            </div>
          ) : (
            children
          )}
        </main>
        <nav className="tabs" aria-label="Main">
          {nav}
        </nav>
      </div>

      {pathname !== "/alerts" && (
        <button className="fab" onClick={() => setDialog({ kind: "add" })} aria-label="Add ingredient">
          {Icons.plus} Add ingredient
        </button>
      )}

      <AddIngredientDialog />
      <UpgradeDialog />
    </div>
  );
}
