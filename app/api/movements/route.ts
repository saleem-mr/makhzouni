import { NextResponse } from "next/server";
import { z } from "zod";
import { receiveStock, setStockQty, listMovements } from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const productId = u.searchParams.get("productId") || undefined;
  return NextResponse.json({ movements: listMovements({ productId, limit: 100 }) });
}

const Body = z.object({
  barcode: z.string().trim().min(1),
  type: z.enum(["receive", "adjust"]),
  qty: z.coerce.number().int().min(0).max(100000),
  note: z.string().optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
  }
  const { barcode, type, qty, note } = parsed.data;
  const res = type === "receive" ? receiveStock(barcode, qty, "scan", note ?? null) : setStockQty(barcode, qty, "scan", note ?? null);
  if (!res.ok) {
    const status = res.error === "product_not_found" ? 404 : 422;
    return NextResponse.json({ error: res.error }, { status });
  }
  return NextResponse.json({ product: res.product, movementQty: res.movementQty });
}
