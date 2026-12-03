"use client";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { UserOverview } from "@/lib/stats/service";

const axis = { stroke: "var(--muted)", fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltipStyle = { background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 12, color: "var(--fg)" };
const KIND = { THEORY: "Nazariy", PRACTICAL: "Amaliy", FULL: "To'liq" } as const;

function fmtDay(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function ScoreTimeline({ data, height = 240 }: { data: UserOverview["timeline"]; height?: number }) {
  if (!data.length) return <EmptyChart text="Natijalar paydo bo'lgach, ball dinamikasi shu yerda ko'rinadi." height={height} />;
  const rows = data.map((d, i) => ({ ...d, n: i + 1, label: `${fmtDay(d.date)} · ${KIND[d.kind]}` }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="n" {...axis} />
        <YAxis domain={[0, 100]} {...axis} />
        <ReferenceLine y={90} stroke="var(--success)" strokeDasharray="4 4" />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(_, p) => (p?.[0]?.payload as { label?: string })?.label ?? ""} formatter={(v) => [`${v}%`, "Natija"]} />
        <Line type="monotone" dataKey="score" stroke="var(--primary)" strokeWidth={2.2} dot={(p) => {
          const { cx, cy, payload, index } = p as { cx: number; cy: number; payload: { passed: boolean }; index: number };
          return <circle key={index} cx={cx} cy={cy} r={3.5} fill={payload.passed ? "var(--success)" : "var(--danger)"} stroke="var(--surface)" strokeWidth={1.5} />;
        }} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CategoryBars({ data }: { data: UserOverview["byCategory"] }) {
  const rows = data.filter((d) => d.attempts > 0);
  if (!rows.length) return <EmptyChart text="Mavzular bo'yicha savollarga javob bering — aniqlik shu yerda ko'rinadi." height={200} />;
  return (
    <ResponsiveContainer width="100%" height={Math.max(90, rows.length * 34 + 40)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} {...axis} />
        <YAxis type="category" dataKey="name" width={170} {...axis} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--surface-2)" }} formatter={(v, _n, p) => [`${v}% (${(p.payload as { correct: number }).correct}/${(p.payload as { attempts: number }).attempts})`, "Aniqlik"]} />
        <Bar dataKey="accuracy" maxBarSize={22} radius={[0, 6, 6, 0]} isAnimationActive={false}>
          {rows.map((r) => (
            <Cell key={r.slug} fill={r.accuracy >= 90 ? "var(--success)" : r.accuracy >= 70 ? "var(--primary)" : r.accuracy >= 50 ? "var(--warning)" : "var(--danger)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DailyActivity({ data }: { data: UserOverview["daily"] }) {
  const rows = data.map((d) => ({ ...d, wrong: d.answers - d.correct, label: fmtDay(d.day) }));
  if (!rows.some((r) => r.answers > 0)) return <EmptyChart text="So'nggi 14 kunda javoblar yo'q." height={200} />;
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={rows} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" {...axis} interval={1} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--surface-2)" }} formatter={(v, n) => [v, n === "correct" ? "To'g'ri" : "Xato"]} />
        <Bar dataKey="correct" stackId="a" maxBarSize={28} fill="var(--success)" isAnimationActive={false} />
        <Bar dataKey="wrong" stackId="a" maxBarSize={28} fill="var(--danger)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function EmptyChart({ text, height }: { text: string; height: number }) {
  return (
    <div className="grid place-items-center rounded-xl border border-dashed border-border text-center text-sm text-muted" style={{ height }}>
      <p className="max-w-xs px-4">{text}</p>
    </div>
  );
}
