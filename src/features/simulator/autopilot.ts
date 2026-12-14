import { dist, local, toLocal, wrapAngle, type Frame, type V2 } from "./math";
import type { SimCore } from "./sim-core";
import type { ModuleInstance } from "./track/builder";

/**
 * O'quv avtopiloti ("bot"): avtomobilni o'zi boshqaradi va har bir harakatini izohlaydi —
 * o'quvchi rul, pedallar (gaz, tormoz, mufta) va uzatmalardan qanday foydalanishni ko'rib o'rganadi.
 *
 * Bot faqat simulyatorning oddiy kiritmalaridan foydalanadi (xuddi sensorli boshqaruvdek):
 * rul, gaz, tormoz, mufta qiymatlari va tugmalar (kamar, dvigatel, uzatma, ishoralar, qo'l tormozi).
 * Shuning uchun u imtihon dvigateli talablarini haqiqiy haydovchi kabi bajaradi.
 *
 * Marshrut: har bir modul uchun yo'l chizig'i (kenglik markazi, burilish yoylari, slalom "ilon izi",
 * qayrilish maydonchasida U-burilish); parallel to'xtash — alohida ssenariy (orqaga yurib joyga kirish).
 */

interface PathPt extends V2 {
  /** Shu nuqtadagi tezlik chegarasi (m/s) */
  v: number;
  mod: number;
  /** Oldinda burilish bo'lsa — ishora yo'nalishi */
  turn?: "left" | "right";
}

const KMH = 1 / 3.6;
const CRUISE = 22 * KMH;
const DECEL = 1.6; // rejalashtirilgan sekinlashuv, m/s²

/** Bot nima qilayotgani (ekranda ko'rsatish uchun) */
export interface AutopilotView {
  task: string;
  detail: string;
}

type Step = Generator<number | void, void, void>;

export class Autopilot {
  readonly core: SimCore;
  task = "Tayyorlanmoqda";
  detail = "";
  done = false;
  private readonly path: PathPt[];
  private idx = 0;
  private gen: Step;
  private wait = 0;
  /** Doimiy boshqaruv rejimi (generator o'rnatadi) */
  private mode:
    | { kind: "hold" }
    | { kind: "drive" }
    | { kind: "follow"; pts: PathPt[]; reverse: boolean; v: number; i: number; stopAtEnd: boolean }
    /** Doimiy egrilik bilan harakat (k = 1/R, + — chapga): manyovrlar uchun */
    | { kind: "arc"; k: number; reverse: boolean; v: number } = { kind: "hold" };
  private mt = { shiftT: 0, target: 1 as number, sinceShift: 10, stoppedFor: 0 };
  private restartT = 0;
  private started = false;
  private stopReason = "";
  private hillDone = new Set<number>();
  private parallelDone = new Set<number>();
  private startSignalOffAt: number | null = null;

  constructor(core: SimCore) {
    this.core = core;
    this.path = buildPath(core);
    this.idx = this.nearestIndex(0, this.path.length);
    this.gen = this.main();
  }

  /** Bot to'xtatilganda: boshqaruv o'quvchiga qaytariladi */
  release() {
    const i = this.core.input;
    i.touchSteer = null;
    i.touchThrottle = null;
    i.touchBrake = null;
    i.touchClutch = null;
  }

  /** Har bir fizika qadamidan oldin chaqiriladi */
  update(dt: number) {
    if (this.done) return;
    if (this.wait > 0) this.wait -= dt;
    else {
      const r = this.gen.next();
      if (r.done) this.done = true;
      else this.wait = typeof r.value === "number" ? r.value : 0;
    }
    this.control(dt);
  }

  view(): AutopilotView {
    return { task: this.task, detail: this.detail };
  }

  // ------------------------------------------------------------------ asosiy ssenariy
  private *main(): Step {
    const c = this.core;
    yield* this.startup();
    this.mode = { kind: "drive" };
    while (!c.engine.finished) {
      const m = c.engine.currentModule();
      if (m?.cfg.type === "PARALLEL" && !this.parallelDone.has(m.index)) {
        const L = toLocal(m.frame, c.car);
        if (L.a > -1 && L.a < m.cfg.bayAt) {
          yield* this.parallel(m);
          this.parallelDone.add(m.index);
          this.mode = { kind: "drive" };
          this.idx = this.nearestIndex(this.idx, Math.min(this.path.length, this.idx + 400));
        }
      }
      if (m?.cfg.type === "FINISH" && this.finishStopped(m)) {
        yield* this.finish();
        return;
      }
      yield;
    }
    this.task = "Marshrut yakunlandi";
    this.detail = "";
    this.mode = { kind: "hold" };
  }

