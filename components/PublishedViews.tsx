"use client";

import Link from "next/link";
import { Rocket, ExternalLink, ShieldCheck, ArrowLeft, ArrowRight } from "lucide-react";
import { jod, dt } from "@/lib/format";
import { useLanguage } from "@/components/LanguageProvider";
import { categoryLabel } from "@/lib/i18n";

export type PublishedRow = {
  id: string;
  productId: string;
  productName: string;
  category: string | null;
  oldPrice: number | null;
  newPrice: number | null;
  discountPct: number | null;
  mediaPath: string | null;
  decidedAt: string | null;
  publishedUrl: string | null;
  validUntil?: string | null;
};

export function PublishedListView({ rows }: { rows: PublishedRow[] }) {
  const { t, lang } = useLanguage();
  return (
    <div className="space-y-6">
      <header className="max-w-3xl">
        <div className="eyebrow">
          <ShieldCheck size={14} /> {t("brand.name")}
        </div>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{t("published.title")}</h1>
        <p className="mt-2 text-sm leading-7 text-muted">{t("published.subtitle")}</p>
      </header>

      {rows.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-14 text-center text-muted sm:p-16">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-blue-50 text-blue-600">
            <Rocket size={30} />
          </span>
          <p className="font-semibold">{t("published.empty")}</p>
          <Link href="/run" className="text-sm font-bold text-primary hover:underline">
            {t("published.runAgent")} {lang === "ar" ? "←" : "→"}
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((a) => (
            <article key={a.id} className="card group flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-xl">
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                {a.mediaPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.mediaPath} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />
                {typeof a.discountPct === "number" ? (
                  <span className="absolute end-3 top-3 rounded-full bg-red-600 px-2.5 py-1 text-xs font-extrabold text-white shadow-lg tnum">
                    −{a.discountPct}%
                  </span>
                ) : null}
                {a.category ? (
                  <span className="absolute start-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-slate-700 backdrop-blur">
                    {categoryLabel(a.category, lang)}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col gap-1.5 p-4">
                <div className="truncate text-[17px] font-extrabold text-ink">{a.productName}</div>
                <div className="flex items-center gap-1.5 text-xs text-muted tnum">
                  <ShieldCheck size={13} className="text-emerald-600" /> {dt(a.decidedAt, lang)}
                </div>
                <div className="mt-1 flex flex-wrap items-baseline gap-2">
                  <span className="text-lg font-extrabold text-primary tnum">{jod(a.newPrice, lang)}</span>
                  <span className="text-sm text-muted line-through tnum">{jod(a.oldPrice, lang)}</span>
                </div>
                <div className="mt-auto flex items-center gap-4 border-t border-border pt-3 text-xs">
                  <Link href={`/published/${a.id}`} className="font-extrabold text-primary hover:underline">
                    {t("published.offerPage")} {lang === "ar" ? "←" : "→"}
                  </Link>
                  {a.publishedUrl ? (
                    <a href={a.publishedUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">
                      {t("published.external")} <ExternalLink size={12} />
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function PublishedDetailView({ row }: { row: PublishedRow & { postText: string | null } }) {
  const { t, lang } = useLanguage();
  const BackArrow = lang === "ar" ? ArrowRight : ArrowLeft;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="eyebrow">
            <ShieldCheck size={14} /> {t("brand.name")}
          </div>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-ink">{t("published.detailTitle")}</h1>
        </div>
        <Link href="/published" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-sm font-bold text-primary shadow-sm transition hover:border-primary/40">
          <BackArrow size={15} /> {t("published.backToOffers")}
        </Link>
      </div>

      <article className="card overflow-hidden">
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
          {row.mediaPath ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={row.mediaPath} alt={row.productName} className="h-full w-full object-cover" />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />
          {typeof row.discountPct === "number" ? (
            <span className="absolute end-3 top-3 rounded-full bg-red-600 px-3 py-1 text-sm font-extrabold text-white shadow-lg tnum">
              {t("published.discount")} {row.discountPct}%
            </span>
          ) : null}
          <div className="absolute bottom-4 start-4 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-700 shadow backdrop-blur">
            <ShieldCheck size={14} className="text-emerald-600" />
            {t("published.executedBy")} · <span className="tnum">{dt(row.decidedAt, lang)}</span>
          </div>
        </div>
        <div className="space-y-5 p-5 sm:p-7">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{row.productName}</h2>
            <div className="mt-3 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-extrabold text-primary tnum">{jod(row.newPrice, lang)}</span>
              <span className="text-lg text-muted line-through tnum">{jod(row.oldPrice, lang)}</span>
            </div>
            {row.validUntil ? (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
                {t("posts.validUntil")} <span className="tnum">{dt(row.validUntil, lang)}</span>
              </div>
            ) : null}
          </div>
          <p className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-sm leading-8 text-slate-700">{row.postText}</p>
          {row.publishedUrl ? (
            <a href={row.publishedUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-500">
              {t("published.viewExternal")} <ExternalLink size={15} />
            </a>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-slate-50/70 px-4 py-3 text-xs leading-6 text-muted">
              {t("published.noExternal")}{" "}
              <span dir="ltr" className="font-mono font-bold text-slate-600">/published/{row.id}</span>.
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
