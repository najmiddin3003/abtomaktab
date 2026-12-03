/**
 * O'quv maqsadidagi soddalashtirilgan avtomobil modeli (yengil sedan, ~1200 kg).
 * Kinematik "velosiped" modeli + bo'ylama kuchlar: dvigatel momenti, uzatmalar, tormoz,
 * qo'l tormozi, dumalash va havo qarshiligi, qiyalik. Haqiqiy avtomobil fizikasining
 * aniq nusxasi EMAS — ta'lim simulyatori uchun yetarli darajada ishonarli xatti-harakat.
 */
import { fwd, type Frame, wrapAngle } from "./math";

export const CAR = {
  mass: 1200,
  wheelbase: 2.62,
  length: 4.45,
  width: 1.74,
  /** Orqa o'qdan avtomobil markazigacha */
  rearToCenter: 1.31,
  maxSteer: 0.6,
  steerRate: 1.6,
  wheelRadius: 0.31,
  finalDrive: 4.1,
  gearsMT: [3.55, 2.05, 1.3, 0.95, 0.76],
  reverseRatio: 3.3,
  /** AT: uzatmalarni avtomatik almashtirish tezliklari (km/soat) */
  atShiftUp: [18, 34, 52, 72, 95],
  idleRpm: 800,
  maxRpm: 6200,
  stallRpm: 450,
  brakeDecel: 8.5,
  handbrakeDecel: 4.0,
  rollingCoef: 0.015,
  dragArea: 0.33 * 2.1,
  g: 9.81,
};

export type Transmission = "AT" | "MT";
/** AT: P R N D; MT: R N 1..5 */
export type Gear = "P" | "R" | "N" | "D" | 1 | 2 | 3 | 4 | 5;

