"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, Loader2, Check, Circle, ShieldCheck } from "lucide-react";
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

export function MessageList({ messages, loading, compact }: { messages: ChatMessage[]; loading: boolean; compact?: boolean }) {
  const { lang, t } = useLanguage();
  const linkLabel = lang === "ar" ? "المصدر" : "Source";
  const AgentIcon = AGENT_ICON;
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = endRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      // Scroll ONLY the chat's own scroll container. (scrollIntoView also scrolls every
      // scrollable ancestor — including the page — which made the dashboard jump to the
      // top on small screens every time a step arrived.)
      let box: HTMLElement | null = el.parentElement;
      while (box) {
        const oy = getComputedStyle(box).overflowY;
        if ((oy === "auto" || oy === "scroll") && box.scrollHeight > box.clientHeight + 4) {
          box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
          return;
        }
        box = box.parentElement;
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [messages, loading]);

  return (
    <div className={cn("mx-auto w-full space-y-5", compact ? "px-4" : "max-w-4xl px-4 sm:px-6")}>
      {messages.map((m) => {
        if (m.type === "user") {
          return (
            <div key={m.id} className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-primary px-4 py-2.5 text-sm leading-7 text-primary-ink shadow-sm">
                {m.text}
              </div>
            </div>
          );
        }
        if (m.type === "step") {
          return (
            <div key={m.id} className="flex items-start gap-2.5 text-xs text-muted">
              <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center">
                <Circle size={6} className="fill-slate-300 text-slate-300" />
              </span>
              <div className="min-w-0 leading-6">
                <Markdown className="text-xs leading-6 text-muted" linkLabel={linkLabel}>{m.text || ""}</Markdown>
              </div>
            </div>
          );
        }
        if (m.type === "tool") {
          return <ToolRow key={m.id} m={m} />;
        }
        if (m.type === "assistant") {
          return (
            <div key={m.id} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
                <AgentIcon size={16} />
              </span>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-border bg-surface px-4 py-3 shadow-sm">
                <Markdown linkLabel={linkLabel}>{m.text || ""}</Markdown>
              </div>
            </div>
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

export function buildPendingNotice(messages: ChatMessage[], t: (k: string) => string): ChatMessage | null {
  const tools = new Set(messages.filter((m) => m.type === "tool").map((m) => m.toolName));
  const hasPost = tools.has("propose_discount") || tools.has("propose_discounts");
  const hasSourcing = tools.has("draft_product");
  if (hasPost) {
    return { id: "notice-post", type: "notice", text: t("posts.createdNotice"), detail: { href: "/posts", label: t("nav.posts") } };
  }
  if (hasSourcing) {
    return { id: "notice-src", type: "notice", text: t("sourced.createdNotice"), detail: { href: "/approvals", label: t("nav.approvals") } };
  }
  return null;
}
