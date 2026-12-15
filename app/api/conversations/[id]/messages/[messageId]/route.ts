import { NextResponse } from "next/server";
import {
  getConversation,
  listMessages,
  touchConversation,
  getMessageById,
  updateMessageText,
  deleteMessageIds,
  deleteActionCascade,
  getAction,
} from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function actionIdsFromMessage(m: any): string[] {
  const out: string[] = [];
  try {
    const d = m.detailJson ? JSON.parse(m.detailJson) : null;
    const o = d?.output;
    if (!o) return out;
    if (o.actionId) out.push(o.actionId);
    if (Array.isArray(o.results)) for (const r of o.results) if (r?.actionId) out.push(r.actionId);
  } catch {}
  return out;
}

// Edit a USER message's text (like any chat app).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  const { id, messageId } = await params;
  if (!getConversation(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const msg = getMessageById(messageId);
  if (!msg || msg.conversationId !== id) return NextResponse.json({ error: "message_not_found" }, { status: 404 });
  if (msg.type !== "user") return NextResponse.json({ error: "only_user_messages_editable" }, { status: 400 });

  const body = await req.json().catch(() => ({}));
  const text = (body?.text || "").toString().trim();
  if (!text) return NextResponse.json({ error: "empty" }, { status: 400 });

  updateMessageText(messageId, text);
  touchConversation(id, text);
  return NextResponse.json({ ok: true });
}

// Delete a message. Turn-aware:
//  - deleting a USER message removes the whole turn (the prompt + the agent output it produced)
//  - deleting an AGENT message removes the agent output of that turn but keeps the user prompt
// In both cases, any proposals created in that turn are deleted ONLY if still pending;
// already-approved/rejected/published ones are kept.
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string; messageId: string }> }) {
  const { id, messageId } = await params;
  if (!getConversation(id)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const rows = listMessages(id);
  const idx = rows.findIndex((r) => r.id === messageId);
  if (idx < 0) return NextResponse.json({ error: "message_not_found" }, { status: 404 });
  const target = rows[idx];

  // Turn start: the user message that owns this row.
  let startIdx = idx;
  if (target.type !== "user") {
    let u = idx;
    while (u >= 0 && rows[u].type !== "user") u--;
    if (u >= 0) startIdx = u;
  }
  // Turn end: the next user message (exclusive), or end of the list.
  let endIdx = rows.length;
  for (let i = startIdx + 1; i < rows.length; i++) {
    if (rows[i].type === "user") {
      endIdx = i;
      break;
    }
  }

  const toDelete: typeof rows = [];
  for (let i = startIdx; i < endIdx; i++) {
    if (target.type === "user") toDelete.push(rows[i]); // whole turn
    else if (rows[i].type !== "user") toDelete.push(rows[i]); // agent output only
  }

  // Delete unapproved proposals from this turn (keep approved/published/rejected).
  const deletedActions: string[] = [];
  for (const m of toDelete) {
    if (m.type !== "tool") continue;
    for (const aid of actionIdsFromMessage(m)) {
      const a = getAction(aid);
      if (a && a.status === "pending") {
        deleteActionCascade(aid);
        deletedActions.push(aid);
      }
    }
  }

  const deleted = deleteMessageIds(toDelete.map((m) => m.id));
  touchConversation(id, null);
  return NextResponse.json({ ok: true, deleted, deletedActions });
}