"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { useFresho, type IngredientInput } from "./AppContext";
import { Artwork, Icons } from "./Branding";
import { isoOffset } from "@/lib/dates";
import { isValidBarcode, lookupBarcode } from "@/lib/barcode";
import { PLANS, annualSaving, formatGBP } from "@/lib/plans";
import { CATEGORIES, FREE_LIMIT, LOCATIONS, UNITS, type BarcodeProduct, type Ingredient } from "@/lib/types";

type Step = "choice" | "scan" | "form";

interface Draft {
  name: string;
  expiry_date: string;
  barcode: string;
  brand: string;
  category: string;
  image_url: string;
  quantity: string;
  unit: string;
  location: string;
  opened_date: string;
  notes: string;
}

const emptyDraft: Draft = {
  name: "",
  expiry_date: "",
  barcode: "",
  brand: "",
  category: "",
  image_url: "",
  quantity: "",
  unit: "items",
  location: "Fridge",
  opened_date: "",
  notes: "",
};

export function AddIngredientDialog() {
  const { dialog, setDialog, saveIngredient, deleteItem, supabase, activeCount, business } = useFresho();
  const dlgRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>("choice");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [scanned, setScanned] = useState(false);
  const [foundProduct, setFoundProduct] = useState<BarcodeProduct | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const open = dialog.kind === "add" || dialog.kind === "edit";

  useEffect(() => {
    if (dialog.kind === "edit") {
      const i = dialog.item;
      setEditing(i);
      setScanned(!!i.barcode);
      setFoundProduct(null);
      setDraft({
        name: i.name,
        expiry_date: i.expiry_date,
        barcode: i.barcode ?? "",
        brand: i.brand ?? "",
        category: i.category ?? "",
        image_url: i.image_url ?? "",
        quantity: i.quantity != null ? String(i.quantity) : "",
        unit: i.unit ?? "items",
        location: i.location ?? "Fridge",
        opened_date: i.opened_date ?? "",
        notes: i.notes ?? "",
      });
      setStep("form");
      setError(null);
    } else if (dialog.kind === "add") {
      // Guard the free limit at the door, like the prototype.
      if (business?.plan === "free" && activeCount >= FREE_LIMIT) {
        setDialog({ kind: "upgrade", hitLimit: true });
        return;
      }
      setEditing(null);
      setDraft(emptyDraft);
      setScanned(false);
      setFoundProduct(null);
      setStep("choice");
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog.kind]);

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open, dialog.kind]);

  const close = useCallback(() => setDialog({ kind: "closed" }), [setDialog]);

  const handleBarcode = useCallback(
    async (code: string) => {
      setStep("form");
      setScanned(true);
      setError(null);
      const product = await lookupBarcode(supabase, code);
      setFoundProduct(product);
      setDraft({
        ...emptyDraft,
        barcode: code,
        name: product?.name ?? "",
        brand: product?.brand ?? "",
        category: product?.category ?? "",
        image_url: product?.image_url ?? "",
      });
    },
    [supabase],
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.name.trim()) {
      setError("Give the ingredient a name.");
      return;
    }
    if (!draft.expiry_date) {
      setError("Add the expiry date printed on the pack.");
      return;
    }
    setError(null);
    setSaving(true);
    const input: IngredientInput = {
      name: draft.name,
      expiry_date: draft.expiry_date,
      barcode: draft.barcode || null,
      brand: draft.brand || null,
      category: draft.category || null,
      image_url: draft.image_url || null,
      quantity: draft.quantity === "" ? null : Number(draft.quantity),
      unit: draft.unit || null,
      location: draft.location || null,
      opened_date: draft.opened_date || null,
      notes: draft.notes || null,
    };
    await saveIngredient(input, editing?.id);
    setSaving(false);
  }

  if (dialog.kind === "upgrade") return null;

  return (
    <dialog
      ref={dlgRef}
      aria-label={editing ? "Edit ingredient" : "Add ingredient"}
      onClose={close}
      onClick={(e) => {
        if (e.target === dlgRef.current) close();
      }}
    >
      <div className="sheet">
        <div className="head">
          <h2>
            {step === "choice" && "Add ingredient"}
            {step === "scan" && "Scanning"}
            {step === "form" && (editing ? "Edit ingredient" : scanned ? "Confirm expiry date" : "New ingredient")}
          </h2>
          <button type="button" className="x" onClick={close} aria-label="Close">
            ✕
          </button>
        </div>

        {step === "choice" && (
          <>
            <button className="opt big" onClick={() => setStep("scan")}>
              {Icons.barcode}
              <span>
                <b>Scan barcode</b>
                <small>Identifies the ingredient. You set the date.</small>
              </span>
            </button>
            <button
              className="opt"
              onClick={() => {
                setScanned(false);
                setDraft(emptyDraft);
                setStep("form");
              }}
            >
              {Icons.pencil}
              <span>
                <b>Add manually</b>
                <small>Type the name and date.</small>
              </span>
            </button>
          </>
        )}

        {step === "scan" && <Scanner onCode={handleBarcode} onManual={() => { setScanned(false); setDraft(emptyDraft); setStep("form"); }} />}

        {step === "form" && (
          <form onSubmit={onSubmit} noValidate style={{ display: "grid", gap: "var(--s3)" }}>
            {scanned && !editing && (
              <div className="found">
                {foundProduct?.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={foundProduct.image_url} alt="" />
                ) : (
                  Icons.check
                )}
                <span>
                  {foundProduct
                    ? "Barcode matched. No expiry date on file, so check the pack."
                    : `Barcode ${draft.barcode} isn't in the product database yet — type the name from the pack.`}
                </span>
              </div>
            )}

            <div>
              <label htmlFor="f-name">Ingredient</label>
              <input
                id="f-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                autoComplete="off"
                placeholder="e.g. Whole milk 2L"
                required
              />
            </div>

            <div>
              <label htmlFor="f-expiry">Expiry date (required)</label>
              <input
                id="f-expiry"
                type="date"
                value={draft.expiry_date}
                onChange={(e) => setDraft({ ...draft, expiry_date: e.target.value })}
                aria-invalid={!!error && !draft.expiry_date}
                required
              />
              <div className="chips">
                {[
                  ["Tomorrow", 1],
                  ["+3 days", 3],
                  ["+1 week", 7],
                  ["+2 weeks", 14],
                ].map(([label, days]) => (
                  <button
                    key={label}
                    type="button"
                    className="pill"
                    onClick={() => setDraft({ ...draft, expiry_date: isoOffset(Number(days)) })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid2">
              <div>
                <label htmlFor="f-qty">Quantity</label>
                <input
                  id="f-qty"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={draft.quantity}
                  onChange={(e) => setDraft({ ...draft, quantity: e.target.value })}
                  placeholder="1"
                />
              </div>
              <div>
                <label htmlFor="f-unit">Unit</label>
                <select id="f-unit" value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })}>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid2">
              <div>
                <label htmlFor="f-cat">Category</label>
                <select id="f-cat" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
                  <option value="">Choose…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="f-loc">Stored in</label>
                <select id="f-loc" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })}>
                  {LOCATIONS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid2">
              <div>
                <label htmlFor="f-brand">Brand (optional)</label>
                <input id="f-brand" type="text" value={draft.brand} onChange={(e) => setDraft({ ...draft, brand: e.target.value })} autoComplete="off" />
              </div>
              <div>
                <label htmlFor="f-barcode">Barcode (optional)</label>
                <input id="f-barcode" type="text" inputMode="numeric" value={draft.barcode} onChange={(e) => setDraft({ ...draft, barcode: e.target.value })} autoComplete="off" />
              </div>
            </div>

            <div>
              <label htmlFor="f-notes">Notes (optional)</label>
              <textarea id="f-notes" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="e.g. Open first, use in sandwiches" />
            </div>

            {error && (
              <p className="help err" role="alert">
                {error}
              </p>
            )}

            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Save ingredient"}
            </button>
            {editing && (
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  if (window.confirm(`Delete ${editing.name} permanently?`)) void deleteItem(editing);
                }}
              >
                Delete ingredient
              </button>
            )}
            {!editing && step === "form" && (
              <button type="button" className="btn ghost" onClick={() => setStep("choice")}>
                Back
              </button>
            )}
          </form>
        )}
      </div>
    </dialog>
  );
}

