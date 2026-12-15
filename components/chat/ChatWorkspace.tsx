"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Send, Loader2, MessageSquare, Trash2, Sparkles, PanelLeftClose, PanelLeft, Square, ShieldCheck } from "lucide-react";
import { MessageList, type ChatMessage } from "./MessageList";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/LanguageProvider";
import { shortDateTime } from "@/lib/format";

type Conversation = {
  id: string;
  title: string | null;
  preview: string | null;
  messageCount: number;
  updatedAt: string;
};

let tmp = 0;
const localId = (p: string) => `${p}-local-${Date.now()}-${tmp++}`;

export function ChatWorkspace({
  initialProductId,
  initialConversationId,
}: {
  initialProductId?: string;
  initialConversationId?: string;
}) {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [convs, setConvs] = React.useState<Conversation[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [goal, setGoal] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [loadingConv, setLoadingConv] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const abortRef = React.useRef<AbortController | null>(null);
  const seeded = React.useRef(false);
  const [pendingIds, setPendingIds] = React.useState<Set<string> | null>(null);
  const sigRef = React.useRef<string>("");

  const signature = (msgs: ChatMessage[]) => msgs.map((m) => `${m.id}:${m.detail?.status || ""}:${(m.text || "").length}`).join("|");

  const fetchPending = React.useCallback(async () => {
    try {
      const r = await fetch("/api/actions?status=pending", { cache: "no-store" });
      const d = await r.json();
      setPendingIds(new Set((d.actions || []).map((a: any) => a.id)));
    } catch {}
  }, []);

  const suggestions = [
    { text: t("chat.suggestion1"), hint: t("chat.suggestion1Hint") },
    { text: t("chat.suggestion2"), hint: t("chat.suggestion2Hint") },
    { text: t("chat.suggestion3"), hint: t("chat.suggestion3Hint") },
  ];

  const loadConvs = React.useCallback(async () => {
    const r = await fetch("/api/conversations", { cache: "no-store" });
    const d = await r.json();
    const list: Conversation[] = d.conversations || [];
    setConvs(list);
    return list;
  }, []);

  const loadMessages = React.useCallback(async (id: string) => {
    setLoadingConv(true);
    try {
      const r = await fetch(`/api/conversations/${id}`, { cache: "no-store" });
      if (!r.ok) {
        setMessages([]);
        return;
      }
      const d = await r.json();
      setMessages(d.messages || []);
      sigRef.current = signature(d.messages || []);
    } finally {
      setLoadingConv(false);
    }
  }, []);

  React.useEffect(() => {
    (async () => {
      const list = await loadConvs();
      if (initialProductId && !seeded.current) {
        seeded.current = true;
        const r = await fetch("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
        const d = await r.json();
        await loadConvs();
        setActiveId(d.conversation.id);
        router.replace(`/run?c=${d.conversation.id}`);
        setGoal(t("chat.productGoal", { id: initialProductId }));
        await fetchPending();
        return;
      }
      const initial = initialConversationId && list.find((c) => c.id === initialConversationId);
      const target = initial || list[0];
      if (target) {
        setActiveId(target.id);
        await loadMessages(target.id);
      }
      await fetchPending();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function newConversation() {
    const r = await fetch("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const d = await r.json();
    await loadConvs();
    setActiveId(d.conversation.id);
    setMessages([]);
    setError(null);
    router.replace(`/run?c=${d.conversation.id}`);
  }

  async function selectConversation(id: string) {
    if (loading) return;
    setActiveId(id);
    router.replace(`/run?c=${id}`);
    await loadMessages(id);
  }

  async function removeConversation(id: string) {
    if (!confirm(t("chat.deleteConfirm"))) return;
    await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    const list = await loadConvs();
    if (activeId === id) {
      const next = list[0];
      setActiveId(next?.id ?? null);
      if (next) await loadMessages(next.id);
      else setMessages([]);
    }
  }

  // Live sync: poll the active conversation while idle so a run started elsewhere
  // (dashboard chat / another tab) shows up here live without a reload.
  React.useEffect(() => {
    if (!activeId || loading) return;
    let tick = 0;
    const id = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      tick++;
      try {
        const r = await fetch(`/api/conversations/${activeId}`, { cache: "no-store" });
        if (!r.ok) return;
        const d = await r.json();
        const msgs = d.messages || [];
        if (signature(msgs) !== sigRef.current) {
          sigRef.current = signature(msgs);
          setMessages(msgs);
        }
        if (tick % 3 === 0) fetchPending();
      } catch {}
    }, 1300);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, loading]);

  async function deleteMessage(messageId: string) {
    if (!activeId) return;
    if (!confirm(t("chat.deleteMessageConfirm"))) return;
    await fetch(`/api/conversations/${activeId}/messages/${messageId}`, { method: "DELETE" });
    await loadMessages(activeId);
    await fetchPending();
  }

  async function editMessage(messageId: string, text: string) {
    if (!activeId) return;
    await fetch(`/api/conversations/${activeId}/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    await loadMessages(activeId);
  }

  async function send(text: string) {
    const g = text.trim();
    if (!g || loading) return;
    setError(null);
    setGoal("");

    let convId = activeId;
    if (!convId) {
      const r = await fetch("/api/conversations", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const d = await r.json();
      convId = d.conversation.id;
      setActiveId(convId);
      router.replace(`/run?c=${convId}`);
    }

    setMessages((m) => [...m, { id: localId("user"), type: "user", role: "user", text: g }]);
    setLoading(true);

    const ac = new AbortController();
    abortRef.current = ac;
    const toolKey = (id: string) => `tool-${id}`;

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: g, conversationId: convId, lang }),
        signal: ac.signal,
      });
      if (!res.ok || !res.body) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || d.error || "agent_failed");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      const handle = (ev: any) => {
        if (ev.type === "conversation") {
          if (ev.id && ev.id !== convId) {
            convId = ev.id;
            setActiveId(ev.id);
            router.replace(`/run?c=${ev.id}`);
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
          if (line) {
            try {
              handle(JSON.parse(line));
            } catch {}
          }
        }
      }
      if (buf.trim()) {
        try {
          handle(JSON.parse(buf.trim()));
        } catch {}
      }

      await loadMessages(convId!);
      await loadConvs();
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

  const active = convs.find((c) => c.id === activeId);

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-surface">
      <aside
        className={cn(
          "flex shrink-0 flex-col border-e border-border bg-slate-50/70 transition-all duration-300",
          sidebarOpen ? "w-72" : "w-0 overflow-hidden border-e-0",
        )}
      >
        <div className="border-b border-border p-3">
          <Button onClick={newConversation} size="sm" className="w-full justify-center shadow-sm">
            <Plus size={15} /> {t("chat.newConversation")}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
          {convs.length === 0 ? (
            <p className="px-2 py-8 text-center text-xs text-muted">{t("chat.noConversations")}</p>
          ) : (
            <ul className="space-y-1">
              {convs.map((c) => (
                <li key={c.id}>
                  <div
                    className={cn(
                      "group flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm transition",
                      activeId === c.id ? "bg-white shadow-sm ring-1 ring-border" : "hover:bg-white/70",
                    )}
                  >
                    <button onClick={() => selectConversation(c.id)} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                      <MessageSquare size={14} className="shrink-0 text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-slate-700">{c.title || t("chat.newConversationFallback")}</span>
                        <span className="block truncate text-[11px] text-muted tnum">
                          {shortDateTime(c.updatedAt, lang)} · {c.messageCount}
                        </span>
                      </span>
                    </button>
                    <button
                      onClick={() => removeConversation(c.id)}
                      className="shrink-0 rounded-md p-1 text-muted opacity-0 transition hover:bg-red-50 hover:text-danger group-hover:opacity-100"
                      aria-label={t("chat.deleteConversation")}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-border bg-white/80 px-3 py-2.5 backdrop-blur">
          <button onClick={() => setSidebarOpen((o) => !o)} className="rounded-lg p-1.5 text-muted hover:bg-slate-100" aria-label={t("chat.toggleConversations")}>
            {sidebarOpen ? <PanelLeftClose size={17} /> : <PanelLeft size={17} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-ink">{active?.title || t("agentChat.title")}</div>
            <div className="truncate text-[11px] text-muted">{t("brand.name")} · {t("brand.tagline")}</div>
          </div>
          <Link href="/approvals" className="hidden items-center gap-1.5 rounded-full border border-border bg-white px-3 py-1.5 text-xs font-bold text-muted transition hover:text-ink sm:inline-flex">
            <ShieldCheck size={14} /> {t("nav.approvals")}
          </Link>
        </div>

        <div className="chat-canvas min-h-0 flex-1 overflow-y-auto py-6">
          {loadingConv ? (
            <div className="flex items-center justify-center gap-2 py-16 text-muted">
              <Loader2 className="animate-spin" size={18} /> {t("common.loading")}
            </div>
          ) : messages.length === 0 && !loading ? (
            <div className="mx-auto max-w-2xl px-6 py-8">
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-cyan-400 text-white shadow-lg shadow-blue-500/30">
                  <Sparkles size={26} />
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-ink">{t("chat.howCanIHelp")}</h2>
                <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">{t("chat.emptyHelp")}</p>
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {suggestions.map((s) => (
                  <button
                    key={s.text}
                    onClick={() => send(s.text)}
                    className="rounded-2xl border border-border bg-white p-4 text-start shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"
                  >
                    <div className="mb-2 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-extrabold text-primary">{s.hint}</div>
                    <div className="text-sm leading-6 text-slate-700">{s.text}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <MessageList messages={messages} loading={loading} pendingIds={pendingIds} onDelete={deleteMessage} onEdit={editMessage} />
          )}
        </div>

        {error ? (
          <div className="mx-auto mb-2 w-full max-w-3xl px-4">
            <div className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
              {error} <Link href="/settings" className="font-extrabold underline">{t("chat.openSettings")}</Link>
            </div>
          </div>
        ) : null}

        <div className="border-t border-border bg-white/80 p-3 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-border bg-surface p-1.5 shadow-sm focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10">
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
              placeholder={t("chat.placeholder")}
              className="max-h-40 min-h-[44px] resize-none border-0 bg-transparent focus:ring-0"
            />
            {loading ? (
              <Button onClick={() => abortRef.current?.abort()} variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl" aria-label={t("chat.stop")}>
                <Square size={15} />
              </Button>
            ) : (
              <Button onClick={() => send(goal)} disabled={!goal.trim()} size="icon" className="h-10 w-10 shrink-0 rounded-xl" aria-label="send">
                <Send size={16} className={lang === "ar" ? "-scale-x-100" : ""} />
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
