/**
 * Amaliy imtihon natijasini SERVERDA tekshirish (sof funksiya — testlanadi).
 *
 * Mijoz (brauzer) fizikani hisoblaydi, shuning uchun server natijani "ko'r-ko'rona" qabul qilmaydi:
 *  1. Replay (10 Hz trayektoriya) yaxlitligi: vaqt monoton o'sadi, "teleport" yo'q, tezlik fizik chegarada,
 *     trassa chegarasidan chiqib ketmaydi.
 *  2. Simulyatsiya vaqti real vaqtdan katta bo'la olmaydi (sessiya serverda boshlangan vaqt bo'yicha).
 *  3. Mashqlarning bajarilganligi replay bo'yicha qayta aniqlanadi (modul chiqish chizig'ini to'g'ri
 *     yo'nalishda kesib o'tish, tartib bilan).
 *  4. Mijoz yubormagan, lekin replay'dan aniq ko'rinadigan xatolar (kamarsiz yoki eshik ochiq harakat,
 *     tezlik oshirilishi) server tomonidan qo'shiladi.
 *  5. Jarima ballari mijozdan olinmaydi — keyin DB qoidalaridan qayta hisoblanadi.
 * Cheklov: to'liq fizikani serverda qayta ishga tushirmaymiz, shuning uchun nozik hodisalar (masalan,
 * konusga tegish) mijoz xabariga tayanadi. Bu README'da ochiq yozilgan.
 */
import { fwd, obbCorners, crossesLineForward, toLocal, type V2 } from "@/features/simulator/math";
import { getVehicleSpec, type VehicleSpec } from "@/features/simulator/vehicles";
import type { BuiltTrack } from "@/features/simulator/track/builder";
import type { PracticalFinishInput } from "./types";

export interface VerifyOptions {
  mode: "TRAINING" | "EXERCISE" | "EXAM" | "FULL";
  exerciseModule?: number;
  wallElapsedMs: number;
  speedLimitKmh: number;
  /** Sessiyada tanlangan avtomobil (o'lchamlari FINISH maydonini tekshirishda ishlatiladi) */
  vehicle?: VehicleSpec;
}

export interface ServerEvent {
  code: string;
  module: number;
  exerciseCode: string | null;
  tMs: number;
  x: number;
  z: number;
  message?: string;
}

export interface VerifyResult {
  fatal: string | null;
  issues: string[];
  /** Server replay bo'yicha to'g'ri bajarilgan deb topgan modullar */
  completed: Set<number>;
  /** O'tkazib yuborilgan (keyingi modul chiqishi kesib o'tilgan) modullar */
  skipped: Set<number>;
  /** Mijoz yubormagan, server aniqlagan hodisalar */
  extraEvents: ServerEvent[];
  /** Tekshiruvdan o'tgan mijoz hodisalari */
  events: ServerEvent[];
}

const MAX_SPEED_MS = 50; // 180 km/soat — o'quv avtomobili uchun yuqori chegara

export function moduleAt(track: BuiltTrack, p: V2): number | null {
  for (const m of track.modules) for (const poly of m.polys) if (pointIn(p, poly)) return m.index;
  return null;
}