function Scanner({ onCode, onManual }: { onCode: (code: string) => void; onManual: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const seenRef = useRef(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);

  useEffect(() => {
    seenRef.current = false;
    const reader = new BrowserMultiFormatReader();
    let cancelled = false;
    (async () => {
      try {
        const controls = await reader.decodeFromVideoDevice(undefined, videoRef.current ?? undefined, (result) => {
          if (result && !seenRef.current) {
            seenRef.current = true;
            setLooking(true);
            controlsRef.current?.stop();
            void onCode(result.getText());
          }
        });
        if (cancelled) controls.stop();
        else controlsRef.current = controls;
      } catch {
        if (!cancelled) setCamError("Camera unavailable here — type the barcode numbers under the lines instead.");
      }
    })();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
    };
  }, [onCode]);

  return (
    <div style={{ display: "grid", gap: "var(--s3)" }}>
      <div className="view">
        <video ref={videoRef} muted playsInline aria-label="Camera view for barcode scanning" />
        <div className="frame" />
        <div className="l" />
      </div>
      <p className="help" role="status" style={{ margin: 0 }}>
        {looking ? "Barcode found — looking it up…" : "Hold the barcode inside the frame."}
      </p>
      {camError && <p className="help err">{camError}</p>}
      <form
        className="manual-code"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isValidBarcode(manual)) {
            setManualError("Barcodes are 4–32 numbers — check under the barcode lines.");
            return;
          }
          setManualError(null);
          setLooking(true);
          void onCode(manual.trim());
        }}
      >
        <input
          type="text"
          inputMode="numeric"
          placeholder="Or type the barcode number"
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          aria-label="Barcode number"
        />
        <button className="btn ghost" type="submit">
          Look up
        </button>
      </form>
      {manualError && <p className="help err">{manualError}</p>}
      <button className="btn ghost" onClick={onManual}>
        Enter it manually instead
      </button>
    </div>
  );
}

