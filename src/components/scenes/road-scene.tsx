import { memo, useId, type ReactNode } from "react";
import { SIGN_MAP } from "@/data/signs";
import type { Arm, LightState, SceneSpec, SceneVehicle } from "./types";

const W = 800;
const H = 450;
const CX = 400;
const CY = 225;
const LW = 36; // bo'lak kengligi

const C = {
  grass: "#4E7A35",
  grassDark: "#45702F",
  asphalt: "#3A3F47",
  asphaltWet: "#2E333B",
  sidewalk: "#B9B3A7",
  curb: "#D8D3C8",
  line: "#F2F2EE",
  yellow: "#F2C230",
};

type Pt = { x: number; y: number };
const HEADING: Record<Arm, number> = { S: 270, N: 90, W: 0, E: 180 }; // kiruvchi transportning yo'nalishi (gradus, SVG)
const OPP: Record<Arm, Arm> = { N: "S", S: "N", E: "W", W: "E" };
const RIGHT_OF: Record<Arm, Arm> = { S: "E", W: "S", N: "W", E: "N" };
const LEFT_OF: Record<Arm, Arm> = { S: "W", W: "N", N: "E", E: "S" };

function geom(spec: SceneSpec) {
  const lanesH = spec.lanesH ?? 1;
  const lanesV = spec.lanesV ?? 1;
  return { hwH: lanesH * LW, hwV: lanesV * LW, lanesH, lanesV };
}

function arms(spec: SceneSpec): Arm[] {
  if (spec.layout === "t") return ["W", "E", spec.stem ?? "S"];
  if (spec.layout === "straight") return ["W", "E"];
  if (spec.layout === "railway") return ["N", "S"];
  return ["N", "S", "E", "W"];
}

/** Kiruvchi bo'lakdagi nuqta (chorrahaga qarab harakatlanuvchi) */
function incoming(spec: SceneSpec, arm: Arm, lane: number, dist: number): Pt & { rot: number } {
  const { hwH, hwV, lanesH, lanesV } = geom(spec);
  const isV = arm === "N" || arm === "S";
  const n = isV ? lanesV : lanesH;
  const off = (n - lane + 0.5) * LW; // markaziy chiziqdan
  const edge = (isV ? hwH : hwV) + dist;
  if (spec.layout === "roundabout") {
    const r = 120 + dist;
    switch (arm) {
      case "S": return { x: CX + off, y: CY + r, rot: 270 };
      case "N": return { x: CX - off, y: CY - r, rot: 90 };
      case "W": return { x: CX - r, y: CY + off, rot: 0 };
      case "E": return { x: CX + r, y: CY - off, rot: 180 };
    }
  }
  switch (arm) {
    case "S": return { x: CX + off, y: CY + edge, rot: 270 };
    case "N": return { x: CX - off, y: CY - edge, rot: 90 };
    case "W": return { x: CX - edge, y: CY + off, rot: 0 };
    case "E": return { x: CX + edge, y: CY - off, rot: 180 };
  }
}

/** Chiquvchi bo'lakdagi nuqta (chorrahadan uzoqlashuvchi) */
function outgoing(spec: SceneSpec, arm: Arm, lane: number, dist: number): Pt & { rot: number } {
  const { hwH, hwV, lanesH, lanesV } = geom(spec);
  const isV = arm === "N" || arm === "S";
  const n = isV ? lanesV : lanesH;
  const off = (n - lane + 0.5) * LW;
  const edge = (isV ? hwH : hwV) + dist;
  const r = spec.layout === "roundabout" ? 120 + dist : edge;
  switch (arm) {
    case "N": return { x: CX + off, y: CY - r, rot: 270 };
    case "S": return { x: CX - off, y: CY + r, rot: 90 };
    case "E": return { x: CX + r, y: CY + off, rot: 0 };
    case "W": return { x: CX - r, y: CY - off, rot: 180 };
  }
}

const dirVec = (rot: number) => ({ x: Math.cos((rot * Math.PI) / 180), y: Math.sin((rot * Math.PI) / 180) });

function vehiclePlacement(spec: SceneSpec, v: SceneVehicle): Pt & { rot: number } {
  if (v.x !== undefined && v.y !== undefined) return { x: v.x, y: v.y, rot: v.rot ?? 0 };
  const arm = v.arm ?? "S";
  return v.away ? outgoing(spec, arm, v.lane ?? 1, v.dist ?? 60) : incoming(spec, arm, v.lane ?? 1, v.dist ?? 40);
}

