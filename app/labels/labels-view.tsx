"use client";

import { Tag } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { jod } from "@/lib/format";

export type LabelItem = { id: string; name: string; barcode: string; price: number; svg: string };

export function LabelsHeading() {
  const { t } = useLanguage();
  return (
    <>
      <div className="eyebrow">
        <Tag size={14} /> {t("brand.name")}
      </div>
      <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">{t("labels.title")}</h1>
      <p className="mt-1.5 max-w-md text-sm text-muted">{t("labels.subtitle")}</p>
    </>
  );
}

export function LabelsHeadingBack() {
  const { t } = useLanguage();
  return <span>{t("labels.backToScan")}</span>;
}

export function LabelCard({ item }: { item: LabelItem }) {
  const { t, lang } = useLanguage();
  return (
    <div className="flex flex-col items-center gap-1 rounded-2xl border border-border bg-white p-3 text-center shadow-sm print:break-inside-avoid print:rounded-none print:border-slate-300 print:shadow-none">
      <div className="line-clamp-2 min-h-[2.5rem] text-xs font-bold leading-5 text-ink">{item.name}</div>
      <div className="w-full [&>svg]:mx-auto [&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: item.svg }} />
      <div className="text-[11px] font-extrabold text-primary tnum">{jod(item.price, lang)}</div>
    </div>
  );
}
