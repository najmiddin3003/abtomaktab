import { CarHealth, type HealthCause } from "@/features/simulator/car-health";
import { createInput, updateInput, type InputState } from "@/features/simulator/input";
import { createVehicle, speedKmh, stepVehicle, type VehicleState } from "@/features/simulator/vehicle";
import { getVehicleSpec, type VehicleSpec } from "@/features/simulator/vehicles";
import { kmhAt, recommendedGear, rpmAt, RPM_BAND, SHIFT_GEARS, type LeverGear, type ShiftGear } from "@/features/simulator/gearbox";

/**
 * Mexanik uzatmalar qutisi trenajori (yo'lsiz, to'g'ri chiziqda): dastak (H-sxema), mufta, gaz va tormoz.
 * Fizika — 3D simulyator bilan bir xil (vehicle.ts), xatolar va zarar — car-health.ts.
 *
 * Mashqlar:
 * - pattern: dastak sxemasini yodlash — chaqirilgan uzatmani mufta bosilgan holda topish (dvigatel o'chiq);
 * - up:      joyidan qo'zg'alib 1→2→3→4→5 ketma-ket (aylanish ~2500 da almashtirish);
 * - down:    70 km/soatdan 5→4→3→2→1 tormoz bilan pastga va to'liq to'xtash;
 * - free:    erkin mashq (maslahatlar tezlik va aylanishga qarab).
 */
export type DrillId = "pattern" | "up" | "down" | "free";

export const DRILLS: Record<DrillId, { title: string; text: string }> = {
  pattern: { title: "Dastak sxemasi", text: "Chaqirilgan uzatmani toping: mufta bosilgan holda dastakni H-sxema bo'yicha suring. Dvigatel o'chiq — faqat qo'l va oyoq harakatini yodlash." },
  up: { title: "Yuqoriga: 1 → 5", text: "Joyidan qo'zg'alib, ketma-ket 1→2→3→4→5. Har safar: gazni qo'yish, mufta, dastak, mufta silliq, gaz." },
  down: { title: "Pastga: 5 → 1", text: "70 km/soatdan tormoz bilan sekinlashib, 5→4→3→2→1 va to'liq to'xtash (mufta + N)." },
  free: { title: "Erkin mashq", text: "Istalgancha tezlashing, sekinlashing va uzatma almashtiring — maslahatlar aylanish va tezlikka qarab beriladi." },
};

export type MistakeCode = "GRIND" | "WRONG_GEAR" | "SKIP" | "REVERSE_MOVING" | HealthCause;

export interface DrillMistake {
  code: MistakeCode;
  text: string;
  t: number;
}

export interface DrillHint {
  title: string;
  text: string;
  /** Hozir bosilishi kerak bo'lgan boshqaruv organlari (ekranda yoritiladi) */
  focus: ("clutch" | "gas" | "brake" | "lever")[];
}

/** Dastakni neytraldan uzatmaga olib borish yo'li (so'z bilan) */
export const LEVER_PATH: Record<ShiftGear, string> = {
  1: "chapga, so'ng yuqoriga",
  2: "chapga, so'ng pastga",
  3: "to'g'ri yuqoriga",
  4: "to'g'ri pastga",
  5: "o'ngga, so'ng yuqoriga",
  R: "o'ngga, so'ng pastga (faqat to'liq to'xtaganda)",
};

const MISTAKE_TEXT: Partial<Record<MistakeCode, string>> = {
  STALL: "Dvigatel o'chib qoldi — mufta erta qo'yildi yoki gaz kam berildi.",
  OVER_REV: "Aylanish qizil zonaga yetdi — vaqtida yuqori uzatmaga o'ting.",
  BAD_DOWNSHIFT: "Tezlikka mos bo'lmagan past uzatma — dvigatel haddan tashqari aylandi.",
  LUGGING: "Past aylanishda katta gaz — dvigatel bo'g'ildi, pastroq uzatmaga o'ting.",
  CLUTCH_SLIP: "Mufta uzoq yarim bosilgan holda — muftani tezroq va silliq qo'ying.",
  CLUTCH_HELD: "To'xtab turganda mufta uzoq bosildi — uzoq kutishda N ga o'ting.",
  REVVING_IDLE: "Joyida gaz oxirigacha bosildi.",
  HANDBRAKE_DRIVE: "Qo'l tormozi ko'tarilgan holda yurildi.",
};

const FRAME = { x: 0, z: 0, h: 0 };
const DT = 1 / 120;

