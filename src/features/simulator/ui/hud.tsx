"use client";
import { useEffect, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowBigLeft, ArrowBigRight, Bot, CarFront, CheckCircle2, CircleParking, DoorOpen, Gauge, Info, Lightbulb, Power, ShieldAlert, Wrench, XCircle } from "lucide-react";
import { cn, formatMs } from "@/lib/utils";
import { useHud, useSimSettings, CAMERA_LABELS } from "../store";
import { EXERCISE_HINTS, EXERCISE_TITLES, type ExerciseCode } from "../track/types";
import type { SimCore } from "../sim-core";
import { HEALTH_PARTS, type HealthPart } from "../car-health";
import type { BuiltTrack } from "../track/builder";

export interface FeedItem {
  id: number;
  tone: "error" | "info" | "success" | "warning";
  text: string;
}

/** Yuqori chap: joriy mashq, vaqt, ballar */
export function ExercisePanel({ examMode, failThreshold, durationMs }: { examMode: boolean; failThreshold: number; durationMs: number | null }) {
  const current = useHud((s) => s.currentExercise);
  const completed = useHud((s) => s.completed);
  const total = useHud((s) => s.totalExercises);
  const timeMs = useHud((s) => s.timeMs);
  const penalty = useHud((s) => s.penalty);
  const showHints = useSimSettings((s) => s.showHints);
  const code = current as ExerciseCode | null;
  const left = durationMs !== null ? Math.max(0, durationMs - timeMs) : null;
  return (
    <div className="pointer-events-auto w-[min(92vw,340px)] rounded-2xl border border-white/10 bg-[#080C14]/80 p-3 text-[#F8FAFC] backdrop-blur-md">
      <div className="flex items-center justify-between gap-3 text-xs text-white/60">
        <span>
          Mashq {Math.min(completed + 1, total)}/{total}
        </span>
        <span className={cn("font-mono tabular-nums", left !== null && left < 120_000 && "text-[#F59E0B]")}>{left !== null ? `${formatMs(left)} qoldi` : formatMs(timeMs)}</span>
      </div>
      <div className="mt-1 text-sm font-semibold leading-snug">{code ? EXERCISE_TITLES[code] : "Marshrut yakunlandi"}</div>
      {showHints && code && <p className="mt-1.5 text-xs leading-relaxed text-white/70">{EXERCISE_HINTS[code]}</p>}
      <div className="mt-2.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-[#2563EB] transition-[width] duration-500" style={{ width: `${total ? (completed / total) * 100 : 0}%` }} />
        </div>
        <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums", penalty === 0 ? "bg-[#22C55E]/15 text-[#22C55E]" : penalty >= failThreshold && examMode ? "bg-[#EF4444]/20 text-[#EF4444]" : "bg-[#F59E0B]/15 text-[#F59E0B]")} title="Jarima ballari: kichik xato 5, o'rtacha 20, qo'pol 100">
          {penalty}
          {examMode ? ` / ${failThreshold}` : ""} ball
        </span>
      </div>
    </div>
  );
}

export const healthTone = (v: number) => (v >= 85 ? "#22C55E" : v >= 60 ? "#F59E0B" : "#EF4444");
const PART_SHORT: Record<HealthPart, string> = { engine: "Dvigatel", transmission: "Mufta/quti", brakes: "Tormoz", body: "Kuzov" };

/** Avtomobil sog'lig'i: umumiy foiz va uzellar (jarima ballariga ta'sir qilmaydi) */
export function HealthPanel() {
  const health = useHud((s) => s.health);
  const total = Math.round(health.total);
  const tip = (Object.keys(HEALTH_PARTS) as HealthPart[]).map((k) => `${HEALTH_PARTS[k].title}: ${Math.round(health.parts[k])}%`).join("\n");
  return (
    <div className="pointer-events-auto w-[min(92vw,340px)] rounded-2xl border border-white/10 bg-[#080C14]/80 p-3 text-[#F8FAFC] backdrop-blur-md" title={`${tip}\nO'quv ko'rsatkichi — jarima ballariga ta'sir qilmaydi`} data-testid="car-health">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="flex items-center gap-1.5 text-white/70">
          <Wrench className="size-3.5" /> Mashina holati
        </span>
        <span className="font-mono text-sm font-bold tabular-nums" style={{ color: healthTone(total) }}>
          {total}%
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${total}%`, background: healthTone(total) }} />
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-[10px] text-white/55">
        {(Object.keys(HEALTH_PARTS) as HealthPart[]).map((k) => {
          const v = Math.round(health.parts[k]);
          return (
            <div key={k} className="min-w-0">
              <div className="truncate">{PART_SHORT[k]}</div>
              <div className="font-mono tabular-nums" style={{ color: v < 100 ? healthTone(v) : undefined }}>
                {v}%
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Avtopilot paneli: bot nima qilayotgani, rul burchagi va pedallar (o'rganish uchun) */
export function AutopilotPanel({ transmission }: { transmission: "AT" | "MT" }) {
  const bot = useHud((s) => s.bot);
  const gear = useHud((s) => s.gear);
  const signal = useHud((s) => s.signal);
  const blink = useHud((s) => s.blink);
  if (!bot) return null;
  const pedals: { key: string; label: string; value: number; color: string }[] = [
    ...(transmission === "MT" ? [{ key: "clutch", label: "Mufta", value: bot.clutch, color: "#60A5FA" }] : []),
    { key: "brake", label: "Tormoz", value: bot.brake, color: "#EF4444" },
    { key: "gas", label: "Gaz", value: bot.throttle, color: "#22C55E" },
  ];
  const deg = Math.round(bot.wheelDeg);
  return (
    <div className="pointer-events-auto w-[min(92vw,300px)] rounded-2xl border border-[#2563EB]/40 bg-[#080C14]/85 p-3 text-[#F8FAFC] backdrop-blur-md" data-testid="autopilot-panel">
      <div className="flex items-center gap-2 text-xs font-semibold text-[#60A5FA]">
        <Bot className="size-4" /> Avtopilot boshqarmoqda
        <span className="ml-auto font-mono text-[10px] text-white/45">M — o&apos;chirish</span>
      </div>
      <div className="mt-1.5 text-sm font-semibold leading-snug" data-testid="autopilot-task">
        {bot.task}
      </div>
      {bot.detail && <p className="mt-0.5 text-xs leading-snug text-white/65">{bot.detail}</p>}
      <div className="mt-3 flex items-end gap-4">
        <div className="flex flex-col items-center">
          <svg viewBox="-50 -50 100 100" className="size-[72px]" style={{ transform: `rotate(${-deg}deg)`, transition: "transform 90ms linear" }} aria-label={`Rul ${deg}°`}>
            <circle r="42" fill="none" stroke="#CBD5E1" strokeWidth="8" />
            <circle r="11" fill="#CBD5E1" />
            <path d="M -42 4 L -11 4 M 11 4 L 42 4 M 0 11 L 0 42" stroke="#CBD5E1" strokeWidth="7" strokeLinecap="round" />
            <path d="M -6 -46 L 6 -46" stroke="#F59E0B" strokeWidth="6" strokeLinecap="round" />
          </svg>
          <div className="mt-1 font-mono text-[10px] tabular-nums text-white/60">
            Rul {deg > 0 ? `${deg}° ←` : deg < 0 ? `→ ${-deg}°` : "0°"}
          </div>
        </div>
        <div className="flex flex-1 items-end justify-around gap-2">
          {pedals.map((p) => (
            <div key={p.key} className="flex flex-col items-center gap-1">
              <div className="relative h-16 w-5 overflow-hidden rounded-md bg-white/10">
                <div className="absolute inset-x-0 bottom-0 rounded-md transition-[height] duration-100" style={{ height: `${Math.round(p.value * 100)}%`, background: p.color }} />
              </div>
              <div className="text-[10px] text-white/70">{p.label}</div>
              <div className="font-mono text-[10px] tabular-nums text-white/50">{Math.round(p.value * 100)}%</div>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1">
            <div className="grid h-9 min-w-9 place-items-center rounded-lg bg-white/10 px-1.5 text-lg font-extrabold">{gear}</div>
            <div className="flex gap-0.5">
              <ArrowBigLeft className={cn("size-4", (signal === "left" || signal === "hazard") && blink ? "text-[#22C55E]" : "text-white/15")} />
              <ArrowBigRight className={cn("size-4", (signal === "right" || signal === "hazard") && blink ? "text-[#22C55E]" : "text-white/15")} />
            </div>
            <div className="text-[10px] text-white/50">Uzatma</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pastki markaz: spidometr, uzatma, aylanishlar, indikatorlar */
export function Cluster({ transmission }: { transmission: "AT" | "MT" }) {
  const kmh = useHud((s) => s.kmh);
  const rpm = useHud((s) => s.rpm);
  const gear = useHud((s) => s.gear);
  const engineOn = useHud((s) => s.engineOn);
  const belt = useHud((s) => s.belt);
  const handbrake = useHud((s) => s.handbrake);
  const door = useHud((s) => s.doorOpen);
  const signal = useHud((s) => s.signal);
  const blink = useHud((s) => s.blink);
  const lights = useHud((s) => s.lights);
  const clutch = useHud((s) => s.clutch);
  const rpmPct = Math.min(1, rpm / 6500);
  const Ind = ({ on, tone, children, label }: { on: boolean; tone: "red" | "green" | "amber" | "blue"; children: React.ReactNode; label: string }) => (
    <span title={label} aria-label={label} className={cn("grid size-7 place-items-center rounded-md transition-colors [&_svg]:size-4", on ? { red: "bg-[#EF4444]/20 text-[#EF4444]", green: "bg-[#22C55E]/20 text-[#22C55E]", amber: "bg-[#F59E0B]/20 text-[#F59E0B]", blue: "bg-[#2563EB]/25 text-[#60a5fa]" }[tone] : "text-white/20")}>
      {children}
    </span>
  );
  return (
    <div className="pointer-events-auto flex items-end gap-4 rounded-2xl border border-white/10 bg-[#080C14]/80 px-4 py-3 text-[#F8FAFC] backdrop-blur-md">
      <Ind on={(signal === "left" || signal === "hazard") && blink} tone="green" label="Chap ishora">
        <ArrowBigLeft />
      </Ind>
      <div className="flex flex-col items-center">
        <div className="text-4xl font-extrabold tabular-nums leading-none">{Math.round(kmh)}</div>
        <div className="text-[10px] uppercase tracking-wider text-white/50">km/soat</div>
      </div>
      <div className="flex flex-col items-center gap-1">
        <div className="grid h-10 min-w-10 place-items-center rounded-lg bg-white/10 px-2 text-2xl font-extrabold">{gear}</div>
        <div className="text-[10px] uppercase tracking-wider text-white/50">{transmission === "AT" ? "Avtomat" : "Mexanik"}</div>
      </div>
      <div className="flex w-28 flex-col gap-1.5 pb-1">
        <div className="flex items-center justify-between text-[10px] text-white/50">
          <span>ayl/daq</span>
          <span className="font-mono tabular-nums">{Math.round(rpm)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className={cn("h-full rounded-full", rpmPct > 0.92 ? "bg-[#EF4444]" : "bg-[#F8FAFC]/80")} style={{ width: `${rpmPct * 100}%` }} />
        </div>
        {transmission === "MT" && (
          <>
            <div className="flex items-center justify-between text-[10px] text-white/50">
              <span>mufta</span>
              <span className="font-mono">{Math.round(clutch * 100)}%</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${clutch * 100}%` }} />
            </div>
          </>
        )}
        <div className="mt-0.5 flex gap-0.5">
          <Ind on={!belt} tone="red" label="Kamar taqilmagan">
            <ShieldAlert />
          </Ind>
          <Ind on={handbrake} tone="red" label="Qo'l tormozi">
            <CircleParking />
          </Ind>
          <Ind on={!engineOn} tone="amber" label="Dvigatel o'chiq">
            <Power />
          </Ind>
          <Ind on={door} tone="red" label="Eshik ochiq">
            <DoorOpen />
          </Ind>
          <Ind on={lights} tone="blue" label="Faralar">
            <Lightbulb />
          </Ind>
        </div>
      </div>
      <Ind on={(signal === "right" || signal === "hazard") && blink} tone="green" label="O'ng ishora">
        <ArrowBigRight />
      </Ind>
    </div>
  );
}