  private *startup(): Step {
    const c = this.core;
    const i = c.input;
    const mt = c.car.transmission === "MT";
    this.mode = { kind: "hold" };
    if (c.door) {
      this.say("Eshikni yopish", "Harakatdan oldin eshik yopiq bo'lishi kerak (O)");
      c.action("door");
      yield 0.6;
    }
    if (!c.belt) {
      this.say("Xavfsizlik kamarini taqish", "Kamar harakat boshlanishidan oldin taqiladi (B)");
      c.action("belt");
      yield 0.8;
    }
    if (!c.car.engineOn) {
      if (mt) {
        this.say("Dvigatelni yurgizish", "Mufta to'liq bosiladi (Shift), so'ng kalit buraladi (I)");
        i.touchClutch = 1;
      } else {
        this.say("Dvigatelni yurgizish", "Tormoz pedali bosib turiladi (S), so'ng kalit buraladi (I)");
      }
      i.touchBrake = 1;
      yield 0.7;
      c.action("ignition");
      for (let k = 0; k < 40 && !c.car.engineOn; k++) yield 0.1;
      yield 0.5;
    }
    i.touchBrake = 1;
    if (mt) {
      this.say("1-uzatmani yoqish", "Mufta bosilgan holda 1-uzatma yoqiladi");
      i.touchClutch = 1;
      yield 0.5;
      c.action("gear1");
    } else if (c.car.gear !== "D") {
      this.say("D (oldinga) holatiga o'tish", "Tormoz bosilgan holda selektor D ga o'tkaziladi (F)");
      yield 0.5;
      c.action("gearD");
    }
    yield 0.6;
    if (c.signal !== "left") {
      this.say("Chapga burilish ishorasi", "Yo'l chetidan chiqishdan oldin chap ishora yoqiladi (Q)");
      c.action("signalLeft");
      yield 0.8;
    }
    if (c.car.handbrake) {
      this.say("Qo'l tormozini tushirish", "Oyoq tormozi bosilgan holda qo'l tormozi tushiriladi (Space)");
      c.action("handbrake");
      yield 0.6;
    }
    this.startSignalOffAt = c.car.odometer + 9;
    this.started = true;
    i.touchBrake = 0;
  }

  private finishStopped(m: ModuleInstance) {
    const c = this.core;
    if (m.cfg.type !== "FINISH") return false;
    const L = toLocal(m.frame, c.car);
    return Math.abs(c.car.v) < 0.05 && L.a > m.cfg.length - 7.5;
  }

  private *finish(): Step {
    const c = this.core;
    this.mode = { kind: "hold" };
    this.say("Finish: to'xtash", "Maydonchada to'liq to'xtab, qo'l tormozi ko'tariladi");
    yield 0.6;
    if (!c.car.handbrake) c.action("handbrake");
    yield 0.4;
    if (c.car.transmission === "MT") {
      c.input.touchClutch = 1;
      yield 0.3;
      c.action("gearN");
      yield 0.3;
      c.input.touchClutch = 0;
    } else c.action("gearP");
    for (let k = 0; k < 30 && !c.engine.finished; k++) yield 0.1;
    this.say("Marshrut yakunlandi", "");
  }

