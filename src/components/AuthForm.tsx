"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Brand } from "./Branding";

function AuthFormInner({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || (mode === "signup" ? "/onboarding" : "/today");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (mode === "signup" && password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return;
    }
    setBusy(true);
    const supabase = createClient();
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/onboarding")}`,
          },
        });
        if (err) throw err;
        if (data.session) {
          router.replace("/onboarding");
          router.refresh();
        } else {
          setNotice("Account created — check your email to confirm it, then sign in to set up your business.");
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        router.replace(next.startsWith("/") ? next : "/today");
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Brand />
        <h1>{mode === "signup" ? "Start tracking." : "Welcome back."}</h1>
        <p className="help" style={{ margin: 0 }}>
          {mode === "signup"
            ? "Scan ingredients, confirm the date, and see what to use today."
            : "Your shelves, exactly as you left them."}
        </p>
        <div className="auth-panel">
          <form onSubmit={onSubmit}>
            {mode === "signup" && (
              <div>
                <label htmlFor="auth-name">Your name</label>
                <input id="auth-name" type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Alex Morgan" />
              </div>
            )}
            <div>
              <label htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@yourcafe.co.uk" required />
            </div>
            <div>
              <label htmlFor="auth-pass">Password</label>
              <input
                id="auth-pass"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
                required
              />
            </div>
            {error && (
              <p className="help err" role="alert">{error}</p>
            )}
            {notice && (
              <div className="notice success" role="status" style={{ margin: 0 }}>{notice}</div>
            )}
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? "One moment…" : mode === "signup" ? "Create free account" : "Sign in"}
            </button>
          </form>
        </div>
        <p className="switch">
          {mode === "signup" ? (
            <>Already use Fresho? <Link href="/login">Sign in</Link></>
          ) : (
            <>New to Fresho? <Link href="/signup">Create a free account</Link></>
          )}
        </p>
        <p className="switch" style={{ fontSize: 14 }}>
          Free for your first 10 ingredients. No card required.
        </p>
      </div>
    </div>
  );
}

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  return (
    <Suspense fallback={<div className="center-state"><div className="spin" /></div>}>
      <AuthFormInner mode={mode} />
    </Suspense>
  );
}
