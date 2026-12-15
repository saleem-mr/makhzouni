"use client";

import {
  PackageSearch, ListChecks, Search, Wand2, Tag, PackagePlus, Trophy, ShoppingCart, Boxes, ScanLine,
  Globe, BookOpen, Image as ImageIcon, Download, Wrench, Megaphone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

type Tool = { name: string; label: string; icon: LucideIcon };

export function AgentToolsInfo() {
  const { t } = useLanguage() as { t: (k: string) => string };
  const groups: { title: string; tone: string; tools: Tool[] }[] = [
    { title: t("workspace.gInventory"), tone: "bg-blue-50 text-blue-600", tools: [
      { name: "find_stagnant_products", label: t("tools.find_stagnant_products"), icon: PackageSearch },
      { name: "list_inventory", label: t("tools.list_inventory"), icon: ListChecks },
      { name: "get_product", label: t("tools.get_product"), icon: Search },
      { name: "find_by_barcode", label: t("tools.find_by_barcode"), icon: ScanLine },
      { name: "low_stock_report", label: t("tools.low_stock_report"), icon: Boxes },
      { name: "export_inventory", label: t("tools.export_inventory"), icon: Download },
    ]},
    { title: t("workspace.gSales"), tone: "bg-emerald-50 text-emerald-600", tools: [
      { name: "record_sale", label: t("tools.record_sale"), icon: ShoppingCart },
      { name: "receive_stock", label: t("tools.receive_stock"), icon: PackagePlus },
    ]},
    { title: t("workspace.gWeb"), tone: "bg-sky-50 text-sky-600", tools: [
      { name: "web_search", label: t("tools.web_search"), icon: Globe },
      { name: "fetch_url", label: t("tools.fetch_url"), icon: BookOpen },
      { name: "search_images", label: t("tools.search_images"), icon: ImageIcon },
      { name: "download_image", label: t("tools.download_image"), icon: Download },
    ]},
    { title: t("workspace.gMarketing"), tone: "bg-violet-50 text-violet-600", tools: [
      { name: "generate_campaign", label: t("tools.generate_campaign"), icon: Wand2 },
      { name: "propose_discount", label: t("tools.propose_discount"), icon: Tag },
      { name: "propose_discounts", label: t("tools.propose_discounts"), icon: Trophy },
      { name: "propose_post", label: t("tools.propose_post"), icon: Megaphone },
    ]},
    { title: t("workspace.gSourcing"), tone: "bg-indigo-50 text-indigo-600", tools: [
      { name: "suggest_products", label: t("tools.suggest_products"), icon: Trophy },
      { name: "draft_product", label: t("tools.draft_product"), icon: PackagePlus },
      { name: "draft_products", label: t("tools.draft_products"), icon: PackagePlus },
      { name: "research_product", label: t("tools.research_product"), icon: Search },
    ]},
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm leading-7 text-muted">{t("workspace.subtitle")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {groups.map((g) => (
          <div key={g.title} className="rounded-xl border border-border bg-slate-50/50 p-3">
            <div className={`mb-2 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${g.tone}`}>{g.title}</div>
            <ul className="space-y-1">
              {g.tools.map((tool) => {
                const Icon = tool.icon;
                return (
                  <li key={tool.name} className="flex items-center gap-2 text-xs">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-md ${g.tone}`}><Icon size={13} /></span>
                    <span className="truncate font-semibold text-slate-700">{tool.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}