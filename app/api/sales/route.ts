import { NextResponse } from "next/server";
import { z } from "zod";
import { recordSale } from "@/server/db/queries";
import { daysSince } from "@/server/domain/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  barcode: z.string().trim().min(1),
  qty: z.coerce.number().int().positive().max(10000).default(1),
  note: z.string().optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => ({}));
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed", issues: parsed.error.issues }, { status: 400 });
  }
  const { barcode, qty, note } = parsed.data;
  const res = recordSale(barcode, qty, "scan", note ?? null);
  if (!res.ok) {
    const status = res.error === "product_not_found" ? 404 : 422;
    return NextResponse.json({ error: res.error }, { status });
  }
  return NextResponse.json({
    product: { ...res.product, daysStagnant: daysSince(res.product.lastSoldDate) },
    sold: qty,
  });
}
