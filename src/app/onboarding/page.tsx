"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Brand } from "@/components/Branding";
import { isoOffset } from "@/lib/dates";

const DEMO: [string, number][] = [
  ["Double cream", -1],
  ["Chicken thighs", 0],
  ["Fresh basil", 0],
  ["Whole milk 2L", 1],
  ["Free-range eggs x12", 3],
  ["Mozzarella", 5],
  ["Salted butter", 12],
  ["Plain flour 16kg", 90],
];

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [seed, setSeed] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.replace("/login");
        return;
      }
      const { data } = await supabase.from("memberships").select("id").eq("user_id", user.id).limit(1).maybeSingle();
      if (data) {
        router.replace("/today");
        return;
      }
      setChecking(false);
    })();
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give your business a name — your café, bakery, kitchen or shop.");
      return;
    }
    setBusy(true);
    setError(null);
    const supabase = createClient();
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Your session expired. Sign in again.");

      // The auth trigger normally creates the profile; upsert keeps this bulletproof.
      const { error: pErr } = await supabase.from("profiles").upsert({
        id: user.id,
        email: user.email ?? "",
        full_name: (user.user_metadata?.full_name as string | undefined) ?? null,
      });
      if (pErr) throw new Error(pErr.message);

      const { data: biz, error: bErr } = await supabase
        .from("businesses")
        .insert({ name: name.trim(), owner_id: user.id })
        .select("*")
        .single();
      if (bErr) throw new Error(bErr.message);

      if (seed) {
        const rows = DEMO.map(([n, off]) => ({
          business_id: biz.id,
          created_by: user.id,
          name: n,
          expiry_date: isoOffset(off),
          location: "Fridge",
        }));
        const { error: sErr } = await supabase.from("ingredients").insert(rows);
        if (sErr) throw new Error(sErr.message);
      }

      router.replace("/today");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create your business. Try again.");
      setBusy(false);
    }
  }

  if (checking) {
    return (
      <div className="center-state">
        <div className="spin" />
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <h1>Your kitchen, sorted.</h1>
        <p className="help" style={{ margin: 0 }}>
          One business per account in v1. Your team can be invited from Settings once you&apos;re in.
        </p>
        <div className="auth-panel">
          <form onSubmit={onSubmit}>
            <div>
              <label htmlFor="biz">Business name</label>
              <input
                id="biz"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Corner Café"
                autoComplete="organization"
                required
              />
            </div>
            <label className="check" htmlFor="seed">
              <input id="seed" type="checkbox" checked={seed} onChange={(e) => setSeed(e.target.checked)} />
              <span>
                Start with sample stock
                <small>Adds the 8 demo ingredients from the tour so Today isn&apos;t empty. Delete them any time.</small>
              </span>
            </label>
            {error && (
              <p className="help err" role="alert">{error}</p>
            )}
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? "Setting up…" : "Create my business"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
