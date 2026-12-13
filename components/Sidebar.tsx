"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Package,
  Bot,
  CheckCircle2,
  Settings,
  Warehouse,
  Globe2,
  ScanLine,
  Tag,
  Send,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/LanguageProvider";

const items: { href: string; key: string; icon: LucideIcon }[] = [
  { href: "/", key: "nav.dashboard", icon: LayoutDashboard },
  { href: "/scan", key: "nav.scan", icon: ScanLine },
  { href: "/inventory", key: "nav.inventory", icon: Package },
  { href: "/run", key: "nav.agent", icon: Bot },
  { href: "/approvals", key: "nav.approvals", icon: CheckCircle2 },
  { href: "/posts", key: "nav.posts", icon: Send },
  { href: "/labels", key: "nav.labels", icon: Tag },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, toggleLang, t } = useLanguage();
  return (
    <button
      onClick={toggleLang}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 font-bold text-white shadow-sm transition hover:bg-white/20",
        compact ? "h-9 px-3 text-xs" : "w-full px-4 py-2.5 text-sm",
      )}
      aria-label={t("nav.language")}
    >
      <Globe2 size={compact ? 15 : 17} />
      <span>{lang === "ar" ? t("nav.switchToEnglish") : t("nav.switchToArabic")}</span>
    </button>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const { t } = useLanguage();
  return (
    <aside className="sidebar-shell sticky top-0 hidden h-dvh w-[272px] shrink-0 flex-col overflow-hidden border-e border-slate-950/40 p-4 text-slate-100 shadow-2xl md:flex">
      <div className="pointer-events-none absolute -end-16 -top-16 h-44 w-44 rounded-full bg-blue-500/20 blur-3xl" />
      <div className="relative mb-5 flex items-center gap-3 px-2 py-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-lg shadow-blue-950/40 ring-1 ring-white/25">
          <Warehouse size={23} />
        </span>
        <div className="min-w-0">
          <div className="truncate text-[19px] font-extrabold leading-tight">{t("brand.name")}</div>
          <div className="truncate text-xs text-slate-400">{t("brand.tagline")}</div>
        </div>
      </div>

      <nav className="relative flex flex-col gap-1.5" aria-label={t("brand.name")}>
        {items.map((it) => {
          const active = pathname === it.href;
          const Icon = it.icon;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-bold transition-all",
                active
                  ? "bg-gradient-to-l from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-950/35 ring-1 ring-white/20"
                  : "text-slate-300 hover:bg-white/[0.07] hover:text-white",
              )}
            >
              <Icon size={19} className={cn("shrink-0 transition group-hover:scale-110", active ? "text-white" : "text-slate-400 group-hover:text-white")} />
              <span className="flex-1">{t(it.key)}</span>
              {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
            </Link>
          );
        })}
      </nav>

      <div className="relative mt-auto space-y-3 px-1 pt-5">
        <LanguageToggle />
        <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-3 text-[11px] leading-5 text-slate-400">
          {t("nav.footerTop")}
          <br />
          {t("nav.footerBottom")}
        </div>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const { t, dir } = useLanguage();
  return (
    <div className="sticky top-0 z-40 flex items-center gap-2 border-b border-slate-900 bg-slate-950/95 px-3 py-2 text-slate-200 shadow-lg backdrop-blur md:hidden">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow">
        <Warehouse size={18} />
      </span>
      <span className="shrink-0 text-sm font-extrabold text-white">{t("brand.name")}</span>
      <nav className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1" aria-label={t("brand.name")}>
        {items.map((it) => {
          const active = pathname === it.href;
          const Icon = it.icon;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition",
                active ? "bg-blue-600 text-white shadow" : "text-slate-300 hover:bg-white/10",
              )}
            >
              <Icon size={15} />
              <span className="whitespace-nowrap">{t(it.key)}</span>
            </Link>
          );
        })}
      </nav>
      <LanguageToggle compact />
      <span className="sr-only" aria-hidden="true">{dir}</span>
    </div>
  );
}