export function UpgradeDialog() {
  const { dialog, setDialog, business, activeCount, toast } = useFresho();
  const router = useRouter();
  const dlgRef = useRef<HTMLDialogElement>(null);
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const open = dialog.kind === "upgrade";

  useEffect(() => {
    const dlg = dlgRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open ]);

  if (!open) return null;
  const hitLimit = dialog.kind === "upgrade" && dialog.hitLimit;
  const premium = PLANS.premium;
  const paid = business && business.plan !== "free";

  return (
    <dialog
      ref={dlgRef}
      aria-label="Fresho Premium"
      onClose={() => setDialog({ kind: "closed" })}
      onClick={(e) => {
        if (e.target === dlgRef.current) setDialog({ kind: "closed" });
      }}
    >
      <div className="up">
        <Artwork />
        <div className="sheet">
          <div className="head">
            <h2>{hitLimit ? `You are using all ${FREE_LIMIT} free slots` : "Fresho Premium"}</h2>
            <button className="x" onClick={() => setDialog({ kind: "closed" })} aria-label="Close" style={{ color: "var(--ink)" }}>
              ✕
            </button>
          </div>
          <p>
            {business?.name ?? "Your business"} is tracking {activeCount} of {FREE_LIMIT} free ingredients
            {paid
              ? ` on ${PLANS[business.plan].name}.`
              : ". Free covers expiry alerts for your first 10. Premium tracks unlimited ingredients and unlocks every feature."}
          </p>
          {!paid && (
            <>
              <div className="seg" role="group" aria-label="Billing period">
                <button aria-pressed={billing === "monthly"} onClick={() => setBilling("monthly")}>
                  Monthly
                </button>
                <button aria-pressed={billing === "annual"} onClick={() => setBilling("annual")}>
                  Annual · save {formatGBP(annualSaving(premium))}
                </button>
              </div>
              <p className="price">
                {billing === "monthly" ? (
                  <>
                    {formatGBP(premium.monthlyPrice!)}
                    <small> / month</small>
                  </>
                ) : (
                  <>
                    {formatGBP(premium.annualPrice!)}
                    <small> / year</small>
                  </>
                )}
              </p>
              <ul style={{ paddingLeft: 20, display: "grid", gap: 6 }}>
                {premium.features.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <button
                className="btn primary"
                onClick={() => {
                  setDialog({ kind: "closed" });
                  toast("Premium checkout opens soon — your free plan hasn't changed.");
                }}
              >
                Get Fresho Premium
              </button>
              <button
                className="btn ghost"
                onClick={() => {
                  setDialog({ kind: "closed" });
                  router.push("/settings#plans");
                }}
              >
                Running multiple sites? Join the Multi-Site waitlist
              </button>
            </>
          )}
          <button className="btn ghost" onClick={() => setDialog({ kind: "closed" })}>
            Not now
          </button>
        </div>
      </div>
    </dialog>
  );
}
