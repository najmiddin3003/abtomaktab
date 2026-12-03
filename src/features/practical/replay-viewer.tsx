"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatMs } from "@/lib/utils";
import { buildTrack } from "@/features/simulator/track/builder";
import { obbCorners } from "@/features/simulator/math";
import type { TrackConfig } from "@/features/simulator/track/types";

type Frame = [number, number, number, number, number, number];
export interface ReplayEvent {
  tMs: number;
  x: number | null;
  z: number | null;
  title: string;
  points: number;
}

/**
 * Harakatni qayta ko'rish: avtodrom sxemasi ustida trayektoriya (tezlik bo'yicha rang), xato joylari
 * va avtomobilning vaqt bo'yicha holati. Yozuv 10 Hz, oraliq kadrlar interpolyatsiya qilinadi.
 */
export function ReplayViewer({ config, frames, events }: { config: TrackConfig; frames: Frame[]; events: ReplayEvent[] }) {
  const track = useMemo(() => buildTrack(config), [config]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [width, setWidth] = useState(640);
  const total = frames.length ? frames[frames.length - 1][0] : 0;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(280, Math.floor(el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      setT((v) => {
        const n = v + dt * speed;
        if (n >= total) {
          setPlaying(false);
          return total;
        }
        return n;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, total]);

  const state = useMemo(() => sample(frames, t), [frames, t]);
  const height = Math.round(width * 0.8);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = width * dpr;
    c.height = height * dpr;
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = track.bounds;
    const pad = 16;
    const s = Math.min((width - pad * 2) / (b.maxX - b.minX), (height - pad * 2) / (b.maxZ - b.minZ));
    const ox = (width - (b.maxX - b.minX) * s) / 2;
    const oz = (height - (b.maxZ - b.minZ) * s) / 2;
    // +x — chap tomon, shuning uchun ekranda gorizontal teskari; +z — yuqoriga
    const X = (x: number) => width - ox - (x - b.minX) * s;
    const Z = (z: number) => height - oz - (z - b.minZ) * s;
    const dark = document.documentElement.classList.contains("dark");
    g.fillStyle = dark ? "#0b1220" : "#eef2f6";
    g.fillRect(0, 0, width, height);
    for (const p of track.polys) {
      g.beginPath();
      p.pts.forEach((v, i) => (i ? g.lineTo(X(v.x), Z(v.z)) : g.moveTo(X(v.x), Z(v.z))));
      g.closePath();
      g.fillStyle = dark ? "#1f2937" : "#cbd5e1";
      g.fill();
    }
    g.lineCap = "round";
    for (const mk of track.markings) {
      g.strokeStyle = mk.color === "yellow" ? "#eab308" : mk.color === "red" ? "#dc2626" : dark ? "#94a3b8" : "#ffffff";
      g.lineWidth = Math.max(1, mk.width * s);
      g.setLineDash(mk.dashed ? [0.6 * s, 0.6 * s] : []);
      g.beginPath();
      g.moveTo(X(mk.a.x), Z(mk.a.z));
      g.lineTo(X(mk.b.x), Z(mk.b.z));
      g.stroke();
    }
    g.setLineDash([]);
    for (const c2 of track.cones) {
      g.fillStyle = "#f97316";
      g.beginPath();
      g.arc(X(c2.x), Z(c2.z), Math.max(1.5, 0.25 * s), 0, Math.PI * 2);
      g.fill();
    }
    // Trayektoriya: tezlik bo'yicha rang
    g.lineWidth = 2.2;
    for (let i = 1; i < frames.length; i++) {
      const f0 = frames[i - 1];
      const f1 = frames[i];
      if (f1[0] > t) break;
      const k = Math.min(1, f1[4] / 50);
      g.strokeStyle = `hsl(${210 - k * 210}, 85%, ${dark ? 60 : 45}%)`;
      g.beginPath();
      g.moveTo(X(f0[1]), Z(f0[2]));
      g.lineTo(X(f1[1]), Z(f1[2]));
      g.stroke();
    }
    // Xatolar
    events.forEach((e, i) => {
      if (e.x === null || e.z === null) return;
      const past = e.tMs <= t;
      g.fillStyle = past ? "#ef4444" : dark ? "rgba(239,68,68,0.3)" : "rgba(239,68,68,0.35)";
      g.beginPath();
      g.arc(X(e.x), Z(e.z), 7, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff";
      g.font = "700 9px Inter, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(String(i + 1), X(e.x), Z(e.z) + 0.5);
    });
    // Avtomobil
    if (state) {
      const corners = obbCorners({ x: state.x, z: state.z, h: state.h, hl: 2.225, hw: 0.87 });
      g.beginPath();
      corners.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.z)) : g.moveTo(X(p.x), Z(p.z))));
      g.closePath();
      g.fillStyle = "#22c55e";
      g.strokeStyle = dark ? "#f8fafc" : "#0f172a";
      g.lineWidth = 1.5;
      g.fill();
      g.stroke();
    }
  }, [track, frames, events, t, state, width, height]);

  if (!frames.length) return <p className="text-sm text-muted">Bu urinish uchun harakat yozuvi mavjud emas.</p>;
  return (
    <div>
      <div ref={wrap} className="overflow-hidden rounded-xl border border-border">
        <canvas ref={canvas} style={{ width, height, display: "block" }} role="img" aria-label="Harakat trayektoriyasi sxemasi" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button size="icon-sm" variant="secondary" onClick={() => (t >= total ? (setT(0), setPlaying(true)) : setPlaying((p) => !p))} aria-label={playing ? "Pauza" : "Ijro"}>
          {playing ? <Pause /> : t >= total ? <RotateCcw /> : <Play />}
        </Button>
        <input type="range" min={0} max={total} step={100} value={t} onChange={(e) => setT(Number(e.target.value))} className="min-w-40 flex-1 accent-[var(--primary)]" aria-label="Vaqt" />
        <span className="font-mono text-xs tabular-nums text-muted">
          {formatMs(t)} / {formatMs(total)}
        </span>
        <div className="flex gap-1">
          {[1, 4, 8, 16].map((v) => (
            <button key={v} type="button" onClick={() => setSpeed(v)} className={cn("rounded-md px-2 py-1 text-xs font-semibold", speed === v ? "bg-primary text-white" : "bg-surface-2 text-muted")}>
              ×{v}
            </button>
          ))}
        </div>
      </div>
      {state && (
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
          <span>Tezlik: <b className="text-fg">{Math.round(state.kmh)} km/soat</b></span>
          <span>Kamar: <b className={state.flags & 1 ? "text-success" : "text-danger"}>{state.flags & 1 ? "taqilgan" : "taqilmagan"}</b></span>
          <span>Qo&apos;l tormozi: <b className="text-fg">{state.flags & 4 ? "ko'tarilgan" : "tushirilgan"}</b></span>
          <span>Ishora: <b className="text-fg">{state.flags & 16 && state.flags & 32 ? "avariya" : state.flags & 16 ? "chap" : state.flags & 32 ? "o'ng" : "—"}</b></span>
        </div>
      )}
      {events.length > 0 && (
        <ol className="mt-4 space-y-1 text-sm">
          {events.map((e, i) => (
            <li key={i}>
              <button type="button" onClick={() => setT(e.tMs)} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-surface-2">
                <span className="flex items-center gap-2">
                  <span className="grid size-5 place-items-center rounded-full bg-danger text-[10px] font-bold text-white">{i + 1}</span>
                  <span>{e.title}</span>
                </span>
                <span className="shrink-0 font-mono text-xs text-muted">
                  {formatMs(e.tMs)} · +{e.points}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function sample(frames: Frame[], t: number) {
  if (!frames.length) return null;
  let lo = 0;
  let hi = frames.length - 1;
  if (t <= frames[0][0]) return toState(frames[0]);
  if (t >= frames[hi][0]) return toState(frames[hi]);
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (frames[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const k = (t - a[0]) / (b[0] - a[0] || 1);
  let dh = b[3] - a[3];
  if (dh > Math.PI) dh -= Math.PI * 2;
  if (dh < -Math.PI) dh += Math.PI * 2;
  return { x: a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k, h: a[3] + dh * k, kmh: a[4] + (b[4] - a[4]) * k, flags: a[5] };
}

function toState(f: Frame) {
  return { x: f[1], z: f[2], h: f[3], kmh: f[4], flags: f[5] };
}