/** Minikarta: butun trassa, joriy mashq ajratilgan, avtomobil o'qcha bilan */
export function Minimap({ track, coreRef, size = 168 }: { track: BuiltTrack; coreRef: React.RefObject<SimCore | null>; size?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const geo = useMemo(() => {
    const b = track.bounds;
    const pad = 6;
    const w = b.maxX - b.minX;
    const h = b.maxZ - b.minZ;
    const s = (size - pad * 2) / Math.max(w, h);
    // x o'qi chapga (+x — chap), shuning uchun ekranda teskari chiziladi; z yuqoriga
    const tx = (x: number) => size - pad - (x - b.minX) * s - (size - pad * 2 - w * s) / 2;
    const tz = (z: number) => size - pad - (z - b.minZ) * s - (size - pad * 2 - h * s) / 2;
    return { s, tx, tz };
  }, [track, size]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr;
    c.height = size * dpr;
    const g = c.getContext("2d")!;
    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 66) return;
      last = now;
      const core = coreRef.current;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, size, size);
      const cur = core?.engine.current ?? -1;
      for (const p of track.polys) {
        g.beginPath();
        p.pts.forEach((v, i) => (i ? g.lineTo(geo.tx(v.x), geo.tz(v.z)) : g.moveTo(geo.tx(v.x), geo.tz(v.z))));
        g.closePath();
        g.fillStyle = p.module === cur ? "rgba(37,99,235,0.85)" : "rgba(248,250,252,0.28)";
        g.fill();
      }
      for (const c2 of track.cones) {
        g.fillStyle = "#f97316";
        g.fillRect(geo.tx(c2.x) - 1, geo.tz(c2.z) - 1, 2, 2);
      }
      if (core) {
        const { x, z, h } = core.car;
        const cx = geo.tx(x);
        const cz = geo.tz(z);
        // Ekranda: +x chapga teskari, +z yuqoriga → yo'nalish vektori (−sin h, −cos h) ekran koordinatalarida
        const dx = -Math.sin(h);
        const dz = -Math.cos(h);
        const L = Math.max(5, 4.45 * geo.s * 1.4);
        g.beginPath();
        g.moveTo(cx + dx * L, cz + dz * L);
        g.lineTo(cx - dx * L * 0.6 + dz * L * 0.55, cz - dz * L * 0.6 - dx * L * 0.55);
        g.lineTo(cx - dx * L * 0.6 - dz * L * 0.55, cz - dz * L * 0.6 + dx * L * 0.55);
        g.closePath();
        g.fillStyle = "#22C55E";
        g.strokeStyle = "#080C14";
        g.lineWidth = 1.5;
        g.fill();
        g.stroke();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [track, coreRef, geo, size]);

  return (
    <div className="pointer-events-auto rounded-2xl border border-white/10 bg-[#080C14]/75 p-1.5 backdrop-blur-md">
      <canvas ref={canvas} style={{ width: size, height: size }} aria-label="Avtodrom minikartasi" role="img" />
    </div>
  );
}