export interface Controls {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (o'ngga) .. 1 (chapga)
  clutch: number; // 0 — qo'yib yuborilgan, 1 — to'liq bosilgan (MT)
}

export interface VehicleState extends Frame {
  /** Bo'ylama tezlik (m/s): + oldinga, − orqaga */
  v: number;
  /** G'ildiraklarning haqiqiy burilish burchagi (rad), + chapga */
  steer: number;
  rpm: number;
  engineOn: boolean;
  gear: Gear;
  /** AT ichki uzatma raqami (1..6) */
  atGear: number;
  transmission: Transmission;
  handbrake: boolean;
  /** Bosib o'tilgan masofa */
  odometer: number;
  /** Rul chambaragi burchagi (vizual), rad */
  wheelSpin: number;
  accel: number;
  /** Shu qadamda dvigatel o'chib qoldimi */
  stalledNow: boolean;
  pitch: number;
}

export function createVehicle(spawn: Frame, transmission: Transmission): VehicleState {
  return {
    ...spawn,
    v: 0,
    steer: 0,
    rpm: 0,
    engineOn: false,
    gear: transmission === "AT" ? "P" : "N",
    atGear: 1,
    transmission,
    handbrake: true,
    odometer: 0,
    wheelSpin: 0,
    accel: 0,
    stalledNow: false,
    pitch: 0,
  };
}

/** Dvigatelning tashqi tavsifi: aylanishlar soniga bog'liq moment (N·m) */
export function engineTorque(rpm: number): number {
  if (rpm < 600) return 60;
  if (rpm < 3800) return 95 + (rpm - 600) * (140 - 95) / 3200;
  if (rpm < 6200) return 140 - (rpm - 3800) * (40 / 2400);
  return 0;
}

function gearRatio(s: VehicleState): number {
  if (s.gear === "R") return -CAR.reverseRatio;
  if (s.gear === "P" || s.gear === "N") return 0;
  if (s.gear === "D") return [3.6, 2.2, 1.45, 1.05, 0.83, 0.68][s.atGear - 1];
  return CAR.gearsMT[(s.gear as number) - 1];
}

/**
 * Bir simulyatsiya qadami.
 * @param grade — harakat yo'nalishidagi qiyalik (sin α, + ko'tarilish)
 * @param surfaceMu — yo'l qoplamasi ilashish koeffitsienti (quruq asfalt ≈ 1)
 */
export function stepVehicle(s: VehicleState, c: Controls, dt: number, grade = 0, surfaceMu = 1): VehicleState {
  const n: VehicleState = { ...s, stalledNow: false };
  // Rul: haqiqiy g'ildirak burchagi cheklangan tezlikda maqsadga intiladi; tezlik oshgani sari burish kamayadi
  const speedFactor = 1 / (1 + Math.abs(s.v) / 18);
  const target = c.steer * CAR.maxSteer * (0.35 + 0.65 * speedFactor);
  const dSteer = Math.max(-CAR.steerRate * dt, Math.min(CAR.steerRate * dt, target - s.steer));
  n.steer = s.steer + dSteer;

  const ratio = gearRatio(s);
  const overall = ratio * CAR.finalDrive;
  const wheelRpm = (s.v / CAR.wheelRadius) * (60 / (2 * Math.PI));

  // --- Dvigatel va transmissiya ---
  let driveForce = 0;
  if (s.engineOn) {
    if (s.transmission === "AT") {
      if (s.gear === "D" || s.gear === "R") {
        // Gidrotransformator: harakatsiz holatda "sudralish" momenti, gaz bilan kuchayadi
        const coupled = Math.abs(wheelRpm * overall);
        n.rpm = Math.max(CAR.idleRpm + c.throttle * 2200 * (1 - Math.min(1, Math.abs(s.v) / 6)), coupled);
        n.rpm = Math.min(CAR.maxRpm, n.rpm);
        const creep = c.brake > 0.05 ? 0 : 1;
        const torque = engineTorque(n.rpm) * (0.12 * creep + 0.88 * c.throttle);
        driveForce = (torque * overall * 0.9) / CAR.wheelRadius;
        // Sudralish tezligini cheklash (~6 km/soat) — gazsiz
        if (c.throttle < 0.05 && Math.abs(s.v) > 1.7) driveForce *= 0.15;
        // Avtomatik uzatma almashinuvi
        if (s.gear === "D") {
          const kmh = Math.abs(s.v) * 3.6;
          if (s.atGear < 6 && kmh > CAR.atShiftUp[s.atGear - 1] + c.throttle * 15) n.atGear = s.atGear + 1;
          else if (s.atGear > 1 && kmh < CAR.atShiftUp[s.atGear - 2] - 8) n.atGear = s.atGear - 1;
        }
      } else {
        n.rpm = CAR.idleRpm + c.throttle * 4500;
        n.atGear = 1;
      }
    } else {
      // Mexanik: ilashish muftasi (clutch) orqali
      const engaged = 1 - c.clutch;
      if (ratio === 0 || engaged < 0.05) {
        n.rpm = Math.min(CAR.maxRpm, CAR.idleRpm + c.throttle * 5200);
      } else {
        const coupledRpm = Math.abs(wheelRpm * overall);
        const freeRpm = CAR.idleRpm + c.throttle * 3500;
        // Muftaning sirpanishi: to'liq ulanganda dvigatel g'ildirak bilan birga aylanadi
        n.rpm = freeRpm * (1 - engaged) + Math.max(coupledRpm, engaged > 0.95 ? 0 : CAR.idleRpm * 0.6) * engaged;
        // Salt yurish rostlagichi: past aylanishlarda moment qo'shadi
        const idleAssist = n.rpm < CAR.idleRpm ? 25 * (1 - n.rpm / CAR.idleRpm) : 0;
        const torque = (engineTorque(Math.max(n.rpm, 600)) * c.throttle + idleAssist) * engaged;
        driveForce = (torque * overall * 0.9) / CAR.wheelRadius;
        if (engaged > 0.9 && coupledRpm < CAR.stallRpm && c.throttle < 0.35 && s.gear !== "N") {
          // Dvigatel o'chib qoldi
          n.engineOn = false;
          n.rpm = 0;
          n.stalledNow = true;
          driveForce = 0;
        }
      }
    }
  } else {
    n.rpm = Math.max(0, s.rpm - 4000 * dt);
  }

  // --- Qarshilik kuchlari ---
  const m = CAR.mass;
  const gradeForce = -m * CAR.g * grade;
  const rolling = CAR.rollingCoef * m * CAR.g;
  const aero = 0.5 * 1.2 * CAR.dragArea * s.v * s.v;
  const brakeCap = c.brake * CAR.brakeDecel * m * surfaceMu + (s.handbrake ? CAR.handbrakeDecel * m * surfaceMu : 0);

  let v = s.v;
  if (s.gear === "P") {
    // To'xtash holati: g'ildiraklar qulflangan
    v = 0;
  } else {
    const active = driveForce + gradeForce;
    if (Math.abs(v) < 0.05) {
      // Statik holat: tormoz va dumalash qarshiligi harakatni ushlab tura oladimi
      if (Math.abs(active) <= brakeCap + rolling) v = 0;
      else v += ((active - Math.sign(active) * (brakeCap + rolling)) / m) * dt;
    } else {
      const dir = Math.sign(v);
      const resist = dir * (rolling + aero + brakeCap);
      const nv = v + ((active - resist) / m) * dt;
      // Tormoz tezlikni nolga yetkazgan bo'lsa — teskari tomonga o'tib ketmaydi
      v = Math.sign(nv) !== dir && brakeCap + rolling > Math.abs(active) ? 0 : nv;
    }
  }
  n.accel = (v - s.v) / Math.max(dt, 1e-6);
  n.v = Math.max(-5, Math.min(45, v));

  // --- Kinematika (velosiped modeli, orqa o'q nuqtasi) ---
  const yawRate = (n.v / CAR.wheelbase) * Math.tan(n.steer);
  const h0 = s.h;
  const h1 = wrapAngle(h0 + yawRate * dt);
  // Markaz nuqtasini harakatlantirish
  const hm = h0 + (yawRate * dt) / 2;
  const F = fwd(hm);
  n.x = s.x + F.x * n.v * dt;
  n.z = s.z + F.z * n.v * dt;
  n.h = h1;
  n.odometer = s.odometer + Math.abs(n.v * dt);
  n.wheelSpin = (s.wheelSpin + (n.v * dt) / CAR.wheelRadius) % (Math.PI * 2);
  return n;
}

/** AT selektori: P va R ga faqat to'xtaganda o'tish mumkin */
export function shiftAT(s: VehicleState, target: "P" | "R" | "N" | "D", braking: boolean): { state: VehicleState; ok: boolean; reason?: string } {
  if ((target === "P" || target === "R" || s.gear === "R" || s.gear === "P") && Math.abs(s.v) > 0.5)
    return { state: s, ok: false, reason: "Avval to'liq to'xtang" };
  if (s.gear === "P" && target !== "P" && !braking) return { state: s, ok: false, reason: "P dan chiqish uchun tormoz pedalini bosing" };
  return { state: { ...s, gear: target, atGear: 1 }, ok: true };
}

/** MT: uzatmani faqat mufta bosilganda almashtirish mumkin */
export function shiftMT(s: VehicleState, target: Gear, clutch: number): { state: VehicleState; ok: boolean; reason?: string } {
  if (clutch < 0.8) return { state: s, ok: false, reason: "Uzatmani almashtirish uchun muftani bosing (Shift)" };
  if (target === "R" && s.v > 0.5) return { state: s, ok: false, reason: "Orqaga uzatma faqat to'xtaganda" };
  return { state: { ...s, gear: target }, ok: true };
}

export function speedKmh(s: VehicleState) {
  return Math.abs(s.v) * 3.6;
}

export function gearLabel(s: VehicleState): string {
  if (s.transmission === "AT") return s.gear === "D" ? `D${s.atGear}` : String(s.gear);
  return String(s.gear);
}
