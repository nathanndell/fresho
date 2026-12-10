"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { FREE_LIMIT, type AlertRow, type Business, type Ingredient, type Membership } from "@/lib/types";

export type DialogState =
  | { kind: "closed" }
  | { kind: "add" }
  | { kind: "edit"; item: Ingredient }
  | { kind: "upgrade"; hitLimit?: boolean };

interface ToastState {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export interface IngredientInput {
  name: string;
  expiry_date: string;
  barcode?: string | null;
  brand?: string | null;
  category?: string | null;
  image_url?: string | null;
  quantity?: number | null;
  unit?: string | null;
  location?: string | null;
  opened_date?: string | null;
  notes?: string | null;
}

interface FreshoValue {
  supabase: SupabaseClient;
  user: User | null;
  business: Business | null;
  membership: Membership | null;
  loading: boolean;
  error: string | null;
  items: Ingredient[];
  alerts: AlertRow[];
  activeCount: number;
  unreadAlerts: number;
  refresh: () => Promise<void>;
  refreshBusiness: () => Promise<void>;
  resolveItem: (item: Ingredient, status: "used" | "binned") => Promise<void>;
  restoreItem: (item: Ingredient) => Promise<void>;
  deleteItem: (item: Ingredient) => Promise<void>;
  saveIngredient: (input: IngredientInput, existingId?: string) => Promise<boolean>;
  markAlertRead: (id: string) => Promise<void>;
  dismissAlert: (id: string) => Promise<void>;
  markAllAlertsRead: () => Promise<void>;
  dialog: DialogState;
  setDialog: (d: DialogState) => void;
  toast: (message: string, opts?: { actionLabel?: string; onAction?: () => void }) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<FreshoValue | null>(null);

export function useFresho(): FreshoValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFresho must be used inside <FreshoProvider>");
  return v;
}

const isFreeLimitError = (msg?: string) => !!msg && msg.includes("FREE_LIMIT_REACHED");

export function FreshoProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [membership, setMembership] = useState<Membership | null>(null);
  const [items, setItems] = useState<Ingredient[]>([]);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>({ kind: "closed" });
  const [toastState, setToastState] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const businessRef = useRef<Business | null>(null);
  businessRef.current = business;

