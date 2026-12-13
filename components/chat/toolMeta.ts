import type { LucideIcon } from "lucide-react";
import {
  Search,
  PackageSearch,
  ListChecks,
  Wand2,
  Sparkles,
  Tag,
  PackagePlus,
  Trophy,
  Bot,
  CheckCircle2,
  Wrench,
} from "lucide-react";

export type ToolMeta = { label: string; icon: LucideIcon; color: string };

const ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  find_stagnant_products: { icon: PackageSearch, color: "text-amber-600 bg-amber-50" },
  list_inventory: { icon: ListChecks, color: "text-blue-600 bg-blue-50" },
  get_product: { icon: Search, color: "text-blue-600 bg-blue-50" },
  generate_campaign: { icon: Wand2, color: "text-violet-600 bg-violet-50" },
  propose_discount: { icon: Tag, color: "text-green-600 bg-green-50" },
  search_market: { icon: Search, color: "text-sky-600 bg-sky-50" },
  research_product: { icon: Sparkles, color: "text-sky-600 bg-sky-50" },
  suggest_products: { icon: Trophy, color: "text-indigo-600 bg-indigo-50" },
  draft_product: { icon: PackagePlus, color: "text-violet-600 bg-violet-50" },
};

export function getToolMeta(name: string, labels: Record<string, string>): ToolMeta {
  const base = ICONS[name] || { icon: Wrench, color: "text-slate-600 bg-slate-100" };
  return { label: labels[name] || labels.default || name, ...base };
}

export const AGENT_ICON = Bot;
export const DONE_ICON = CheckCircle2;
