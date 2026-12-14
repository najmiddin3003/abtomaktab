import type { VehicleSpec } from "./vehicles";

/**
 * Mexanik uzatmalar qutisining H-sxemasi (5 pog'onali + R) va dastak harakati.
 *
 *   1   3   5
 *   |   |   |
 *   +---N---+      ← neytral yo'lak (dastak bo'sh qo'yilsa 3–4 tekisligiga qaytadi)
 *   |   |   |
 *   2   4   R
 *
 * Koordinatalar: x ∈ [−1, 1] (chap — 1/2 ustuni, o'ng — 5/R), y ∈ [−1, 1] (yuqori +).
 * Dastak faqat yo'laklar bo'ylab harakatlanadi: ustundan ustunga o'tish faqat neytral orqali.
 */
export type ShiftGear = 1 | 2 | 3 | 4 | 5 | "R";
export type LeverGear = ShiftGear | "N";

export interface LeverPos {
  x: number;
  y: number;
}

export const GATE: Record<ShiftGear, LeverPos> = {
  1: { x: -1, y: 1 },
  2: { x: -1, y: -1 },
  3: { x: 0, y: 1 },
  4: { x: 0, y: -1 },
  5: { x: 1, y: 1 },
  R: { x: 1, y: -1 },
};
export const COLUMNS: readonly number[] = [-1, 0, 1];
/** Shu chuqurlikdan keyin uzatma ulanadi */
export const ENGAGE_AT = 0.86;
/** Neytral yo'lak kengligi (|y| shundan kichik — dastak yo'lakda) */
const RAIL = 0.1;
/** Ustunga kirish uchun x shu qadar yaqin bo'lishi kerak */
const COLUMN_SNAP = 0.22;

export const SHIFT_GEARS: ShiftGear[] = [1, 2, 3, 4, 5, "R"];

/** Dastak holatidagi uzatma (to'liq kiritilmagan bo'lsa — null) */
export const gearAtPos = (p: LeverPos): ShiftGear | null => {
  if (Math.abs(p.y) < ENGAGE_AT) return null;
  return SHIFT_GEARS.find((g) => Math.abs(GATE[g].x - p.x) < 0.05 && Math.sign(GATE[g].y) === Math.sign(p.y)) ?? null;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/**
 * Dastakni `target` (sichqoncha/barmoq) tomon yo'laklar bo'ylab siljitish.
 * Ustunda turgan dastak faqat vertikal harakatlanadi; boshqa ustunga o'tish uchun avval neytralga qaytadi.
 */
export function moveLever(cur: LeverPos, target: LeverPos): LeverPos {
  let { x, y } = cur;
  const tx = clamp(target.x, -1, 1);
  const ty = clamp(target.y, -1, 1);
  // 1) Ustunda: vertikal; nishon boshqa ustunda yoki qarama-qarshi tomonda bo'lsa — neytralgacha
  if (Math.abs(y) > RAIL) {
    const sameColumn = Math.abs(tx - x) < COLUMN_SNAP + 0.15;
    if (sameColumn && Math.sign(ty) === Math.sign(y) && Math.abs(ty) > RAIL) return { x, y: ty };
    // Ustundan chiqildi: shu harakatda faqat neytral yo'lakkacha (boshqa ustunga keyingi harakatda kiriladi)
    return { x: sameColumn ? x : clamp(tx, Math.min(x, tx), Math.max(x, tx)), y: 0 };
  }
  // 2) Neytral yo'lakda: gorizontal; nishon ustun tomonda bo'lsa va ustunga yaqin bo'lsak — ustunga kirish
  x = tx;
  if (Math.abs(ty) > RAIL) {
    const col = COLUMNS.reduce((best, c) => (Math.abs(c - x) < Math.abs(best - x) ? c : best), 0 as number);
    if (Math.abs(col - x) < COLUMN_SNAP) return { x: col, y: ty };
  }
  return { x, y: 0 };
}

/** Klaviatura bilan dastak (strelkalar): bir qadam yo'lak bo'ylab */
export function nudgeLever(cur: LeverPos, dir: "left" | "right" | "up" | "down"): LeverPos {
  const inColumn = Math.abs(cur.y) > RAIL;
  if (dir === "left" || dir === "right") {
    if (inColumn) return cur;
    const i = COLUMNS.reduce((best, c, k) => (Math.abs(c - cur.x) < Math.abs(COLUMNS[best] - cur.x) ? k : best), 1);
    const j = clamp(i + (dir === "left" ? -1 : 1), 0, 2);
    return { x: COLUMNS[j], y: 0 };
  }
  const s = dir === "up" ? 1 : -1;
  if (inColumn && Math.sign(cur.y) !== s) return { x: cur.x, y: 0 };
  const col = COLUMNS.reduce((best, c) => (Math.abs(c - cur.x) < Math.abs(best - cur.x) ? c : best), 0 as number);
  return { x: col, y: s };
}

/** Shu uzatmada berilgan aylanishdagi tezlik (km/soat) */
export function kmhAt(spec: VehicleSpec, gear: ShiftGear, rpm: number) {
  const ratio = gear === "R" ? spec.reverseRatio : spec.gearsMT[gear - 1];
  return ((rpm / (ratio * spec.finalDrive)) * 2 * Math.PI * spec.wheelRadius * 3.6) / 60;
}

/** Shu tezlikda shu uzatmadagi aylanish (ayl/daq) */
export function rpmAt(spec: VehicleSpec, gear: ShiftGear, kmh: number) {
  const ratio = gear === "R" ? spec.reverseRatio : spec.gearsMT[gear - 1];
  return ((kmh / 3.6 / spec.wheelRadius) * 60 * ratio * spec.finalDrive) / (2 * Math.PI);
}

/** Tejamkor haydash oralig'i: aylanishlar shu chegaralarda bo'lishi tavsiya etiladi */
export const RPM_BAND = { low: 1400, high: 3000, upshift: 2500, red: 5000 };

/** Har bir uzatma uchun tavsiya etilgan tezlik oralig'i (km/soat) */
export function gearRanges(spec: VehicleSpec) {
  return ([1, 2, 3, 4, 5] as const).map((g) => ({
    gear: g,
    from: g === 1 ? 0 : Math.round(kmhAt(spec, g, RPM_BAND.low)),
    to: Math.round(kmhAt(spec, g, RPM_BAND.high)),
  }));
}

/** Tezlik bo'yicha tavsiya etilgan uzatma */
export function recommendedGear(spec: VehicleSpec, kmh: number): ShiftGear {
  for (const g of [5, 4, 3, 2] as const) if (rpmAt(spec, g, kmh) >= RPM_BAND.low + 100) return g;
  return 1;
}