/** Manevr traektoriyasi (SVG path) — kubik Bezier egri chiziq bilan. */
function maneuverPath(spec: SceneSpec, v: SceneVehicle): string | null {
  const p = vehiclePlacement(spec, v);
  const m = v.maneuver ?? "straight";
  if (m === "stop") return null;
  if (v.x !== undefined || v.away) {
    const d = dirVec(p.rot);
    return `M${p.x} ${p.y} L${p.x + d.x * 900} ${p.y + d.y * 900}`;
  }
  const arm = v.arm ?? "S";
  const lane = v.lane ?? 1;
  const entry = incoming(spec, arm, lane, 0);
  const dest = m === "straight" ? OPP[arm] : m === "right" ? RIGHT_OF[arm] : m === "left" ? LEFT_OF[arm] : arm;
  const destIsV = dest === "N" || dest === "S";
  const nOut = destIsV ? geom(spec).lanesV : geom(spec).lanesH;
  const outLane = m === "right" ? 1 : m === "left" || m === "u" ? nOut : Math.min(lane, nOut);
  const exit = outgoing(spec, dest, outLane, 0);
  const far = outgoing(spec, dest, outLane, 500);
  const din = dirVec(entry.rot);
  const dout = dirVec(exit.rot);
  const k = m === "u" ? 70 : m === "straight" ? 40 : Math.hypot(exit.x - entry.x, exit.y - entry.y) * 0.55;
  if (spec.layout === "roundabout") {
    // Aylanma harakat: soat miliga teskari yo'nalishda (o'ng tomonlama harakat)
    const rIn = 92 - (lane - 1) * 8;
    const a0 = Math.atan2(entry.y - CY, entry.x - CX);
    const a1 = Math.atan2(exit.y - CY, exit.x - CX);
    let sweep = a1 - a0;
    while (sweep >= 0) sweep -= Math.PI * 2;
    const steps = 24;
    let d = `M${p.x} ${p.y} L${entry.x} ${entry.y}`;
    for (let i = 1; i <= steps; i++) {
      const a = a0 + (sweep * i) / steps;
      d += ` L${(CX + Math.cos(a) * rIn).toFixed(1)} ${(CY + Math.sin(a) * rIn).toFixed(1)}`;
    }
    return `${d} L${exit.x} ${exit.y} L${far.x} ${far.y}`;
  }
  return `M${p.x} ${p.y} L${entry.x} ${entry.y} C${entry.x + din.x * k} ${entry.y + din.y * k} ${exit.x - dout.x * k} ${exit.y - dout.y * k} ${exit.x} ${exit.y} L${far.x} ${far.y}`;
}

// ------------------------- transport vositalari ---------------------------
function VehicleShape({ v }: { v: SceneVehicle }) {
  const kind = v.kind ?? "car";
  const color = v.color ?? (kind === "police" || kind === "ambulance" ? "#F4F4F4" : kind === "fire" ? "#C62828" : "#2563EB");
  const signalL = v.signal === "left" || v.signal === "hazard";
  const signalR = v.signal === "right" || v.signal === "hazard";
  if (kind === "bicycle") {
    return (
      <g>
        <rect x={-13} y={-1.5} width={26} height={3} rx={1.5} fill="#222" />
        <rect x={-3} y={-7} width={6} height={14} rx={2} fill={color} />
        <circle cx={0} cy={0} r={4} fill="#E0B89A" />
      </g>
    );
  }
  if (kind === "moto") {
    return (
      <g>
        <rect x={-16} y={-4} width={32} height={8} rx={4} fill="#1F2937" />
        <rect x={-6} y={-6} width={12} height={12} rx={4} fill={color} />
        <circle cx={-1} cy={0} r={4.5} fill="#111" />
      </g>
    );
  }
  const len = kind === "truck" ? 84 : kind === "bus" ? 96 : kind === "tram" ? 120 : 50;
  const wid = kind === "truck" || kind === "bus" || kind === "tram" ? 30 : 25;
  const hl = len / 2;
  const hw = wid / 2;
  return (
    <g>
      <rect x={-hl + 2} y={-hw + 2} width={len} height={wid} rx={kind === "car" ? 8 : 4} fill="#000" opacity={0.28} />
      <rect x={-hl} y={-hw} width={len} height={wid} rx={kind === "car" || kind === "police" || kind === "ambulance" ? 8 : 4} fill={color} stroke="#0B0F15" strokeOpacity={0.5} strokeWidth={1} />
      {kind === "truck" ? (
        <>
          <rect x={-hl + 3} y={-hw + 3} width={len - 26} height={wid - 6} rx={2} fill="#D7DCE3" />
          <rect x={hl - 20} y={-hw + 3} width={8} height={wid - 6} rx={2} fill="#1E293B" />
        </>
      ) : kind === "bus" || kind === "tram" ? (
        <>
          <rect x={-hl + 6} y={-hw + 4} width={len - 12} height={wid - 8} rx={3} fill="#FFFFFF" opacity={0.25} />
          <rect x={hl - 8} y={-hw + 3} width={5} height={wid - 6} rx={1.5} fill="#1E293B" />
          {kind === "tram" && <rect x={-10} y={-3} width={20} height={6} fill="#1E293B" />}
        </>
      ) : (
        <>
          <path d={`M${hl - 18} ${-hw + 3} L${hl - 10} ${-hw + 5} L${hl - 10} ${hw - 5} L${hl - 18} ${hw - 3} Z`} fill="#1B2533" />
          <rect x={-hl + 14} y={-hw + 3.5} width={hl + 3} height={wid - 7} rx={3} fill="#FFFFFF" opacity={0.18} />
          <path d={`M${-hl + 6} ${-hw + 4} L${-hl + 12} ${-hw + 5} L${-hl + 12} ${hw - 5} L${-hl + 6} ${hw - 4} Z`} fill="#1B2533" />
          {kind === "police" && <rect x={-hl + 10} y={-1.5} width={len - 20} height={3} fill="#1D4ED8" />}
          {kind === "ambulance" && <rect x={-hl + 10} y={-1.5} width={len - 20} height={3} fill="#DC2626" />}
        </>
      )}
      <rect x={hl - 2.5} y={-hw + 2} width={2.5} height={5} rx={1} fill="#FFF7D6" />
      <rect x={hl - 2.5} y={hw - 7} width={2.5} height={5} rx={1} fill="#FFF7D6" />
      <rect x={-hl} y={-hw + 2} width={2.5} height={5} rx={1} fill={v.braking ? "#FF2A2A" : "#8B1E1E"} />
      <rect x={-hl} y={hw - 7} width={2.5} height={5} rx={1} fill={v.braking ? "#FF2A2A" : "#8B1E1E"} />
      {signalL && (
        <g className="scene-blink">
          <circle cx={hl - 3} cy={-hw} r={3.6} fill="#FFB020" />
          <circle cx={-hl + 3} cy={-hw} r={3.6} fill="#FFB020" />
        </g>
      )}
      {signalR && (
        <g className="scene-blink">
          <circle cx={hl - 3} cy={hw} r={3.6} fill="#FFB020" />
          <circle cx={-hl + 3} cy={hw} r={3.6} fill="#FFB020" />
        </g>
      )}
      {v.beacon && (
        <g>
          <rect className="scene-blink" x={-4} y={-hw + 3} width={8} height={hw - 3} rx={2} fill="#2563EB" />
          <rect className="scene-blink-alt" x={-4} y={0} width={8} height={hw - 3} rx={2} fill="#EF4444" />
        </g>
      )}
    </g>
  );
}

