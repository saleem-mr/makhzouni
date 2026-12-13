import type { Lang } from "@/lib/i18n";

export function jod(n: number | null | undefined, lang: Lang = "ar"): string {
  if (n == null || Number.isNaN(n)) return "—";
  const formatted = new Intl.NumberFormat(lang === "ar" ? "en-US" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return `${formatted} ${lang === "ar" ? "د.أ" : "JOD"}`;
}

export function num(n: number | null | undefined, lang: Lang = "ar"): string {
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat(lang === "ar" ? "en-US" : "en-US").format(n);
}

export function dt(s: string | null | undefined, lang: Lang = "ar"): string {
  if (!s) return "—";
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  return d.toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function shortDateTime(s: string, lang: Lang = "ar"): string {
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return sameDay
    ? d.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { day: "2-digit", month: "short" });
}
