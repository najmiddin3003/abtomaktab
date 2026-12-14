"use client";
import { useId } from "react";
import { cn } from "@/lib/utils";

/** Analog pribor (spidometr/taxometr): 240° shkala, strelka, qizil zona */
export function Dial({
  value,
  max,
  major,
  minor,
  redFrom,
  label,
  unit,
  scale = 1,
  size = 190,
  testId,
}: {
  value: number;
  max: number;
  /** Katta bo'linmalar qadami (raqam bilan) */
  major: number;
  minor: number;
  redFrom?: number;
  label: string;
  unit: string;
  /** Raqamlarni ko'rsatish ko'paytuvchisi (taxometr: 0.001 → "3") */
  scale?: number;
  size?: number;
  testId?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const A0 = 210;
  const SWEEP = 240;
  const ang = (v: number) => ((A0 - (SWEEP * Math.min(max, Math.max(0, v))) / max) * Math.PI) / 180;
  const pt = (v: number, r: number) => ({ x: Math.cos(ang(v)) * r, y: -Math.sin(ang(v)) * r });
  const arc = (v0: number, v1: number, r: number) => {
    const a = pt(v0, r);
    const b = pt(v1, r);
    const large = (SWEEP * (v1 - v0)) / max > 180 ? 1 : 0;
    return `M ${a.x} ${a.y} A ${r} ${r} 0 ${large} 1 ${b.x} ${b.y}`;
  };
  const ticks: { v: number; major: boolean }[] = [];
  for (let v = 0; v <= max + 1e-6; v += minor) ticks.push({ v, major: Math.abs(v / major - Math.round(v / major)) < 1e-6 });
  const needle = ((A0 - (SWEEP * Math.min(max, Math.max(0, value))) / max) * -1 + 90) as number;
  return (
    <svg viewBox="-1.1 -1.1 2.2 2.2" width={size} height={size} role="img" aria-label={`${label}: ${Math.round(value)} ${unit}`} data-testid={testId}>
      <defs>
        <radialGradient id={`${uid}-face`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#1b2230" />
          <stop offset="100%" stopColor="#05070b" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#cbd5e1" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#94a3b8" />
        </linearGradient>
      </defs>
      <circle r={1.06} fill={`url(#${uid}-rim)`} />
      <circle r={1.0} fill={`url(#${uid}-face)`} />
      <path d={arc(0, max, 0.86)} stroke="#1e293b" strokeWidth={0.05} fill="none" />
      {redFrom !== undefined && <path d={arc(redFrom, max, 0.86)} stroke="#EF4444" strokeWidth={0.07} fill="none" />}
      {ticks.map((t) => {
        const a = pt(t.v, t.major ? 0.74 : 0.79);
        const b = pt(t.v, 0.88);
        return <line key={t.v} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={redFrom !== undefined && t.v >= redFrom ? "#F87171" : "#E2E8F0"} strokeWidth={t.major ? 0.035 : 0.015} />;
      })}
      {ticks
        .filter((t) => t.major)
        .map((t) => {
          const p = pt(t.v, 0.6);
          return (
            <text key={t.v} x={p.x} y={p.y + 0.05} textAnchor="middle" fontSize={0.15} fontWeight={700} fill={redFrom !== undefined && t.v >= redFrom ? "#F87171" : "#E2E8F0"}>
              {Math.round(t.v * scale)}
            </text>
          );
        })}
      <text x={0} y={0.36} textAnchor="middle" fontSize={0.11} fill="#94A3B8">
        {unit}
      </text>
      <text x={0} y={0.62} textAnchor="middle" fontSize={0.2} fontWeight={800} fill="#F8FAFC" className="tabular-nums">
        {Math.round(value)}
      </text>
      {/* Strelka */}
      <g style={{ transform: `rotate(${needle}deg)`, transition: "transform 80ms linear" }}>
        <path d="M -0.025 0.12 L 0.025 0.12 L 0.008 -0.84 L -0.008 -0.84 Z" fill="#F97316" />
      </g>
      <circle r={0.1} fill="#0f172a" stroke="#475569" strokeWidth={0.02} />
    </svg>
  );
}

/** Yo'l ko'rinishi (perspektiva): chiziqlar bosib o'tilgan masofaga qarab harakatlanadi */
export function RoadView({ odometer, className }: { odometer: number; className?: string }) {
  const H = 100;
  const dashes = Array.from({ length: 9 }, (_, k) => k * 4 - (odometer % 4));
  const y = (d: number) => 22 + (H - 22) * (1 / (1 + d / 3.2));
  const w = (d: number) => 1 / (1 + d / 3.2);
  return (
    <svg viewBox={`-100 0 200 ${H}`} preserveAspectRatio="none" className={cn("block h-24 w-full", className)} aria-hidden>
      <defs>
        <linearGradient id="road-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9cc3e8" />
          <stop offset="100%" stopColor="#dbeafe" />
        </linearGradient>
      </defs>
      <rect x={-100} y={0} width={200} height={24} fill="url(#road-sky)" />
      <rect x={-100} y={22} width={200} height={H - 22} fill="#3f6b2f" />
      <polygon points={`-6,22 6,22 95,${H} -95,${H}`} fill="#2b2e33" />
      <polygon points={`-6,22 -5,22 -86,${H} -92,${H}`} fill="#e5e7eb" />
      <polygon points={`5,22 6,22 92,${H} 86,${H}`} fill="#e5e7eb" />
      {dashes
        .filter((d) => d > -1.5)
        .map((d, k) => {
          const y0 = y(Math.max(0, d));
          const y1 = y(Math.max(0, d + 2));
          const w0 = 3.4 * w(Math.max(0, d));
          const w1 = 3.4 * w(Math.max(0, d + 2));
          return <polygon key={k} points={`${-w1 / 2},${y1} ${w1 / 2},${y1} ${w0 / 2},${y0} ${-w0 / 2},${y0}`} fill="#f8fafc" />;
        })}
    </svg>
  );
}

/** Real pedal: richag va qovurg'ali rezina qoplama; bosilganda pastga va ichkariga siljiydi */
export function PedalGraphic({ kind, value }: { kind: "clutch" | "brake" | "gas"; value: number }) {
  const uid = useId().replace(/:/g, "");
  const gas = kind === "gas";
  const pw = gas ? 30 : 46;
  const ph = gas ? 70 : 42;
  const press = Math.min(1, Math.max(0, value));
  const dy = press * 16;
  const sc = 1 - press * 0.12;
  const accent = kind === "clutch" ? "#60A5FA" : kind === "brake" ? "#EF4444" : "#22C55E";
  return (
    <svg viewBox="0 0 60 120" className="h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={`${uid}-pad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={press > 0.05 ? "#3f4450" : "#4b5160"} />
          <stop offset="100%" stopColor="#15171c" />
        </linearGradient>
        <linearGradient id={`${uid}-arm`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6b7280" />
          <stop offset="50%" stopColor="#d1d5db" />
          <stop offset="100%" stopColor="#4b5563" />
        </linearGradient>
      </defs>
      {/* Richag (gaz — poldan, boshqalari — yuqoridan osilgan) */}
      {!gas && <rect x={27} y={0} width={6} height={58 + dy} rx={2} fill={`url(#${uid}-arm)`} />}
      <g style={{ transform: `translate(30px, ${(gas ? 50 : 82) + dy}px) scale(${sc})`, transition: "transform 60ms linear" }}>
        <rect x={-pw / 2 + 2} y={-ph / 2 + 3} width={pw} height={ph} rx={6} fill="#000" opacity={0.5} />
        <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} rx={6} fill={`url(#${uid}-pad)`} stroke="#0b0c0f" strokeWidth={1.2} />
        {Array.from({ length: gas ? 9 : 5 }, (_, k) => {
          const yy = -ph / 2 + 6 + (k * (ph - 12)) / (gas ? 8 : 4);
          return <rect key={k} x={-pw / 2 + 5} y={yy - 1.2} width={pw - 10} height={2.4} rx={1.2} fill="#0c0d10" opacity={0.85} />;
        })}
        <rect x={-pw / 2} y={-ph / 2} width={4} height={ph} rx={2} fill={accent} opacity={0.8} />
      </g>
    </svg>
  );
}
