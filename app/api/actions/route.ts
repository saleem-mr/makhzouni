import { NextResponse } from "next/server";
import { listActions, getProduct } from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const status = u.searchParams.get("status") || undefined;
  // "done" = every finished discount, both published (price + post) and price-only (applied).
  const rows =
    status === "done"
      ? [...listActions("published"), ...listActions("applied")].sort((a, b) =>
          (b.createdAt || "").localeCompare(a.createdAt || ""),
        )
      : listActions(status);
  const actions = rows.map((a) => {
    let payload: any = null;
    if (a.kind === "sourcing" && a.payloadJson) {
      try {
        payload = JSON.parse(a.payloadJson);
      } catch {
        payload = null;
      }
    }
    const p = a.kind === "sourcing" ? null : getProduct(a.productId);
    return {
      ...a,
      payload,
      productName: a.kind === "sourcing" ? payload?.name ?? "اقتراح توريد" : p?.name ?? a.productId,
      costPrice: a.kind === "sourcing" ? payload?.costPrice ?? null : p?.costPrice ?? null,
      currentPrice: a.kind === "sourcing" ? null : p?.sellingPrice ?? null,
      mediaPath: a.kind === "sourcing" ? payload?.imagePath ?? a.mediaPath : a.mediaPath,
    };
  });
  return NextResponse.json({ actions });
}