  // ------------------------------------------------------------------ parallel to'xtash
  private *parallel(m: ModuleInstance): Step {
    if (m.cfg.type !== "PARALLEL") return;
    const c = this.core;
    const cfg = m.cfg;
    const w = m.width;
    const half = c.car.spec.length / 2;
    // Burilish radiusi: rul deyarli oxirigacha (~95%) (har bir avtomobil bazasiga qarab)
    const R = Math.max(3.8, c.car.spec.wheelbase / Math.tan(c.car.spec.maxSteer * 0.95));
    // Joyda: orqadagi avtomobilga yaqinroq (oldinda chiqish uchun joy qoladi)
    const ac = cfg.bayAt + half + 0.4;
    const lc = -w / 2 - cfg.bayWidth / 2;
    // Yo'lakda: oldingi avtomobildan ~1,5 m oraliq
    const ls = -w / 2 + 2.0;
    const th = Math.acos(1 - (ls - lc) / (2 * R));
    const as = ac + 2 * R * Math.sin(th);
    const V = (a: number, l: number, v: number): PathPt => ({ ...local(m.frame, a, l), v, mod: m.index });

    // 1) Joy yonidan o'tib, undan oldinroqda to'xtash (o'ngroqqa siljib)
    this.say("Parallel to'xtash: joyni tanlash", "O'ng ishora yoqiladi, joydan o'tib, oldingi avtomobil yonida to'xtaladi");
    this.setSignal("right", true);
    const L0 = toLocal(m.frame, c.car);
    const approach: PathPt[] = [];
    for (let a = Math.max(0, L0.a); a <= as + 6; a += 0.25) {
      const t = smooth((a - (cfg.bayAt - 7)) / 8);
      approach.push(V(a, ls * t, 9 * KMH));
    }
    this.mode = { kind: "follow", pts: approach, reverse: false, v: 9 * KMH, i: 0, stopAtEnd: false };
    while (toLocal(m.frame, c.car).a < as - 0.05) {
      const rem = as - toLocal(m.frame, c.car).a;
      if (this.mode.kind === "follow") this.mode.v = Math.max(0.6, Math.min(9 * KMH, Math.sqrt(2 * DECEL * Math.max(0, rem - 0.15))));
      yield;
    }
    yield* this.stopHere("To'xtash");

    // 2) Orqaga yurish uzatmasi
    yield* this.selectGear("R");

    // 3) Orqaga: avval rul o'ngga (orqa qism joyga kiradi), so'ng chapga (avtomobil tekislanadi).
    //    Burchak bo'yicha boshqaruv: ikkinchi yoyga o'tish nuqtasi joriy holatdan hisoblanadi.
    this.say("Orqaga yurib joyga kirish", "Rul o'ngga — orqa qism joyga kiradi");
    const psi = () => wrapAngle(c.car.h - m.frame.h);
    yield* this.turnWheel(-1 / R, "Joyida rul o'ngga to'liq buriladi");
    this.mode = { kind: "arc", k: -1 / R, reverse: true, v: 2.6 * KMH };
    for (let t = 0; t < 40; t += 1 / 120) {
      const L = toLocal(m.frame, c.car);
      if (psi() > 0.05 && L.l - R * (1 - Math.cos(psi())) <= lc + 0.03) break;
      yield;
    }
    yield* this.stopHere("To'xtash");
    this.say("Orqaga yurib joyga kirish", "Rul chapga — avtomobil joyga parallel tekislanadi");
    yield* this.turnWheel(1 / R, "Joyida rul chapga to'liq buriladi");
    this.mode = { kind: "arc", k: 1 / R, reverse: true, v: 2.2 * KMH };
    for (let t = 0; t < 40 && psi() > 0.012; t += 1 / 120) yield;
    yield* this.stopHere("Joyda to'xtash");
    this.setSignal(null);
    this.say("Avtomobil joyda", "To'liq to'xtab, joyga parallel turganini ko'rsatish");
    yield 1.6;

    // 4) Chiqish uchun orqaga biroz joy olish (orqadagi avtomobilgacha ~0,6 m qoladi)
    const backTo = cfg.bayAt - 0.5 + half + 0.6;
    if (toLocal(m.frame, c.car).a > backTo + 0.1) {
      this.say("Chiqishga tayyorlanish", "Orqadagi avtomobilgacha biroz orqaga yuriladi — oldinda joy ochiladi");
      this.mode = { kind: "arc", k: 0, reverse: true, v: 2 * KMH };
      for (let t = 0; t < 20 && toLocal(m.frame, c.car).a > backTo; t += 1 / 120) {
        const rem = toLocal(m.frame, c.car).a - backTo;
        if (this.mode.kind === "arc") this.mode.v = Math.max(0.25, Math.min(2 * KMH, Math.sqrt(2 * 1.2 * Math.max(0, rem - 0.05))));
        yield;
      }
      yield* this.stopHere("To'xtash");
    }

    // 5) Joydan chiqish: chap ishora, rul chapga, so'ng o'ngga — yo'lga tekislanish
    yield* this.selectGear("D");
    this.setSignal("left", true);
    this.say("Joydan chiqish", "Chap ishora, rul chapga — yo'l bo'lagiga chiqish");
    const R2 = R;
    yield* this.turnWheel(1 / R2, "Joyida rul chapga to'liq buriladi");
    this.mode = { kind: "arc", k: 1 / R2, reverse: false, v: 4 * KMH };
    for (let t = 0; t < 40; t += 1 / 120) {
      const L = toLocal(m.frame, c.car);
      if (psi() > 0.05 && L.l + R2 * (1 - Math.cos(psi())) >= -0.1) break;
      yield;
    }
    this.say("Joydan chiqish", "Rul o'ngga — avtomobil yo'l bo'ylab tekislanadi");
    this.mode = { kind: "arc", k: -1 / R2, reverse: false, v: 5 * KMH };
    for (let t = 0; t < 40 && psi() > 0.03; t += 1 / 120) yield;
    this.setSignal(null);
  }

  /** To'xtab turgan holda rulni kerakli burchakka burish */
  private *turnWheel(k: number, text: string): Step {
    const c = this.core;
    const car = c.car;
    this.mode = { kind: "hold" };
    this.detail = text;
    c.input.touchSteer = Math.max(-1, Math.min(1, Math.atan(car.spec.wheelbase * k) / (car.spec.maxSteer * 0.98)));
    yield 0.9;
  }

  /** To'liq to'xtash (tormoz, mexanikada mufta) */
  private *stopHere(text: string): Step {
    const c = this.core;
    this.detail = text;
    this.mode = { kind: "hold" };
    for (let k = 0; k < 60 && Math.abs(c.car.v) > 0.02; k++) yield 0.05;
    yield 0.3;
  }

  /** To'xtagan holda uzatmani almashtirish (D/R yoki mexanikada 1/R) */
  private *selectGear(g: "D" | "R"): Step {
    const c = this.core;
    const mt = c.car.transmission === "MT";
    this.mode = { kind: "hold" };
    if (mt) {
      c.input.touchClutch = 1;
      yield 0.4;
      c.action(g === "R" ? "gearR" : "gear1");
      this.detail = g === "R" ? "Mufta bosilgan holda orqaga yurish (R) uzatmasi" : "Mufta bosilgan holda 1-uzatma";
    } else {
      c.input.touchBrake = 1;
      yield 0.3;
      c.action(g === "R" ? "gearR" : "gearD");
      this.detail = g === "R" ? "Tormoz bosilgan holda R (orqaga) holati" : "Tormoz bosilgan holda D holati";
    }
    yield 0.5;
  }

