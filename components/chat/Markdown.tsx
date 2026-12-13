"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeHighlight from "rehype-highlight";
import { cn } from "@/lib/utils";
import { ExternalLink } from "lucide-react";

// A URL literal that tolerates balanced parentheses (e.g. Wikipedia "/wiki/Foo_(bar)").
const URL_RE = /https?:\/\/[^\s<>"'()]*(?:\([^\s<>"'()]*\)[^\s<>"'()]*)*/g;

// Turn any bare http(s) URL that is NOT already inside a markdown link into a short,
// clean link labeled "المصدر" / "Source" so long URLs never clutter the answer.
function prettifyLinks(text: string, label: string): string {
  // Protect existing markdown links with placeholders so their URLs are never re-wrapped.
  // Matches `[title](url)` where the url may contain balanced parentheses.
  const links: string[] = [];
  let out = text.replace(/\[([^\]]*)\]\((https?:\/\/[^\s)]*(?:\([^\s)]*\)[^\s)]*)*)\)/g, (_m, title: string, url: string) => {
    const isUrlTitle = /^https?:\/\//.test(title.trim());
    const cleanTitle = isUrlTitle || !title.trim() ? label : title;
    links.push(`[${cleanTitle}](${url})`);
    return `\u0000L${links.length - 1}\u0000`;
  });
  // Wrap remaining bare URLs (start / after whitespace / after `(`) with the short label.
  out = out.replace(URL_RE, (url: string) => {
    if (!label) return url;
    return `[${label}](${url})`;
  });
  // Restore protected links.
  out = out.replace(/\u0000L(\d+)\u0000/g, (_m, i: string) => links[Number(i)] ?? "");
  return out;
}

export function Markdown({ children, className, linkLabel = "المصدر" }: { children: string; className?: string; linkLabel?: string }) {
  const content = React.useMemo(() => prettifyLinks(children, linkLabel), [children, linkLabel]);
  return (
    <div className={cn("md-body text-sm leading-7 text-slate-800", className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, [rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              title={typeof children === "string" ? children : href}
              className="md-link inline-flex max-w-[180px] items-center gap-1 align-bottom font-semibold text-primary no-underline hover:underline"
            >
              <span className="md-link-text">{children}</span>
              <ExternalLink size={11} className="shrink-0 opacity-70" />
            </a>
          ),
          table: ({ children }) => (
            <div className="md-table-wrap">
              <table className="text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-50 text-slate-600">{children}</thead>,
          th: ({ children }) => <th className="border-b border-border px-3 py-2 text-start align-bottom font-bold leading-5">{children}</th>,
          td: ({ children }) => <td className="border-b border-border/60 px-3 py-2 align-top leading-6">{children}</td>,
          code: ({ className: cls, children, ...props }: any) => {
            const inline = !cls;
            return inline ? (
              <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[0.85em] text-slate-800">{children}</code>
            ) : (
              <code className={cls} {...props}>
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre dir="ltr" className="my-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[12px] leading-6 text-slate-100">
              {children}
            </pre>
          ),
          h1: ({ children }) => <h1 className="mb-2 mt-4 text-lg font-extrabold text-ink">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-4 text-base font-extrabold text-ink">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-1 mt-3 text-sm font-bold text-ink">{children}</h3>,
          ul: ({ children }) => <ul className="my-2 list-disc space-y-1 ps-5">{children}</ul>,
          ol: ({ children }) => <ol className="my-2 list-decimal space-y-1 ps-5">{children}</ol>,
          li: ({ children }) => <li className="leading-7">{children}</li>,
          p: ({ children }) => <p className="my-1.5 first:mt-0 last:mb-0">{children}</p>,
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-s-4 border-primary/30 bg-slate-50 px-3 py-1 text-slate-600">{children}</blockquote>
          ),
          hr: () => <hr className="my-4 border-border" />,
          strong: ({ children }) => <strong className="font-extrabold text-ink">{children}</strong>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
