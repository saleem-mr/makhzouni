"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Loader2, Check, Circle, ShieldCheck, Pencil, Trash2, X } from "lucide-react";
import { getToolMeta, AGENT_ICON } from "./toolMeta";
import { translations } from "@/lib/i18n";
import { Markdown } from "./Markdown";
import { useLanguage } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";

export type ChatMessage = {
  id: string;
  type: string;
  role?: string | null;
  text?: string | null;
  toolName?: string | null;
  detail?: any;
  status?: string;
};

const PROPOSE_TOOLS = new Set(["propose_discount", "propose_discounts", "propose_post", "draft_product", "draft_products"]);

function actionIdsOf(m: ChatMessage): string[] {
  const out: string[] = [];
  const o = m.detail?.output;
  if (!o) return out;
  if (o.actionId) out.push(o.actionId);
  if (Array.isArray(o.results)) for (const r of o.results) if (r?.actionId) out.push(r.actionId);
  return out;
}

function findScrollContainer(el: HTMLElement | null): HTMLElement | null {
  let box: HTMLElement | null = el?.parentElement ?? null;
  while (box) {
    const oy = getComputedStyle(box).overflowY;
    if ((oy === "auto" || oy === "scroll") && box.scrollHeight > box.clientHeight + 4) return box;
    box = box.parentElement;
  }
  return null;
}

function ToolRow({ m }: { m: ChatMessage }) {
  const { t, lang } = useLanguage();
  const meta = getToolMeta(m.toolName || "", translations[lang].tools);
  const Icon = meta.icon;
  const detail = m.detail || {};
  const running = detail.status === "running";
  const [open, setOpen] = React.useState(false);

  let summary: string | null = null;
  const out = detail.output;
  if (out != null) {
    if (Array.isArray(out)) summary = t("messages.items", { count: out.length });
    else if (typeof out === "object") {
      if (out.error) summary = `${t("messages.failed")}: ${out.error}`;
      else if (out.name) summary = out.name;
      else if (Array.isArray(out.results)) summary = t("messages.results", { count: out.results.length });
    }
  }

  return (
    <div className="flex items-start gap-2.5">
      <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 ring-black/5", meta.color)}>
        <Icon size={13} />
      </span>
      <div className="min-w-0 flex-1">
        <button onClick={() => setOpen((o) => !o)} className="inline-flex max-w-full items-center gap-1.5 text-xs text-slate-600">
          <span className="font-semibold text-slate-700">{meta.label}</span>
          {running ? (
            <Loader2 size={12} className="animate-spin text-muted" />
          ) : summary ? (
            <span className="truncate text-muted">— {summary}</span>
          ) : (
            <Check size={12} className="text-green-600" />
          )}
          {detail.input || detail.output ? <ChevronDown size={12} className={cn("text-muted transition", open && "rotate-180")} /> : null}
        </button>
        {open && (detail.input || detail.output) ? (
          <pre dir="ltr" className="mt-1.5 max-h-44 overflow-auto rounded-lg bg-slate-900 p-2.5 text-[11px] leading-5 text-slate-200">
{JSON.stringify({ input: detail.input, output: detail.output }, null, 2)}
          </pre>
        ) : null}
      </div>
    </div>
  );
}

function IconBtn({ children, onClick, title }: { children: React.ReactNode; onClick: () => void; title: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-500 shadow ring-1 ring-black/5 transition hover:text-ink hover:shadow-md"
    >
      {children}
    </button>
  );
}

