import { NextResponse } from "next/server";
import { z } from "zod";
import { getProduct, updateProduct, deleteProduct, audit } from "@/server/db/queries";
import { daysSince } from "@/server/domain/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = getProduct(id);
  if (!p) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ product: { ...p, daysStagnant: daysSince(p.lastSoldDate) } });
}

const PatchBody = z.object({
  name: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  costPrice: z.coerce.number().nonnegative().optional(),
  sellingPrice: z.coerce.number().nonnegative().optional(),
  stockQty: z.coerce.number().int().nonnegative().optional(),
  lowStockThreshold: z.coerce.number().int().nonnegative().optional(),
  barcode: z.string().trim().optional(),
  lastSoldDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  mediaAssetPath: z.string().nullable().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const existing = getProduct(id);
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const json = await req.json().catch(() => ({}));
  const parsed = PatchBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
  }
  const data = parsed.data;
  const cost = data.costPrice ?? existing.costPrice;
  const selling = data.sellingPrice ?? existing.sellingPrice;
  if (selling < cost) {
    return NextResponse.json({ error: "selling_below_cost" }, { status: 422 });
  }
  const updated = updateProduct(id, data);
  audit(null, "product_updated", { productId: id, patch: data });
  return NextResponse.json({ product: updated });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const existing = getProduct(id);
  if (!existing) return NextResponse.json({ error: "not_found" }, { status: 404 });
  deleteProduct(id);
  audit(null, "product_deleted", { productId: id, name: existing.name });
  return NextResponse.json({ ok: true });
}
