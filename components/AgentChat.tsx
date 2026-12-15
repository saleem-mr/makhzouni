"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bot, Send, Sparkles, History, Plus, Square } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { MessageList, type ChatMessage } from "@/components/chat/MessageList";
import { useLanguage } from "@/components/LanguageProvider";

let tmp = 0;
const localId = (p: string) => `${p}-dash-${Date.now()}-${tmp++}`;

const signature = (msgs: ChatMessage[]) => msgs.map((m) => `${m.id}:${m.detail?.status || ""}:${(m.text || "").length}`).join("|");

export function AgentChat({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [convId, setConvId] = React.useState<string | null>(null);
  const [goal, setGoal] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingIds, setPendingIds] = React.useState<Set<string> | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const sigRef = React.useRef<string>("");

  const suggestions = [t("agentChat.suggestion1"), t("agentChat.suggestion2"), t("agentChat.suggestion3")];

  const fetchPending = React.useCallback(async () => {
    try {
      const r = await fetch("/api/actions?status=pending", { cache: "no-store" });
      const d = await r.json();
      setPendingIds(new Set((d.actions || []).map((a: any) => a.id)));
    } catch {
      /* ignore */
    }
  }, []);

  const loadMessages = React.useCallback(async (id: string) => {
    const r = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
    if (!r.ok) {
      setMessages([]);
      return;
    }
    const d = await r.json();
    const msgs = d.messages || [];
    setMessages(msgs);
    sigRef.current = signature(msgs);
  }, []);

  React.useEffect(() => {
    (async () => {
      const r = await fetch("/api/conversations", { cache: "no-store" });
      const d = await r.json();
      const first = (d.conversations || [])[0];
      if (first) {
        setConvId(first.id);
        await loadMessages(first.id);
      }
      await fetchPending();
    })();
  }, [loadMessages, fetchPending]);

  // Live sync: while idle, poll the conversation so runs started on the full /run page
  // (or another tab) appear here live — no reload needed.
  React.useEffect(() => {
    if (!convId || loading) return;
    let tick = 0;
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      tick++;
      try {
        const r = await fetch(`/api/conversations/${convId}`, { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        const msgs = d.messages || [];
        if (signature(msgs) !== sigRef.current) {
          sigRef.current = signature(msgs);
          setMessages(msgs);
        }
        if (tick % 3 === 0) fetchPending();
      } catch {
        /* ignore */
      }
    }, 1300);
    return () => clearInterval(id);
  }, [convId, loading, fetchPending]);

  const toolKey = (id: string) => `tool-${id}`;

  async function newConversation() {
    if (loading) return;
    const r = await fetch("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const d = await r.json();
    setConvId(d.conversation.id);
    setMessages([]);
    sigRef.current = "";
    setError(null);
    setGoal("");
  }

  async function deleteMessage(messageId: string) {
    if (!convId) return;
    if (!confirm(t("chat.deleteMessageConfirm"))) return;
    await fetch(`/api/conversations/${convId}/messages/${messageId}`, { method: "DELETE" });
    await loadMessages(convId);
    await fetchPending();
  }

  async function editMessage(messageId: string, text: string) {
    if (!convId) return;
    await fetch(`/api/conversations/${convId}/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    await loadMessages(convId);
  }

  async function send(text: string) {
    const g = text.trim();
    if (!g || loading) return;
    setError(null);
    setGoal("");

    let id = convId;
    if (!id) {
      const r = await fetch("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const cd = await r.json();
      id = cd.conversation.id;
      setConvId(id);
    }

    setMessages((m) => [...m, { id: localId("user"), type: "user", role: "user", text: g }]);
    setLoading(true);
    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: g, conversationId: id, lang }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) throw new Error("agent_failed");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      const handle = (ev: any) => {
        if (ev.type === "conversation") {
          if (ev.id && ev.id !== id) {
            id = ev.id;
            setConvId(ev.id);
          }
        } else if (ev.type === "reasoning") {
          setMessages((m) => [...m, { id: localId("step"), type: "step", text: ev.text }]);
        } else if (ev.type === "tool_start") {
          setMessages((m) => [...m, { id: toolKey(ev.id), type: "tool", toolName: ev.name, detail: { input: ev.input, status: "running" } }]);
        } else if (ev.type === "tool_result") {
          setMessages((m) => m.map((x) => (x.id === toolKey(ev.id) ? { ...x, detail: { ...x.detail, output: ev.output, status: "done" } } : x)));
        } else if (ev.type === "assistant") {
          setMessages((m) => [...m, { id: localId("asst"), type: "assistant", role: "assistant", text: ev.text }]);
        } else if (ev.type === "error") {
          setError(/allowance|quota|balance|plan|free|not available/i.test(ev.message) ? t("common.modelError") : `${t("common.errorPrefix")}: ${ev.message}`);
        }
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (line) try { handle(JSON.parse(line)); } catch {}
        }
      }
      if (buf.trim()) try { handle(JSON.parse(buf.trim())); } catch {}
      await loadMessages(id!);
      await fetchPending();
    } catch (e: any) {
      if (e?.name !== "AbortError") {
        const msg = e?.message || String(e);
        setError(/allowance|quota|balance|free|not available/i.test(msg) ? t("common.modelError") : `${t("common.errorPrefix")}: ${msg}`);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  return (
    <div className={compact ? "card flex h-[580px] flex-col overflow-hidden" : "flex h-full flex-col overflow-hidden"}>
      <div className="flex items-center gap-2.5 border-b border-border bg-white/70 px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-cyan-400 text-white shadow-sm">
          <Bot size={18} />
        </span>
        <div className="flex-1">
          <div className="text-sm font-extrabold text-ink">{t("agentChat.title")}</div>
          <div className="text-xs text-muted">{t("agentChat.subtitle")}</div>
        </div>
        <button
          type="button"
          onClick={newConversation}
          disabled={loading}
          title={t("agentChat.newChat")}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1.5 text-xs font-bold text-muted transition hover:text-ink disabled:opacity-50"
        >
          <Plus size={14} /> {t("agentChat.newChat")}
        </button>
        <Link href="/run" className="hidden items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1.5 text-xs font-bold text-muted transition hover:text-ink sm:inline-flex">
          <History size={14} /> {t("agentChat.history")}
        </Link>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-4">
        {messages.length === 0 && !loading ? (
          <div className="space-y-3 px-4">
            <div className="rounded-2xl bg-slate-50 p-4 text-sm leading-7 text-slate-700">{t("agentChat.welcome")}</div>
            <div className="flex flex-col gap-2">
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-start text-sm text-muted transition hover:border-primary/40 hover:text-ink">
                  <Sparkles size={15} className="shrink-0 text-primary" /> {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <MessageList messages={messages} loading={loading} compact pendingIds={pendingIds} onDelete={deleteMessage} onEdit={editMessage} />
        )}
        {error ? (
          <div className="mx-4 mt-3 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700 ring-1 ring-red-200">
            {error} <Link href="/settings" className="font-bold underline">{t("agentChat.settings")}</Link>
          </div>
        ) : null}
      </div>

      <div className="border-t border-border p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-surface p-1.5 focus-within:border-primary/50">
          <Textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(goal);
              }
            }}
            rows={1}
            placeholder={t("agentChat.placeholder")}
            className="max-h-32 resize-none border-0 bg-transparent focus:ring-0"
          />
          {loading ? (
            <Button onClick={() => abortRef.current?.abort()} variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label={t("agentChat.stop")}>
              <Square size={14} />
            </Button>
          ) : (
            <Button onClick={() => send(goal)} disabled={!goal.trim()} size="icon" className="h-9 w-9 shrink-0">
              <Send size={16} className={lang === "ar" ? "-scale-x-100" : ""} />
            </Button>
          )}
        </div>
        <Link href="/run" className="mt-2 inline-flex items-center gap-1 px-1 text-xs font-semibold text-primary">
          <Plus size={12} /> {t("agentChat.newInWorkspace")}
        </Link>
      </div>
    </div>
  );
}