  // ------------------------------------------------------------------ uzluksiz boshqaruv
  private control(dt: number) {
    const c = this.core;
    const car = c.car;
    const i = c.input;
    const mode = this.mode;
    // Dvigatel o'chib qolsa — qayta yurgizish (mufta/tormoz bosilgan holda)
    if (this.started && !car.engineOn && !c.engine.finished) {
      i.touchThrottle = 0;
      i.touchBrake = 1;
      if (car.transmission === "MT") i.touchClutch = 1;
      this.restartT -= dt;
      if (this.restartT <= 0) {
        this.restartT = 1.5;
        this.task = "Dvigatelni qayta yurgizish";
        this.detail = car.transmission === "MT" ? "Mufta va tormoz bosilgan holda kalit buraladi (I)" : "Tormoz bosilgan holda kalit buraladi (I)";
        if (car.transmission === "AT" && car.gear !== "P" && car.gear !== "N") c.action("gearN");
        c.action("ignition");
      }
      return;
    }
    if (mode.kind === "hold") {
      i.touchSteer = this.steerNow();
      i.touchThrottle = 0;
      if (!car.handbrake || Math.abs(car.v) > 0.02) i.touchBrake = Math.max(i.touchBrake ?? 0, 0.8);
      if (car.transmission === "MT" && i.touchClutch !== null && car.engineOn && typeof car.gear === "number") i.touchClutch = 1;
      return;
    }
    let vT: number;
    let reverse = false;
    let steer: number;
    if (mode.kind === "arc") {
      reverse = mode.reverse;
      const car2 = c.car;
      const sf = 1 / (1 + Math.abs(car2.v) / 18);
      steer = Math.max(-1, Math.min(1, Math.atan(car2.spec.wheelbase * mode.k) / (car2.spec.maxSteer * (0.35 + 0.65 * sf))));
      vT = mode.v;
    } else if (mode.kind === "follow") {
      reverse = mode.reverse;
      const r = this.pursuit(mode.pts, mode.i, reverse);
      mode.i = r.idx;
      steer = r.steer;
      vT = mode.v;
    } else {
      const r = this.pursuit(this.path, this.idx, false);
      this.idx = r.idx;
      steer = r.steer;
      vT = this.speedPlan();
    }
    i.touchSteer = steer;
    // Start ishorasini o'chirish
    if (this.startSignalOffAt !== null && car.odometer > this.startSignalOffAt) {
      if (c.signal === "left") this.setSignal(null);
      this.startSignalOffAt = null;
    }
    this.pedals(dt, vT, reverse);
  }

  /** Joriy rul holati (to'xtab turganda rulni o'zgartirmaslik) */
  private steerNow() {
    return this.core.input.touchSteer ?? 0;
  }

  /** Pure pursuit: yo'l chizig'idagi oldindagi nuqtaga rul burchagi */
  private pursuit(pts: PathPt[], from: number, reverse: boolean): { steer: number; idx: number } {
    const c = this.core;
    const car = c.car;
    let idx = from;
    for (let k = idx; k < Math.min(pts.length, idx + 60); k++) if (dist(pts[k], car) < dist(pts[idx], car)) idx = k;
    const speed = Math.abs(car.v);
    const Ld = reverse ? 2.2 : Math.max(2.6, Math.min(7, 1.9 + speed * 0.5));
    let j = idx;
    while (j < pts.length - 1 && dist(pts[j], car) < Ld) j++;
    const tgt = toLocal(car, pts[j]);
    const d2 = Math.max(0.5, tgt.a * tgt.a + tgt.l * tgt.l);
    const curvature = (2 * tgt.l) / d2;
    const want = Math.atan(car.spec.wheelbase * curvature);
    const speedFactor = 1 / (1 + speed / 18);
    const max = car.spec.maxSteer * (0.35 + 0.65 * speedFactor);
    if (pts === this.path) {
      const p = pts[Math.min(pts.length - 1, idx + 40)];
      if (p.turn && c.signal !== p.turn && c.signal !== "hazard") {
        this.setSignal(p.turn);
      }
    }
    return { steer: Math.max(-1, Math.min(1, want / max)), idx };
  }

