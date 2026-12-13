import { runAgentStream, type StreamEvent } from "@/server/agent/run";
import {
  getConversation,
  createConversation,
  appendMessage,
  updateToolMessage,
  listMessages,
  setConversationTitle,
} from "@/server/db/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function newId(prefix: string) {
  return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function titleFrom(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 48 ? t.slice(0, 48) + "…" : t;
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const goal = (body?.goal || "").toString().trim();
  const lang = body?.lang === "en" ? "en" : "ar";
  if (!goal) return Response.json({ error: "goal_required" }, { status: 400 });

  let conversationId = (body?.conversationId || "").toString().trim();
  let conv = conversationId ? getConversation(conversationId) : undefined;
  if (!conv) {
    conversationId = conversationId || newId("CHAT");
    conv = createConversation(conversationId, titleFrom(goal));
  }

  const history = listMessages(conversationId)
    .filter((m) => (m.type === "user" || m.type === "assistant") && m.text)
    .map((m) => ({ role: (m.role as "user" | "assistant") || "user", text: m.text as string }));

  appendMessage({ id: newId("MSG"), conversationId, type: "user", role: "user", text: goal });
  setConversationTitle(conversationId, titleFrom(goal));

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (ev: StreamEvent | { type: "conversation"; id: string }) => {
        controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));
      };
      send({ type: "conversation", id: conversationId });

      let finalText = "";
      const toolRowId = new Map<string, string>();
      try {
        for await (const ev of runAgentStream(goal, history, lang)) {
          // Persist events as they happen (order preserved).
          if (ev.type === "reasoning") {
            appendMessage({ id: newId("MSG"), conversationId, type: "step", text: ev.text });
          } else if (ev.type === "tool_start") {
            const rowId = newId("MSG");
            toolRowId.set(ev.id, rowId);
            appendMessage({
              id: rowId,
              conversationId,
              type: "tool",
              toolName: ev.name,
              detail: { toolCallId: ev.id, input: ev.input, status: "running" },
            });
          } else if (ev.type === "tool_result") {
            const rowId = toolRowId.get(ev.id);
            if (rowId) {
              updateToolMessage(rowId, { toolCallId: ev.id, output: ev.output, status: "done" }, "complete");
            } else {
              appendMessage({
                id: newId("MSG"),
                conversationId,
                type: "tool",
                toolName: ev.name,
                detail: { toolCallId: ev.id, output: ev.output, status: "done" },
              });
            }
          } else if (ev.type === "assistant") {
            finalText = ev.text;
            appendMessage({ id: newId("MSG"), conversationId, type: "assistant", role: "assistant", text: ev.text });
          }
          send(ev);
        }
        if (!finalText) {
          appendMessage({
            id: newId("MSG"),
            conversationId,
            type: "assistant",
            role: "assistant",
            text:
              lang === "en"
                ? "The steps are complete. Any sensitive action is waiting for your approval in the Approvals inbox."
                : "تم تنفيذ الخطوات. أي إجراء حسّاس ينتظر موافقتك في صندوق الموافقات.",
          });
        }
      } catch (e: any) {
        send({ type: "error", message: e?.message ?? String(e) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
