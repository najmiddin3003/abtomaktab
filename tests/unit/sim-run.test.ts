import { describe, expect, it } from "vitest";
import { buildTrack, exerciseList, type BuiltTrack } from "@/features/simulator/track/builder";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { DEFAULT_PENALTIES } from "@/config/penalties";
import { dist, local, toLocal, type V2 } from "@/features/simulator/math";
import { SimCore, exerciseSpawn } from "@/features/simulator/sim-core";
import { getVehicleSpec } from "@/features/simulator/vehicles";
import { verifyPracticalRun } from "@/lib/practical/verify";
import type { PracticalFinishInput } from "@/lib/practical/types";

const CAR = getVehicleSpec("classic");

const track = buildTrack(DEFAULT_TRACK);
const penalties = DEFAULT_PENALTIES.map((p) => ({ code: p.code, titleUz: p.titleUz, points: p.points, severity: p.severity }));

/** Markaz chizig'ini 0.5 m qadam bilan zichlashtirish */
function densify(pts: V2[], step = 0.5) {
  const out: V2[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = dist(a, b);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  return out;
}

/**
 * Oddiy avtopilot (pure pursuit): markaz chizig'i bo'ylab haydaydi, mashq talablarini ataylab
 * to'liq bajarmaydi (estakadada to'xtamaydi, parkovka qilmaydi) — maqsad marshrutni oxirigacha
 * o'tish va dvigatel + server tekshiruvi bir xil xulosaga kelishini tekshirish.
 */
function drive(core: SimCore, track: BuiltTrack, maxSec = 600) {
  const path = densify(track.centerline);
  let idx = 0;
  const dt = 1 / 60;
  const finishMod = track.modules[track.modules.length - 1];
  let stopping = false;
  let parked = false;
  for (let i = 0; i < maxSec / dt && !core.engine.finished; i++) {
    const c = core.car;
    // yaqin nuqtani oldinga qarab qidirish
    for (let k = idx; k < Math.min(path.length, idx + 40); k++) if (dist(path[k], c) < dist(path[idx], c)) idx = k;
    let j = idx;
    const Ld = 4.5;
    while (j < path.length - 1 && dist(path[j], c) < Ld) j++;
    const tgt = toLocal(c, path[j]);
    const curvature = (2 * tgt.l) / Math.max(1, tgt.a * tgt.a + tgt.l * tgt.l);
    const want = Math.atan(c.spec.wheelbase * curvature);
    const speedFactor = 1 / (1 + Math.abs(c.v) / 18);
    core.input.touchSteer = Math.max(-1, Math.min(1, want / (c.spec.maxSteer * (0.35 + 0.65 * speedFactor))));

    const cur = core.engine.currentModule();
    const code = cur?.code;
    let target = 14;
    if (code === "ACCEL" || code === "EMERGENCY") target = 34;
    if (cur?.cfg.type === "TURN90" || cur?.cfg.type === "BOX") target = 8;
    if (core.engine.world.emergency.shown) stopping = true;
    if (stopping && Math.abs(c.v) < 0.05) stopping = false;
    // Finish: maydon ichida to'xtash va qo'l tormozi
    if (cur === finishMod) {
      const a = toLocal(finishMod.frame, c).a;
      if (a > finishMod.length - 5.6) {
        core.input.touchThrottle = 0;
        core.input.touchBrake = 1;
        if (Math.abs(c.v) < 0.05 && !parked) {
          core.action("handbrake");
          parked = true;
        }
        core.advance(dt);
        continue;
      }
    }
    const kmh = core.kmh;
    if (stopping) {
      core.input.touchThrottle = 0;
      core.input.touchBrake = 1;
    } else {
      core.input.touchThrottle = kmh < target ? Math.min(1, 0.25 + (target - kmh) * 0.08) : 0;
      core.input.touchBrake = kmh > target + 4 ? 0.4 : 0;
    }
    core.advance(dt);
  }
}

function start(core: SimCore) {
  core.action("belt");
  core.input.touchBrake = 1;
  core.input.brake = 1;
  core.action("ignition");
  for (let i = 0; i < 60; i++) core.advance(1 / 60);
  expect(core.car.engineOn).toBe(true);
  core.action("gearD");
  expect(core.car.gear).toBe("D");
  core.action("handbrake");
  core.action("signalLeft");
  core.input.touchBrake = null;
}

function payload(core: SimCore): PracticalFinishInput {
  const e = core.engine;
  return {
    durationMs: Math.round(core.t),
    reason: e.finishReason ?? "",
    aborted: false,
    events: e.events.map((ev) => ({ code: ev.code, exerciseCode: ev.exerciseCode, module: ev.module, tMs: Math.round(ev.tMs), x: ev.x, z: ev.z, message: ev.message })),
    exercises: e.exercises.map((x) => ({ code: x.code, module: x.module, status: x.status, startedAtMs: x.startedAtMs === null ? null : Math.round(x.startedAtMs), finishedAtMs: x.finishedAtMs === null ? null : Math.round(x.finishedAtMs) })),
    replay: core.replay,
  };
}

describe("simulyatsiya + imtihon dvigateli + server tekshiruvi", () => {
  it("avtopilot butun marshrutni o'tadi; server mashqlar bajarilishini replay bo'yicha tasdiqlaydi", () => {
    const core = new SimCore(track, { mode: "EXAM", transmission: "AT", penalties, failThreshold: 999, grossErrorEndsExam: false, durationMs: 25 * 60_000, speedLimitKmh: 40, seed: 42 });
    start(core);
    drive(core, track);
    const e = core.engine;
    expect(e.finished).toBe(true);
    expect(e.finishReason).toBe("Finish");
    // Hech bir mashq o'tkazib yuborilmagan
    expect(e.exercises.every((x) => x.status === "PASSED" || x.status === "FAILED")).toBe(true);
    // Avtopilot estakadada to'xtamagan va parkovka qilmagan — tegishli xatolar qayd etilgan
    const codes = e.events.map((ev) => ev.code);
    expect(codes).toContain("HILL_STOP_ZONE_MISSED");
    expect(codes).toContain("PARKING_NOT_IN_ZONE");
    expect(codes).not.toContain("SEATBELT_NOT_FASTENED");
    expect(e.totalPenalty).toBe(e.events.reduce((t, ev) => t + ev.points, 0));
    expect(e.totalPenalty).toBeGreaterThanOrEqual(40);
    // Avtomobil sog'lig'i: avtopilot temir yo'l shlagbaumiga sekin urilib to'xtaydi — faqat kuzov zararlanadi,
    // dvigatel va mufta (qizil zona, sirpanish yo'q) butun qoladi
    const health = core.health.snapshot();
    expect(health.causes.map((x) => x.code).every((c) => c === "COLLISION" || c === "HARSH_BRAKE")).toBe(true);
    expect(health.parts.engine).toBe(100);
    expect(health.parts.transmission).toBe(100);
    expect(health.total).toBeGreaterThan(80);
    // Har bir xato bildirishnomasi aniq qoida, nom va ballni olib yuradi (ovozli xabar uchun)
    const errs = core.drain().notices.filter((n) => n.kind === "error");
    expect(errs.map((n) => n.violation?.code)).toEqual(e.events.map((ev) => ev.code));
    const hill = errs.find((n) => n.violation?.code === "HILL_STOP_ZONE_MISSED");
    expect(hill?.violation).toMatchObject({ title: "Estakadada to'xtash zonasida to'xtalmadi", points: 20, severity: "MEDIUM" });
    expect(hill?.text).toContain("+20 ball");
    console.info("avtopilot:", Math.round(core.t / 1000), "s;", codes.join(", "));

    const input = payload(core);
    const v = verifyPracticalRun(track, input, { mode: "EXAM", wallElapsedMs: core.t + 1000, speedLimitKmh: 40 });
    expect(v.fatal).toBeNull();
    const exMods = exerciseList(track).map((x) => x.module);
    for (const m of exMods) expect(v.completed.has(m)).toBe(true);
    expect(v.extraEvents.filter((x) => x.code === "EXERCISE_NOT_COMPLETED")).toHaveLength(0);
  }, 60_000);

  it.each(["compact", "modern"] as const)("%s avtomobili ham butun marshrutni o'tadi va server o'z o'lchamlari bilan tasdiqlaydi", (vehicle) => {
    const spec = getVehicleSpec(vehicle);
    const core = new SimCore(track, { mode: "EXAM", transmission: "AT", vehicle, penalties, failThreshold: 999, grossErrorEndsExam: false, durationMs: 25 * 60_000, speedLimitKmh: 40, seed: 7 });
    expect(core.car.spec.id).toBe(vehicle);
    expect(core.body.hl).toBeCloseTo(spec.length / 2);
    start(core);
    drive(core, track);
    expect(core.engine.finished).toBe(true);
    expect(core.engine.finishReason).toBe("Finish");
    const v = verifyPracticalRun(track, payload(core), { mode: "EXAM", wallElapsedMs: core.t + 1000, speedLimitKmh: 40, vehicle: spec });
    expect(v.fatal).toBeNull();
    expect(exerciseList(track).filter((x) => !v.completed.has(x.module)).map((x) => x.code)).toEqual([]);
  }, 60_000);

  it("server noma'lum avtomobil turini standart (classic) deb qabul qiladi", () => {
    expect(getVehicleSpec("tank").id).toBe("classic");
    expect(getVehicleSpec(null).id).toBe("classic");
  });

  it("server soxtalashtirilgan natijani rad etadi", () => {
    const core = new SimCore(track, { mode: "EXAM", transmission: "AT", penalties, failThreshold: 999, grossErrorEndsExam: false, durationMs: 25 * 60_000, speedLimitKmh: 40, seed: 1 });
    start(core);
    drive(core, track, 20);
    const input = payload(core);
    // 1) real vaqtdan tezroq "o'tish"
    expect(verifyPracticalRun(track, input, { mode: "EXAM", wallElapsedMs: 1000, speedLimitKmh: 40 }).fatal).not.toBeNull();
    // 2) teleport
    const tampered = { ...input, replay: input.replay.map((f, i) => (i === 50 ? ([f[0], f[1] + 80, f[2], f[3], f[4], f[5]] as typeof f) : f)) };
    expect(verifyPracticalRun(track, tampered, { mode: "EXAM", wallElapsedMs: 1e7, speedLimitKmh: 40 }).fatal).toMatch(/teleport/);
    // 3) bajarilmagan mashqni "bajarildi" deb yuborish
    const claimed = { ...input, exercises: input.exercises.map((x) => ({ ...x, status: "PASSED" as const })) };
    const v = verifyPracticalRun(track, claimed, { mode: "EXAM", wallElapsedMs: 1e7, speedLimitKmh: 40 });
    expect(v.fatal).toBeNull();
    expect(v.issues.length).toBeGreaterThan(0);
    expect(v.completed.size).toBeLessThan(exerciseList(track).length);
  });

  it("kamarsiz harakatni mijoz yashirsa ham server aniqlaydi", () => {
    const core = new SimCore(track, { mode: "EXAM", transmission: "AT", penalties, failThreshold: 999, grossErrorEndsExam: false, durationMs: 25 * 60_000, speedLimitKmh: 40, seed: 3 });
    start(core);
    core.action("belt"); // kamarni yechish
    drive(core, track, 15);
    const input = payload(core);
    expect(input.events.some((e) => e.code === "SEATBELT_NOT_FASTENED")).toBe(true);
    const hidden = { ...input, events: input.events.filter((e) => e.code !== "SEATBELT_NOT_FASTENED") };
    const v = verifyPracticalRun(track, hidden, { mode: "EXAM", wallElapsedMs: 1e7, speedLimitKmh: 40 });
    expect(v.extraEvents.some((e) => e.code === "SEATBELT_NOT_FASTENED")).toBe(true);
  });

  it("alohida mashq uchun boshlang'ich joy yo'l ustida va mashqdan oldinda", () => {
    for (const ex of exerciseList(track)) {
      const sp = exerciseSpawn(track, ex.module);
      const m = track.modules[ex.module];
      expect(toLocal(m.frame, sp).a).toBeLessThanOrEqual(3.5);
      const p = local(sp, 0, 0);
      expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
    }
  });

  it("to'siqqa urilganda avtomobil to'siq ichiga kirmaydi", () => {
    const core = new SimCore(track, { mode: "TRAINING", transmission: "AT", penalties, failThreshold: 5, grossErrorEndsExam: false, durationMs: 3600_000, speedLimitKmh: 40, seed: 5 });
    const car = track.obstacles.find((o) => o.kind === "parked-car")!;
    // Avtomobilni to'xtab turgan mashinaga qaratib qo'yish
    const back = local({ x: car.obb.x, z: car.obb.z, h: car.obb.h }, -8, 0);
    core.car = { ...core.car, x: back.x, z: back.z, h: car.obb.h };
    start(core);
    core.input.touchThrottle = 0.6;
    for (let i = 0; i < 300; i++) core.advance(1 / 60);
    expect(core.engine.events.some((e) => e.code === "OBSTACLE_COLLISION")).toBe(true);
    expect(dist(core.car, car.obb)).toBeGreaterThan(CAR.length / 2 + car.obb.hl - 0.3);
  });
});

describe("chiziqni kesib o'tish (replay nuqtasi chiziq ustiga tushganda)", () => {
  it("nuqta aynan chiziqda bo'lsa ham kesish bir marta sanaladi", async () => {
    const { crossesLineForward } = await import("@/features/simulator/math");
    const a = { x: -4, z: 50 };
    const b = { x: 4, z: 50 };
    const F = { x: 0, z: 1 };
    expect(crossesLineForward({ x: 0, z: 49.61 }, { x: 0, z: 50 }, a, b, F)).toBe(true);
    expect(crossesLineForward({ x: 0, z: 50 }, { x: 0, z: 50.39 }, a, b, F)).toBe(false);
    expect(crossesLineForward({ x: 0, z: 50.39 }, { x: 0, z: 49.6 }, a, b, F)).toBe(false);
    expect(crossesLineForward({ x: 9, z: 49 }, { x: 9, z: 51 }, a, b, F)).toBe(false);
  });
});
