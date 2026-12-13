import { getProduct } from "@/server/db/queries";
import { code128Svg } from "@/server/barcode/code128";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = getProduct(id);
  if (!p || !p.barcode) return new Response("not found", { status: 404 });
  const u = new URL(req.url);
  const height = Number(u.searchParams.get("h") || 60);
  const mw = Number(u.searchParams.get("mw") || 2);
  const svg = code128Svg(p.barcode, { height, moduleWidth: mw, showText: true });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