function Vehicle({ spec, v, animate }: { spec: SceneSpec; v: SceneVehicle; animate: boolean }) {
  const p = vehiclePlacement(spec, v);
  const path = maneuverPath(spec, v);
  const labelEl = v.label ? (
    <g transform={`rotate(${-p.rot})`}>
      <circle cx={0} cy={0} r={11} fill={v.you ? "#2563EB" : "#FFFFFF"} stroke="#0B0F15" strokeWidth={1.5} />
      <text x={0} y={0.5} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={800} fill={v.you ? "#FFFFFF" : "#0B0F15"} fontFamily="Arial, sans-serif">
        {v.label}
      </text>
    </g>
  ) : null;
  if (animate && v.move && path) {
    return (
      <g>
        <g>
          <VehicleShape v={v} />
          {labelEl}
          <animateMotion dur="6s" repeatCount="indefinite" path={path} rotate="auto" keyPoints="0;0;1" keyTimes="0;0.15;1" calcMode="linear" />
        </g>
      </g>
    );
  }
  return (
    <g transform={`translate(${p.x} ${p.y}) rotate(${p.rot})`}>
      <VehicleShape v={v} />
      {labelEl}
    </g>
  );
}

function PathArrow({ spec, v, id }: { spec: SceneSpec; v: SceneVehicle; id: string }) {
  const d = maneuverPath(spec, v);
  if (!d || !v.showPath) return null;
  // Faqat chorrahadan biroz o'tguncha ko'rsatamiz
  return (
    <path d={d} fill="none" stroke={v.you ? "#60A5FA" : "#FDE68A"} strokeWidth={3.5} strokeDasharray="10 7" strokeLinecap="round" markerEnd={`url(#${id}-arrow)`} opacity={0.95} pathLength={1000} strokeDashoffset={0} style={{ clipPath: `url(#${id}-clip)` }} />
  );
}

