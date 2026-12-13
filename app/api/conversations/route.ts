import { NextResponse } from "next/server";
import { listConversations, createConversation } from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function newId(prefix: string) {
  return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

export async function GET() {
  return NextResponse.json({ conversations: listConversations() });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const title = (body?.title || "").toString().trim() || null;
  const id = newId("CHAT");
  const conv = createConversation(id, title);
  return NextResponse.json({ conversation: conv }, { status: 201 });
}
