"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Lightbulb, Power, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Kbd, Select } from "@/components/ui/misc";
import { cn, formatMs } from "@/lib/utils";
import { HShifter } from "@/features/simulator/ui/h-shifter";
import { gearRanges, RPM_BAND, type LeverGear } from "@/features/simulator/gearbox";
import { VEHICLE_IDS, VEHICLES, DEFAULT_VEHICLE, type VehicleId } from "@/features/simulator/vehicles";
import { DRILLS, GearDrill, type DrillId } from "./gearbox-drill";
import { Dial, PedalGraphic, RoadView } from "./cluster-widgets";

type PedalKey = "clutch" | "brake" | "gas";

/**
 * Uzatmalar qutisi trenajori: H-sxema dastagi, mufta/tormoz/gaz pedallari, priborlar va qadam-baqadam yordam.
 * Klaviatura: Shift — mufta, S — tormoz, W — gaz, strelkalar — dastak, I — dvigatel.
 */
export function GearboxTrainer() {
  const [drillId, setDrillId] = useState<DrillId>("pattern");
  const [vehicle, setVehicle] = useState<VehicleId>(DEFAULT_VEHICLE);
  const [seed, setSeed] = useState(1);
  const drill = useMemo(() => new GearDrill(drillId, vehicle, Date.now() + seed), [drillId, vehicle, seed]);
  const [, setTick] = useState(0);
  const pressed = useRef<Record<PedalKey, boolean>>({ clutch: false, brake: false, gas: false });

  // Fizika sikli (requestAnimationFrame) va ekranni ~20 Hz yangilash
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      drill.advance(dt);
      acc += dt;
      if (acc > 0.05) {
        acc = 0;
        setTick((k) => k + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [drill]);

  const setPedal = useCallback(
    (k: PedalKey, on: boolean) => {
      pressed.current[k] = on;
      const i = drill.input;
      if (k === "clutch") i.clutchKey = on;
      if (k === "brake") i.brakeKey = on;
      if (k === "gas") i.throttleKey = on;
    },
    [drill],
  );

  // Klaviatura: pedallar va dvigatel (dastak — HShifter ichida, strelkalar)
  useEffect(() => {
    const map: Record<string, PedalKey> = { ShiftLeft: "clutch", ShiftRight: "clutch", KeyS: "brake", KeyW: "gas" };
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (map[e.code]) {
        e.preventDefault();
        setPedal(map[e.code], true);
      } else if (e.code === "KeyI") drill.restartEngine();
    };
    const up = (e: KeyboardEvent) => {
      if (map[e.code]) setPedal(map[e.code], false);
    };
    const blur = () => (["clutch", "brake", "gas"] as PedalKey[]).forEach((k) => setPedal(k, false));
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [drill, setPedal]);

  const onShift = useCallback((g: LeverGear) => drill.shift(g), [drill]);
  const hint = drill.hint();
  const car = drill.car;
  const spec = drill.spec;
  const ranges = useMemo(() => gearRanges(spec), [spec]);
  const mistakes = drill.mistakes;
  const focus = new Set(drill.done ? [] : hint.focus);
  const pattern = drillId === "pattern";

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Mashq turi">
            {(Object.keys(DRILLS) as DrillId[]).map((id) => (
              <Button key={id} size="sm" role="tab" aria-selected={drillId === id} variant={drillId === id ? "primary" : "secondary"} onClick={() => setDrillId(id)}>
                {DRILLS[id].title}
              </Button>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">{DRILLS[drillId].text}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <span className="text-muted">Avtomobil</span>
              <Select value={vehicle} onChange={(e) => setVehicle(e.target.value as VehicleId)} className="h-9 w-auto">
                {VEHICLE_IDS.map((v) => (
                  <option key={v} value={v}>
                    {VEHICLES[v].name}
                  </option>
                ))}
              </Select>
            </label>
            <Button size="sm" variant="outline" onClick={() => setSeed((s) => s + 1)}>
              <RotateCcw /> Qaytadan
            </Button>
          </div>
        </Card>

        <Card className={cn("border-2 p-5 transition-colors", drill.done ? (mistakes.length ? "border-warning/60" : "border-success/60") : "border-primary/40")} data-testid="gearbox-hint">
          <div className="flex items-start gap-3">
            {drill.done ? <CheckCircle2 className={cn("mt-0.5 size-6 shrink-0", mistakes.length ? "text-warning" : "text-success")} /> : <Lightbulb className="mt-0.5 size-6 shrink-0 text-primary" />}
            <div>
              <div className="text-lg font-bold leading-snug">{hint.title}</div>
              <p className="mt-1 text-sm text-muted">{hint.text}</p>
              {pattern && !drill.done && (
                <p className="mt-2 text-xs text-muted">
                  {drill.targetIdx + 1}/{drill.targets.length} · {formatMs(drill.t)}
                </p>
              )}
              {drill.done && (
                <p className="mt-2 text-sm">
                  Vaqt: <b>{formatMs(drill.doneAt ?? drill.t)}</b> · Xatolar: <b>{mistakes.length}</b>
                  {!pattern && (
                    <>
                      {" "}
                      · Mashina holati: <b>{Math.round(drill.health.total)}%</b>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 text-warning" /> Xatolar
          </h2>
          {mistakes.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Hozircha xato yo&apos;q.</p>
          ) : (
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto text-sm" data-testid="gearbox-mistakes">
              {[...mistakes].reverse().map((m, k) => (
                <li key={k} className="flex gap-2">
                  <span className="shrink-0 font-mono text-xs tabular-nums text-muted">{formatMs(m.t)}</span>
                  <span>{m.text}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="space-y-5">
        <Card className="overflow-hidden border-[#1f2937] bg-[#080C14] p-0 text-[#F8FAFC]">
          {/* Old oyna orqali yo'l */}
          <RoadView odometer={car.odometer} />
          {/* Priborlar paneli */}
          <div className="relative bg-gradient-to-b from-[#0d1118] to-[#05070b] px-4 pb-3 pt-3">
            <div className="flex items-center justify-center gap-2 sm:gap-6">
              <Dial value={drill.kmh} max={160} major={20} minor={10} label="Spidometr" unit="km/soat" size={176} testId="dial-speed" />
              <div className="flex flex-col items-center gap-2">
                <div className="rounded-lg border border-[#1e293b] bg-black px-3 py-1.5 text-center font-mono shadow-[inset_0_0_12px_rgba(34,197,94,0.15)]">
                  <div className="text-[9px] uppercase tracking-widest text-[#4ADE80]/70">uzatma</div>
                  <div className="text-4xl font-extrabold leading-none text-[#4ADE80]" data-testid="gearbox-gear">
                    {drill.gear}
                  </div>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-white/60">
                  <Power className={cn("size-3", car.engineOn ? "text-[#22C55E]" : "text-[#EF4444]")} /> {pattern ? "dvigatel o'chiq" : car.engineOn ? "dvigatel" : "o'chdi (I)"}
                </div>
                <div className={cn("rounded px-1.5 py-0.5 text-[10px] font-semibold", car.rpm > RPM_BAND.red ? "bg-[#EF4444]/25 text-[#FCA5A5]" : car.rpm > RPM_BAND.high ? "bg-[#F59E0B]/20 text-[#FCD34D]" : car.rpm >= RPM_BAND.low ? "bg-[#22C55E]/15 text-[#86EFAC]" : "bg-white/5 text-white/40")}>
                  {car.rpm > RPM_BAND.red ? "qizil zona!" : car.rpm > RPM_BAND.high ? "yuqori aylanish" : car.rpm >= RPM_BAND.low ? "me'yorda" : car.engineOn ? "past aylanish" : "—"}
                </div>
              </div>
              <Dial value={car.rpm} max={7000} major={1000} minor={500} redFrom={RPM_BAND.red} scale={0.001} label="Taxometr" unit="×1000 ayl/daq" size={176} testId="dial-rpm" />
            </div>
          </div>

          {/* Pastki qism: konsol (dastak) va pedallar */}
          <div className="flex flex-wrap items-end justify-center gap-6 border-t border-white/5 bg-[radial-gradient(ellipse_at_top,#1a1d24,#07080b)] px-4 pb-4 pt-5">
            <div className={cn("rounded-[22px] p-1 transition-shadow", focus.has("lever") && "ring-2 ring-[#F59E0B]")}>
              <HShifter gear={drill.gear} onShift={onShift} size={230} target={drill.target} keyboard disabled={drill.done} />
            </div>
            <div className="flex items-end gap-2 rounded-2xl bg-[#0b0c10] p-2 shadow-[inset_0_8px_24px_rgba(0,0,0,0.8)]">
              {(
                [
                  ["clutch", "Mufta", "Shift", drill.input.clutch],
                  ["brake", "Tormoz", "S", drill.input.brake],
                  ["gas", "Gaz", "W", drill.input.throttle],
                ] as const
              ).map(([k, label, key, value]) => (
                <button
                  key={k}
                  type="button"
                  aria-label={`${label} (${key})`}
                  aria-pressed={value > 0.5}
                  onPointerDown={(e) => {
                    (e.target as Element).setPointerCapture?.(e.pointerId);
                    setPedal(k, true);
                  }}
                  onPointerUp={() => setPedal(k, false)}
                  onPointerCancel={() => setPedal(k, false)}
                  onContextMenu={(e) => e.preventDefault()}
                  className={cn("flex h-48 w-[68px] touch-none select-none flex-col items-center rounded-xl pb-1.5 transition-shadow", focus.has(k) && "ring-2 ring-[#F59E0B]")}
                >
                  <div className="min-h-0 w-full flex-1">
                    <PedalGraphic kind={k} value={value} />
                  </div>
                  <span className="text-xs font-semibold">{label}</span>
                  <span className="font-mono text-[10px] tabular-nums text-white/50">{Math.round(value * 100)}%</span>
                  <Kbd>{key}</Kbd>
                </button>
              ))}
            </div>
          </div>
          {!car.engineOn && !pattern && (
            <div className="pb-3 text-center">
              <Button size="sm" onClick={() => drill.restartEngine()}>
                <Power /> Dvigatelni yurgizish (I)
              </Button>
            </div>
          )}
          <p className="px-4 pb-4 text-center text-xs text-white/50">
            Dastak: sichqoncha/barmoq bilan suring yoki strelkalar (← → neytral bo&apos;ylab, ↑ ↓ uzatmaga). Pedallar: tugmalarni bosib turing yoki <Kbd>Shift</Kbd> <Kbd>S</Kbd> <Kbd>W</Kbd>.
          </p>
        </Card>

        <Card className="p-5 text-sm">
          <h2 className="font-semibold">Qaysi tezlikda qaysi uzatma ({spec.name})</h2>
          <table className="mt-2 w-full text-left">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1">Uzatma</th>
                <th className="py-1">Tezlik (aylanish {RPM_BAND.low}–{RPM_BAND.high})</th>
                <th className="py-1">Dastak yo&apos;li</th>
              </tr>
            </thead>
            <tbody>
              {ranges.map((r) => (
                <tr key={r.gear} className={cn("border-t border-border", drill.gear === r.gear && "bg-primary/10 font-semibold")}>
                  <td className="py-1.5">{r.gear}</td>
                  <td className="py-1.5 tabular-nums">
                    {r.from}–{r.to} km/soat
                  </td>
                  <td className="py-1.5 text-muted">{["chap ↑", "chap ↓", "o'rta ↑", "o'rta ↓", "o'ng ↑"][r.gear - 1]}</td>
                </tr>
              ))}
              <tr className={cn("border-t border-border", drill.gear === "R" && "bg-primary/10 font-semibold")}>
                <td className="py-1.5">R</td>
                <td className="py-1.5">faqat to&apos;liq to&apos;xtaganda</td>
                <td className="py-1.5 text-muted">o&apos;ng ↓</td>
              </tr>
            </tbody>
          </table>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">
            <li>Har bir almashtirish: gazni qo&apos;yish → muftani to&apos;liq bosish → dastak (neytral orqali) → muftani silliq qo&apos;yish → gaz.</li>
            <li>Yuqoriga ~{RPM_BAND.upshift} ayl/daq da o&apos;ting; aylanish {RPM_BAND.low} dan pasaysa — pastroq uzatma.</li>
            <li>Pastga o&apos;tishdan oldin tezlikni jadvaldagi oraliqqacha tushiring — aks holda dvigatel haddan tashqari aylanadi.</li>
            <li>To&apos;xtashda tezlik ~8 km/soatdan pasayganda muftani bosing — dvigatel o&apos;chmaydi. Uzoq kutishda N ga o&apos;ting.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