  /** Marshrut bo'ylab maqsadli tezlik: yo'l chegaralari + mashq talablari (to'xtash nuqtalari) */
  private speedPlan(): number {
    const c = this.core;
    const car = c.car;
    const path = this.path;
    let v = path[this.idx]?.v ?? CRUISE;
    let s = 0;
    for (let k = this.idx + 1; k < Math.min(path.length, this.idx + 200); k++) {
      s += dist(path[k], path[k - 1]);
      v = Math.min(v, Math.sqrt(path[k].v ** 2 + 2 * DECEL * s));
    }
    this.stopReason = "";
    const stop = this.stopPoint();
    if (stop) {
      this.stopReason = stop.why;
      v = Math.min(v, Math.sqrt(2 * DECEL * Math.max(0, stop.d - 0.25)));
      if (stop.d < 0.35) v = 0;
    }
    const m = c.engine.currentModule();
    const L = m ? toLocal(m.frame, car) : { a: 0, l: 0 };
    let task = "Yo'l bo'ylab harakat";
    let detail = `Tezlik ~${Math.round(v * 3.6)} km/soat, yo'l markazida`;
    if (m?.cfg.type === "ACCEL" && !this.stopReason) {
      const front = L.a + car.spec.length / 2;
      if (front < m.cfg.markerAt) {
        v = Math.max(v, (m.cfg.targetKmh + 4) * KMH);
        task = "Tezlanish";
        detail = `Belgigacha ${m.cfg.targetKmh} km/soatdan oshirish`;
      } else {
        v = Math.min(v, 20 * KMH);
        task = "Tezlikni pasaytirish";
        detail = "Belgidan keyin xavfsiz sekinlashish";
      }
    }
    if (m?.cfg.type === "EMERGENCY" && !this.stopReason) {
      v = Math.max(v, (m.cfg.minKmh + 7) * KMH);
      task = "Favqulodda to'xtashga tayyor";
      detail = `${m.cfg.minKmh} km/soatdan yuqori tezlikda «STOP» kutiladi`;
    }
    if (m?.cfg.type === "SLALOM") {
      task = "Ilon izi (slalom)";
      detail = "Konuslarni navbatma-navbat chap va o'ngdan aylanib o'tish";
    }
    if (m?.cfg.type === "BOX") {
      task = "Qayrilib olish";
      detail = "Rul oxirigacha burilib, maydoncha ichida U-burilish";
    }
    if (m?.cfg.type === "TURN90" || m?.cfg.type === "TURN") {
      task = "Burilish";
      detail = "Ishora yoqilgan, burilishdan oldin sekinlashish";
    }
    if (this.stopReason) {
      task = this.stopReason;
      detail = Math.abs(car.v) < 0.1 ? "To'liq to'xtab kutish" : "To'xtash chizig'igacha silliq tormozlash";
    }
    this.task = task;
    this.detail = detail;
    return v;
  }

  /** Oldindagi majburiy to'xtash nuqtasigacha masofa (avtomobil oldi bo'yicha) */
  private stopPoint(): { d: number; why: string } | null {
    const c = this.core;
    const car = c.car;
    const e = c.engine;
    const m = e.currentModule();
    if (!m) return null;
    const L = toLocal(m.frame, car);
    const half = car.spec.length / 2;
    const front = L.a + half;
    const w = e.world;
    switch (m.cfg.type) {
      case "CROSSWALK": {
        const stopLine = m.cfg.crosswalkAt - 2;
        const ped = w.pedestrians[m.index];
        if (ped && ped.phase !== "done" && front < stopLine + 0.2 && (ped.phase === "crossing" || front > stopLine - 24)) return { d: stopLine - 0.6 - front, why: "Piyodaga yo'l berish" };
        return null;
      }
      case "HILL": {
        if (this.hillDone.has(m.index)) return null;
        const zone = m.cfg.approach + m.cfg.stopZoneAt;
        const axle = L.a + car.spec.wheelbase / 2;
        if (axle > zone + 0.6) return null;
        return { d: zone - axle, why: "Estakadada to'xtash" };
      }
      case "TRAFFIC_LIGHT": {
        const light = w.lights[m.index];
        const sl = m.cfg.stopLineAt - 0.6;
        if (front > m.cfg.stopLineAt) return null;
        if (light === "green" || light === undefined) return null;
        const d = sl - front;
        if (light === "yellow" && d < (car.v * car.v) / (2 * 4)) return null;
        return { d, why: light === "yellow" ? "Sariq: to'xtash" : "Qizil chiroq: to'xtash" };
      }
      case "RAILWAY": {
        const rw = w.railway[m.index];
        const sl = m.cfg.railAt - 9 - 0.6;
        if (!rw || front > m.cfg.railAt - 9) return null;
        if (rw.flashing || rw.barrier > 0 || rw.trainPos !== null) return { d: sl - front, why: "Temir yo'l: poyezdni kutish" };
        return null;
      }
      case "EMERGENCY": {
        if (w.emergency.shown) return { d: 0, why: "STOP! Favqulodda tormoz" };
        return null;
      }
      case "FINISH": {
        const target = m.cfg.length - 5.5;
        return { d: target + half - front, why: "Finish maydonchasida to'xtash" };
      }
      default:
        return null;
    }
  }