export class GearDrill {
  readonly drill: DrillId;
  readonly spec: VehicleSpec;
  car: VehicleState;
  readonly input: InputState = createInput();
  readonly health = new CarHealth();
  /** Mashq vaqti (ms) */
  t = 0;
  mistakes: DrillMistake[] = [];
  done = false;
  doneAt: number | null = null;
  /** "Xirillash" (mufta bosilmagan) — UI'da qisqa ko'rsatish uchun */
  grindAt = -1e9;
  /** pattern: chaqirilgan uzatmalar ketma-ketligi */
  readonly targets: ShiftGear[] = [];
  targetIdx = 0;
  /** up/down: navbatdagi kerakli uzatma */
  stage: number;
  /** Oxirgi ulangan uzatma (ketma-ketlikni tekshirish uchun) */
  lastGear = 0;
  private acc = 0;
  private lastMistake = new Map<MistakeCode, number>();

  constructor(drill: DrillId, vehicle?: string | null, seed = Date.now()) {
    this.drill = drill;
    this.spec = getVehicleSpec(vehicle);
    this.car = createVehicle(FRAME, "MT", this.spec);
    this.car.handbrake = false;
    this.stage = 1;
    if (drill === "pattern") {
      let r = seed % 2147483647 || 1;
      const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
      while (this.targets.length < 10) {
        const g = SHIFT_GEARS[Math.floor(rnd() * SHIFT_GEARS.length)];
        if (g !== this.targets[this.targets.length - 1]) this.targets.push(g);
      }
      return;
    }
    this.car.engineOn = true;
    this.car.rpm = this.spec.idleRpm;
    if (drill === "down") {
      this.car.gear = 5;
      this.car.v = 70 / 3.6;
      this.car.rpm = rpmAt(this.spec, 5, 70);
      this.stage = 4;
      this.lastGear = 5;
    }
  }

  get kmh() {
    return speedKmh(this.car);
  }
  get gear(): LeverGear {
    const g = this.car.gear;
    return g === "R" || typeof g === "number" ? (g as ShiftGear) : "N";
  }
  get target(): ShiftGear | null {
    return this.drill === "pattern" ? (this.targets[this.targetIdx] ?? null) : null;
  }

  private mistake(code: MistakeCode, text: string) {
    const last = this.lastMistake.get(code) ?? -1e9;
    if (this.t - last < 1500) return;
    this.lastMistake.set(code, this.t);
    this.mistakes.push({ code, text, t: this.t });
  }

  /** Dastak uzatmaga kiritildi (yoki neytralga chiqarildi). false — kirmadi (mufta bosilmagan va h.k.) */
  shift(g: LeverGear): boolean {
    if (g === "N") {
      this.car = { ...this.car, gear: "N" };
      return true;
    }
    if (this.done) return false;
    if (this.input.clutch < 0.8) {
      this.grindAt = this.t;
      this.mistake("GRIND", "Mufta bosilmagan — uzatma xirillab, kirmadi. Avval muftani to'liq bosing (Shift).");
      return false;
    }
    if (g === "R" && Math.abs(this.car.v) > 0.5) {
      this.grindAt = this.t;
      this.mistake("REVERSE_MOVING", "Orqaga yurish uzatmasi faqat to'liq to'xtaganda yoqiladi.");
      return false;
    }
    if (this.drill === "pattern") {
      const want = this.target;
      if (want !== null && g !== want) this.mistake("WRONG_GEAR", `Bu ${g === "R" ? "R" : `${g}-uzatma`}, kerak edi: ${want === "R" ? "R" : `${want}-uzatma`}.`);
      else if (want !== null) {
        this.targetIdx++;
        if (this.targetIdx >= this.targets.length) this.finish();
      }
    }
    if (this.drill === "up" && typeof g === "number" && g > this.lastGear + 1) this.mistake("SKIP", `${this.lastGear + 1}-uzatma o'tkazib yuborildi — ketma-ket almashtiring.`);
    if (this.drill === "down" && typeof g === "number") {
      if (g < this.lastGear - 1) this.mistake("SKIP", `${this.lastGear - 1}-uzatma o'tkazib yuborildi — ketma-ket pastga tushing.`);
      if (rpmAt(this.spec, g, this.kmh) > RPM_BAND.red) this.mistake("BAD_DOWNSHIFT", `${this.kmh.toFixed(0)} km/soatda ${g}-uzatmada aylanish ${Math.round(rpmAt(this.spec, g, this.kmh))} bo'ladi — avval sekinlashing.`);
    }
    this.car = { ...this.car, gear: g };
    if (typeof g === "number") {
      this.lastGear = g;
      if (this.drill === "up") this.stage = Math.min(5, g + 1);
      if (this.drill === "down") this.stage = g - 1;
    }
    return true;
  }