export function CameraBadge() {
  const camera = useHud((s) => s.camera);
  return (
    <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#080C14]/75 px-2 py-1 text-xs text-white/80 backdrop-blur-md">
      <CarFront className="size-3.5" />
      {CAMERA_LABELS[camera]}
    </span>
  );
}

/** Bildirishnomalar lentasi (xatolar, maslahatlar, mashq yakunlari) */
export function Feed({ items }: { items: FeedItem[] }) {
  const icons = { error: XCircle, info: Info, success: CheckCircle2, warning: AlertTriangle };
  const tone = { error: "border-[#EF4444]/40 text-[#fecaca]", info: "border-[#2563EB]/40 text-[#dbeafe]", success: "border-[#22C55E]/40 text-[#bbf7d0]", warning: "border-[#F59E0B]/40 text-[#fde68a]" };
  return (
    <div className="flex w-[min(92vw,420px)] flex-col items-center gap-2" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((it) => {
          const I = icons[it.tone];
          return (
            <motion.div
              key={it.id}
              layout
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className={cn("flex w-full items-start gap-2 rounded-xl border bg-[#080C14]/85 px-3 py-2 text-sm backdrop-blur-md", tone[it.tone])}
            >
              <I className="mt-0.5 size-4 shrink-0" />
              <span className="leading-snug">{it.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

/** Favqulodda to'xtash ishorasi */
export function StopOverlay() {
  const world = useHud((s) => s.world);
  const kmh = useHud((s) => s.kmh);
  const show = !!world?.emergency.shown && kmh > 0.5;
  return (
    <AnimatePresence>
      {show && (
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.08 }} className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="grid size-40 place-items-center rounded-full border-[10px] border-white bg-[#EF4444] text-5xl font-black tracking-wider text-white shadow-2xl sm:size-52 sm:text-6xl">STOP</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SpeedLimitBadge({ limit }: { limit: number }) {
  return (
    <span className="pointer-events-auto grid size-11 place-items-center rounded-full border-[5px] border-[#d62828] bg-white text-sm font-extrabold text-[#111]" title={`Avtodromdagi tezlik chegarasi: ${limit} km/soat`}>
      {limit}
    </span>
  );
}

export function FpsBadge() {
  const fps = useHud((s) => s.fps);
  return (
    <span className="pointer-events-auto inline-flex items-center gap-1 rounded-lg bg-[#080C14]/75 px-2 py-1 font-mono text-[11px] text-white/60 backdrop-blur-md">
      <Gauge className="size-3" />
      {fps} FPS
    </span>
  );
}
