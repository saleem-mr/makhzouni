import Link from "next/link";
import { listProducts } from "@/server/db/queries";
import { code128Svg } from "@/server/barcode/code128";
import { PrintButton } from "./print-button";
import { LabelCard } from "./labels-view";
import { ArrowLeft, Tag } from "lucide-react";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function LabelsPage() {
  const products = listProducts({ stagnantOnly: false, limit: 24 });
  const items = products.map((p) => ({
    id: p.id,
    name: p.name,
    barcode: p.barcode || "",
    price: p.sellingPrice,
    svg: p.barcode ? code128Svg(p.barcode, { height: 44, moduleWidth: 1.4, showText: true }) : "",
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-5 print:max-w-none">
      <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <div className="eyebrow">
            <Tag size={14} /> Labels
          </div>
          <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-ink">Barcode labels / ملصقات الباركود</h1>
          <p className="mt-1.5 max-w-md text-sm text-muted">
            Print these labels and stick them on your products to try live scanning. اطبع هذه الملصقات والصقها على منتجاتك لتجربة المسح الحيّة.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/scan" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-sm font-bold text-primary shadow-sm">
            <ArrowLeft size={15} /> Scanner / الماسح
          </Link>
          <PrintButton />
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 print:grid-cols-4">
        {items.map((it) => (
          <LabelCard key={it.id} item={it} />
        ))}
      </div>
    </div>
  );
}
