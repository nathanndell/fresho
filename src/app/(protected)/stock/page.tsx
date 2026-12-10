"use client";

import { useMemo, useState } from "react";
import { useFresho } from "@/components/AppContext";
import { StockRow } from "@/components/IngredientBits";
import { daysLeft, expiryStatus } from "@/lib/dates";

type Filter = "all" | "expired" | "soon" | "ok" | "used" | "binned";
type Sort = "expiry" | "name" | "added";

const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["expired", "Expired"],
  ["soon", "Expiring soon"],
  ["ok", "In date"],
  ["used", "Used"],
  ["binned", "Binned"],
];

export default function StockPage() {
  const { items } = useFresho();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("expiry");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((i) => {
      if (q && !`${i.name} ${i.brand ?? ""} ${i.category ?? ""} ${i.barcode ?? ""}`.toLowerCase().includes(q))
        return false;
      if (filter === "all") return i.status === "active";
      if (filter === "used" || filter === "binned") return i.status === filter;
      if (i.status !== "active") return false;
      const s = expiryStatus(daysLeft(i.expiry_date));
      return filter === "soon" ? s === "soon" || s === "today" : s === filter;
    });
    return filtered.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "added"
          ? b.created_at.localeCompare(a.created_at)
          : a.expiry_date.localeCompare(b.expiry_date),
    );
  }, [items, filter, query, sort]);

  const activeTotal = items.filter((i) => i.status === "active").length;

  return (
    <>
      <h1>Stock</h1>
      <p className="date">{activeTotal} ingredients tracked</p>

      <div className="searchbar">
        <input
          type="text"
          placeholder="Search name, brand, barcode…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search stock"
        />
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort stock">
          <option value="expiry">Expires first</option>
          <option value="name">Name A–Z</option>
          <option value="added">Recently added</option>
        </select>
      </div>

      <div className="filters" role="group" aria-label="Filter">
        {FILTERS.map(([key, label]) => (
          <button key={key} className="f" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      {visible.length ? (
        visible.map((i) => <StockRow key={i.id} item={i} showRemove />)
      ) : (
        <p className="help">
          {query ? `Nothing matches “${query}”.` : "No ingredients match this filter. Tap “Add ingredient” to track your first one."}
        </p>
      )}
    </>
  );
}
