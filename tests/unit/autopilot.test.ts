import { describe, expect, it } from "vitest";
import { buildTrack, onRoad } from "@/features/simulator/track/builder";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { DEFAULT_PENALTIES } from "@/config/penalties";
import { SimCore } from "@/features/simulator/sim-core";
import { VEHICLE_IDS } from "@/features/simulator/vehicles";

const track = buildTrack(DEFAULT_TRACK);
const penalties = DEFAULT_PENALTIES.map((p) => ({ code: p.code, titleUz: p.titleUz, points: p.points, severity: p.severity }));

/** Avtomobil kuzovi (OBB) va konus markazi orasidagi masofa (konus radiusi ~0,2 m ayiriladi) */
function coneGap(core: SimCore) {
  const c = core.car;
  const hl = c.spec.length / 2;
  const hw = c.spec.width / 2;
  let min = Infinity;
  for (const cn of track.cones) {
    const dx = cn.x - c.x;
    const dz = cn.z - c.z;
    if (Math.hypot(dx, dz) > 5) continue;
    const a = dx * Math.sin(c.h) + dz * Math.cos(c.h);
    const l = dx * Math.cos(c.h) - dz * Math.sin(c.h);
    min = Math.min(min, Math.hypot(Math.max(0, Math.abs(a) - hl), Math.max(0, Math.abs(l) - hw)) - 0.2);
  }
  return min;
}

function run(transmission: "AT" | "MT", vehicle: string) {
  const core = new SimCore(track, { mode: "EXAM", transmission, vehicle, penalties, failThreshold: 999, grossErrorEndsExam: false, durationMs: 25 * 60_000, speedLimitKmh: 40, seed: 3 });
  core.setAutopilot(true);
  const dt = 1 / 60;
  let minCone = Infinity;
  let offRoad = 0;
  const tasks = new Set<string>();
  for (let k = 0; k < 600 / dt && !core.engine.finished; k++) {
    core.advance(dt);
    minCone = Math.min(minCone, coneGap(core));
    if (core.snapshot().wheels.some((w) => !onRoad(track, w))) offRoad++;
    if (core.autopilot) tasks.add(core.autopilot.task);
  }
  return { core, minCone, offRoad, tasks };
}

describe("O'quv avtopiloti: butun marshrut xatosiz", () => {
  describe.each(["AT", "MT"] as const)("%s", (transmission) => {
    it.each(VEHICLE_IDS)("%s — 12/12 mashq, 0 jarima ball", (vehicle) => {
      const { core, minCone, offRoad, tasks } = run(transmission, vehicle);
      const e = core.engine;
      expect(e.finished).toBe(true);
      expect(e.finishReason).toBe("Finish");
      expect(e.events.map((ev) => ev.code)).toEqual([]);
      expect(e.exercises.every((x) => x.status === "PASSED")).toBe(true);
      // Konuslarga tegmaydi (Rapier unit testda yo'q — geometrik tekshiruv), chiziqni bosmaydi
      expect(minCone).toBeGreaterThan(0.2);
      expect(offRoad).toBe(0);
      // Namunali haydash: mashina deyarli butun
      const h = core.health.snapshot();
      expect(h.total).toBeGreaterThan(transmission === "AT" ? 99.9 : 98);
      expect(h.causes.map((x) => x.code)).not.toContain("STALL");
      // Har bir harakat izohlanadi
      for (const t of ["Xavfsizlik kamarini taqish", "Dvigatelni yurgizish", "Piyodaga yo'l berish", "Estakadada to'xtash", "Orqaga yurib joyga kirish", "Ilon izi (slalom)", "Temir yo'l: poyezdni kutish", "Tezlanish", "STOP! Favqulodda tormoz", "Qayrilib olish"]) expect(tasks).toContain(t);
    });
  });

  it("o'chirilganda boshqaruv haydovchiga qaytadi", () => {
    const core = new SimCore(track, { mode: "TRAINING", transmission: "MT", penalties, failThreshold: 100, grossErrorEndsExam: false, durationMs: 3600_000, speedLimitKmh: 40, seed: 1 });
    core.setAutopilot(true);
    for (let k = 0; k < 600; k++) core.advance(1 / 60);
    expect(core.car.engineOn).toBe(true);
    expect(core.input.touchSteer).not.toBeNull();
    core.setAutopilot(false);
    expect(core.autopilot).toBeNull();
    expect(core.autopilotUsed).toBe(true);
    expect([core.input.touchSteer, core.input.touchThrottle, core.input.touchBrake, core.input.touchClutch]).toEqual([null, null, null, null]);
  });
});