  /** Gaz, tormoz va (mexanikada) mufta va uzatmalar */
  private pedals(dt: number, vT: number, reverse: boolean) {
    const c = this.core;
    const car = c.car;
    const i = c.input;
    const v = Math.abs(car.v);
    const err = vT - v;
    const emergency = this.stopReason.startsWith("STOP");
    let throttle = vT < 0.05 ? 0 : Math.max(0, Math.min(1, 0.12 + err * 0.5));
    if (err < -0.15) throttle = 0;
    let brake = emergency ? 1 : vT < 0.05 ? (v > 0.02 ? Math.min(1, 0.35 + v * 0.3) : 0.6) : err < -0.35 ? Math.min(1, -err * 0.35) : 0;
    // Teskari yo'nalishda harakat bo'lsa (masalan, qiyalikda) — tormoz
    if ((reverse && car.v > 0.15) || (!reverse && car.v < -0.15)) {
      throttle = 0;
      brake = 0.8;
    }
    // Estakada: to'xtagach belgi qo'yish
    const m = c.engine.currentModule();
    if (m?.cfg.type === "HILL" && !this.hillDone.has(m.index) && this.stopReason === "Estakadada to'xtash" && v < 0.01) {
      this.hillWait += dt;
      brake = 0.7;
      throttle = 0;
      // Mexanikada: qiyalikda qo'l tormozi bilan ushlab turiladi
      if (car.transmission === "MT" && !car.handbrake && this.hillWait > 0.4) {
        c.action("handbrake");
        this.detail = "Qo'l tormozi ko'tariladi — qiyalikda orqaga ketmaslik uchun";
      }
      if (this.hillWait > 1.8) {
        this.hillDone.add(m.index);
        this.hillWait = 0;
        this.hillLaunch = 2.2;
      }
    } else this.hillWait = 0;
    if (this.hillLaunch > 0) {
      // Qiyalikda qo'zg'alish: tormozdan oyoqni olib, darhol gaz — orqaga ketmaslik uchun
      this.hillLaunch -= dt;
      this.task = "Qiyalikda harakatni boshlash";
      brake = 0;
      throttle = Math.max(throttle, 0.55);
      if (car.transmission === "MT") {
        this.detail = "Gaz, mufta ushlash nuqtasigacha, so'ng qo'l tormozi tushiriladi";
        if (car.handbrake && (i.touchClutch ?? 1) < 0.66) c.action("handbrake");
      } else this.detail = "Tormozdan gazga tez o'tish — orqaga ketmaslik";
    }

    if (car.transmission === "MT") {
      this.manual(dt, vT, v, reverse, throttle, brake);
      return;
    }
    i.touchClutch = null;
    i.touchThrottle = throttle;
    i.touchBrake = brake;
  }

  private hillWait = 0;
  private hillLaunch = 0;

