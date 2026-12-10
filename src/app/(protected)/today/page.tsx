"use client";

import { useMemo } from "react";
import { useFresho } from "@/components/AppContext";
import { StockRow, UseCard } from "@/components/IngredientBits";
import { Artwork } from "@/components/Branding";
import { daysLeft, longDateGB } from "@/lib/dates";

export default function TodayPage() {
  const { items, business } = useFresho();

  const { useNow, comingUp, todayCount, expiredCount } = useMemo(() => {
    const active = items.filter((i) => i.status === "active");
    const useNow = active.filter((i) => daysLeft(i.expiry_date) <= 0);
    const comingUp = active.filter((i) => {
      const d = daysLeft(i.expiry_date);
      return d > 0 && d <= 3;
    });
    return {
      useNow,
      comingUp,
      todayCount: useNow.filter((i) => daysLeft(i.expiry_date) === 0).length,
      expiredCount: useNow.filter((i) => daysLeft(i.expiry_date) < 0).length,
    };
  }, [items]);

  return (
    <>
      <h1>Today</h1>
      <p className="date">
        {longDateGB()} · {business?.name}
      </p>
      <div className="sum">
        <span className="pill">
          <span className="dot" style={{ background: "var(--yellow)" }} />
          {todayCount} to use today
        </span>
        <span className="pill">
          <span className="dot" style={{ background: "var(--coral)" }} />
          {expiredCount} expired
        </span>
      </div>

      <div className="cols">
        <section aria-label="Use today">
          {useNow.length ? (
            <div className="use">
              {useNow.map((i) => (
                <UseCard key={i.id} item={i} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <Artwork />
              <h3>Nothing to use today</h3>
              <p>Everything on your shelves is in date.</p>
            </div>
          )}
        </section>

        <section aria-label="Coming up">
          <h2>Coming up</h2>
          {comingUp.length ? (
            comingUp.map((i) => <StockRow key={i.id} item={i} />)
          ) : (
            <p className="help">Nothing expires in the next 3 days.</p>
          )}
        </section>
      </div>
    </>
  );
}
