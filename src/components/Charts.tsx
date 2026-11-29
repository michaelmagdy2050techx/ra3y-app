"use client";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart, Legend } from "recharts";

/** Reads colour tokens from :root and re-reads them when the theme changes. */
function useTokens() {
  const read = () => {
    if (typeof window === "undefined") return null;
    const cs = getComputedStyle(document.documentElement);
    const c = (n: string) => `rgb(${cs.getPropertyValue(`--${n}`).trim().split(/\s+/).join(",")})`;
    return { brand: c("brand"), gold: c("cap-gold"), lavender: c("cap-lavender"), line: c("line"), muted: c("muted"), sunken: c("sunken") };
  };
  const [t, setT] = useState<ReturnType<typeof read>>(null);
  useEffect(() => {
    setT(read());
    const mo = new MutationObserver(() => setT(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return t;
}

const fmt = (n: number) => new Intl.NumberFormat("ar-EG").format(n);
const tip = {
  contentStyle: { background: "rgb(var(--surface))", border: "1px solid rgb(var(--line))", borderRadius: 8, fontSize: 12, direction: "rtl" as const },
  labelStyle: { color: "rgb(var(--muted))" },
};

export function RevenueBars({ data }: { data: { label: string; revenue: number; expenses?: number }[] }) {
  const withExp = data.some((d) => d.expenses !== undefined);
  const t = useTokens();
  if (!t) return <div className="h-64" />;
  return (
    <div className="h-64" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={t.line} strokeDasharray="0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: t.muted }} tickLine={false} axisLine={false} interval="preserveStartEnd" reversed />
          <YAxis orientation="right" tick={{ fontSize: 11, fill: t.muted }} tickLine={false} axisLine={false} tickFormatter={fmt} width={56} />
          <Tooltip {...tip} cursor={{ fill: t.sunken }} formatter={(v: number, n: string) => [fmt(v) + " ج.م", n === "revenue" ? "الإيراد" : "المصروفات"]} />
          {withExp && <Legend formatter={(v) => (v === "revenue" ? "الإيراد" : "المصروفات")} wrapperStyle={{ fontSize: 12 }} />}
          <Bar isAnimationActive={false} dataKey="revenue" fill={t.brand} radius={[4, 4, 0, 0]} maxBarSize={28} />
          {withExp && <Bar isAnimationActive={false} dataKey="expenses" fill={t.gold} radius={[4, 4, 0, 0]} maxBarSize={28} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CountLine({ data }: { data: { label: string; count: number }[] }) {
  const t = useTokens();
  if (!t) return <div className="h-48" />;
  return (
    <div className="h-48" dir="ltr">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.line} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: t.muted }} tickLine={false} axisLine={false} reversed interval="preserveStartEnd" />
          <YAxis orientation="right" allowDecimals={false} tick={{ fontSize: 11, fill: t.muted }} tickLine={false} axisLine={false} width={32} />
          <Tooltip {...tip} formatter={(v: number) => [fmt(v), "حجوزات"]} />
          <Line isAnimationActive={false} type="monotone" dataKey="count" stroke={t.lavender} strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
