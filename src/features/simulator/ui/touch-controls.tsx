"use client";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ActionKey } from "../input";
import type { SimCore } from "../sim-core";
import { useHud } from "../store";

/**
 * Sensorli ekran boshqaruvi (planshet va telefon): chapda rul (gorizontal surish), o'ngda gaz va tormoz
 * pedallari, yuqorida asosiy tugmalar. Barcha amallar klaviatura bilan bir xil yadro funksiyalariga boradi.
 */
export function TouchControls({ coreRef, transmission, onCamera, onPause }: { coreRef: React.RefObject<SimCore | null>; transmission: "AT" | "MT"; onCamera: () => void; onPause: () => void }) {
  const wheelArea = useRef<HTMLDivElement>(null);
  const [steerVis, setSteerVis] = useState(0);
  const gear = useHud((s) => s.gear);
  const act = (a: ActionKey) => coreRef.current?.action(a);

  const steerFrom = (clientX: number) => {
    const el = wheelArea.current;
    if (!el || !coreRef.current) return;
    const r = el.getBoundingClientRect();
    const v = Math.max(-1, Math.min(1, ((clientX - (r.left + r.width / 2)) / (r.width / 2)) * 1.15));
    // Ekranda o'ngga surish — o'ngga burilish (yadroda + chap)
    coreRef.current.input.touchSteer = -v;
    setSteerVis(v);
  };
  const steerEnd = () => {
    if (coreRef.current) coreRef.current.input.touchSteer = null;
    setSteerVis(0);
  };
  const pedal = (kind: "throttle" | "brake" | "clutch", on: boolean) => {
    const c = coreRef.current;
    if (!c) return;
    if (kind === "throttle") c.input.touchThrottle = on ? 1 : null;
    if (kind === "brake") c.input.touchBrake = on ? 1 : null;
    if (kind === "clutch") c.input.clutchKey = on;
  };
  const stop = (e: React.PointerEvent) => e.stopPropagation();
  const Btn = ({ label, onClick, active, className }: { label: string; onClick: () => void; active?: boolean; className?: string }) => (
    <button type="button" onPointerDown={stop} onClick={onClick} className={cn("h-9 min-w-9 rounded-lg border border-white/15 bg-[#080C14]/75 px-2 text-xs font-semibold text-white backdrop-blur active:bg-white/20", active && "border-[#2563EB] bg-[#2563EB]/40", className)}>
      {label}
    </button>
  );
  const gears: ActionKey[] = transmission === "AT" ? ["gearP", "gearR", "gearN", "gearD"] : ["gearR", "gearN", "gear1", "gear2", "gear3", "gear4", "gear5"];

  return (
    <div className="pointer-events-none absolute inset-0 select-none touch-none">
      <div className="pointer-events-auto absolute left-2 right-2 top-[calc(env(safe-area-inset-top)+3.25rem)] flex flex-wrap justify-center gap-1.5">
        <Btn label="START" onClick={() => act("ignition")} />
        <Btn label="Kamar" onClick={() => act("belt")} />
        <Btn label="Eshik" onClick={() => act("door")} />
        <Btn label="◀" onClick={() => act("signalLeft")} />
        <Btn label="▶" onClick={() => act("signalRight")} />
        <Btn label="(P)" onClick={() => act("handbrake")} />
        <Btn label="Kamera" onClick={onCamera} />
        <Btn label="Pauza" onClick={onPause} />
      </div>
      <div className="pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+7.5rem)] right-2 flex flex-col gap-1">
        {gears.map((g) => {
          const label = g.slice(4);
          return <Btn key={g} label={label} onClick={() => act(g)} active={gear === label || (label === "D" && gear.startsWith("D"))} className="w-10" />;
        })}
      </div>
      {/* Rul */}
      <div
        ref={wheelArea}
        className="pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] left-2 h-24 w-[46vw] max-w-80 rounded-2xl border border-white/15 bg-[#080C14]/55 backdrop-blur"
        onPointerDown={(e) => {
          e.stopPropagation();
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          steerFrom(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && steerFrom(e.clientX)}
        onPointerUp={steerEnd}
        onPointerCancel={steerEnd}
        aria-label="Rul: chapga yoki o'ngga suring"
      >
        <div className="absolute inset-y-3 left-1/2 w-px bg-white/20" />
        <div className="absolute top-1/2 size-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/70 bg-white/10" style={{ left: `${50 + steerVis * 43}%` }} />
      </div>
      {/* Pedallar */}
      <div className="pointer-events-auto absolute bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] right-2 flex items-end gap-2">
        {transmission === "MT" && <PedalBtn label="Mufta" onChange={(on) => pedal("clutch", on)} className="h-20 w-14" />}
        <PedalBtn label="Tormoz" onChange={(on) => pedal("brake", on)} className="h-20 w-20" />
        <PedalBtn label="Gaz" onChange={(on) => pedal("throttle", on)} className="h-28 w-16" />
      </div>
    </div>
  );
}

function PedalBtn({ label, onChange, className }: { label: string; onChange: (on: boolean) => void; className?: string }) {
  const [on, setOn] = useState(false);
  const set = (v: boolean) => {
    setOn(v);
    onChange(v);
  };
  return (
    <button
      type="button"
      className={cn("rounded-2xl border border-white/20 bg-[#080C14]/70 text-xs font-bold text-white backdrop-blur", on && "bg-white/25", className)}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}