// ------------------------- svetofor --------------------------------------
function TrafficLight({ x, y, state, rot, extra, extraOn }: { x: number; y: number; state: LightState; rot: number; extra?: "left" | "right" | null; extraOn?: boolean }) {
  const lamp = (cy: number, color: string, on: boolean, blink?: boolean) => (
    <g>
      {on && <circle cx={0} cy={cy} r={9} fill={color} opacity={0.35} className={blink ? "scene-blink" : undefined} />}
      <circle cx={0} cy={cy} r={5.5} fill={on ? color : "#2A2F37"} className={on && blink ? "scene-blink" : undefined} />
    </g>
  );
  const red = state === "red" || state === "red-yellow";
  const yellow = state === "yellow" || state === "red-yellow" || state === "flash-yellow";
  const green = state === "green" || state === "flash-green";
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <rect x={-9} y={-24} width={18} height={48} rx={5} fill="#111418" stroke="#4B5563" strokeWidth={1} />
      {lamp(-14, "#FF3B30", red)}
      {lamp(0, "#FFC400", yellow, state === "flash-yellow")}
      {lamp(14, "#22E06B", green, state === "flash-green")}
      {extra && (
        <g transform="translate(17 14)">
          <rect x={-8} y={-8} width={16} height={16} rx={4} fill="#111418" stroke="#4B5563" strokeWidth={1} />
          <path d={extra === "right" ? "M-4 0 H3 M0 -3 L4 0 L0 3" : "M4 0 H-3 M0 -3 L-4 0 L0 3"} stroke={extraOn ? "#22E06B" : "#2A2F37"} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

function SignOnPost({ x, y, code, value, plate }: { x: number; y: number; code: string; value?: number; plate?: string }) {
  const def = SIGN_MAP[code];
  if (!def) return null;
  const v = value === undefined ? def.value : Math.round(value);
  return (
    <g transform={`translate(${x - 19} ${y - 19})`}>
      <rect x={17} y={30} width={4} height={14} fill="#6B7280" />
      <g transform="scale(0.38)" dangerouslySetInnerHTML={{ __html: def.svg(v) }} />
      {plate && (
        <g transform="translate(0 40)">
          <rect x={-2} y={0} width={42} height={14} rx={2} fill="#FFF" stroke="#111" strokeWidth={1} />
          <text x={19} y={7.5} textAnchor="middle" dominantBaseline="central" fontSize={9} fontWeight={700} fontFamily="Arial, sans-serif" fill="#111">
            {plate}
          </text>
        </g>
      )}
    </g>
  );
}

function Pedestrian({ x, y, rot = 0, child, move, animate }: { x: number; y: number; rot?: number; child?: boolean; move?: boolean; animate: boolean }) {
  const s = child ? 0.75 : 1;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <ellipse cx={0} cy={0} rx={6} ry={10} fill="#E11D48" />
      <circle cx={1} cy={0} r={5} fill="#3F2A1E" />
      {animate && move && <animateTransform attributeName="transform" type="translate" additive="sum" values="0 0; 60 0; 60 0" keyTimes="0;0.8;1" dur="6s" repeatCount="indefinite" />}
    </g>
  );
}

// ------------------------- asosiy komponent -------------------------------
export const RoadScene = memo(function RoadScene({ spec, animate: animateProp, className }: { spec: SceneSpec; animate?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, "");
  const animate = animateProp ?? Boolean(spec.animate);
  const { hwH, hwV, lanesH, lanesV } = geom(spec);
  const present = arms(spec);
  const asphalt = spec.wet ? C.asphaltWet : C.asphalt;
  const nodes: ReactNode[] = [];

  // Yo'l qoplamasi
  const hasH = present.includes("W") || present.includes("E");
  const hasV = present.includes("N") || present.includes("S");
  const swk = 16; // trotuar kengligi
  if (spec.layout === "regulator") {
    return <RegulatorScene spec={spec} className={className} />;
  }

  const roadRects: ReactNode[] = [];
  if (hasH) {
    const x0 = present.includes("W") ? 0 : CX - hwV;
    const x1 = present.includes("E") ? W : CX + hwV;
    roadRects.push(<rect key="sh" x={x0} y={CY - hwH - swk} width={x1 - x0} height={(hwH + swk) * 2} fill={C.sidewalk} />);
  }
  if (hasV) {
    const y0 = present.includes("N") ? 0 : CY - hwH;
    const y1 = present.includes("S") ? H : CY + hwH;
    roadRects.push(<rect key="sv" x={CX - hwV - swk} y={y0} width={(hwV + swk) * 2} height={y1 - y0} fill={C.sidewalk} />);
  }
  if (hasH) {
    const x0 = present.includes("W") ? 0 : CX - hwV;
    const x1 = present.includes("E") ? W : CX + hwV;
    roadRects.push(<rect key="ah" x={x0} y={CY - hwH} width={x1 - x0} height={hwH * 2} fill={asphalt} filter={`url(#${uid}-noise)`} />);
    roadRects.push(<rect key="ch1" x={x0} y={CY - hwH - 2} width={x1 - x0} height={2} fill={C.curb} />);
    roadRects.push(<rect key="ch2" x={x0} y={CY + hwH} width={x1 - x0} height={2} fill={C.curb} />);
  }
  if (hasV) {
    const y0 = present.includes("N") ? 0 : CY - hwH;
    const y1 = present.includes("S") ? H : CY + hwH;
    roadRects.push(<rect key="av" x={CX - hwV} y={y0} width={hwV * 2} height={y1 - y0} fill={asphalt} filter={`url(#${uid}-noise)`} />);
  }
  if (hasH && hasV) roadRects.push(<rect key="box" x={CX - hwV} y={CY - hwH} width={hwV * 2} height={hwH * 2} fill={asphalt} />);
  if (spec.layout === "roundabout") {
    roadRects.push(<circle key="ring" cx={CX} cy={CY} r={128} fill={asphalt} />);
    roadRects.push(<circle key="isl" cx={CX} cy={CY} r={56} fill={C.grass} stroke={C.curb} strokeWidth={4} />);
    roadRects.push(<circle key="isl2" cx={CX} cy={CY} r={30} fill={C.grassDark} />);
  }

  // Yo'l chiziqlari
  const lineStyle = (style: SceneSpec["centerLine"]) =>
    style === "solid" ? { strokeDasharray: undefined } : style === "double" ? { strokeDasharray: undefined } : { strokeDasharray: "22 16" };
  const centerH = spec.centerLine ?? "dashed";
  const centerV = spec.centerLineV ?? spec.centerLine ?? "dashed";
  const markings: ReactNode[] = [];
  const segH = (x0: number, x1: number) => {
    if (centerH === "none") return;
    const ys = centerH === "double" ? [CY - 3, CY + 3] : [CY];
    ys.forEach((y, i) => markings.push(<line key={`chl${x0}-${i}`} x1={x0} y1={y} x2={x1} y2={y} stroke={C.line} strokeWidth={3} {...lineStyle(centerH)} />));
    for (let l = 1; l < lanesH; l++) {
      markings.push(<line key={`lh1${x0}-${l}`} x1={x0} y1={CY + l * LW} x2={x1} y2={CY + l * LW} stroke={C.line} strokeWidth={2.5} strokeDasharray="18 18" />);
      markings.push(<line key={`lh2${x0}-${l}`} x1={x0} y1={CY - l * LW} x2={x1} y2={CY - l * LW} stroke={C.line} strokeWidth={2.5} strokeDasharray="18 18" />);
    }
  };
  const segV = (y0: number, y1: number) => {
    if (centerV === "none") return;
    const xs = centerV === "double" ? [CX - 3, CX + 3] : [CX];
    xs.forEach((x, i) => markings.push(<line key={`cvl${y0}-${i}`} x1={x} y1={y0} x2={x} y2={y1} stroke={C.line} strokeWidth={3} {...lineStyle(centerV)} />));
    for (let l = 1; l < lanesV; l++) {
      markings.push(<line key={`lv1${y0}-${l}`} x1={CX + l * LW} y1={y0} x2={CX + l * LW} y2={y1} stroke={C.line} strokeWidth={2.5} strokeDasharray="18 18" />);
      markings.push(<line key={`lv2${y0}-${l}`} x1={CX - l * LW} y1={y0} x2={CX - l * LW} y2={y1} stroke={C.line} strokeWidth={2.5} strokeDasharray="18 18" />);
    }
  };
  const ro = spec.layout === "roundabout" ? 128 : 0;
  if (spec.layout === "straight") segH(0, W);
  else {
    if (present.includes("W")) segH(0, CX - Math.max(hwV, ro) - (spec.crosswalks?.includes("W") ? 40 : 0));
    if (present.includes("E")) segH(CX + Math.max(hwV, ro) + (spec.crosswalks?.includes("E") ? 40 : 0), W);
    if (present.includes("N")) segV(0, CY - Math.max(hwH, ro) - (spec.crosswalks?.includes("N") ? 40 : 0));
    if (present.includes("S")) segV(CY + Math.max(hwH, ro) + (spec.crosswalks?.includes("S") ? 40 : 0), H);
  }
  if (spec.layout === "roundabout") markings.push(<circle key="rl" cx={CX} cy={CY} r={92} fill="none" stroke={C.line} strokeWidth={2.5} strokeDasharray="16 14" />);

  // Piyodalar o'tish joylari (zebra)
  for (const arm of spec.crosswalks ?? []) {
    const isV = arm === "N" || arm === "S";
    const hw = isV ? hwV : hwH;
    const base = (isV ? hwH : hwV) + Math.max(ro - (isV ? hwH : hwV), 0) + 8;
    const stripes: ReactNode[] = [];
    for (let s = -hw + 3; s < hw - 4; s += 10) {
      if (isV) {
        const y = arm === "S" ? CY + base : CY - base - 26;
        stripes.push(<rect key={`${arm}${s}`} x={CX + s} y={y} width={6} height={26} fill={C.line} />);
      } else {
        const x = arm === "E" ? CX + base : CX - base - 26;
        stripes.push(<rect key={`${arm}${s}`} x={x} y={CY + s} width={26} height={6} fill={C.line} />);
      }
    }
    markings.push(<g key={`cw${arm}`}>{stripes}</g>);
  }
  if (spec.layout === "straight" && spec.crosswalkX !== undefined) {
    const stripes: ReactNode[] = [];
    for (let s = -hwH + 3; s < hwH - 4; s += 10) stripes.push(<rect key={`sx${s}`} x={spec.crosswalkX - 13} y={CY + s} width={26} height={6} fill={C.line} />);
    markings.push(<g key="cwx">{stripes}</g>);
  }
  // To'xtash chiziqlari
  for (const arm of spec.stopLines ?? []) {
    const cw = spec.crosswalks?.includes(arm) ? 40 : 6;
    const isV = arm === "N" || arm === "S";
    const base = (isV ? hwH : hwV) + Math.max(ro - (isV ? hwH : hwV), 0) + cw;
    const hw = isV ? hwV : hwH;
    if (arm === "S") markings.push(<rect key="slS" x={CX} y={CY + base} width={hw} height={4} fill={C.line} />);
    if (arm === "N") markings.push(<rect key="slN" x={CX - hw} y={CY - base - 4} width={hw} height={4} fill={C.line} />);
    if (arm === "W") markings.push(<rect key="slW" x={CX - base - 4} y={CY} width={4} height={hw} fill={C.line} />);
    if (arm === "E") markings.push(<rect key="slE" x={CX + base} y={CY - hw} width={4} height={hw} fill={C.line} />);
  }
  // Asosiy yo'lni ko'rsatish (yo'l chetlari sariq ramka bilan)
  if (spec.mainRoad && spec.layout !== "straight") {
    if (spec.mainRoad === "H") markings.push(<rect key="mr" x={0} y={CY - hwH} width={W} height={hwH * 2} fill="none" stroke={C.yellow} strokeOpacity={0.35} strokeWidth={3} />);
    else markings.push(<rect key="mr" x={CX - hwV} y={0} width={hwV * 2} height={H} fill="none" stroke={C.yellow} strokeOpacity={0.35} strokeWidth={3} />);
  }
  // Tramvay yo'li
  if (spec.tramTracks) {
    const t = spec.tramTracks;
    for (const off of [-9, 9]) {
      if (t === "H") markings.push(<line key={`tr${off}`} x1={0} y1={CY + off} x2={W} y2={CY + off} stroke="#9CA3AF" strokeWidth={2} />);
      else markings.push(<line key={`tr${off}`} x1={CX + off} y1={0} x2={CX + off} y2={H} stroke="#9CA3AF" strokeWidth={2} />);
    }
  }
  // Temir yo'l kesishmasi
  if (spec.layout === "railway") {
    const ry = 150;
    markings.push(
      <g key="rail">
        <rect x={0} y={ry - 26} width={W} height={52} fill="#7A6F62" />
        {Array.from({ length: 34 }, (_, i) => (
          <rect key={i} x={i * 24 + 2} y={ry - 22} width={10} height={44} fill="#5A4A3A" />
        ))}
        <rect x={CX - hwV} y={ry - 26} width={hwV * 2} height={52} fill="#4A4F57" />
        {[-12, 12].map((o) => (
          <rect key={o} x={0} y={ry + o - 1.5} width={W} height={3} fill="#C9CED6" />
        ))}
        <rect x={CX} y={ry + 60} width={hwV} height={4} fill={C.line} />
        {spec.railway?.barrier !== "none" && (
          <>
            <rect x={CX + hwV + 14} y={ry + 40} width={6} height={6} fill="#222" />
            {spec.railway?.barrier === "down" ? (
              <rect x={CX - 2} y={ry + 40} width={hwV + 20} height={6} fill="url(#barrier)" />
            ) : (
              <rect x={CX + hwV + 14} y={ry + 40 - 70} width={6} height={70} fill="url(#barrierV)" />
            )}
          </>
        )}
        {spec.railway?.train && (
          <g transform={`translate(${CX - 260} ${ry})`}>
            <rect x={-150} y={-17} width={230} height={34} rx={5} fill="#1F6F43" />
            <rect x={60} y={-17} width={24} height={34} rx={4} fill="#14532D" />
            <rect x={-140} y={-10} width={190} height={20} rx={2} fill="#FFFFFF" opacity={0.15} />
          </g>
        )}
      </g>,
    );
  }

  // Svetoforlar
  const lights = (spec.lights ?? []).map((l, i) => {
    const isV = l.arm === "N" || l.arm === "S";
    const base = (isV ? hwH : hwV) + Math.max(ro - (isV ? hwH : hwV), 0) + 18;
    const hw = isV ? hwV : hwH;
    const pos = {
      S: { x: CX + hw + 22, y: CY + base + 10, rot: 0 },
      N: { x: CX - hw - 22, y: CY - base - 10, rot: 180 },
      W: { x: CX - base - 10, y: CY + hw + 22, rot: 90 },
      E: { x: CX + base + 10, y: CY - hw - 22, rot: 270 },
    }[l.arm];
    return <TrafficLight key={`l${i}`} x={pos.x} y={pos.y} state={l.state} rot={pos.rot} extra={l.extra} extraOn={l.extraOn} />;
  });
  if (spec.layout === "railway" && spec.railway) {
    const on = spec.railway.lights === "flash";
    lights.push(
      <g key="rwl" transform={`translate(${CX + hwV + 34} ${150 + 70})`}>
        <rect x={-18} y={-9} width={36} height={18} rx={8} fill="#111418" />
        <circle cx={-9} cy={0} r={6} fill={on ? "#FF3B30" : "#3A2020"} className={on ? "scene-blink" : undefined} />
        <circle cx={9} cy={0} r={6} fill={on ? "#FF3B30" : "#3A2020"} className={on ? "scene-blink-alt" : undefined} />
      </g>,
    );
  }

  // Belgilar
  const signs = (spec.signs ?? []).map((s, i) => {
    let x = s.x;
    let y = s.y;
    if (x === undefined || y === undefined) {
      const arm = s.arm ?? "S";
      const isV = arm === "N" || arm === "S";
      const base = (isV ? hwH : hwV) + Math.max(ro - (isV ? hwH : hwV), 0) + 70;
      const hw = isV ? hwV : hwH;
      const side = s.side === "left" ? -1 : 1;
      const pos = {
        S: { x: CX + side * (hw + 40), y: CY + base },
        N: { x: CX - side * (hw + 40), y: CY - base },
        W: { x: CX - base, y: CY + side * (hw + 40) },
        E: { x: CX + base, y: CY - side * (hw + 40) },
      }[arm];
      x = pos.x;
      y = pos.y;
    }
    return <SignOnPost key={`s${i}`} x={x} y={y} code={s.code} value={s.value} plate={s.plate} />;
  });

  // Piyodalar
  const peds = (spec.pedestrians ?? []).map((p, i) => {
    let x = p.x ?? CX;
    let y = p.y ?? CY;
    let rot = p.rot ?? 0;
    if (p.arm) {
      const isV = p.arm === "N" || p.arm === "S";
      const base = (isV ? hwH : hwV) + Math.max(ro - (isV ? hwH : hwV), 0) + 21;
      const hw = isV ? hwV : hwH;
      const along = -hw - 12 + (hw * 2 + 24) * (p.t ?? 0.3);
      if (p.arm === "S") { x = CX + along; y = CY + base; rot = 0; }
      if (p.arm === "N") { x = CX - along; y = CY - base; rot = 180; }
      if (p.arm === "W") { x = CX - base; y = CY + along; rot = 90; }
      if (p.arm === "E") { x = CX + base; y = CY - along; rot = 270; }
    }
    return <Pedestrian key={`p${i}`} x={x} y={y} rot={rot} child={p.child} move={p.move} animate={animate} />;
  });

  const vehicles = spec.vehicles ?? [];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={spec.caption ?? "Yo'l harakati vaziyati"} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={`${uid}-noise`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0" result="g" />
          <feComposite in="g" in2="SourceGraphic" operator="in" result="gn" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="gn" />
          </feMerge>
        </filter>
        <pattern id={`${uid}-grass`} width="24" height="24" patternUnits="userSpaceOnUse">
          <rect width="24" height="24" fill={C.grass} />
          <circle cx="5" cy="6" r="1.4" fill={C.grassDark} />
          <circle cx="17" cy="15" r="1.2" fill={C.grassDark} />
          <circle cx="10" cy="20" r="1" fill="#5A8A40" />
        </pattern>
        <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 L10 5 L0 10 Z" fill="#FDE68A" />
        </marker>
        <clipPath id={`${uid}-clip`}>
          <rect x={40} y={20} width={W - 80} height={H - 40} />
        </clipPath>
        <pattern id="barrier" width="16" height="6" patternUnits="userSpaceOnUse">
          <rect width="8" height="6" fill="#E53935" />
          <rect x="8" width="8" height="6" fill="#FFFFFF" />
        </pattern>
        <pattern id="barrierV" width="6" height="16" patternUnits="userSpaceOnUse">
          <rect width="6" height="8" fill="#E53935" />
          <rect y="8" width="6" height="8" fill="#FFFFFF" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}-grass)`} />
      {roadRects}
      {spec.wet && <rect width={W} height={H} fill="#7AA2D6" opacity={0.08} />}
      {markings}
      {vehicles.map((v) => (
        <PathArrow key={`pa${v.id}`} spec={spec} v={v} id={uid} />
      ))}
      {peds}
      {vehicles.map((v) => (
        <Vehicle key={v.id} spec={spec} v={v} animate={animate} />
      ))}
      {lights}
      {signs}
      {spec.night && <rect width={W} height={H} fill="#030712" opacity={0.55} pointerEvents="none" />}
      {spec.caption && (
        <g>
          <rect x={12} y={H - 40} width={Math.min(W - 24, spec.caption.length * 7.4 + 24)} height={28} rx={8} fill="#0B0F15" opacity={0.72} />
          <text x={24} y={H - 25.5} dominantBaseline="central" fontSize={13} fill="#F8FAFC" fontFamily="Arial, sans-serif" fontWeight={600}>
            {spec.caption}
          </text>
        </g>
      )}
    </svg>
  );
});

// ------------------------- tartibga soluvchi ------------------------------
function RegulatorScene({ spec, className }: { spec: SceneSpec; className?: string }) {
  const r = spec.regulator ?? { pose: "arms-side", facing: "front" };
  // Tartibga soluvchi tomoshabinga yuzlangan: uning o'ng qo'li chizmaning chap tomonida (x < 0).
  const arms = {
    "arms-side": { l: "M26 -40 L78 -40", r: "M-26 -40 L-78 -40" },
    "arm-up": { l: "M26 -40 L30 10", r: "M-24 -46 L-34 -118" },
    "right-forward": { l: "M26 -40 L30 10", r: "M-26 -40 L-52 -10" },
  }[r.pose];
  // "you" — tartibga soluvchiga nisbatan qaysi tomondan yaqinlashilmoqda (chap yon = chizmaning o'ng tomoni).
  const youPos = { front: { x: 400, y: 420, rot: 270 }, back: { x: 400, y: 30, rot: 90 }, left: { x: 690, y: 260, rot: 180 }, right: { x: 110, y: 260, rot: 0 } }[r.you ?? "front"];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role="img" aria-label={spec.caption ?? "Tartibga soluvchining ishorasi"} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="rg-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9EC5EA" />
          <stop offset="1" stopColor="#DCE8F2" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="url(#rg-sky)" />
      <rect y={300} width={W} height={150} fill="#3A3F47" />
      <rect y={296} width={W} height={4} fill="#D8D3C8" />
      <g transform="translate(400 250)">
        <ellipse cx={0} cy={58} rx={46} ry={8} fill="#000" opacity={0.25} />
        <rect x={-22} y={-10} width={18} height={66} rx={6} fill="#1E293B" />
        <rect x={4} y={-10} width={18} height={66} rx={6} fill="#1E293B" />
        <rect x={-28} y={-62} width={56} height={60} rx={14} fill={r.facing === "back" ? "#1D4ED8" : "#2563EB"} />
        {r.facing !== "back" && <rect x={-24} y={-44} width={48} height={6} fill="#E5E7EB" opacity={0.9} />}
        <path d={arms.l} stroke="#2563EB" strokeWidth={13} strokeLinecap="round" />
        <path d={arms.r} stroke="#2563EB" strokeWidth={13} strokeLinecap="round" />
        {r.pose === "arm-up" ? (
          <rect x={-38} y={-150} width={8} height={36} rx={3} fill="#FFFFFF" stroke="#111" strokeWidth={1} transform="rotate(-8 -34 -118)" />
        ) : r.pose === "right-forward" ? (
          <g>
            <circle cx={-54} cy={-8} r={9} fill="#D6A47E" />
            <rect x={-60} y={-12} width={12} height={30} rx={3} fill="#FFFFFF" stroke="#111" strokeWidth={1} transform="rotate(25 -54 -8)" />
          </g>
        ) : (
          <rect x={-112} y={-44} width={36} height={8} rx={3} fill="#FFFFFF" stroke="#111" strokeWidth={1} />
        )}
        <circle cx={0} cy={-82} r={17} fill="#D6A47E" />
        <path d="M-20 -92 Q0 -116 20 -92 Z" fill="#1E3A8A" />
        <rect x={-22} y={-94} width={44} height={6} rx={3} fill="#111827" />
      </g>
      <g transform={`translate(${youPos.x} ${youPos.y}) rotate(${youPos.rot})`}>
        <VehicleShape v={{ id: "you", kind: "car", color: "#2563EB" }} />
      </g>
      <g>
        <rect x={youPos.x - 22} y={youPos.y - (r.you === "back" ? -26 : 46)} width={44} height={20} rx={6} fill="#0B0F15" opacity={0.8} />
        <text x={youPos.x} y={youPos.y - (r.you === "back" ? -36 : 36)} textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={12} fontWeight={700} fontFamily="Arial, sans-serif">
          Siz
        </text>
      </g>
      {spec.caption && (
        <text x={20} y={30} fontSize={14} fontWeight={700} fill="#0B0F15" fontFamily="Arial, sans-serif">
          {spec.caption}
        </text>
      )}
    </svg>
  );
}
