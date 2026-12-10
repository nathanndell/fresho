"use client";

import { useFresho } from "@/components/AppContext";
import { alertLabel, daysLeft } from "@/lib/dates";

const KIND_COLOR: Record<string, string> = {
  expired: "var(--coral)",
  today: "var(--yellow)",
  soon: "var(--cyan)",
};

export default function AlertsPage() {
  const { alerts, items, markAlertRead, dismissAlert, markAllAlertsRead, unreadAlerts, setDialog } = useFresho();

  const live = alerts.filter((a) => a.ingredient && a.ingredient.status === "active");

  return (
    <>
      <div className="toolbar">
        <div>
          <h1>Alerts</h1>
          <p className="date" style={{ marginBottom: 0 }}>Checked every morning</p>
        </div>
        {unreadAlerts > 0 && (
          <button className="btn ghost sm" onClick={() => void markAllAlertsRead()}>
            Mark all read
          </button>
        )}
      </div>
      <div style={{ height: "var(--s4)" }} />

      {live.length ? (
        live.map((a) => {
          const d = a.ingredient ? daysLeft(a.ingredient.expiry_date) : 0;
          return (
            <div key={a.id} className={`al${a.is_read ? "" : " unread"}`}>
              <span className="dot" style={{ background: KIND_COLOR[a.kind] }} />
              <button
                style={{ flex: 1, textAlign: "left", minHeight: 0 }}
                onClick={() => {
                  void markAlertRead(a.id);
                  const full = items.find((i) => i.id === a.ingredient_id);
                  if (full) setDialog({ kind: "edit", item: full });
                }}
              >
                <b>{a.ingredient?.name}</b>
                <div className="help" style={{ margin: 0 }}>
                  {alertLabel(d)}
                  {a.is_read ? "" : " · Unread"}
                </div>
              </button>
              <button className="x" onClick={() => void dismissAlert(a.id)} aria-label={`Dismiss alert for ${a.ingredient?.name}`}>
                ✕
              </button>
            </div>
          );
        })
      ) : (
        <p className="help">No alerts. You will be told the day before anything expires.</p>
      )}
    </>
  );
}