  private finish() {
    this.done = true;
    this.doneAt = this.t;
  }

  /** Kadr vaqti bo'yicha oldinga (fizika 120 Hz qadam bilan) */
  advance(frameDt: number) {
    if (this.done) return;
    this.acc += Math.min(frameDt, 0.1);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.step(DT);
    }
  }

  private step(dt: number) {
    this.t += dt * 1000;
    const i = this.input;
    updateInput(i, dt, this.car.v);
    if (this.drill === "pattern") return;
    this.car = stepVehicle(this.car, { throttle: i.throttle, brake: i.brake, steer: 0, clutch: i.clutch }, dt);
    // To'g'ri chiziqda: pozitsiya ahamiyatsiz, faqat tezlik
    this.car.x = 0;
    this.car.z = 0;
    this.health.step(dt, this.t, { car: this.car, throttle: i.throttle, brake: i.brake, clutch: i.clutch });
    for (const cause of this.health.drainCauses()) this.mistake(cause, MISTAKE_TEXT[cause] ?? cause);
    this.health.drainWarnings();
    this.progress();
  }

  private progress() {
    const g = this.car.gear;
    const kmh = this.kmh;
    const released = this.input.clutch < 0.1;
    if (this.drill === "up") {
      if (g === 5 && released && kmh >= 55) this.finish();
    } else if (this.drill === "down") {
      if (this.stage === 0 && Math.abs(this.car.v) < 0.05 && (g === "N" || this.input.clutch > 0.8) && this.car.engineOn) this.finish();
    }
  }

  /** Dvigatel o'chib qolsa — qayta yurgizish (mufta bosilgan yoki N da) */
  restartEngine(): boolean {
    if (this.drill === "pattern" || this.car.engineOn) return false;
    if (this.gear !== "N" && this.input.clutch < 0.8) return false;
    this.car = { ...this.car, engineOn: true, rpm: this.spec.idleRpm };
    return true;
  }

  /** Hozirgi vaziyatga qarab qadam-baqadam maslahat */
  hint(): DrillHint {
    const c = this.car;
    const g = this.gear;
    const kmh = this.kmh;
    const clutch = this.input.clutch;
    const spec = this.spec;
    if (this.done) return { title: "Mashq yakunlandi", text: this.mistakes.length ? `Xatolar: ${this.mistakes.length}. Qayta urinib ko'ring — xatolarsiz bajarishga harakat qiling.` : "Ajoyib — xatolarsiz bajarildi!", focus: [] };
    if (this.drill === "pattern") {
      const want = this.target!;
      if (clutch < 0.8) return { title: `Uzatma: ${want === "R" ? "R (orqaga)" : want}`, text: "Avval muftani to'liq bosing (Shift yoki «Mufta» tugmasi).", focus: ["clutch"] };
      if (g !== "N" && g !== want) return { title: `Uzatma: ${want === "R" ? "R (orqaga)" : want}`, text: "Dastakni neytralga qaytaring (o'rtaga).", focus: ["lever"] };
      return { title: `Uzatma: ${want === "R" ? "R (orqaga)" : want}`, text: `Dastakni neytraldan ${LEVER_PATH[want]} suring.`, focus: ["lever"] };
    }
    if (!c.engineOn) return { title: "Dvigatel o'chdi", text: "Muftani bosing va dvigatelni qayta yurgizing (I). Keyingi safar mufta bilan silliqroq, ozgina gaz bilan.", focus: ["clutch"] };
    if (c.rpm > 4600 && typeof c.gear === "number" && c.gear < 5) return { title: "Aylanish juda yuqori!", text: `Gazni qo'yib yuboring, muftani bosing va ${c.gear + 1}-uzatmaga o'ting.`, focus: ["clutch", "lever"] };
    if (this.drill === "down") {
      const next = this.stage;
      if (next === 0) {
        if (kmh > 0.5) return { title: "To'xtash", text: "Tormoz bilan to'xtang. Tezlik ~8 km/soatdan pasayganda muftani bosing — dvigatel o'chmasin.", focus: kmh < 8 ? ["clutch", "brake"] : ["brake"] };
        return { title: "To'xtadingiz", text: "Muftani bosib turing yoki N ga o'ting.", focus: ["clutch", "lever"] };
      }
      const okBelow = Math.floor(kmhAt(spec, next as ShiftGear, RPM_BAND.high));
      if (clutch > 0.8 && g !== "N") return { title: `${next}-uzatma`, text: `Dastak: ${g} → N → ${next} (${LEVER_PATH[next as ShiftGear]}).`, focus: ["lever"] };
      if (clutch > 0.8 && g === "N") return { title: `${next}-uzatma`, text: `Dastakni ${LEVER_PATH[next as ShiftGear]} suring.`, focus: ["lever"] };
      if (kmh > okBelow + 1) return { title: `Sekinlashing: ${next}-uzatmaga ${okBelow} km/soatdan past`, text: `Tormozni bosing (S). Hozir ${Math.round(kmh)} km/soat — ${next}-uzatmada aylanish ${Math.round(rpmAt(spec, next as ShiftGear, kmh))} bo'lardi.`, focus: ["brake"] };
      return { title: `Endi ${next}-uzatma`, text: "Muftani to'liq bosing, dastakni almashtiring, so'ng muftani silliq qo'ying.", focus: ["clutch", "lever"] };
    }
    // up / free
    if (g === "N") {
      if (kmh < 1) {
        if (clutch < 0.8) return { title: "1-uzatma", text: "Muftani to'liq bosing (Shift).", focus: ["clutch"] };
        return { title: "1-uzatma", text: `Dastakni ${LEVER_PATH[1]} suring.`, focus: ["lever"] };
      }
      const rec = recommendedGear(spec, kmh);
      return { title: `${rec}-uzatma`, text: `${Math.round(kmh)} km/soat uchun ${rec}-uzatma mos. Mufta bosilgan holda dastakni ${LEVER_PATH[rec]} suring.`, focus: ["clutch", "lever"] };
    }
    if (g === "R") return { title: "Orqaga yurish", text: "Gaz ozgina, muftani asta qo'ying. Oldinga yurish uchun to'xtab, 1-uzatmaga o'ting.", focus: ["clutch", "gas"] };
    if (kmh < 1 && clutch > 0.5) return { title: "Qo'zg'alish", text: "Gazni ozgina bosing (W, ~1500 ayl/daq) va muftani asta qo'yib yuboring — mashina siljiy boshlaganda bir zum ushlab, so'ng oxirigacha.", focus: ["gas", "clutch"] };
    if (clutch > 0.8) {
      const next = this.drill === "up" ? this.stage : recommendedGear(spec, kmh);
      if (next !== g) return { title: `${next}-uzatma`, text: `Dastak: ${g} → N → ${next} (${LEVER_PATH[next as ShiftGear]}).`, focus: ["lever"] };
      return { title: "Muftani qo'ying", text: "Muftani silliq qo'yib yuboring va gaz bering.", focus: ["clutch", "gas"] };
    }
    if (clutch > 0.1) return { title: "Muftani qo'ying", text: "Muftani oxirigacha silliq qo'yib yuboring.", focus: ["clutch"] };
    const gn = g as number;
    if (gn < 5 && c.rpm >= RPM_BAND.upshift && (this.drill === "up" || kmh > kmhAt(spec, (gn + 1) as ShiftGear, RPM_BAND.low)))
      return { title: `Hozir ${gn + 1}-uzatma`, text: `Gazni qo'yib yuboring, muftani bosing va dastakni ${gn} → N → ${gn + 1} suring.`, focus: ["gas", "clutch", "lever"] };
    if (gn > 1 && c.rpm < 1200) return { title: `Past aylanish — ${gn - 1}-uzatma`, text: "Dvigatel bo'g'ilmasin: muftani bosib, pastroq uzatmaga o'ting yoki gazni kamaytiring.", focus: ["clutch", "lever"] };
    if (this.drill === "up") {
      const next = Math.min(5, gn + 1) as ShiftGear;
      return { title: `Tezlashing: ${gn}-uzatma`, text: gn === 5 ? "55 km/soatgacha tezlashing — mashq tugaydi." : `Gaz bering (W). Aylanish ~${RPM_BAND.upshift} bo'lganda (~${Math.round(kmhAt(spec, gn as ShiftGear, RPM_BAND.upshift))} km/soat) — ${next}-uzatma.`, focus: ["gas"] };
    }
    return { title: `${gn}-uzatma, ${Math.round(c.rpm)} ayl/daq`, text: `${Math.round(kmh)} km/soat uchun tavsiya: ${recommendedGear(spec, kmh)}-uzatma.`, focus: [] };
  }
}
