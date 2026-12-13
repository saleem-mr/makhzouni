import { NextResponse } from "next/server";
import { z } from "zod";
import { listProducts, createProduct, countProductsFiltered, audit } from "@/server/db/queries";
import { daysSince } from "@/server/domain/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const minDays = Number(u.searchParams.get("minDays") || 45);
  const category = u.searchParams.get("category") || undefined;
  const q = u.searchParams.get("q") || undefined;
  const limit = Number(u.searchParams.get("limit") || 100);
  const all = u.searchParams.get("all") === "1";
  const sort = (u.searchParams.get("sort") as any) || "stagnant";

  const opts = { minDays, category, q, limit, sort, stagnantOnly: !all };
  const rows = listProducts(opts).map((p) => ({ ...p, daysStagnant: daysSince(p.lastSoldDate) }));
  const total = countProductsFiltered(opts);
  return NextResponse.json({ products: rows, total });
}

const ProductBody = z.object({
  name: z.string().trim().min(1, "name_required"),
  category: z.string().trim().min(1, "category_required"),
  costPrice: z.coerce.number().nonnegative(),
  sellingPrice: z.coerce.number().nonnegative(),
  stockQty: z.coerce.number().int().nonnegative(),
  lowStockThreshold: z.coerce.number().int().nonnegative().optional(),
  barcode: z.string().trim().optional(),
  lastSoldDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_date"),
  mediaAssetPath: z.string().nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const json = await req.json().catch(() => ({}));
    const parsed = ProductBody.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
    }
    const data = parsed.data;
    if (data.sellingPrice < data.costPrice) {
      return NextResponse.json({ error: "selling_below_cost" }, { status: 422 });
    }
    const created = createProduct(data);
    audit(null, "product_created", { productId: created?.id, name: data.name });
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: "create_failed", message: e?.message ?? String(e) }, { status: 500 });
  }
}