  const toast = useCallback<FreshoValue["toast"]>((message, opts) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    const id = Date.now();
    setToastState({ id, message, actionLabel: opts?.actionLabel, onAction: opts?.onAction });
    toastTimer.current = setTimeout(() => setToastState(null), opts?.onAction ? 7000 : 3500);
  }, []);

  const loadAlerts = useCallback(
    async (businessId: string) => {
      // Regenerate expiry alerts in the DB (expired / today / next 3 days), then read them.
      await supabase.rpc("refresh_business_alerts", { p_business_id: businessId });
      const { data } = await supabase
        .from("alerts")
        .select("*, ingredient:ingredients(id,name,expiry_date,status)")
        .eq("business_id", businessId)
        .eq("is_dismissed", false)
        .order("created_at", { ascending: false })
        .limit(60);
      setAlerts((data ?? []) as AlertRow[]);
    },
    [supabase],
  );

  const refresh = useCallback(async () => {
    const b = businessRef.current;
    if (!b) return;
    const { data, error: err } = await supabase
      .from("ingredients")
      .select("*")
      .eq("business_id", b.id)
      .order("expiry_date", { ascending: true });
    if (err) {
      setError(err.message);
      return;
    }
    setItems((data ?? []) as Ingredient[]);
    await loadAlerts(b.id);
  }, [supabase, loadAlerts]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const {
          data: { user: u },
        } = await supabase.auth.getUser();
        if (cancelled) return;
        if (!u) {
          router.replace("/login");
          return;
        }
        setUser(u);

        // Theme: an account preference wins only when this device has none saved.
        try {
          const { applyTheme, storedTheme } = await import("@/lib/theme");
          if (!storedTheme()) {
            const { data: prof } = await supabase
              .from("profiles")
              .select("theme_preference")
              .eq("id", u.id)
              .maybeSingle();
            const pref = (prof as { theme_preference?: string } | null)?.theme_preference;
            if (pref === "light" || pref === "dark") applyTheme(pref);
          }
        } catch {
          // Theme is cosmetic — never block loading the app on it.
        }

        const { data: m, error: mErr } = await supabase
          .from("memberships")
          .select("id,business_id,user_id,role,created_at,business:businesses(*)")
          .eq("user_id", u.id)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (cancelled) return;
        if (mErr) throw new Error(mErr.message);
        if (!m || !(m as unknown as { business?: Business }).business) {
          router.replace("/onboarding");
          return;
        }
        const biz = (m as unknown as { business: Business }).business;
        setMembership(m as unknown as Membership);
        setBusiness(biz);
        businessRef.current = biz;

        const { data: ings, error: iErr } = await supabase
          .from("ingredients")
          .select("*")
          .eq("business_id", biz.id)
          .order("expiry_date", { ascending: true });
        if (iErr) throw new Error(iErr.message);
        if (!cancelled) {
          setItems((ings ?? []) as Ingredient[]);
          await loadAlerts(biz.id);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Something went wrong loading Fresho.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, router, loadAlerts]);

  const refreshBusiness = useCallback(async () => {
    const b = businessRef.current;
    if (!b) return;
    const { data } = await supabase.from("businesses").select("*").eq("id", b.id).single();
    if (data) {
      setBusiness(data as Business);
      businessRef.current = data as Business;
    }
  }, [supabase]);

  const logActivity = useCallback(
    async (action: string, item: Ingredient) => {
      const b = businessRef.current;
      if (!b || !user) return;
      await supabase.from("activity_log").insert({
        business_id: b.id,
        user_id: user.id,
        ingredient_id: action === "deleted" ? null : item.id,
        action,
        ingredient_name: item.name,
      });
    },
    [supabase, user],
  );

  const resolveItem = useCallback<FreshoValue["resolveItem"]>(
    async (item, status) => {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status, resolved_at: new Date().toISOString() } : i)),
      );
      const { error: err } = await supabase
        .from("ingredients")
        .update({ status, resolved_at: new Date().toISOString() })
        .eq("id", item.id);
      if (err) {
        toast(`Could not update ${item.name}.`);
        await refresh();
        return;
      }
      await logActivity(status, item);
      const bid = businessRef.current?.id;
      if (bid) void loadAlerts(bid);
      toast(`${item.name} marked ${status}`, {
        actionLabel: "Undo",
        onAction: () => void restoreItem(item),
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supabase, toast, refresh, logActivity, loadAlerts],
  );

  const restoreItem = useCallback<FreshoValue["restoreItem"]>(
    async (item) => {
      const { error: err } = await supabase
        .from("ingredients")
        .update({ status: "active", resolved_at: null })
        .eq("id", item.id);
      if (err) {
        toast(
          isFreeLimitError(err.message)
            ? `Free limit reached — free a slot before restoring ${item.name}.`
            : `Could not restore ${item.name}.`,
        );
        return;
      }
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, status: "active", resolved_at: null } : i)));
      await logActivity("restored", item);
      await refresh();
      toast(`${item.name} restored`);
    },
    [supabase, toast, logActivity, refresh],
  );

  const deleteItem = useCallback<FreshoValue["deleteItem"]>(
    async (item) => {
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setDialog({ kind: "closed" });
      const { error: err } = await supabase.from("ingredients").delete().eq("id", item.id);
      if (err) {
        toast(`Could not delete ${item.name}.`);
        await refresh();
        return;
      }
      await logActivity("deleted", item);
      await refresh();
      toast(`${item.name} deleted`);
    },
    [supabase, toast, logActivity, refresh],
  );

  const saveIngredient = useCallback<FreshoValue["saveIngredient"]>(
    async (input, existingId) => {
      const b = businessRef.current;
      if (!b || !user) return false;
      const payload = {
        business_id: b.id,
        created_by: user.id,
        name: input.name.trim(),
        barcode: input.barcode || null,
        brand: input.brand || null,
        category: input.category || null,
        image_url: input.image_url || null,
        quantity: input.quantity ?? null,
        unit: input.unit || null,
        location: input.location || null,
        expiry_date: input.expiry_date,
        opened_date: input.opened_date || null,
        notes: input.notes || null,
      };
      const query = existingId
        ? supabase.from("ingredients").update(payload).eq("id", existingId).select("*").single()
        : supabase.from("ingredients").insert(payload).select("*").single();
      const { data, error: err } = await query;
      if (err) {
        if (isFreeLimitError(err.message)) {
          setDialog({ kind: "upgrade", hitLimit: true });
        } else {
          toast(err.message);
        }
        return false;
      }
      const saved = data as Ingredient;
      setItems((prev) => {
        const next = existingId ? prev.map((i) => (i.id === saved.id ? saved : i)) : [...prev, saved];
        return next.sort((a, z) => a.expiry_date.localeCompare(z.expiry_date));
      });
      await logActivity(existingId ? "edited" : "added", saved);
      void loadAlerts(b.id);
      setDialog({ kind: "closed" });
      toast(existingId ? `${saved.name} updated` : `${saved.name} added`);
      return true;
    },
    [supabase, user, toast, logActivity, loadAlerts],
  );

  const markAlertRead = useCallback(
    async (id: string) => {
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
      await supabase.from("alerts").update({ is_read: true }).eq("id", id);
    },
    [supabase],
  );

  const dismissAlert = useCallback(
    async (id: string) => {
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      await supabase.from("alerts").update({ is_dismissed: true }).eq("id", id);
    },
    [supabase],
  );

  const markAllAlertsRead = useCallback(async () => {
    const b = businessRef.current;
    if (!b) return;
    setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
    await supabase.from("alerts").update({ is_read: true }).eq("business_id", b.id).eq("is_read", false);
  }, [supabase]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }, [supabase, router]);

  const activeCount = useMemo(() => items.filter((i) => i.status === "active").length, [items]);
  const unreadAlerts = useMemo(() => alerts.filter((a) => !a.is_read).length, [alerts]);

  const value: FreshoValue = {
    supabase,
    user,
    business,
    membership,
    loading,
    error,
    items,
    alerts,
    activeCount,
    unreadAlerts,
    refresh,
    refreshBusiness,
    resolveItem,
    restoreItem,
    deleteItem,
    saveIngredient,
    markAlertRead,
    dismissAlert,
    markAllAlertsRead,
    dialog,
    setDialog,
    toast,
    signOut,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {toastState && (
        <div className="toast" role="status" key={toastState.id}>
          <span>{toastState.message}</span>
          {toastState.actionLabel && toastState.onAction && (
            <button
              onClick={() => {
                toastState.onAction?.();
                setToastState(null);
              }}
            >
              {toastState.actionLabel}
            </button>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}

export { FREE_LIMIT };