  /** Mexanik quti: mufta bilan qo'zg'alish, sekin yurishda muftani sirpantirish, uzatmalarni almashtirish */
  private manual(dt: number, vT: number, v: number, reverse: boolean, throttle: number, brake: number) {
    const c = this.core;
    const car = c.car;
    const spec = car.spec;
    const i = c.input;
    const kmh = v * 3.6;
    const gear = car.gear;
    const clutchNow = i.touchClutch ?? 1;
    // Mufta pedalini tabiiy tezlikda harakatlantirish
    const setClutch = (target: number, rate = 2.4) => {
      i.touchClutch = clutchNow < target ? Math.min(target, clutchNow + rate * 2 * dt) : Math.max(target, clutchNow - rate * dt);
    };
    i.touchBrake = brake;
    // Uzatma almashinuvi davom etmoqda
    if (this.mt.shiftT > 0) {
      this.mt.shiftT -= dt;
      i.touchThrottle = 0;
      i.touchClutch = 1;
      if (this.mt.shiftT <= 0.3 && gear !== this.mt.target) c.action(`gear${this.mt.target}` as "gear1");
      return;
    }
    // Shu uzatmada salt aylanishdagi tezlik (bundan sekinroq — mufta sirpanishi kerak, aks holda dvigatel o'chadi)
    const ratio = gear === "R" ? spec.reverseRatio : typeof gear === "number" ? spec.gearsMT[gear - 1] : 0;
    const idleV = ratio ? ((spec.idleRpm / (ratio * spec.finalDrive)) * 2 * Math.PI * spec.wheelRadius) / 60 : 0;

    // To'xtash: sekinlashganda mufta bosiladi
    if (vT < 0.05) {
      i.touchThrottle = 0;
      this.mt.stoppedFor = v < 0.05 ? this.mt.stoppedFor + dt : 0;
      const m = c.engine.currentModule();
      // Kutish (piyoda, svetofor, poyezd...): N ga o'tib, mufta qo'yib yuboriladi, oyoq tormozi bosib turiladi —
      // muftani uzoq bosib turish ajratish podshipnigini yeyadi. Estakada va manyovrlarda — uzatmada qoladi.
      const longWait = this.mode.kind === "drive" && m?.cfg.type !== "HILL" && m?.cfg.type !== "FINISH" && this.mt.stoppedFor > 1.2;
      if (longWait && v < 0.05) {
        if (gear !== "N") {
          i.touchClutch = 1;
          if (clutchNow > 0.95) c.action("gearN");
          this.detail = "Kutish: mufta bosilgan holda N (neytral) yoqiladi";
        } else {
          setClutch(0, 1.5);
          this.detail = "Kutish: N, mufta qo'yilgan, oyoq tormozi bosib turiladi";
        }
        return;
      }
      if (v < idleV * 1.25 || !ratio) i.touchClutch = Math.max(clutchNow, Math.min(1, clutchNow + dt * 6));
      else setClutch(0);
      if (v < 0.05 && !reverse && typeof gear === "number" && gear > 1) {
        i.touchClutch = 1;
        if (clutchNow > 0.95) c.action("gear1");
      }
      return;
    }
    this.mt.stoppedFor = 0;
    // Kerakli uzatma (to'xtab turganda yoki juda sekinda almashtiriladi)
    if (reverse ? gear !== "R" : gear === "R" || typeof gear !== "number" || (gear > 1 && v < 0.6)) {
      i.touchThrottle = 0;
      i.touchClutch = 1;
      if (clutchNow > 0.95 && v < 0.3) c.action(reverse ? "gearR" : "gear1");
      return;
    }
    // Sekin yurish va qo'zg'alish: mufta yarim bosilgan holda tezlik muftа bilan boshqariladi
    // Qo'zg'alish (keyin odatdagi tezlikda yuriladi): mufta tez ushlash nuqtasigacha, so'ng silliq qo'yiladi
    if (vT >= idleV * 1.05 && v < idleV * 1.02 && clutchNow > 0.02) {
      const climb = Math.max(0, Math.min(0.3, c.pitch * (car.v >= 0 ? 4 : -4)));
      const bite = 0.6;
      // Aylanish tushib ketsa — mufta biroz bosiladi (dvigatel bo'g'ilmasin)
      const low = 950 + climb * 1500;
      const rate = clutchNow > bite + 0.04 ? 3 : car.rpm < low ? -0.4 : car.rpm < low + 150 ? 0.2 : 0.85;
      i.touchClutch = Math.max(0, Math.min(1, clutchNow - rate * dt));
      i.touchThrottle = Math.min(0.85, 0.34 + climb * 1.4 + (this.hillLaunch > 0 ? 0.15 : 0));
      this.detail = "Qo'zg'alish: mufta ushlash nuqtasigacha, ozgina gaz, so'ng mufta silliq qo'yiladi";
      return;
    }
    if (vT < idleV * 1.05 || v < idleV * 1.02) {
      // Sekin harakat faqat 1-uzatmada (yoki R)
      if (typeof gear === "number" && gear > 1) {
        this.mt.target = 1;
        this.mt.shiftT = 0.6;
        this.mt.sinceShift = 0;
        this.detail = "Mufta bosiladi → 1-uzatma (sekin harakat uchun)";
        return;
      }
      const err = vT - v;
      const bite = 0.62;
      const want = vT >= idleV * 1.05 && v > idleV * 0.6 ? 0 : Math.max(0.3, Math.min(1, bite - err * 0.55));
      setClutch(want, 1.6);
      // Mufta sirpanayotganda gaz kam (dvigatel "baqirmasin"); qiyalikda ko'proq
      const climb = Math.max(0, Math.min(0.3, c.pitch * (car.v >= 0 ? 4 : -4)));
      const cap = this.hillLaunch > 0 ? 0.55 : 0.32 + climb;
      i.touchThrottle = Math.min(cap, Math.max(Math.min(throttle, cap), 0.14 + climb + Math.max(0, err) * 0.2));
      if (err < -0.25) {
        i.touchThrottle = 0;
        i.touchClutch = Math.max(clutchNow, 0.9);
      }
      this.detail = (i.touchClutch ?? 0) > 0.1 && (i.touchClutch ?? 0) < 0.9 ? "Mufta yarim bosilgan — sekin harakat, ozgina gaz" : this.detail;
      return;
    }
    setClutch(0, 2.2);
    // Past aylanishda (1200 dan kam) gaz cheklanadi — dvigatel bo'g'ilmasin
    const lowRpmCap = car.rpm < 1250 ? 0.5 : 1;
    i.touchThrottle = clutchNow > 0.3 ? Math.min(0.35, Math.max(throttle, 0.25)) : Math.min(throttle, lowRpmCap);
    if (reverse || gear === "R") return;
    // Uzatma tanlash aylanishlar bo'yicha: ~1300–2700 ayl/daq oralig'ida
    const g = typeof gear === "number" ? gear : 1;
    let target = g;
    // Almashtirishdan keyin mufta to'liq qo'yilguncha va ~1,5 s davomida qayta almashtirilmaydi
    this.mt.sinceShift += dt;
    if (clutchNow > 0.05 || this.mt.sinceShift < 1.5) return;
    const rpmIn = (n: number) => (car.rpm * spec.gearsMT[n - 1]) / spec.gearsMT[g - 1];
    if (g < 5 && car.rpm > 2600 && vT > v - 0.3 && kmh > 10 && rpmIn(g + 1) > 1500) target = g + 1;
    else if (g > 1 && (car.rpm < 1150 || (car.rpm < 1350 && throttle > 0.45)) && rpmIn(g - 1) < 3600) target = g - 1;
    if (target !== g) {
      this.mt.target = target;
      this.mt.shiftT = 0.6;
      this.mt.sinceShift = 0;
      this.detail = `Mufta bosiladi → ${target}-uzatma → mufta qo'yib yuboriladi`;
    }
  }

  /** Ishora; `fresh` — allaqachon yoqilgan bo'lsa ham qayta yoqish (oldingi burilishdan qolgan ishora avtomatik o'chmasin) */
  private setSignal(s: "left" | "right" | null, fresh = false) {
    const c = this.core;
    if (c.signal === s) {
      if (!fresh || s === null) return;
      c.action(s === "left" ? "signalLeft" : "signalRight");
    }
    if (s === null) {
      if (c.signal === "left") c.action("signalLeft");
      else if (c.signal === "right") c.action("signalRight");
      return;
    }
    c.action(s === "left" ? "signalLeft" : "signalRight");
  }

  private say(task: string, detail: string) {
    this.task = task;
    this.detail = detail;
  }

