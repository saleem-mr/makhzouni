import { NextResponse } from "next/server";
import { getConversation, listMessagesClean, deleteConversation } from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conv = getConversation(id);
  if (!conv) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const rows = listMessagesClean(id).map((m) => ({
    ...m,
    detail: m.detailJson ? safeParse(m.detailJson) : null,
  }));
  return NextResponse.json({ conversation: conv, messages: rows });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getConversation(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  deleteConversation(id);
  return NextResponse.json({ ok: true });
}

function safeParse(s: string) {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