function pointIn(p: V2, poly: V2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

export function verifyPracticalRun(track: BuiltTrack, input: PracticalFinishInput, opts: VerifyOptions): VerifyResult {
  const res: VerifyResult = { fatal: null, issues: [], completed: new Set(), skipped: new Set(), extraEvents: [], events: [] };
  const R = input.replay;
  const mods = track.modules;
  const fail = (msg: string) => {
    res.fatal = msg;
    return res;
  };

  // --- 1–2. Vaqt va yaxlitlik ---
  if (input.durationMs > opts.wallElapsedMs + 10_000) return fail("Simulyatsiya vaqti sessiya davomiyligidan katta — natija qabul qilinmadi.");
  if (input.durationMs > 3000 && R.length < 2) return fail("Harakat yozuvi (replay) topilmadi.");
  if (R.length > 0 && Math.abs(R[R.length - 1][0] - input.durationMs) > 2500) return fail("Harakat yozuvi davomiyligi imtihon vaqtiga mos emas.");
  const b = track.bounds;
  for (let i = 0; i < R.length; i++) {
    const [t, x, z, , kmh] = R[i];
    if (x < b.minX - 300 || x > b.maxX + 300 || z < b.minZ - 300 || z > b.maxZ + 300) return fail("Avtomobil trassa hududidan tashqarida qayd etilgan.");
    if (kmh > MAX_SPEED_MS * 3.6) return fail("Fizik jihatdan imkonsiz tezlik qayd etilgan.");
    if (i === 0) continue;
    const [t0, x0, z0] = R[i - 1];
    const dt = (t - t0) / 1000;
    if (dt <= 0) return fail("Harakat yozuvida vaqt ketma-ketligi buzilgan.");
    if (dt > 1.5) return fail("Harakat yozuvida uzilish bor.");
    if (Math.hypot(x - x0, z - z0) > MAX_SPEED_MS * dt + 0.5) return fail("Harakat yozuvida imkonsiz siljish (teleport) aniqlandi.");
  }

  // --- 3. Mashqlar bajarilishi (dvigateldagi bilan bir xil qoida) ---
  const startIdx = opts.mode === "EXERCISE" ? (opts.exerciseModule ?? 0) : 0;
  const last = opts.mode === "EXERCISE" ? (opts.exerciseModule ?? 0) : mods.length - 1;
  let current = startIdx;
  for (let i = 1; i < R.length && current <= last; i++) {
    const p0 = { x: R[i - 1][1], z: R[i - 1][2] };
    const p1 = { x: R[i][1], z: R[i][2] };
    const move = { x: p1.x - p0.x, z: p1.z - p0.z };
    if (move.x === 0 && move.z === 0) continue;
    for (let j = current; j <= Math.min(last, current + 2); j++) {
      const m = mods[j];
      const [a, bb] = m.exitLine;
      if (!crossesLineForward(p0, p1, a, bb, fwd(m.exit.h))) continue;
      for (let k = current; k < j; k++) res.skipped.add(k);
      res.completed.add(j);
      current = j + 1;
      break;
    }
  }
  // FINISH moduli chiziqni kesib emas, belgilangan maydonda to'xtab, qo'l tormozini ko'tarish bilan yakunlanadi
  const CAR = opts.vehicle ?? getVehicleSpec(null);
  const fin = mods[current];
  if (fin && current <= last && fin.cfg.type === "FINISH") {
    const box = [fin.cfg.length - 9, fin.cfg.length - 2];
    let since: number | null = null;
    for (const f of R) {
      const corners = obbCorners({ x: f[1], z: f[2], h: f[3], hl: CAR.length / 2, hw: CAR.width / 2 }).map((p) => toLocal(fin.frame, p));
      const ok = f[4] < 0.5 && (f[5] & 4) !== 0 && corners.every((p) => p.a >= box[0] - 0.3 && p.a <= box[1] + 0.3 && Math.abs(p.l) <= 2.5);
      if (ok) {
        since ??= f[0];
        if (f[0] - since >= 400) {
          res.completed.add(fin.index);
          current++;
          break;
        }
      } else since = null;
    }
  }

  // --- Mijoz hodisalari: modul indekslari va kodlari to'g'riligi ---
  for (const e of input.events) {
    if (e.module >= mods.length) {
      res.issues.push(`Noma'lum modul indeksi: ${e.module}`);
      continue;
    }
    if (e.tMs > input.durationMs + 2000) {
      res.issues.push(`Hodisa vaqti imtihon vaqtidan keyin: ${e.code}`);
      continue;
    }
    res.events.push({ code: e.code, module: e.module, exerciseCode: mods[e.module].code, tMs: e.tMs, x: e.x, z: e.z, message: e.message });
  }
  const has = (code: string) => res.events.some((e) => e.code === code);
  const add = (code: string, frame: (typeof R)[number], message: string) => {
    const p = { x: frame[1], z: frame[2] };
    const mi = moduleAt(track, p) ?? 0;
    res.extraEvents.push({ code, module: mi, exerciseCode: mods[mi]?.code ?? null, tMs: frame[0], x: frame[1], z: frame[2], message });
  };

  // --- 4. Replay'dan aniq ko'rinadigan xatolar ---
  const beltFrame = R.find((f) => f[4] > 1.1 && (f[5] & 1) === 0);
  if (beltFrame && !has("SEATBELT_NOT_FASTENED")) add("SEATBELT_NOT_FASTENED", beltFrame, "Server tekshiruvi: harakat kamarsiz qayd etilgan");
  const doorFrame = R.find((f) => f[4] > 1.1 && (f[5] & 2) !== 0);
  if (doorFrame && !has("DOOR_OPEN_DRIVING")) add("DOOR_OPEN_DRIVING", doorFrame, "Server tekshiruvi: eshik ochiq holda harakat");
  if (!has("SPEED_LIMIT")) {
    let since: number | null = null;
    for (const f of R) {
      const mi = moduleAt(track, { x: f[1], z: f[2] });
      const code = mi !== null ? mods[mi].code : null;
      const limit = code === "ACCEL" || code === "EMERGENCY" ? Math.max(60, opts.speedLimitKmh) : opts.speedLimitKmh;
      if (f[4] > limit + 2) {
        since ??= f[0];
        if (f[0] - since > 2000) {
          add("SPEED_LIMIT", f, `Server tekshiruvi: ${Math.round(f[4])} km/soat (chegara ${limit})`);
          break;
        }
      } else since = null;
    }
  }

  // Imtihonda bajarilmagan mashqlar
  if (opts.mode === "EXAM" || opts.mode === "FULL") {
    const lastFrame = R[R.length - 1] ?? [input.durationMs, 0, 0, 0, 0, 0];
    for (const m of mods) {
      if (!m.code || res.completed.has(m.index)) continue;
      const reported = res.events.some((e) => e.code === "EXERCISE_NOT_COMPLETED" && e.module === m.index);
      if (!reported && (res.skipped.has(m.index) || m.index === current)) {
        res.extraEvents.push({ code: "EXERCISE_NOT_COMPLETED", module: m.index, exerciseCode: m.code, tMs: lastFrame[0], x: lastFrame[1], z: lastFrame[2], message: "Server tekshiruvi: mashq bajarilmagan" });
      }
    }
  }

  // Mijoz "bajarildi" degan, lekin replay tasdiqlamagan mashqlar
  for (const ex of input.exercises) {
    if (ex.status === "PASSED" && !res.completed.has(ex.module) && !res.skipped.has(ex.module))
      res.issues.push(`${ex.code}: mashq bajarilgani harakat yozuvida tasdiqlanmadi`);
  }
  return res;
}