export function MessageList({
  messages,
  loading,
  compact,
  pendingIds,
  onDelete,
  onEdit,
}: {
  messages: ChatMessage[];
  loading: boolean;
  compact?: boolean;
  pendingIds?: Set<string> | null;
  onDelete?: (id: string) => void;
  onEdit?: (id: string, text: string) => void;
}) {
  const { lang, t } = useLanguage();
  const linkLabel = lang === "ar" ? "المصدر" : "Source";
  const AgentIcon = AGENT_ICON;
  const endRef = React.useRef<HTMLDivElement>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");

  React.useEffect(() => {
    const box = findScrollContainer(endRef.current);
    if (!box) return;
    const raf = requestAnimationFrame(() => {
      const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
      // Only auto-follow when the user is at the bottom (or while the agent is working).
      if (nearBottom || loading) box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(raf);
  }, [messages, loading]);

  // Place the "review proposal" notice at the END of the turn that created a still-pending action,
  // so later messages appear BELOW it (and it disappears once approved/rejected/deleted).
  let noticeAt = -1;
  let noticeKind: "post" | "sourcing" | null = null;
  if (pendingIds) {
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      if (m.type !== "tool" || !PROPOSE_TOOLS.has(m.toolName || "")) continue;
      const ids = actionIdsOf(m);
      if (ids.some((a) => pendingIds.has(a))) {
        noticeAt = i;
        noticeKind = m.toolName === "draft_product" ? "sourcing" : "post";
      }
    }
    if (noticeAt >= 0) {
      let insert = messages.length;
      for (let i = noticeAt + 1; i < messages.length; i++) {
        if (messages[i].type === "user") {
          insert = i;
          break;
        }
      }
      noticeAt = insert;
    }
  }

  const noticeEl =
    noticeKind === "post" ? (
      <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
        <ShieldCheck size={15} className="shrink-0" />
        <span className="flex-1">{t("posts.createdNotice")}</span>
        <Link href="/posts" className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-white hover:bg-amber-500">
          {t("nav.posts")} {lang === "ar" ? "←" : "→"}
        </Link>
      </div>
    ) : noticeKind === "sourcing" ? (
      <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
        <ShieldCheck size={15} className="shrink-0" />
        <span className="flex-1">{t("sourced.createdNotice")}</span>
        <Link href="/approvals" className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-white hover:bg-amber-500">
          {t("nav.approvals")} {lang === "ar" ? "←" : "→"}
        </Link>
      </div>
    ) : null;

  const startEdit = (m: ChatMessage) => {
    setEditingId(m.id);
    setDraft(m.text || "");
  };
  const saveEdit = (m: ChatMessage) => {
    const txt = draft.trim();
    setEditingId(null);
    if (txt && onEdit && txt !== (m.text || "")) onEdit(m.id, txt);
  };

  return (
    <div className={cn("mx-auto w-full space-y-5", compact ? "px-4" : "max-w-4xl px-4 sm:px-6")}>
      {messages.map((m, i) => {
        const notice = noticeAt === i ? noticeEl : null;

        if (m.type === "user") {
          const editing = editingId === m.id;
          return (
            <React.Fragment key={m.id}>
              {notice}
              <div className="group flex justify-start">
                <div className="max-w-[85%]">
                  {editing ? (
                    <div className="w-[min(64ch,78vw)] rounded-2xl border border-border bg-white p-2 shadow-sm">
                      <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        rows={3}
                        autoFocus
                        className="w-full resize-none rounded-lg border-0 bg-transparent p-2 text-sm leading-7 text-slate-800 focus:outline-none"
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            saveEdit(m);
                          } else if (e.key === "Escape") {
                            setEditingId(null);
                          }
                        }}
                      />
                      <div className="mt-1 flex items-center justify-end gap-2">
                        <button type="button" onClick={() => setEditingId(null)} className="rounded-lg px-2.5 py-1 text-xs font-bold text-muted hover:bg-slate-100">
                          {t("common.cancel")}
                        </button>
                        <button type="button" onClick={() => saveEdit(m)} className="rounded-lg bg-primary px-2.5 py-1 text-xs font-bold text-primary-ink">
                          {t("common.save")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="relative rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-sm leading-7 text-primary-ink shadow-sm">
                      {m.text}
                      {onEdit || onDelete ? (
                        <div className="absolute -top-3 end-1 flex gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                          {onEdit ? (
                            <IconBtn onClick={() => startEdit(m)} title={t("common.edit")}>
                              <Pencil size={12} />
                            </IconBtn>
                          ) : null}
                          {onDelete ? (
                            <IconBtn onClick={() => onDelete(m.id)} title={t("common.delete")}>
                              <Trash2 size={12} />
                            </IconBtn>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        }

        if (m.type === "step") {
          return (
            <React.Fragment key={m.id}>
              {notice}
              <div className="flex items-start gap-2.5 text-xs text-muted">
                <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center">
                  <Circle size={6} className="fill-slate-300 text-slate-300" />
                </span>
                <div className="min-w-0 leading-6">
                  <Markdown className="text-xs leading-6 text-muted" linkLabel={linkLabel}>{m.text || ""}</Markdown>
                </div>
              </div>
            </React.Fragment>
          );
        }

        if (m.type === "tool") {
          return (
            <React.Fragment key={m.id}>
              {notice}
              <ToolRow m={m} />
            </React.Fragment>
          );
        }

        if (m.type === "assistant") {
          return (
            <React.Fragment key={m.id}>
              {notice}
              <div className="group flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                  <AgentIcon size={16} />
                </span>
                <div className="relative min-w-0 flex-1 rounded-2xl rounded-tl-md border border-border bg-surface px-4 py-3 shadow-sm">
                  <Markdown linkLabel={linkLabel}>{m.text || ""}</Markdown>
                  {onDelete ? (
                    <div className="absolute -top-3 end-2 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                      <IconBtn onClick={() => onDelete(m.id)} title={t("common.delete")}>
                        <Trash2 size={12} />
                      </IconBtn>
                    </div>
                  ) : null}
                </div>
              </div>
            </React.Fragment>
          );
        }

        if (m.type === "notice") {
          const href = m.detail?.href || "/posts";
          const label = m.detail?.label || t("nav.posts");
          return (
            <div key={m.id} className="flex items-center gap-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
              <ShieldCheck size={15} className="shrink-0" />
              <span className="flex-1">{m.text}</span>
              <Link href={href} className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-white hover:bg-amber-500">
                {label} {lang === "ar" ? "←" : "→"}
              </Link>
            </div>
          );
        }

        return null;
      })}

      {noticeAt === messages.length ? noticeEl : null}

      {loading ? (
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
            <AgentIcon size={16} />
          </span>
          <LiveWorking />
        </div>
      ) : null}
      <div ref={endRef} />
    </div>
  );
}

function LiveWorking() {
  const { t } = useLanguage();
  const [secs, setSecs] = React.useState(0);
  React.useEffect(() => {
    const timer = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-border bg-surface px-4 py-3 text-sm text-muted shadow-sm">
      <Loader2 size={15} className="animate-spin" /> {t("messages.working")}
      <span className="tnum text-xs">({secs}s)</span>
      {secs > 25 ? <span className="hidden text-xs sm:inline">— {t("messages.mayTakeMinute")}</span> : null}
    </div>
  );
}

// Kept for backward compatibility (no longer appended at the end by callers).
export function buildPendingNotice(messages: ChatMessage[], t: (k: string) => string): ChatMessage | null {
  const tools = new Set(messages.filter((m) => m.type === "tool").map((m) => m.toolName));
  if (tools.has("propose_discount") || tools.has("propose_discounts") || tools.has("propose_post")) {
    return { id: "notice-post", type: "notice", text: t("posts.createdNotice"), detail: { href: "/posts", label: t("nav.posts") } };
  }
  if (tools.has("draft_product") || tools.has("draft_products")) {
    return { id: "notice-src", type: "notice", text: t("sourced.createdNotice"), detail: { href: "/approvals", label: t("nav.approvals") } };
  }
  return null;
}