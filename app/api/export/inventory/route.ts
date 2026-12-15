import { listProducts } from "@/server/db/queries";
import { daysSince } from "@/server/domain/pricing";
import { buildXlsx } from "@/server/export/xlsx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const rows = listProducts({ stagnantOnly: false, limit: 100000 });
  const header = [
    "SKU",
    "الاسم",
    "الفئة",
    "التكلفة (د.أ)",
    "سعر البيع (د.أ)",
    "الهامش (د.أ)",
    "الكمية",
    "حد التنبيه",
    "الباركود",
    "آخر بيع",
    "أيام الركود",
  ];
  const data = rows.map((p) => {
    const margin = Math.round((p.sellingPrice - p.costPrice) * 100) / 100;
    return [
      p.id,
      p.name,
      p.category,
      p.costPrice,
      p.sellingPrice,
      margin,
      p.stockQty,
      p.lowStockThreshold ?? "",
      p.barcode ?? "",
      p.lastSoldDate,
      daysSince(p.lastSoldDate),
    ];
  });

  const buf = buildXlsx([
    { name: "المخزون", columns: header, rows: data, widths: [10, 26, 12, 12, 12, 12, 8, 10, 16, 12, 10] },
  ]);

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="makhzouni-inventory-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}