  private nearestIndex(from: number, to: number) {
    const car = this.core.car;
    let best = from;
    let bd = Infinity;
    for (let k = from; k < to; k++) {
      const p = this.path[k];
      const n = this.path[Math.min(this.path.length - 1, k + 1)];
      const h = Math.atan2(n.x - p.x, n.z - p.z);
      const d = dist(p, car) + (Math.abs(wrapAngle(h - car.h)) > 1.2 ? 30 : 0);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best;
  }
}

const smooth = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};

/** Butun marshrut bo'ylab yo'l chizig'i (modullar ketma-ketligi) */
export function buildPath(core: SimCore): PathPt[] {
  const out: PathPt[] = [];
  const push = (f: Frame, a: number, l: number, v: number, mod: number, turn?: "left" | "right") => {
    const p = local(f, a, l);
    const last = out[out.length - 1];
    if (last && dist(last, p) < 0.05) return;
    out.push({ ...p, v, mod, turn });
  };
  const STEP = 0.25;
  for (const m of core.track.modules) {
    const f = m.frame;
    const cfg = m.cfg;
    const i = m.index;
    const exitA = toLocal(f, m.exit).a;
    switch (cfg.type) {
      case "TURN": {
        const dir = cfg.dir === "left" ? 1 : -1;
        const ang = (cfg.angle * Math.PI) / 180;
        const n = Math.ceil((cfg.radius * ang) / STEP);
        const v = Math.min(CRUISE, Math.sqrt(1.6 * cfg.radius));
        for (let k = 0; k <= n; k++) {
          const p = (ang * k) / n;
          push(f, cfg.radius * Math.sin(p), dir * cfg.radius * (1 - Math.cos(p)), v, i, cfg.angle >= 45 && k < n * 0.5 ? cfg.dir : undefined);
        }
        break;
      }
      case "TURN90": {
        const dir = cfg.dir === "left" ? 1 : -1;
        const w = cfg.width;
        const R = 4.5;
        const a0 = cfg.legA + w / 2 - R;
        const v = 8 * KMH;
        for (let a = 0; a < a0; a += STEP) push(f, a, 0, a < a0 - 8 ? 12 * KMH : v, i, a > a0 - 14 ? cfg.dir : undefined);
        const n = Math.ceil((R * Math.PI) / 2 / STEP);
        for (let k = 0; k <= n; k++) {
          const p = (Math.PI / 2) * (k / n);
          push(f, a0 + R * Math.sin(p), dir * R * (1 - Math.cos(p)), v, i, k < n / 2 ? cfg.dir : undefined);
        }
        const end = w / 2 + cfg.legB;
        for (let l = R + STEP; l <= end; l += STEP) push(f, cfg.legA + w / 2, dir * l, l > R + 3 ? CRUISE * 0.7 : v, i);
        break;
      }
      case "SLALOM": {
        // Konusdan yon tomonga ~1,8 m: kuzov chetigacha ~0,9 m oraliq qoladi
        const amp = Math.min(1.85, m.width / 2 - 1.3);
        const first = cfg.firstConeAt;
        const last = first + (cfg.cones - 1) * cfg.spacing;
        const v = 7.5 * KMH;
        const way: [number, number][] = [[0, 0], [first - 6, 0]];
        for (let k = 0; k < cfg.cones; k++) way.push([first + k * cfg.spacing, (k % 2 === 0 ? 1 : -1) * amp]);
        way.push([last + 6, 0], [cfg.length, 0]);
        for (let s = 1; s < way.length; s++) {
          const [a0, l0] = way[s - 1];
          const [a1, l1] = way[s];
          for (let a = a0; a < a1; a += STEP) {
            const t = (a - a0) / (a1 - a0);
            const e = (1 - Math.cos(Math.PI * t)) / 2;
            push(f, a, l0 + (l1 - l0) * e, a > first - 10 && a < last + 4 ? v : CRUISE * 0.7, i);
          }
        }
        break;
      }
      case "BOX": {
        const dir = cfg.dir === "left" ? 1 : -1;
        const R = cfg.offset / 2;
        const ac = Math.max(0.3, cfg.depth - R - 1.05);
        const v = 7.5 * KMH;
        for (let a = 0; a < ac; a += STEP) push(f, a, 0, v, i, cfg.dir);
        const n = Math.ceil((R * Math.PI) / STEP);
        for (let k = 0; k <= n; k++) {
          const p = Math.PI * (k / n);
          push(f, ac + R * Math.sin(p), dir * R * (1 - Math.cos(p)), v, i, k < n * 0.6 ? cfg.dir : undefined);
        }
        for (let a = ac - STEP; a > 0; a -= STEP) push(f, a, dir * cfg.offset, v, i);
        break;
      }
      default: {
        const v = cfg.type === "HILL" ? 12 * KMH : cfg.type === "FINISH" ? 12 * KMH : cfg.type === "CROSSWALK" ? 16 * KMH : CRUISE;
        for (let a = 0; a < exitA; a += STEP) push(f, a, 0, v, i);
      }
    }
  }
  // Oxirida biroz davom (pure pursuit uchun)
  const lastM = core.track.modules[core.track.modules.length - 1];
  for (let a = 0; a < 8; a += STEP) push(lastM.exit, a, 0, 2 * KMH, lastM.index);
  return out;
}
