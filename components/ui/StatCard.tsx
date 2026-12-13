import * as React from "react";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  icon,
  tone = "default",
  sub,
}: {
  title: string;
  value: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "default" | "primary" | "warn" | "danger";
  sub?: string;
}) {
  const tones = {
    default: "text-slate-700 bg-slate-100",
    primary: "text-blue-700 bg-blue-50",
    warn: "text-amber-700 bg-amber-50",
    danger: "text-red-700 bg-red-50",
  } as const;
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-muted">{title}</div>
          <div className="mt-2 text-2xl font-extrabold tracking-tight tnum">{value}</div>
          {sub ? <div className="mt-1 text-[11px] text-muted">{sub}</div> : null}
        </div>
        {icon ? <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", tones[tone])}>{icon}</div> : null}
      </div>
    </div>
  );
}
