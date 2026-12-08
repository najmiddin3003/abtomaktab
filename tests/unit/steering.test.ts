import { describe, expect, it } from "vitest";
import { createInput, updateInput } from "@/features/simulator/input";

const DT = 1 / 120;

/** Tugmani `hold` soniya bosib turib, keyin `release` soniya qo'yib yuborish: rul qiymatlari ketma-ketligi */
function run(speed: number, hold: number, release = 0) {
  const s = createInput();
  const out: number[] = [];
  s.leftKey = true;
  for (let t = 0; t < hold; t += DT) {
    updateInput(s, DT, speed);
    out.push(s.steer);
  }
  s.leftKey = false;
  for (let t = 0; t < release; t += DT) {
    updateInput(s, DT, speed);
    out.push(s.steer);
  }
  return { s, out };
}

describe("Klaviatura ruli", () => {
  it("silliq: qadamlar orasida keskin sakrash yo'q, boshlanishi yumshoq", () => {
    const { out } = run(5, 1.5, 1.5);
    const jumps = out.slice(1).map((v, i) => Math.abs(v - out[i]));
    expect(Math.max(...jumps)).toBeLessThan(0.02);
    // Birinchi 50 ms da rul deyarli joyida (tegib qo'yish — kichik tuzatish)
    expect(out[Math.round(0.05 / DT)]).toBeLessThan(0.03);
  });

  it("tezlikda rul sekinroq buriladi, joyida — tezroq", () => {
    const slow = run(0, 0.5).s.steer;
    const fast = run(15, 0.5).s.steer;
    expect(slow).toBeGreaterThan(fast * 1.5);
    // Uzoq bosib turilsa, har qanday tezlikda to'liq burish mumkin
    expect(run(15, 3).s.steer).toBeGreaterThan(0.97);
  });

  it("qo'yib yuborilganda markazga qaytadi", () => {
    const { s } = run(10, 1, 1.2);
    expect(Math.abs(s.steer)).toBeLessThan(0.02);
  });

  it("sensorli rul qiymati to'g'ridan-to'g'ri ishlatiladi", () => {
    const s = createInput();
    s.touchSteer = -0.4;
    updateInput(s, DT, 10);
    expect(s.steer).toBe(-0.4);
  });
});
