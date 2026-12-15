import { NextResponse } from "next/server";
import { approveAction } from "@/server/actions/execute";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // ?publish=0 → price only, ?publish=1 → price + post, omitted → agent's proposed intent.
  const p = new URL(req.url).searchParams.get("publish");
  const opts = p === null ? {} : { publish: p === "1" || p === "true" };
  const res = await approveAction(id, opts);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status ?? 400 });
  return NextResponse.json(res);
}