/**
 * Simulyatsiya yadrosi — React/Three'dan mustaqil (unit-testlarda va brauzerda bir xil ishlaydi):
 * haydovchi harakatlari (dvigatel, kamar, eshik, ishoralar, uzatmalar), avtomobil fizikasi qadamlari,
 * to'siqlar bilan to'qnashuv, qiyalik, imtihon dvigateliga holat uzatish va qayta ko'rish (replay) yozuvi.
 */
import { dist, local, obbOverlap, toLocal, wrapAngle, type Frame, type OBB, type V2 } from "./math";
import { createVehicle, getVehicleSpec, gearLabel, shiftAT, shiftMT, speedKmh, stepVehicle, type Gear, type VehicleState } from "./vehicle";
import { createInput, updateInput, type ActionKey, type InputState } from "./input";
import { CarHealth } from "./car-health";
import { Autopilot } from "./autopilot";
import { ExamEngine, type CarSnapshot, type EngineOptions, type Notice, type Signal } from "./exam-engine";
import { heightAt, onRoad, type BuiltTrack } from "./track/builder";

export type SoundCue = "starter" | "door-open" | "door-close" | "click" | "tick-on" | "tick-off" | "belt" | "denied";

/** Replay kadri: [t(ms), x, z, h, km/soat, bayroqlar] — bayroqlar: 1 kamar, 2 eshik, 4 qo'l tormozi, 8 dvigatel, 16 chap, 32 o'ng */
export type ReplayFrame = [number, number, number, number, number, number];

export const REPLAY_INTERVAL_MS = 100;
const FIXED_DT = 1 / 120;

export interface SimCoreOptions extends Omit<EngineOptions, "seed"> {
  transmission: "AT" | "MT";
  /** O'quv avtomobili turi (vehicles.ts) */
  vehicle?: string;
  seed?: number;
}

export class SimCore {
  readonly track: BuiltTrack;
  readonly engine: ExamEngine;
  car: VehicleState;
  input: InputState = createInput();
  /** Simulyatsiya vaqti (ms) */
  t = 0;
  belt = false;
  door = false;
  lights = false;
  wipers = false;
  horn = false;
  signal: Signal = null;
  blinkOn = false;
  y = 0;
  pitch = 0;
  /** Oxirgi qadamdan oldingi holat — kadrlar orasida silliq ko'rsatish uchun (fizika 120 Hz, ekran boshqa chastotada) */
  readonly prev = { x: 0, z: 0, h: 0, y: 0, pitch: 0, steer: 0, wheelSpin: 0 };
  /** Bosib o'tilgan konuslar (Rapier fizikasi tomonidan aniqlanadi) */
  readonly conesHit = new Set<string>();
  /** Avtomobil sog'lig'i (%): o'quv ko'rsatkichi, jarima ballariga ta'sir qilmaydi */
  readonly health = new CarHealth();
  /** O'quv avtopiloti (yoqilgan bo'lsa — har bir fizika qadamidan oldin boshqaradi) */
  autopilot: Autopilot | null = null;
  /** Shu sessiyada avtopilot ishlatildimi (natijada ko'rsatiladi) */
  autopilotUsed = false;
  readonly replay: ReplayFrame[] = [];
  /** UI uchun qisqa xabarlar (masalan, "Avval to'liq to'xtang") */
  hints: string[] = [];
  sounds: SoundCue[] = [];
  notices: Notice[] = [];
  private starterT: number | null = null;
  private signalStartH = 0;
  private signalTurned = false;
  private lastRec = -1e9;
  private acc = 0;
  collisionIds: string[] = [];

  constructor(track: BuiltTrack, opts: SimCoreOptions) {
    this.track = track;
    const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.engine = new ExamEngine(track, { ...opts, seed });
    const spawn = opts.mode === "EXERCISE" && opts.exerciseModule !== undefined ? exerciseSpawn(track, opts.exerciseModule) : track.spawn;
    this.car = createVehicle(spawn, opts.transmission, getVehicleSpec(opts.vehicle));
    if (opts.mode === "EXERCISE") {
      // Alohida mashqda tayyorgarlik bosqichi o'tkazib yuboriladi: dvigatel ishlayapti, kamar taqilgan
      this.car.engineOn = true;
      this.car.rpm = this.car.spec.idleRpm;
      this.belt = true;
    }
    this.updateHeight();
    this.savePrev();
  }

  /** Tormoz pedali bosilganmi (klaviatura tugmasi, sensorli pedal yoki analog qiymat) */
  get braking() {
    return this.input.brakeKey || (this.input.touchBrake ?? 0) > 0.3 || this.input.brake > 0.3;
  }

  get kmh() {
    return speedKmh(this.car);
  }

  get gear() {
    return gearLabel(this.car);
  }

