"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, X, Loader2, Send, Heart, MessageCircle, Repeat2, ImageIcon, Rocket, ShieldCheck, BadgePercent } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/components/LanguageProvider";
import { jod, dt } from "@/lib/format";

type Row = {
  id: string;
  kind: string;
  productName: string;
  productId: string;
  oldPrice: number | null;
  newPrice: number | null;
  discountPct: number | null;
  platform: string | null;
  postText: string | null;
  mediaPath: string | null;
  status: string;
  decidedAt?: string | null;
  publishedUrl?: string | null;
};

export default function PostsPage() {
  const { t, lang } = useLanguage();
  const [tab, setTab] = React.useState<"pending" | "published">("pending");
  const [pending, setPending] = React.useState<Row[]>([]);
  const [published, setPublished] = React.useState<Row[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [reject, setReject] = React.useState<Row | null>(null);
  const { push } = useToast();

  const load = React.useCallback(async () => {
    setLoading(true);
    const [a, b] = await Promise.all([
      fetch("/api/actions?status=pending", { cache: "no-store" }).then((r) => r.json()),
      // "done" = completed discounts: published (price + post) AND applied (price only).
      fetch("/api/actions?status=done", { cache: "no-store" }).then((r) => r.json()),
    ]);
    setPending((a.actions || []).filter((x: Row) => x.kind === "discount"));
    setPublished((b.actions || []).filter((x: Row) => x.kind === "discount"));
    setLoading(false);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function act(id: string, kind: "approve" | "reject", publish?: boolean) {
    setBusy(id);
    try {
      const qs = kind === "approve" && typeof publish === "boolean" ? `?publish=${publish ? 1 : 0}` : "";
      const r = await fetch(`/api/actions/${id}/${kind}${qs}`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "failed");
      if (kind === "reject") push(t("posts.rejectedToast"), "info");
      else if (publish) push(t("posts.publishedToast"), "success");
      else push(t("posts.priceOnlyToast"), "success");
      setReject(null);
      await load();
    } catch (e: any) {
      push(`${t("common.errorPrefix")}: ${e?.message || String(e)}`, "error");
    } finally {
      setBusy(null);
    }
  }

  const rows = tab === "pending" ? pending : published;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <div className="eyebrow">
            <Send size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("posts.title")}</h1>
          <p className="mt-1.5 text-sm leading-7 text-muted">{t("posts.subtitle")}</p>
        </div>
        <Link href="/run" className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2.5 text-sm font-extrabold text-primary-ink shadow-lg shadow-primary/20 transition hover:opacity-90">
          <Send size={16} /> {t("posts.newChat")}
        </Link>
      </header>

      <div className="inline-flex rounded-xl border border-border bg-slate-50 p-1">
        <button onClick={() => setTab("pending")} className={`rounded-lg px-4 py-1.5 text-sm font-extrabold transition ${tab === "pending" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>
          {t("posts.tabPending")} ({pending.length})
        </button>
        <button onClick={() => setTab("published")} className={`rounded-lg px-4 py-1.5 text-sm font-extrabold transition ${tab === "published" ? "bg-white text-ink shadow-sm" : "text-muted"}`}>
          {t("posts.tabPublished")} ({published.length})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-muted">
          <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
        </div>
      ) : rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-14 text-center text-muted sm:p-16">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
            {tab === "pending" ? <Send size={30} /> : <Rocket size={30} />}
          </span>
          <p className="max-w-md font-medium leading-7">{tab === "pending" ? t("posts.empty") : t("posts.emptyPublished")}</p>
          <Link href="/run" className="text-sm font-extrabold text-primary hover:underline">
            {t("posts.openAgent")} {lang === "ar" ? "←" : "→"}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {rows.map((a) => (
            <article key={a.id} className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
              <div className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-xs font-extrabold text-white">م</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-ink">{t("brand.name")}</div>
                  <div className="text-[11px] text-muted">@{a.platform || "bluesky"} · {tab === "pending" ? t("posts.preview") : dt(a.decidedAt, lang)}</div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tab === "pending" ? "bg-amber-100 text-amber-700" : a.status === "applied" ? "bg-sky-100 text-sky-700" : "bg-emerald-100 text-emerald-700"}`}>
                  {tab === "pending" ? t("posts.pending") : a.status === "applied" ? t("posts.badgeApplied") : t("posts.tabPublished")}
                </span>
              </div>

              <div className="whitespace-pre-wrap px-4 pb-3 text-sm leading-7 text-slate-800">{a.postText}</div>

              {a.mediaPath ? (
                <div className="relative mx-4 overflow-hidden rounded-xl border border-border bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.mediaPath} alt="" className="h-56 w-full object-cover" />
                </div>
              ) : (
                <div className="mx-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-slate-50 py-6 text-xs text-muted">
                  <ImageIcon size={16} /> {t("posts.noImage")}
                </div>
              )}

              <div className="mx-4 mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm">
                <span className="text-muted line-through tnum">{jod(a.oldPrice, lang)}</span>
                <span className="font-extrabold text-primary tnum">{jod(a.newPrice, lang)}</span>
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-extrabold text-red-700 tnum">−{a.discountPct}%</span>
              </div>

              <div className="flex items-center gap-6 px-4 py-3 text-muted">
                <span className="flex items-center gap-1 text-xs"><Heart size={15} /></span>
                <span className="flex items-center gap-1 text-xs"><MessageCircle size={15} /></span>
                <span className="flex items-center gap-1 text-xs"><Repeat2 size={15} /></span>
                <span className="flex items-center gap-1 text-xs"><Send size={15} /></span>
              </div>

              {tab === "pending" ? (
                <div className="space-y-2 border-t border-border p-3">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="success" className="flex-1" onClick={() => act(a.id, "approve", true)} disabled={busy === a.id}>
                      {busy === a.id ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                      {t("posts.approveAndPublish")}
                    </Button>
                    <Button variant="outline" className="flex-1" onClick={() => act(a.id, "approve", false)} disabled={busy === a.id}>
                      <BadgePercent size={16} /> {t("posts.approvePriceOnly")}
                    </Button>
                  </div>
                  <Button variant="outline" className="w-full" onClick={() => setReject(a)} disabled={busy === a.id}>
                    <X size={16} /> {t("posts.reject")}
                  </Button>
                </div>
              ) : a.status === "applied" ? (
                <div className="flex items-center gap-2 border-t border-border p-3 text-xs font-extrabold text-sky-700">
                  <BadgePercent size={14} /> {t("posts.priceOnlyNote")}
                </div>
              ) : (
                <div className="flex items-center gap-4 border-t border-border p-3 text-xs">
                  <Link href={`/published/${a.id}`} className="inline-flex items-center gap-1 font-extrabold text-primary hover:underline">
                    <ShieldCheck size={13} /> {t("posts.offerPage")}
                  </Link>
                  {a.publishedUrl ? (
                    <a href={a.publishedUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">
                      {t("posts.external")} <Send size={12} />
                    </a>
                  ) : null}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(reject)}
        onClose={() => setReject(null)}
        title={t("posts.rejectConfirmTitle")}
        footer={
          <>
            <Button variant="outline" onClick={() => setReject(null)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={() => reject && act(reject.id, "reject")} disabled={busy === reject?.id}>
              {busy === reject?.id ? <Loader2 size={16} className="animate-spin" /> : <X size={16} />}
              {t("posts.reject")}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-7 text-muted">{t("posts.rejectConfirm", { name: reject?.productName || "" })}</p>
      </Modal>
    </div>
  );
}