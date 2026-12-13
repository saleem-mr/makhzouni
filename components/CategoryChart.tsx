"use client";

import * as React from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from "recharts";
import { categoryLabel, type Lang } from "@/lib/i18n";

const COLORS = ["#2563eb", "#16a34a", "#d97706", "#dc2626", "#7c3aed"];

export function CategoryChart({
  data,
  lang = "ar",
  label,
}: {
  data: { category: string; stagnant: number; frozen: number }[];
  lang?: Lang;
  label?: string;
}) {
  const chartData = data.map((d) => ({ ...d, label: categoryLabel(d.category, lang) }));
  const seriesLabel = label ?? (lang === "ar" ? "منتجات راكدة" : "Stagnant products");
  return (
    <div className="h-52 w-full sm:h-56" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e7edf5" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} width={30} allowDecimals={false} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(37,99,235,0.06)" }}
            contentStyle={{
              borderRadius: 14,
              border: "1px solid #dbe4f0",
              fontSize: 12,
              direction: lang === "ar" ? "rtl" : "ltr",
              boxShadow: "0 14px 34px rgba(15,23,42,0.14)",
            }}
            formatter={(v: any) => [v, seriesLabel]}
          />
          <Bar dataKey="stagnant" radius={[8, 8, 0, 0]} maxBarSize={44}>
            {chartData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