  /** Bir martalik harakat (tugma bosilishi) */
  action(a: ActionKey) {
    const c = this.car;
    const stopped = Math.abs(c.v) < 0.3;
    switch (a) {
      case "ignition":
        if (c.engineOn) {
          if (!stopped) return this.hint("Harakat paytida dvigatelni o'chirib bo'lmaydi");
          if (c.transmission === "AT" && c.gear !== "P" && c.gear !== "N") return this.hint("Dvigatelni o'chirishdan oldin P holatiga o'ting");
          this.car = { ...c, engineOn: false };
          this.sounds.push("click");
        } else if (this.starterT === null) {
          if (c.transmission === "AT" && c.gear !== "P" && c.gear !== "N") return this.hint("Dvigatel faqat P yoki N holatida ishga tushadi");
          if (c.transmission === "AT" && !this.braking) return this.hint("Ishga tushirish uchun tormoz pedalini bosib turing (S) va I ni bosing");
          if (c.transmission === "MT" && this.input.clutch < 0.8 && c.gear !== "N") return this.hint("Ishga tushirish uchun muftani bosing (Shift) yoki N ga o'ting");
          this.starterT = this.t;
          this.sounds.push("starter");
        }
        return;
      case "belt":
        this.belt = !this.belt;
        this.sounds.push("belt");
        return;
      case "door":
        if (!this.door && !stopped) return this.hint("Harakat paytida eshikni ochib bo'lmaydi");
        this.door = !this.door;
        this.sounds.push(this.door ? "door-open" : "door-close");
        return;
      case "signalLeft":
      case "signalRight": {
        const dir = a === "signalLeft" ? "left" : "right";
        this.setSignal(this.signal === dir ? null : dir);
        return;
      }
      case "hazard":
        this.setSignal(this.signal === "hazard" ? null : "hazard");
        return;
      case "handbrake":
        this.car = { ...c, handbrake: !c.handbrake };
        this.sounds.push("click");
        return;
      case "lights":
        this.lights = !this.lights;
        this.sounds.push("click");
        return;
      case "wipers":
        this.wipers = !this.wipers;
        this.sounds.push("click");
        return;
      case "gearP":
      case "gearR":
      case "gearN":
      case "gearD": {
        const target = a.slice(4) as "P" | "R" | "N" | "D";
        if (c.transmission === "AT") {
          const r = shiftAT(c, target, this.braking);
          if (!r.ok) return this.denied(r.reason);
          this.car = r.state;
        } else {
          if (target === "P" || target === "D") return this.hint("Mexanik qutida 1–5, R va N ishlatiladi");
          const r = shiftMT(c, target as Gear, this.input.clutch);
          if (!r.ok) return this.denied(r.reason);
          this.car = r.state;
        }
        this.sounds.push("click");
        return;
      }
      case "gear1":
      case "gear2":
      case "gear3":
      case "gear4":
      case "gear5": {
        if (c.transmission === "AT") return this.hint("Avtomat qutida P, R, N, D (F) ishlatiladi");
        const r = shiftMT(c, Number(a.slice(4)) as Gear, this.input.clutch);
        if (!r.ok) return this.denied(r.reason);
        this.car = r.state;
        this.sounds.push("click");
        return;
      }
      default:
        return;
    }
  }

  private setSignal(s: Signal) {
    this.signal = s;
    this.signalStartH = this.car.h;
    this.signalTurned = false;
    this.sounds.push("click");
  }

  private hint(text: string) {
    this.hints.push(text);
  }

  private denied(reason?: string) {
    this.sounds.push("denied");
    if (reason) this.hints.push(reason);
  }

  /** Kadr vaqti (s) bo'yicha simulyatsiyani belgilangan qadam bilan oldinga surish */
  advance(frameDt: number) {
    if (this.engine.finished) return;
    this.acc += Math.min(frameDt, 0.1);
    let steps = 0;
    while (this.acc >= FIXED_DT && steps < 24) {
      this.savePrev();
      this.autopilot?.update(FIXED_DT);
      this.step(FIXED_DT);
      this.acc -= FIXED_DT;
      steps++;
    }
    this.health.setCones(this.conesHit.size, this.t);
    // Imtihon dvigateli kadr chastotasida yangilanadi
    this.engine.update(this.snapshot());
    this.collisionIds = [];
    this.notices.push(...this.engine.drainNotices());
    this.record();
  }

  /** Avtopilotni yoqish/o'chirish */
  setAutopilot(on: boolean) {
    if (on && !this.autopilot && !this.engine.finished) {
      this.autopilot = new Autopilot(this);
      this.autopilotUsed = true;
    } else if (!on && this.autopilot) {
      this.autopilot.release();
      this.autopilot = null;
    }
  }

  /** Oldingi va joriy qadam orasidagi ulush (0..1): ko'rinishni interpolyatsiya qilish uchun */
  get alpha() {
    return Math.min(1, this.acc / FIXED_DT);
  }

