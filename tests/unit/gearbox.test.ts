import { describe, expect, it } from "vitest";
import { GATE, gearAtPos, gearRanges, moveLever, nudgeLever, recommendedGear, rpmAt, SHIFT_GEARS, type LeverPos } from "@/features/simulator/gearbox";
import { GearDrill } from "@/features/practical/gearbox-drill";
import { getVehicleSpec } from "@/features/simulator/vehicles";

/** Dastakni sichqoncha bilan bir nechta oraliq nuqtalar orqali sudrash */
function drag(from: LeverPos, path: LeverPos[]) {
  let p = from;
  for (const t of path) p = moveLever(p, t);
  return p;
}

describe("H-sxema dastagi", () => {
  it("har bir uzatma o'z joyida", () => {
    for (const g of SHIFT_GEARS) expect(gearAtPos(GATE[g])).toBe(g);
    expect(gearAtPos({ x: 0, y: 0 })).toBeNull();
    expect(gearAtPos({ x: -1, y: 0.5 })).toBeNull();
  });

  it("ustundan ustunga to'g'ridan-to'g'ri o'tib bo'lmaydi — faqat neytral orqali", () => {
    // 3-uzatmadan to'g'ri 1-uzatma joyiga sudrash: dastak neytralga tushadi, 1 ga kirmaydi
    const p = moveLever(GATE[3], GATE[1]);
    expect(gearAtPos(p)).not.toBe(1);
    // Neytral yo'lak bo'ylab: 3 → N → chapga → 1
    const q = drag(GATE[3], [{ x: 0, y: 0.3 }, { x: 0, y: 0 }, { x: -1, y: 0 }, { x: -1, y: 1 }]);
    expect(gearAtPos(q)).toBe(1);
    // 1 → 2 (bir ustunda pastga) faqat neytral orqali, lekin bitta harakatda
    const r = drag(GATE[1], [{ x: -1, y: 0 }, { x: -1, y: -1 }]);
    expect(gearAtPos(r)).toBe(2);
  });

  it("klaviatura (strelkalar) bilan: chap+yuqori = 1, o'ng+past = R", () => {
    let p: LeverPos = { x: 0, y: 0 };
    p = nudgeLever(nudgeLever(p, "left"), "up");
    expect(gearAtPos(p)).toBe(1);
    p = nudgeLever(p, "down");
    expect(gearAtPos(p)).toBeNull();
    p = nudgeLever(nudgeLever(nudgeLever(p, "right"), "right"), "down");
    expect(gearAtPos(p)).toBe("R");
    // Ustunda turib yon tomonga siljimaydi
    expect(nudgeLever(GATE[3], "left")).toEqual(GATE[3]);
  });

  it("tavsiya etilgan uzatma tezlikka mos (aylanish 1400–3000)", () => {
    const spec = getVehicleSpec("classic");
    for (const kmh of [5, 15, 25, 40, 60, 80]) {
      const g = recommendedGear(spec, kmh);
      const rpm = rpmAt(spec, g, kmh);
      if (g !== 1) expect(rpm).toBeGreaterThan(1400);
      expect(rpm).toBeLessThan(3600);
    }
    const r = gearRanges(spec);
    expect(r.map((x) => x.gear)).toEqual([1, 2, 3, 4, 5]);
    for (let k = 1; k < r.length; k++) expect(r[k].to).toBeGreaterThan(r[k - 1].to);
  });
});

/** Trenajorni oddiy "haydovchi" bilan boshqarish */
function run(d: GearDrill, sec: number, each: (d: GearDrill) => void) {
  for (let t = 0; t < sec && !d.done; t += 1 / 60) {
    each(d);
    d.advance(1 / 60);
  }
}

