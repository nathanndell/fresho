"use client";

import { useState } from "react";
import { useFresho } from "./AppContext";
import { offerMessage } from "@/lib/plans";

interface WaitlistResult {
  position: number;
  offer_months: number;
  already_joined: boolean;
}

export function WaitlistForm() {
  const { supabase, user, business } = useFresho();
  const [email, setEmail] = useState(user?.email ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WaitlistResult | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data, error: err } = await supabase.rpc("join_multi_site_waitlist", {
      p_email: email.trim(),
      p_business_id: business?.id ?? null,
    });
    setBusy(false);
    if (err) {
      setError(err.message.replace(/^.*?:\s*/, ""));
      return;
    }
    setResult(data as WaitlistResult);
  }

  if (result) {
    return (
      <div className="waitlist-result" role="status">
        <b>
          You&apos;re #{result.position} on the Multi-Site waitlist{result.already_joined ? " (you'd already joined)" : ""}.
        </b>
        <p className="help" style={{ margin: "4px 0 0" }}>
          {offerMessage(result.position)} We&apos;ll email {email.trim()} at launch.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: "var(--s2)" }}>
      <div>
        <label htmlFor="wl-email">Join the Multi-Site waitlist</label>
        <input
          id="wl-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@yourbusiness.co.uk"
          autoComplete="email"
          required
        />
      </div>
      <p className="help" style={{ margin: 0 }}>
        Early-bird offer: the <b>first 20</b> sign-ups get their first <b>3 months free</b>, the{" "}
        <b>next 30</b> get their <b>first month free</b>.
      </p>
      {error && (
        <p className="help err" role="alert">
          {error}
        </p>
      )}
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? "Joining…" : "Join the waitlist"}
      </button>
    </form>
  );
}
