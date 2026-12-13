import { NextResponse } from "next/server";
import { getProductByBarcode, listMovements } from "@/server/db/queries";
import { daysSince } from "@/server/domain/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const p = getProductByBarcode(code.trim());
  if (!p) return NextResponse.json({ error: "not_found", barcode: code }, { status: 404 });
  return NextResponse.json({
    product: { ...p, daysStagnant: daysSince(p.lastSoldDate) },
    movements: listMovements({ productId: p.id, limit: 10 }),
  });
}