describe("Uzatmalar trenajori", () => {
  it("dastak sxemasi: mufta bilan to'g'ri uzatmalar — xatosiz yakunlanadi", () => {
    const d = new GearDrill("pattern", "classic", 7);
    d.input.clutchKey = true;
    for (let k = 0; k < 5; k++) d.advance(0.1);
    for (let k = 0; k < 10; k++) {
      expect(d.hint().title).toContain(String(d.target));
      expect(d.shift(d.target!)).toBe(true);
      d.shift("N");
    }
    expect(d.done).toBe(true);
    expect(d.mistakes).toEqual([]);
  });

  it("mufta bosilmasa uzatma kirmaydi (xirillash) va xato qayd etiladi", () => {
    const d = new GearDrill("pattern", "classic", 7);
    expect(d.shift(d.target!)).toBe(false);
    expect(d.gear).toBe("N");
    expect(d.mistakes[0].code).toBe("GRIND");
    expect(d.hint().focus).toContain("clutch");
  });

  it("1 → 5: to'g'ri texnika bilan xatosiz, maslahatlar har bosqichda", () => {
    const d = new GearDrill("up", "classic");
    const titles = new Set<string>();
    let shifting = 0;
    let goal = 1;
    run(d, 90, (x) => {
      titles.add(x.hint().title);
      const i = x.input;
      const g = x.gear;
      if (shifting > 0) {
        shifting -= 1 / 60;
        i.touchThrottle = 0;
        i.touchClutch = 1;
        if (shifting < 0.25 && g !== goal) x.shift(goal as 1);
        return;
      }
      if (g === "N") {
        i.touchClutch = 1;
        if (i.clutch > 0.9) x.shift(1);
        return;
      }
      if (x.kmh < 6 && g === 1) {
        // Qo'zg'alish: gaz ~0.35, mufta asta
        i.touchThrottle = 0.38;
        i.touchClutch = Math.max(0, (i.touchClutch ?? 1) - (i.touchClutch! > 0.6 ? 0.05 : 0.012));
        return;
      }
      i.touchClutch = Math.max(0, (i.touchClutch ?? 0) - 0.05);
      i.touchThrottle = 0.6;
      if (x.car.rpm > 2600 && typeof g === "number" && g < 5) {
        shifting = 0.6;
        goal = g + 1;
      }
    });
    expect(d.done).toBe(true);
    expect(d.mistakes.map((m) => m.code)).toEqual([]);
    for (const t of ["1-uzatma", "Qo'zg'alish", "Muftani qo'ying", "Tezlashing: 1-uzatma", "Hozir 2-uzatma", "3-uzatma", "Tezlashing: 5-uzatma"]) expect(titles).toContain(t);
  });

  it("5 → 1: sekinlashib ketma-ket pastga va to'xtash", () => {
    const d = new GearDrill("down", "classic");
    expect(d.gear).toBe(5);
    let shifting = 0;
    let goal = 0;
    run(d, 120, (x) => {
      const i = x.input;
      const next = x.stage;
      if (shifting > 0) {
        shifting -= 1 / 60;
        i.touchClutch = 1;
        i.touchBrake = 0.2;
        if (shifting < 0.3 && x.gear !== goal) x.shift(goal as 1);
        return;
      }
      if (next === 0) {
        i.touchBrake = 0.5;
        if (x.kmh < 9) i.touchClutch = 1;
        else i.touchClutch = 0;
        return;
      }
      i.touchClutch = Math.max(0, (i.touchClutch ?? 0) - 0.05);
      i.touchThrottle = 0;
      const ok = x.hint().title.startsWith("Endi");
      i.touchBrake = ok ? 0 : 0.35;
      if (ok) {
        shifting = 0.6;
        goal = next;
      }
    });
    expect(d.done).toBe(true);
    expect(d.mistakes.map((m) => m.code)).toEqual([]);
  });

  it("tezlikda past uzatma (masalan 70 km/soatda 2) — xato va tushuntirish", () => {
    const d = new GearDrill("down", "classic");
    d.input.touchClutch = 1;
    d.advance(0.2);
    d.shift(2);
    expect(d.mistakes.map((m) => m.code)).toEqual(expect.arrayContaining(["SKIP", "BAD_DOWNSHIFT"]));
  });

  it("orqaga uzatma harakatda kirmaydi", () => {
    const d = new GearDrill("down", "classic");
    d.input.touchClutch = 1;
    d.advance(0.2);
    expect(d.shift("R")).toBe(false);
    expect(d.mistakes[0].code).toBe("REVERSE_MOVING");
  });
});