  private savePrev() {
    const p = this.prev;
    const c = this.car;
    p.x = c.x;
    p.z = c.z;
    p.h = c.h;
    p.y = this.y;
    p.pitch = this.pitch;
    p.steer = c.steer;
    p.wheelSpin = c.wheelSpin;
  }

  step(dt: number) {
    this.t += dt * 1000;
    updateInput(this.input, dt, this.car.v);
    // Starter: 0.8 s dan keyin dvigatel ishlaydi
    if (this.starterT !== null && this.t - this.starterT > 800) {
      this.starterT = null;
      this.car = { ...this.car, engineOn: true, rpm: this.car.spec.idleRpm };
    }
    const prevBlink = this.blinkOn;
    this.blinkOn = this.signal !== null && Math.floor(this.t / 380) % 2 === 0;
    if (this.blinkOn !== prevBlink && this.signal) this.sounds.push(this.blinkOn ? "tick-on" : "tick-off");
    if (this.signal === null) this.blinkOn = false;

    const gradeInfo = this.grade();
    this.car = stepVehicle(this.car, { throttle: this.input.throttle, brake: this.input.brake, steer: this.input.steer, clutch: this.car.transmission === "MT" ? this.input.clutch : 0 }, dt, gradeInfo.grade);
    this.resolveCollisions();
    this.updateHeight();
    this.health.step(dt, this.t, { car: this.car, throttle: this.input.throttle, brake: this.input.brake, clutch: this.car.transmission === "MT" ? this.input.clutch : 0 });

    // Burilish ishorasini avtomatik o'chirish (burilish tugagach)
    if ((this.signal === "left" || this.signal === "right") && Math.abs(this.car.v) > 0.5) {
      const turned = Math.abs(wrapAngle(this.car.h - this.signalStartH));
      if (turned > 1.0) this.signalTurned = true;
      if (this.signalTurned && Math.abs(this.input.steer) < 0.08) {
        this.signal = null;
        this.blinkOn = false;
      }
    }
  }

  private grade() {
    const CAR = this.car.spec;
    const f = local(this.car, CAR.wheelbase / 2, 0);
    const r = local(this.car, -CAR.wheelbase / 2, 0);
    const hf = heightAt(this.track, f.x, f.z);
    const hr = heightAt(this.track, r.x, r.z);
    const s = (hf - hr) / CAR.wheelbase;
    return { grade: Math.max(-0.5, Math.min(0.5, s)), hf, hr };
  }

  private updateHeight() {
    const g = this.grade();
    this.y = (g.hf + g.hr) / 2;
    this.pitch = Math.atan2(g.hf - g.hr, this.car.spec.wheelbase);
  }

  get body(): OBB {
    return { x: this.car.x, z: this.car.z, h: this.car.h, hl: this.car.spec.length / 2, hw: this.car.spec.width / 2 };
  }

  /** To'siqlar: avtomobilni to'siqdan itarib chiqarish va tezlikni so'ndirish */
  private resolveCollisions() {
    const obstacles: { id: string; obb: OBB }[] = this.track.obstacles.map((o) => ({ id: o.id, obb: o.obb }));
    // Temir yo'l: tushirilgan shlagbaum va poyezd
    for (const m of this.track.modules) {
      if (m.cfg.type !== "RAILWAY") continue;
      const rw = this.engine.world.railway[m.index];
      if (!rw) continue;
      if (rw.barrier > 0.6) {
        const p = local(m.frame, m.cfg.railAt - 4, -m.width / 2 - 0.6 + 3.4);
        obstacles.push({ id: `barrier-${m.index}`, obb: { x: p.x, z: p.z, h: m.frame.h, hl: 0.08, hw: 3.4 } });
      }
      if (rw.trainPos !== null) {
        const rail = { ...local(m.frame, m.cfg.railAt, 0), h: m.frame.h };
        const l = 60 - rw.trainPos * 140;
        // Poyezd (3 vagon) guruh nuqtasidan chap tomonga −8.1…+42.1 m cho'zilgan (props.tsx bilan mos)
        const c = local(rail, 0, l + 17);
        obstacles.push({ id: `train-${m.index}`, obb: { x: c.x, z: c.z, h: m.frame.h, hl: 1.6, hw: 25.1 } });
      }
    }
    for (let iter = 0; iter < 3; iter++) {
      let hit = false;
      for (const o of obstacles) {
        const body = this.body;
        if (dist(body, o.obb) > o.obb.hl + o.obb.hw + 4) continue;
        const mtv = obbOverlap(body, o.obb);
        if (!mtv) continue;
        hit = true;
        if (!this.collisionIds.includes(o.id)) this.collisionIds.push(o.id);
        this.car = { ...this.car, x: this.car.x + mtv.x * 1.01, z: this.car.z + mtv.z * 1.01 };
        // Urilish yo'nalishidagi tezlik yo'qoladi (kichik qaytish bilan)
        const F = { x: Math.sin(this.car.h), z: Math.cos(this.car.h) };
        const into = -(F.x * mtv.x + F.z * mtv.z) * Math.sign(this.car.v);
        if (into > 0) {
          this.health.collision(Math.abs(this.car.v), this.t);
          this.car = { ...this.car, v: -this.car.v * 0.15 };
        }
      }
      if (!hit) break;
    }
  }

