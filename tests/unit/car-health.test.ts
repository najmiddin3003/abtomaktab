import { describe, expect, it } from "vitest";
import { buildTrack } from "@/features/simulator/track/builder";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { DEFAULT_PENALTIES } from "@/config/penalties";
import { SimCore } from "@/features/simulator/sim-core";
import { CarHealth, HEALTH_CAUSES } from "@/features/simulator/car-health";

const track = buildTrack(DEFAULT_TRACK);
const penalties = DEFAULT_PENALTIES.map((p) => ({ code: p.code, titleUz: p.titleUz, points: p.points, severity: p.severity }));

function core(transmission: "AT" | "MT") {
  const c = new SimCore(track, { mode: "TRAINING", transmission, penalties, durationMs: 3600_000, speedLimitKmh: 40, failThreshold: 100, seed: 1 } as never);
  // Dvigatel ishlayapti, kamar taqilgan
  c.car = { ...c.car, engineOn: true, rpm: c.car.spec.idleRpm };
  c.belt = true;
  return c;
}

function run(c: SimCore, sec: number, each?: (t: number) => void) {
  const dt = 1 / 60;
  for (let t = 0; t < sec; t += dt) {
    each?.(t);
    c.advance(dt);
  }
}

describe("Avtomobil sog'lig'i", () => {
  it("boshida 100%, to'g'ri qo'zg'alish deyarli zarar bermaydi", () => {
    const c = core("MT");
    expect(c.health.total).toBe(100);
    c.input.clutchKey = true;
    run(c, 0.3);
    c.action("gear1");
    c.action("handbrake");
    c.input.throttleKey = true;
    c.input.clutchKey = false;
    run(c, 4);
    expect(c.car.engineOn).toBe(true);
    expect(c.car.v).toBeGreaterThan(2);
    expect(c.health.total).toBeGreaterThan(99);
  });

  it("muftani yarim bosib gaz bilan ushlab turish muftani yeyadi va ogohlantiradi", () => {
    const c = core("MT");
    c.input.clutchKey = true;
    run(c, 0.3);
    c.action("gear1");
    // qo'l tormozi ko'tarilgan, mufta yarim: dvigatel g'ildirakni tortadi, mufta sirpanadi
    c.input.touchThrottle = 0.4;
    run(c, 10, () => {
      c.input.clutch = 0.5;
    });
    const snap = c.health.snapshot();
    expect(snap.parts.transmission).toBeLessThan(98.5);
    expect(snap.causes.map((x) => x.code)).toContain("CLUTCH_SLIP");
    expect(c.drain().health.some((w) => w.startsWith(HEALTH_CAUSES.CLUTCH_SLIP.title))).toBe(true);
  });

  it("to'xtab turganda uzatmada muftani uzoq bosib turish — kichik zarar va maslahat", () => {
    const c = core("MT");
    c.input.clutchKey = true;
    run(c, 0.3);
    c.action("gear1");
    run(c, 25);
    const lost = c.health.snapshot().causes.find((x) => x.code === "CLUTCH_HELD");
    expect(lost).toBeDefined();
    expect(c.health.parts.transmission).toBeGreaterThan(98);
    expect(c.drain().health.join(" ")).toMatch(/N ga o'ting/);
  });

  it("qo'l tormozi bilan yurish tormozlarni yeyadi", () => {
    const c = core("AT");
    c.input.brakeKey = true;
    run(c, 0.2);
    c.action("gearD");
    c.input.brakeKey = false;
    c.input.touchThrottle = 1;
    run(c, 8);
    // qo'l tormozi ko'tarilgan bo'lsa ham kuchli gaz bilan sekin sudraladi
    expect(c.car.handbrake).toBe(true);
    expect(Math.abs(c.car.v)).toBeGreaterThan(0.5);
    expect(c.health.parts.brakes).toBeLessThan(95);
    expect(c.health.snapshot().causes[0].code).toBe("HANDBRAKE_DRIVE");
  });

  it("urilish kuzovga zarar beradi (tezlikka bog'liq)", () => {
    const h = new CarHealth();
    h.collision(10, 0);
    const slow = new CarHealth();
    slow.collision(3, 0);
    expect(h.parts.body).toBeLessThan(slow.parts.body);
    expect(slow.parts.body).toBeLessThan(100);
    // To'siqqa tegib turish (tezlik deyarli 0) — zarar yo'q
    const touch = new CarHealth();
    touch.collision(0.1, 0);
    expect(touch.parts.body).toBe(100);
  });

  it("dvigatel o'chib qolishi va konuslar hisobga olinadi", () => {
    const h = new CarHealth();
    const c = core("MT").car;
    h.step(1 / 120, 0, { car: { ...c, stalledNow: true }, throttle: 0, brake: 0, clutch: 0 });
    h.setCones(2, 0);
    const s = h.snapshot();
    expect(s.parts.engine).toBe(98);
    expect(s.parts.body).toBe(97);
    expect(s.total).toBeLessThan(100);
  });
});

describe("Natijani yuborish sxemasi", () => {
  it("sog'lik snapshoti server sxemasidan o'tadi (ixtiyoriy maydon)", async () => {
    const { practicalFinishSchema } = await import("@/lib/practical/types");
    const h = new CarHealth();
    h.collision(5, 0);
    h.setCones(1, 0);
    const base = { durationMs: 1000, reason: "Finish", events: [], exercises: [], replay: [] };
    const parsed = practicalFinishSchema.parse({ ...base, health: h.snapshot() });
    expect(parsed.health?.causes.map((c) => c.code)).toEqual(["COLLISION", "CONE"]);
    expect(practicalFinishSchema.parse(base).health).toBeUndefined();
    expect(() => practicalFinishSchema.parse({ ...base, health: { ...h.snapshot(), total: 150 } })).toThrow();
  });
});
