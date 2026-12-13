"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, X, Loader2, Inbox, ExternalLink, Bot, Upload, ImageIcon, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/components/LanguageProvider";
import { categoryLabel } from "@/lib/i18n";
import { jod, num } from "@/lib/format";

type Row = {
  id: string;
  kind: string;
  productName: string;
  costPrice: number | null;
  newPrice: number | null;
  mediaPath: string | null;
  payload: {
    name?: string;
    category?: string;
    costPrice?: number;
    sellingPrice?: number;
    stockQty?: number;
    sourceUrl?: string;
    rationale?: string;
    imagePath?: string;
  } | null;
  status: string;
};

export default function ApprovalsPage() {
  const { t, lang } = useLanguage();
  const [rows, setRows] = React.useState<Row[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [confirmReject, setConfirmReject] = React.useState<Row | null>(null);
  const [uploading, setUploading] = React.useState<string | null>(null);
  const { push } = useToast();

  const load = React.useCallback(async () => {
    setLoading(true);
    const r = await fetch("/api/actions?status=pending", { cache: "no-store" });
    const d = await r.json();
    // Approvals inbox = sourcing proposals (discount posts live on /posts).
    setRows((d.actions || []).filter((a: Row) => a.kind === "sourcing"));
    setLoading(false);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, kind: "approve" | "reject") {
    setBusy(id);
    try {
      const r = await fetch(`/api/actions/${id}/${kind}`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      push(kind === "approve" ? t("approvals.addApproved") : t("approvals.rejected"), kind === "approve" ? "success" : "info");
      setConfirmReject(null);
      await load();
    } catch (e: any) {
      push(`${t("approvals.failed")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(null);
    }
  }

  async function uploadImage(id: string, file: File) {
    setUploading(id);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const up = await fetch("/api/uploads", { method: "POST", body: fd });
      const ud = await up.json();
      if (!up.ok) throw new Error(ud.error || "upload_failed");
      const patch = await fetch(`/api/actions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imagePath: ud.path }),
      });
      if (!patch.ok) throw new Error("patch_failed");
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, mediaPath: ud.path } : r)));
      push(t("approvals.imageUpdated"), "success");
    } catch (e: any) {
      push(`${t("common.errorPrefix")}: ${e?.message || String(e)}`, "error");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <div className="eyebrow">
            <ShieldCheck size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("approvals.title")}</h1>
          <p className="mt-1.5 text-sm leading-7 text-muted">{t("approvals.subtitle")}</p>
        </div>
        <Link href="/run" className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-extrabold text-primary-ink shadow-lg shadow-primary/20 transition hover:opacity-90">
          <Bot size={16} /> {t("approvals.newChat")}
        </Link>
      </header>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted">
          <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-14 text-center text-muted sm:p-16">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
            <Inbox size={30} />
          </span>
          <p className="max-w-md font-medium leading-7">{t("approvals.empty")}</p>
          <Link href="/run" className="text-sm font-extrabold text-primary hover:underline">
            {t("approvals.runAgent")} {lang === "ar" ? "←" : "→"}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {rows.map((a) => {
            const p = a.payload;
            const img = a.mediaPath;
            return (
              <article key={a.id} className="card flex flex-col overflow-hidden">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-muted">
                      <ImageIcon size={30} />
                      <span className="text-xs">{t("approvals.noImage")}</span>
                    </div>
                  )}
                  <label className="absolute end-2 top-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm backdrop-blur hover:bg-white">
                    {uploading === a.id ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                    {t("approvals.changeImage")}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && uploadImage(a.id, e.target.files[0])}
                    />
                  </label>
                  <span className="absolute start-2 top-2 rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                    {t("approvals.sourcingProposal")}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="truncate text-[17px] font-extrabold text-ink" title={a.productName}>{a.productName}</div>
                  <div className="text-xs text-muted">{p?.category ? categoryLabel(p.category, lang) : ""}</div>
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-lg font-extrabold text-primary tnum">{jod(a.newPrice, lang)}</span>
                    <span className="text-xs text-muted tnum">{t("approvals.cost")} {jod(a.costPrice, lang)}</span>
                    {typeof p?.stockQty === "number" ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 tnum">{num(p.stockQty, lang)} {t("approvals.pieces")}</span>
                    ) : null}
                  </div>
                  {p?.rationale ? (
                    <p className="line-clamp-3 text-xs leading-6 text-slate-600">{p.rationale}</p>
                  ) : null}
                  {p?.sourceUrl ? (
                    <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-extrabold text-primary hover:underline">
                      <ExternalLink size={12} /> {t("approvals.source")}
                    </a>
                  ) : null}
                </div>

                <div className="mt-auto flex gap-2 border-t border-border bg-slate-50/60 p-3">
                  <Button variant="success" className="flex-1" onClick={() => act(a.id, "approve")} disabled={busy === a.id}>
                    {busy === a.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    {t("approvals.addToInventory")}
                  </Button>
                  <Button variant="outline" onClick={() => setConfirmReject(a)} disabled={busy === a.id}>
                    <X size={16} /> {t("approvals.reject")}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(confirmReject)}
        onClose={() => setConfirmReject(null)}
        title={t("approvals.confirmRejectTitle")}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmReject(null)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={() => confirmReject && act(confirmReject.id, "reject")} disabled={busy === confirmReject?.id}>
              {busy === confirmReject?.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
              {t("approvals.reject")}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-7 text-muted">{t("approvals.rejectConfirm", { name: confirmReject?.productName || "" })}</p>
      </Modal>
    </div>
  );
}