  snapshot(): CarSnapshot {
    const c = this.car;
    const CAR = c.spec;
    const f: Frame = c;
    const half = CAR.wheelbase / 2;
    const tw = CAR.width / 2 - 0.1;
    const wheels: V2[] = [local(f, half, tw), local(f, half, -tw), local(f, -half, tw), local(f, -half, -tw)];
    return {
      t: this.t,
      x: c.x,
      z: c.z,
      h: c.h,
      v: c.v,
      kmh: speedKmh(c),
      engineOn: c.engineOn,
      belt: this.belt,
      doorOpen: this.door,
      handbrake: c.handbrake,
      gear: gearLabel(c),
      signal: this.signal,
      wheels,
      body: this.body,
      front: local(f, CAR.length / 2, 0),
      frontAxle: local(f, half, 0),
      stalledNow: c.stalledNow,
      collisions: [...this.collisionIds],
      conesHit: [...this.conesHit],
    };
  }

  private record() {
    if (this.t - this.lastRec < REPLAY_INTERVAL_MS) return;
    this.lastRec = this.t;
    const c = this.car;
    const flags = (this.belt ? 1 : 0) | (this.door ? 2 : 0) | (c.handbrake ? 4 : 0) | (c.engineOn ? 8 : 0) | (this.signal === "left" || this.signal === "hazard" ? 16 : 0) | (this.signal === "right" || this.signal === "hazard" ? 32 : 0);
    this.replay.push([Math.round(this.t), round(c.x, 2), round(c.z, 2), round(c.h, 3), round(speedKmh(c), 1), flags]);
  }

  /** UI uchun to'plangan xabarlar va ovozlarni olish */
  drain() {
    const out = { hints: this.hints, sounds: this.sounds, notices: this.notices, health: this.health.drainWarnings() };
    this.hints = [];
    this.sounds = [];
    this.notices = [];
    return out;
  }

  get onRoad() {
    return onRoad(this.track, this.car);
  }
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/**
 * Alohida mashq uchun boshlang'ich joy: marshrut markaz chizig'i bo'ylab mashq boshlanishidan orqaroq
 * (tezlik talab qilinadigan mashqlar uchun uzoqroq) yo'l ustidagi nuqta.
 */
export function exerciseSpawn(track: BuiltTrack, moduleIndex: number): Frame {
  const m = track.modules[moduleIndex];
  if (!m || moduleIndex === 0) return track.spawn;
  const back = m.cfg.type === "EMERGENCY" || m.cfg.type === "ACCEL" ? 30 : 10;
  const cl = track.centerline;
  // Modul kirishiga eng yaqin markaz chizig'i nuqtasi
  let k = 0;
  let best = Infinity;
  for (let i = 0; i < cl.length; i++) {
    const d = dist(cl[i], m.frame);
    if (d < best) {
      best = d;
      k = i;
    }
  }
  let remaining = back;
  let p: V2 = { x: m.frame.x, z: m.frame.z };
  let i = k;
  while (i > 0 && remaining > 0) {
    const a = cl[i - 1];
    const seg = dist(a, p);
    if (seg >= remaining) {
      const t = remaining / seg;
      p = { x: p.x + (a.x - p.x) * t, z: p.z + (a.z - p.z) * t };
      remaining = 0;
      break;
    }
    remaining -= seg;
    p = a;
    i--;
  }
  // Yo'nalish: modul kirishiga qarab (yaqin bo'lsa — modul yo'nalishi)
  const toEntry = { x: m.frame.x - p.x, z: m.frame.z - p.z };
  const h = Math.hypot(toEntry.x, toEntry.z) > 3 ? Math.atan2(toEntry.x, toEntry.z) : m.frame.h;
  const spawn = { x: p.x, z: p.z, h };
  if (!onRoad(track, spawn)) {
    const s = local(m.frame, 2.5, 0);
    return { x: s.x, z: s.z, h: m.frame.h };
  }
  // Agar modul ichida bo'lsa (masalan, oldingi modul qisqa) — modul ramkasiga tekislash
  const L = toLocal(m.frame, spawn);
  if (L.a > 0) return { ...local(m.frame, 2.5, 0), h: m.frame.h };
  return spawn;
}
