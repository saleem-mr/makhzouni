"use client";

import * as React from "react";
import { Upload, ImageIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/components/LanguageProvider";
import { categoryLabel, type Lang } from "@/lib/i18n";

export type ProductDraft = {
  id?: string;
  name: string;
  category: string;
  costPrice: number | "";
  sellingPrice: number | "";
  stockQty: number | "";
  lastSoldDate: string;
  mediaAssetPath: string | null;
  barcode?: string | null;
};

export const CATEGORIES = ["ملابس", "إلكترونيات", "تجميل"];

export function emptyDraft(): ProductDraft {
  return {
    name: "",
    category: CATEGORIES[0],
    costPrice: "",
    sellingPrice: "",
    stockQty: "",
    lastSoldDate: new Date().toISOString().slice(0, 10),
    mediaAssetPath: null,
    barcode: null,
  };
}

export function ProductForm({
  initial,
  mode,
  onDone,
  onCancel,
}: {
  initial: ProductDraft;
  mode: "create" | "edit";
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t, lang } = useLanguage() as { t: (k: string, v?: Record<string, string | number>) => string; lang: Lang };
  const [draft, setDraft] = React.useState<ProductDraft>(initial);
  const [uploading, setUploading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const { push } = useToast();

  function set<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch("/api/uploads", { method: "POST", body: fd });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "upload_failed");
      set("mediaAssetPath", d.path);
    } catch (err: any) {
      setError(`${t("productForm.uploadFailed")}: ${err?.message || String(err)}`);
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    setError(null);
    const cost = Number(draft.costPrice);
    const selling = Number(draft.sellingPrice);
    const qty = Number(draft.stockQty);
    if (!draft.name.trim()) return setError(t("productForm.nameRequired"));
    if (!Number.isFinite(cost) || cost < 0) return setError(t("productForm.invalidCost"));
    if (!Number.isFinite(selling) || selling < 0) return setError(t("productForm.invalidSelling"));
    if (selling < cost) return setError(t("productForm.belowCost"));
    if (!Number.isInteger(qty) || qty < 0) return setError(t("productForm.invalidQuantity"));

    const body = {
      name: draft.name.trim(),
      category: draft.category,
      costPrice: cost,
      sellingPrice: selling,
      stockQty: qty,
      lastSoldDate: draft.lastSoldDate,
      mediaAssetPath: draft.mediaAssetPath,
    };

    setSaving(true);
    try {
      const url = mode === "create" ? "/api/products" : `/api/products/${draft.id}`;
      const r = await fetch(url, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "save_failed");
      push(mode === "create" ? t("productForm.created") : t("productForm.updated"), "success");
      onDone();
    } catch (err: any) {
      setError(`${t("productForm.saveFailed")}: ${err?.message || String(err)}`);
    } finally {
      setSaving(false);
    }
  }

  const currency = lang === "ar" ? "د.أ" : "JOD";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-border bg-slate-50/70 p-4">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
          {draft.mediaAssetPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={draft.mediaAssetPath} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="text-muted" size={28} />
          )}
        </div>
        <div className="space-y-2">
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={onPick} />
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
            {uploading ? t("productForm.uploading") : t("productForm.uploadImage")}
          </Button>
          {draft.mediaAssetPath ? (
            <button type="button" className="block text-xs font-semibold text-muted transition hover:text-danger" onClick={() => set("mediaAssetPath", null)}>
              {t("productForm.removeImage")}
            </button>
          ) : (
            <p className="text-xs text-muted">{t("productForm.optionalImage")}</p>
          )}
        </div>
      </div>

      <Field label={t("productForm.name")}>
        <Input value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder={t("productForm.namePlaceholder")} />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t("productForm.category")}>
          <Select value={draft.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{categoryLabel(c, lang)}</option>
            ))}
          </Select>
        </Field>
        <Field label={t("productForm.quantity")}>
          <Input type="number" min={0} value={draft.stockQty} onChange={(e) => set("stockQty", e.target.value === "" ? "" : Number(e.target.value))} placeholder="0" />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={`${t("productForm.costPrice").replace("د.أ", currency)}`}>
          <Input type="number" step="0.01" min={0} value={draft.costPrice} onChange={(e) => set("costPrice", e.target.value === "" ? "" : Number(e.target.value))} />
        </Field>
        <Field label={`${t("productForm.sellingPrice").replace("د.أ", currency)}`}>
          <Input type="number" step="0.01" min={0} value={draft.sellingPrice} onChange={(e) => set("sellingPrice", e.target.value === "" ? "" : Number(e.target.value))} />
        </Field>
      </div>

      <Field label={t("productForm.lastSold")} hint={t("productForm.lastSoldHint")}>
        <Input type="date" value={draft.lastSoldDate} onChange={(e) => set("lastSoldDate", e.target.value)} />
      </Field>

      <Field label={t("productForm.barcode")} hint={draft.barcode ? undefined : t("productForm.barcodeHint")}>
        <Input value={draft.barcode || ""} readOnly dir="ltr" className="font-mono opacity-80" placeholder={t("productForm.barcodeAuto")} />
      </Field>

      {error ? <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 ring-1 ring-red-100">{error}</div> : null}

      <div className="flex flex-wrap justify-end gap-2.5 pt-1">
        <Button type="button" variant="outline" onClick={onCancel}>{t("productForm.cancel")}</Button>
        <Button type="button" onClick={submit} disabled={saving || uploading} className="shadow-lg shadow-primary/20">
          {saving ? <Loader2 size={16} className="animate-spin" /> : null}
          {mode === "create" ? t("productForm.addProduct") : t("productForm.saveChanges")}
        </Button>
      </div>
    </div>
  );
}
