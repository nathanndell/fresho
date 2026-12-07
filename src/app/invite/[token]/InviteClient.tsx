"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Brand } from "@/components/Branding";

export function InviteClient({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function accept() {
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
      return;
    }
    const { error: err } = await supabase.rpc("accept_business_invite", { p_token: token });
    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    setDone(true);
    setTimeout(() => router.replace("/today"), 900);
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <h1>You&apos;re invited.</h1>
        <p className="help" style={{ margin: 0 }}>
          Join the team on Fresho to track stock and expiry dates together. The invite only works for the email it was sent to.
        </p>
        <div className="auth-panel">
          {done ? (
            <p role="status">Invite accepted — taking you to Today…</p>
          ) : (
            <button className="btn primary" onClick={() => void accept()} disabled={busy}>
              {busy ? "Joining…" : "Accept invite"}
            </button>
          )}
          {error && (
            <p className="help err" role="alert">{error}</p>
          )}
          <p className="switch" style={{ margin: 0 }}>
            Wrong account? <Link href="/login">Sign in with the invited email</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
