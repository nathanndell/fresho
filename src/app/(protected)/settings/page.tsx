"use client";

import { useCallback, useEffect, useState } from "react";
import { useFresho } from "@/components/AppContext";
import { WaitlistForm } from "@/components/WaitlistForm";
import { PLANS, PLAN_ORDER, annualSaving, formatGBP } from "@/lib/plans";
import { useTheme, type Theme } from "@/lib/theme";
import { FREE_LIMIT, type ActivityRow, type InviteRow, type MemberRow } from "@/lib/types";

export default function SettingsPage() {
  const { supabase, user, business, membership, activeCount, setDialog, toast, signOut, refreshBusiness } = useFresho();
  const [bizName, setBizName] = useState("");
  const [savingBiz, setSavingBiz] = useState(false);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [invites, setInvites] = useState<InviteRow[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"manager" | "staff">("staff");
  const [inviting, setInviting] = useState(false);

  const [theme, setThemeState] = useTheme();
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  const canManage = membership?.role === "owner" || membership?.role === "manager";
  const currentPlan = business?.plan ?? "free";
  const isPaid = currentPlan !== "free";

  async function changeTheme(t: Theme) {
    setThemeState(t);
    if (user) {
      await supabase.from("profiles").update({ theme_preference: t }).eq("id", user.id);
    }
    toast(t === "light" ? "Light mode on" : "Dark mode on");
  }

  const load = useCallback(async () => {
    if (!business) return;
    const [m, inv, act] = await Promise.all([
      supabase
        .from("memberships")
        .select("id,role,user_id,profile:profiles(email,full_name)")
        .eq("business_id", business.id)
        .order("created_at"),
      supabase
        .from("business_invites")
        .select("id,email,role,token,expires_at,accepted_at,created_at")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("activity_log")
        .select("id,action,ingredient_name,created_at")
        .eq("business_id", business.id)
        .order("created_at", { ascending: false })
        .limit(12),
    ]);
    setMembers((m.data ?? []) as unknown as MemberRow[]);
    setInvites((inv.data ?? []) as InviteRow[]);
    setActivity((act.data ?? []) as ActivityRow[]);
  }, [supabase, business]);

  useEffect(() => {
    setBizName(business?.name ?? "");
    void load();
  }, [business?.name, load]);

  async function saveBusiness(e: React.FormEvent) {
    e.preventDefault();
    if (!business || !bizName.trim()) return;
    setSavingBiz(true);
    const { error } = await supabase.from("businesses").update({ name: bizName.trim() }).eq("id", business.id);
    setSavingBiz(false);
    if (error) toast(error.message);
    else {
      await refreshBusiness();
      toast("Business name updated");
    }
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!business || !user || !inviteEmail.trim()) return;
    setInviting(true);
    const { error } = await supabase.from("business_invites").insert({
      business_id: business.id,
      email: inviteEmail.trim().toLowerCase(),
      role: inviteRole,
      invited_by: user.id,
    });
    setInviting(false);
    if (error) {
      toast(error.message);
      return;
    }
    setInviteEmail("");
    toast("Invite created — share the link below (email sending arrives in v1.1)");
    await load();
  }

  function inviteLink(token: string) {
    return `${window.location.origin}/invite/${token}`;
  }

  return (
    <>
      <h1>Settings</h1>
      <p className="date">{business?.name}</p>

      <section className="panel" aria-label="Appearance">
        <h2>Appearance</h2>
        <div className="seg" role="group" aria-label="Colour theme">
          <button aria-pressed={theme === "dark"} onClick={() => void changeTheme("dark")}>
            Dark
          </button>
          <button aria-pressed={theme === "light"} onClick={() => void changeTheme("light")}>
            Light
          </button>
        </div>
        <p className="help" style={{ margin: 0 }}>
          Dark is Fresho&apos;s kitchen-at-6am original. Your choice is saved on this device and to your account.
        </p>
      </section>

      <section className="panel" aria-label="Business">
        <h2>Business</h2>
        <form onSubmit={saveBusiness} style={{ display: "grid", gap: "var(--s3)" }}>
          <div>
            <label htmlFor="biz-name">Business name</label>
            <input id="biz-name" type="text" value={bizName} onChange={(e) => setBizName(e.target.value)} disabled={!canManage} />
            {!canManage && <p className="help">Only owners and managers can rename the business.</p>}
          </div>
          {canManage && (
            <button className="btn primary" type="submit" disabled={savingBiz}>
              {savingBiz ? "Saving…" : "Save business"}
            </button>
          )}
        </form>
        <div>
          <div className="kv"><span>Signed in as</span><b>{user?.email}</b></div>
          <div className="kv"><span>Your role</span><b style={{ textTransform: "capitalize" }}>{membership?.role}</b></div>
          <div className="kv"><span>Active ingredients</span><b>{activeCount}{isPaid ? "" : ` / ${FREE_LIMIT}`}</b></div>
        </div>
      </section>

      <section className="panel" id="plans" aria-label="Plan and billing">
        <h2>Plan &amp; billing</h2>
        <p className="help" style={{ margin: 0 }}>
          You&apos;re on <b style={{ color: "var(--text)" }}>{PLANS[currentPlan].name}</b>. Premium checkout opens soon — prices below are final.
        </p>
        <div className="seg" role="group" aria-label="Billing period">
          <button aria-pressed={billing === "monthly"} onClick={() => setBilling("monthly")}>
            Monthly
          </button>
          <button aria-pressed={billing === "annual"} onClick={() => setBilling("annual")}>
            Annual · save {formatGBP(annualSaving(PLANS.premium))}
          </button>
        </div>

        <div className="plans">
          {PLAN_ORDER.map((id) => {
            const plan = PLANS[id];
            const isCurrent = id === currentPlan;
            return (
              <article key={id} className={`plan-card${isCurrent ? " current" : ""}`}>
                {plan.status === "waitlist" ? (
                  <span className="plan-badge soon">Coming soon</span>
                ) : isCurrent ? (
                  <span className="plan-badge">Current plan</span>
                ) : null}
                <h3>{plan.name}</h3>
                <p className="tagline">{plan.tagline}</p>
                {plan.id === "premium" ? (
                  <p className="plan-price">
                    {billing === "monthly" ? formatGBP(plan.monthlyPrice!) : formatGBP(plan.annualPrice!)}
                    <small>{billing === "monthly" ? " / month" : " / year"}</small>
                  </p>
                ) : plan.monthlyPrice !== null ? (
                  <p className="plan-price">
                    {formatGBP(plan.monthlyPrice)}
                    <small> forever</small>
                  </p>
                ) : (
                  <p className="plan-price">
                    Waitlist<small> pricing at launch</small>
                  </p>
                )}
                <ul>
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                {isCurrent ? (
                  <button className="btn ghost" disabled>
                    Current plan
                  </button>
                ) : plan.id === "premium" ? (
                  <button className="btn primary" onClick={() => setDialog({ kind: "upgrade" })}>
                    Get Premium
                  </button>
                ) : plan.id === "multi_site" ? (
                  <WaitlistForm />
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel" aria-label="Team">
        <h2>Team</h2>
        {members.map((m) => (
          <div className="member" key={m.id}>
            <div className="n">
              {m.profile?.full_name || m.profile?.email || "Team member"}
              <small>{m.profile?.email}</small>
            </div>
            <span className="role">{m.role}</span>
          </div>
        ))}

        {canManage ? (
          <form onSubmit={sendInvite} style={{ display: "grid", gap: "var(--s3)" }}>
            <div>
              <label htmlFor="inv-email">Invite by email</label>
              <input
                id="inv-email"
                type="email"
                placeholder="cook@example.co.uk"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
              <p className="help">v1 uses shareable invite links — email delivery lands in v1.1. The link only works for this exact email address.</p>
            </div>
            <div className="grid2">
              <div>
                <label htmlFor="inv-role">Role</label>
                <select id="inv-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "manager" | "staff")}>
                  <option value="staff">Staff</option>
                  <option value="manager">Manager</option>
                </select>
              </div>
              <div style={{ display: "flex", alignItems: "end" }}>
                <button className="btn primary" type="submit" disabled={inviting} style={{ width: "100%" }}>
                  {inviting ? "Creating…" : "Create invite"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <p className="help">Ask an owner or manager to invite new team members.</p>
        )}

        {invites.filter((i) => !i.accepted_at).map((inv) => (
          <div className="member" key={inv.id}>
            <div className="n">
              {inv.email}
              <small>Expires {new Date(inv.expires_at).toLocaleDateString("en-GB")}</small>
            </div>
            <span className="role">{inv.role}</span>
            <button
              className="btn ghost sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(inviteLink(inv.token));
                  toast("Invite link copied");
                } catch {
                  toast(inviteLink(inv.token));
                }
              }}
            >
              Copy link
            </button>
          </div>
        ))}
      </section>

      <section className="panel" aria-label="Recent activity">
        <h2>Recent activity</h2>
        {activity.length ? (
          activity.map((a) => (
            <div className="kv" key={a.id}>
              <span style={{ textTransform: "capitalize" }}>
                {a.action} {a.ingredient_name ? `· ${a.ingredient_name}` : ""}
              </span>
              <span className="help" style={{ margin: 0 }}>
                {new Date(a.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          ))
        ) : (
          <p className="help">Nothing yet — add, use or bin an ingredient and it will show here.</p>
        )}
      </section>

      <button className="btn ghost" onClick={() => void signOut()} style={{ width: "100%" }}>
        Sign out
      </button>
    </>
  );
}
