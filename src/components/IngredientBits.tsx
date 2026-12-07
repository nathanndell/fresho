"use client";

import { useFresho } from "./AppContext";
import { daysLeft, expiryLabel, expiryStatus, formatGB } from "@/lib/dates";
import type { Ingredient } from "@/lib/types";

export function qtyText(i: Ingredient): string | null {
  if (i.quantity == null) return i.location;
  const q = `${i.quantity}${i.unit ? ` ${i.unit}` : ""}`;
  return i.location ? `${q} · ${i.location}` : q;
}

export function UseCard({ item }: { item: Ingredient }) {
  const { resolveItem } = useFresho();
  const d = daysLeft(item.expiry_date);
  const s = expiryStatus(d);
  const meta = [qtyText(item), item.category].filter(Boolean).join(" · ");
  return (
    <article className={`card ${s}`}>
      <h3>{item.name}</h3>
      <div className="why">
        {s === "expired" ? (
          <>Expired {d === -1 ? "1 day" : `${-d} days`} ago. Bin it or use it now.</>
        ) : (
          "Use today"
        )}
        {meta && <span className="meta">{meta}</span>}
      </div>
      <div className="acts">
        <button className="btn dark" onClick={() => void resolveItem(item, "used")}>
          Used
        </button>
        <button className="btn line" onClick={() => void resolveItem(item, "binned")}>
          Binned
        </button>
      </div>
    </article>
  );
}

export function StockRow({ item, showRemove = false }: { item: Ingredient; showRemove?: boolean }) {
  const { setDialog, resolveItem } = useFresho();
  const d = daysLeft(item.expiry_date);
  const s = item.status !== "active" ? item.status : expiryStatus(d);
  const label = item.status === "used" ? "Used" : item.status === "binned" ? "Binned" : expiryLabel(d);
  const sub = [formatGB(item.expiry_date), qtyText(item)].filter(Boolean).join(" · ");

  return (
    <div className="row">
      {item.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="thumb" src={item.image_url} alt="" loading="lazy" />
      )}
      <button
        className="n"
        style={{ textAlign: "left", minHeight: 0 }}
        onClick={() => setDialog({ kind: "edit", item })}
        aria-label={`Edit ${item.name}`}
      >
        {item.name}
        <small>{sub}</small>
      </button>
      <span className={`tag t-${s}`}>{label}</span>
      {showRemove && item.status === "active" && (
        <button className="x" onClick={() => void resolveItem(item, "binned")} aria-label={`Remove ${item.name}`}>
          ✕
        </button>
      )}
    </div>
  );
}
