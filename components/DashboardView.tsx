"use client";

import Link from "next/link";
import { Package, Snowflake, Wallet, Clock, ArrowLeft, ArrowRight, Activity, PackagePlus, Sparkles, ShoppingCart, AlertTriangle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AgentChat } from "@/components/AgentChat";
import { CategoryChart } from "@/components/CategoryChart";
import { useLanguage } from "@/components/LanguageProvider";
import { categoryLabel, type Lang } from "@/lib/i18n";
import { jod, num, dt } from "@/lib/format";
import { daysSince } from "@/server/domain/pricing";

type TopProduct = {
  id: string;
  name: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  stockQty: number;
  lastSoldDate: string;
  mediaAssetPath: string | null;
};

type ActivityItem = { id: number; event: string; createdAt: string };
type CategoryItem = { category: string; total: number; stagnant: number; frozen: number };

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone,
  bar,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  href?: string;
  tone: string;
  bar: string;
}) {
  const body = (
    <div className="card group relative overflow-hidden p-4 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl sm:p-5">
      <span className={`absolute inset-x-0 top-0 h-1 ${bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[13px] font-semibold text-muted">{label}</div>
          <div className="mt-1.5 truncate text-[26px] font-extrabold leading-none tracking-tight text-ink tnum">{value}</div>
          {hint ? <div className="mt-2 truncate text-xs text-muted">{hint}</div> : null}
        </div>
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm transition group-hover:scale-105 ${tone}`}>
          <Icon size={21} />
        </span>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function DashboardView({
  total,
  stagnant,
  frozen,
  pendingCount,
  publishedCount,
  lowStockCount,
  salesUnits,
  lowStockItems,
  top,
  cats,
  activity,
}: {
  total: number;
  stagnant: number;
  frozen: number;
  pendingCount: number;
  publishedCount: number;
  lowStockCount: number;
  salesUnits: number;
  lowStockItems: { id: string; name: string; stockQty: number; lowStockThreshold: number }[];
  top: TopProduct[];
  cats: CategoryItem[];
  activity: ActivityItem[];
}) {
  const { t, lang } = useLanguage() as { t: (k: string, v?: Record<string, string | number>) => string; lang: Lang };
  const ViewArrow = lang === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[28px] bg-slate-950 px-5 py-6 text-white shadow-xl sm:px-7 sm:py-8">
        <div className="pointer-events-none absolute -top-24 -end-16 h-64 w-64 rounded-full bg-blue-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -start-10 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <div className="eyebrow !text-cyan-300">
              <Sparkles size={14} /> {t("dashboard.eyebrow")}
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">{t("dashboard.title")}</h1>
            <p className="mt-2 max-w-xl text-sm leading-7 text-slate-300">{t("dashboard.subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/sourced"
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15"
            >
              <PackagePlus size={16} /> {t("dashboard.sourcingSuggestion")}
            </Link>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition hover:bg-cyan-50"
            >
              <Package size={16} /> {t("dashboard.manageInventory")}
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Kpi label={t("dashboard.totalProducts")} value={num(total, lang)} icon={Package} tone="bg-blue-50 text-blue-600" bar="bg-blue-500" href="/inventory" />
        <Kpi
          label={t("dashboard.stagnantProducts")}
          value={num(stagnant, lang)}
          hint={t("dashboard.awaitingClearance")}
          icon={Snowflake}
          tone="bg-amber-50 text-amber-600"
          bar="bg-amber-500"
          href="/inventory"
        />
        <Kpi label={t("dashboard.frozenCash")} value={jod(frozen, lang)} icon={Wallet} tone="bg-rose-50 text-rose-600" bar="bg-rose-500" />
        <Kpi
          label={t("dashboard.pendingApprovals")}
          value={num(pendingCount, lang)}
          hint={`${t("dashboard.publishedCount")}: ${num(publishedCount, lang)}`}
          icon={Clock}
          tone="bg-emerald-50 text-emerald-600"
          bar="bg-emerald-500"
          href="/approvals"
        />
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <Kpi label={t("kpi.salesToday")} value={`${num(salesUnits, lang)} ${t("kpi.units")}`} icon={ShoppingCart} tone="bg-cyan-50 text-cyan-600" bar="bg-cyan-500" href="/scan" />
        <Kpi label={t("kpi.lowStock")} value={num(lowStockCount, lang)} hint={t("dashboard.restockHint")} icon={AlertTriangle} tone="bg-orange-50 text-orange-600" bar="bg-orange-500" href="/scan" />
      </section>

      {lowStockItems.length > 0 ? (
        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-extrabold text-ink">
              <AlertTriangle size={16} className="text-orange-500" /> {t("kpi.lowStock")}
            </h2>
            <Link href="/scan" className="flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
              {t("dashboard.restock")} <ViewArrow size={15} />
            </Link>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lowStockItems.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-orange-100 bg-orange-50/60 px-3 py-2">
                <span className="truncate text-sm font-bold text-ink">{p.name}</span>
                <span className="shrink-0 rounded-full bg-orange-100 px-2 py-0.5 text-xs font-extrabold text-orange-700 tnum">{num(p.stockQty, lang)}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="grid items-start gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AgentChat compact />
        </div>

        <div className="space-y-5">
          <div className="card p-5">
            <h2 className="mb-1 font-extrabold text-ink">{t("dashboard.categoryStagnation")}</h2>
            <p className="mb-3 text-xs text-muted">{t("dashboard.stagnantProducts")}</p>
            <CategoryChart data={cats} lang={lang} />
          </div>

          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-extrabold text-ink">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Activity size={16} />
              </span>
              {t("dashboard.recentActivity")}
            </h2>
            {activity.length === 0 ? (
              <p className="text-sm text-muted">{t("dashboard.noActivity")}</p>
            ) : (
              <ol className="relative space-y-4 border-s border-border ps-5">
                {activity.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -start-[27px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-blue-500 shadow" />
                    <div className="flex items-start justify-between gap-3 text-sm">
                      <span className="font-semibold text-slate-700">{t(`events.${a.event}`)}</span>
                      <span className="shrink-0 text-[11px] text-muted tnum">{dt(a.createdAt, lang)}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      <section className="card p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-extrabold text-ink">{t("dashboard.mostStagnant")}</h2>
          <Link href="/inventory" className="flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
            {t("dashboard.viewAll")} <ViewArrow size={15} />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {top.map((p) => (
            <div key={p.id} className="group flex items-center gap-3 rounded-2xl border border-border bg-white/70 p-2.5 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-slate-100">
                {p.mediaAssetPath ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.mediaAssetPath} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold text-ink">{p.name}</div>
                <div className="truncate text-xs text-muted">
                  {categoryLabel(p.category, lang)} · <span className="tnum">{jod(p.sellingPrice, lang)}</span>
                </div>
                <div className="text-[11px] font-semibold text-amber-600">
                  {t("dashboard.stagnantFor")} <span className="tnum">{num(daysSince(p.lastSoldDate), lang)}</span>
                  {lang === "ar" ? "ي" : "d"}
                </div>
              </div>
              <Link
                href={`/run?product=${p.id}`}
                className="shrink-0 rounded-xl bg-primary/10 px-3 py-2 text-xs font-extrabold text-primary transition hover:bg-primary hover:text-white"
              >
                {t("dashboard.offerPlan")}
              </Link>
            </div>
          ))}
          {top.length === 0 ? <p className="py-6 text-center text-muted sm:col-span-2 lg:col-span-3">{t("dashboard.noStagnant")}</p> : null}
        </div>
      </section>
    </div>
  );
}
