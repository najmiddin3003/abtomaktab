/**
 * Amaliy mashqlarni baholash dvigateli. Hodisalarga asoslangan: har bir xato
 * holat boshlanganda BIR MARTA qayd etiladi (har kadrda emas), vaqt va joyi bilan.
 * Sof TypeScript — renderer'dan mustaqil, unit testlar bilan tekshiriladi.
 */
import { DEG, dist, crossesLineForward, toLocal, type OBB, type V2, wrapAngle, obbCorners, pointInPolygon, fwd, rng } from "./math";
import { onRoad, type BuiltTrack, type ModuleInstance } from "./track/builder";
import { EXERCISE_TITLES, type ExerciseCode } from "./track/types";

export type SimMode = "TRAINING" | "EXERCISE" | "EXAM" | "FULL";
export type Signal = "left" | "right" | "hazard" | null;

export interface CarSnapshot {
  t: number;
  x: number;
  z: number;
  h: number;
  v: number;
  kmh: number;
  engineOn: boolean;
  belt: boolean;
  doorOpen: boolean;
  handbrake: boolean;
  gear: string;
  signal: Signal;
  wheels: V2[];
  body: OBB;
  front: V2;
  frontAxle: V2;
  stalledNow: boolean;
  collisions: string[];
  conesHit: string[];
}

export interface PenaltyInfo {
  code: string;
  titleUz: string;
  points: number;
  severity: "MINOR" | "MEDIUM" | "GROSS";
}

export interface SimEvent {
  code: string;
  exerciseCode: ExerciseCode | null;
  module: number;
  tMs: number;
  x: number;
  z: number;
  points: number;
  severity: PenaltyInfo["severity"];
  title: string;
  message?: string;
}

export type ExStatus = "PENDING" | "ACTIVE" | "PASSED" | "FAILED" | "SKIPPED";

export interface ExerciseResult {
  code: ExerciseCode;
  module: number;
  order: number;
  status: ExStatus;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  penalty: number;
}

export type LightState = "green" | "yellow" | "red" | "red-yellow";

export interface WorldState {
  lights: Record<number, LightState>;
  railway: Record<number, { flashing: boolean; barrier: number; trainPos: number | null }>;
  pedestrians: Record<number, { phase: "waiting" | "crossing" | "done"; progress: number }>;
  emergency: { shown: boolean; module: number | null };
}

export interface Notice {
  kind: "exam-start" | "exercise-done" | "error" | "exam-end" | "passed" | "failed" | "info" | "stop";
  text: string;
  /** "error" uchun: qaysi qoida buzilgani (ovozli xabar shu bo'yicha aytiladi) */
  violation?: { code: string; title: string; points: number; severity: PenaltyInfo["severity"] };
}

export interface EngineOptions {
  mode: SimMode;
  penalties: PenaltyInfo[];
  failThreshold: number;
  grossErrorEndsExam: boolean;
  durationMs: number;
  speedLimitKmh: number;
  /** Faqat EXERCISE rejimi uchun */
  exerciseModule?: number;
  seed: number;
}

interface ExState {
  startT: number;
  // umumiy
  signalChecked?: boolean;
  // estakada
  stoppedInZone?: boolean;
  stopPos?: number;
  stopT?: number;
  rolledBack?: boolean;
  // svetofor
  lightPhaseStart?: number;
  lightTriggered?: boolean;
  redViolated?: boolean;
  overrunReported?: boolean;
  // piyoda
  pedStart?: number;
  pedViolated?: boolean;
  // temir yo'l
  railStart?: number;
  railViolated?: boolean;
  // slalom
  lastSide?: number;
  nextCone?: number;
  patternBroken?: boolean;
  // parkovka
  parkedT?: number;
  parked?: boolean;
  timeReported?: boolean;
  inBaySignal?: boolean;
  // tezlanish
  maxKmh?: number;
  markerPassed?: boolean;
  // favqulodda
  triggerAt?: number;
  triggered?: boolean;
  triggerT?: number;
  triggerPos?: V2;
  triggerKmh?: number;
  stopEvaluated?: boolean;
  speedFailReported?: boolean;
  // finish
  finishT?: number;
}

const PED_SPEED = 1.3;
const LIGHT_YELLOW = 3000;
const LIGHT_RED = 7000;
const LIGHT_RY = 1500;

export class ExamEngine {
  readonly track: BuiltTrack;
  readonly opts: EngineOptions;
  readonly rules: Map<string, PenaltyInfo>;
  events: SimEvent[] = [];
  exercises: ExerciseResult[];
  current = 0;
  world: WorldState = { lights: {}, railway: {}, pedestrians: {}, emergency: { shown: false, module: null } };
  finished = false;
  passed: boolean | null = null;
  finishReason: string | null = null;
  notices: Notice[] = [];
  started = false;
  private prev: CarSnapshot | null = null;
  private ex = new Map<number, ExState>();
  private episodes = new Map<string, boolean>();
  private lastSignal: Record<"left" | "right", number> = { left: -1e9, right: -1e9 };
  private speedOverSince: number | null = null;
  private offLineSince: number | null = null;
  private rand: () => number;
  private reportedCones = new Set<string>();
  private collisionCooldown = new Map<string, number>();

  constructor(track: BuiltTrack, opts: EngineOptions) {
    this.track = track;
    this.opts = opts;
    this.rules = new Map(opts.penalties.map((p) => [p.code, p]));
    this.rand = rng(opts.seed);
    const mods = track.modules.filter((m) => m.code && (opts.mode !== "EXERCISE" || m.index === opts.exerciseModule));
    this.exercises = mods.map((m, i) => ({ code: m.code as ExerciseCode, module: m.index, order: i + 1, status: "PENDING", startedAtMs: null, finishedAtMs: null, penalty: 0 }));
    this.current = opts.mode === "EXERCISE" ? (opts.exerciseModule ?? 0) : 0;
    for (const m of track.modules) {
      if (m.cfg.type === "TRAFFIC_LIGHT") this.world.lights[m.index] = "green";
      if (m.cfg.type === "RAILWAY") this.world.railway[m.index] = { flashing: false, barrier: 0, trainPos: null };
      if (m.cfg.type === "CROSSWALK") this.world.pedestrians[m.index] = { phase: "waiting", progress: 0 };
    }
    this.activate(this.current, 0);
  }

  get totalPenalty() {
    return this.events.reduce((s, e) => s + e.points, 0);
  }

  get isExam() {
    return this.opts.mode === "EXAM" || this.opts.mode === "FULL";
  }

  currentModule(): ModuleInstance | undefined {
    return this.track.modules[this.current];
  }

  /** Bir qadam: avtomobil holati asosida hodisalarni aniqlash */
  update(car: CarSnapshot) {
    if (this.finished) return;
    const prev = this.prev ?? car;
    if (car.signal === "left") this.lastSignal.left = car.t;
    if (car.signal === "right") this.lastSignal.right = car.t;
    if (!this.started && (Math.abs(car.v) > 0.2 || car.engineOn)) {
      this.started = true;
      if (this.isExam) this.notice("exam-start", "Imtihon boshlandi");
    }

    this.updateWorld(car);
    this.generalChecks(car, prev);
    this.trackProgress(car, prev);
    const mod = this.currentModule();
    if (mod) this.moduleChecks(mod, car, prev);

    if (this.isExam && car.t > this.opts.durationMs) this.finish(car.t, "Imtihon vaqti tugadi");
    this.prev = car;
  }

  // ---------------- umumiy tekshiruvlar ----------------
  private generalChecks(car: CarSnapshot, prev: CarSnapshot) {
    const moving = Math.abs(car.v) > 0.3;
    // Kamar: harakat boshlanganda
    if (moving) this.once("belt", !car.belt, car, "SEATBELT_NOT_FASTENED");
    else if (car.belt) this.reset("belt");
    this.episode("door", moving && car.doorOpen, car, "DOOR_OPEN_DRIVING");
    this.episode("handbrake", moving && car.handbrake && Math.abs(car.v) > 1.2, car, "HANDBRAKE_DRIVING");
    if (car.stalledNow) this.add("ENGINE_STALL", car);

    // Tezlik chegarasi (1.5 s davomida oshirilsa)
    const mod = this.currentModule();
    const limit = mod && (mod.code === "ACCEL" || mod.code === "EMERGENCY") ? Math.max(60, this.opts.speedLimitKmh) : this.opts.speedLimitKmh;
    if (car.kmh > limit + 1) {
      this.speedOverSince ??= car.t;
      if (car.t - this.speedOverSince > 1500) this.episode("speed", true, car, "SPEED_LIMIT", `${Math.round(car.kmh)} km/soat (chegara ${limit})`);
    } else if (car.kmh < limit - 3) {
      this.speedOverSince = null;
      this.reset("speed");
    }

    // Chegara chiziqlari: g'ildirak yo'l qismidan chiqsa
    const off = car.wheels.some((w) => !onRoad(this.track, w));
    if (off) {
      this.offLineSince = car.t;
      this.episode("line", true, car, "LINE_CROSSED");
    } else if (this.offLineSince !== null && car.t - this.offLineSince > 1000) {
      this.reset("line");
      this.offLineSince = null;
    }
    // Hududdan butunlay chiqish
    const centerOff = !onRoad(this.track, car) && !onRoad(this.track, car.front);
    this.episode("zone", centerOff && car.wheels.every((w) => !onRoad(this.track, w)), car, "OUT_OF_ZONE");
    if (!centerOff) this.reset("zone");

    // To'qnashuvlar (har bir to'siq uchun 3 s kutish)
    for (const id of car.collisions) {
      const last = this.collisionCooldown.get(id) ?? -1e9;
      if (car.t - last > 3000) this.add("OBSTACLE_COLLISION", car, id.startsWith("train") ? "Poyezd bilan to'qnashuv" : undefined);
      this.collisionCooldown.set(id, car.t);
    }
    for (const id of car.conesHit) {
      if (this.reportedCones.has(id)) continue;
      this.reportedCones.add(id);
      this.add("CONE_HIT", car);
    }
    void prev;
  }

  // ---------------- marshrut bo'ylab harakat ----------------
  private trackProgress(car: CarSnapshot, prev: CarSnapshot) {
    const mods = this.track.modules;
    const last = this.opts.mode === "EXERCISE" ? this.opts.exerciseModule ?? 0 : mods.length - 1;
    const p0 = { x: prev.x, z: prev.z };
    const p1 = { x: car.x, z: car.z };
    const move = { x: p1.x - p0.x, z: p1.z - p0.z };
    if (move.x === 0 && move.z === 0) return;
    for (let j = this.current; j <= Math.min(last, this.current + 2); j++) {
      const m = mods[j];
      const [a, b] = m.exitLine;
      if (!crossesLineForward(p0, p1, a, b, fwd(m.exit.h))) continue;
      // j-modul chiqishi kesib o'tildi
      for (let k = this.current; k <= j; k++) this.complete(k, car, k < j);
      this.current = j + 1;
      if (j >= last) {
        if (this.opts.mode === "EXERCISE") this.finish(car.t, "Mashq yakunlandi");
        else if (this.opts.mode === "TRAINING") this.notice("info", "Marshrut yakunlandi. Erkin mashg'ulotni davom ettirishingiz mumkin.");
      } else this.activate(this.current, car.t);
      break;
    }
  }

  private activate(index: number, t: number) {
    const m = this.track.modules[index];
    if (!m) return;
    this.ex.set(index, { startT: t });
    const r = this.exercises.find((e) => e.module === index);
    if (r && r.status === "PENDING") {
      r.status = "ACTIVE";
      r.startedAtMs = t;
    }
    if (m.cfg.type === "EMERGENCY") {
      const cfg = m.cfg;
      this.ex.get(index)!.triggerAt = cfg.triggerFrom + this.rand() * (cfg.triggerTo - cfg.triggerFrom);
    }
  }

  /** Modul yakunlanganda talablar bajarilganini tekshirish */
  private complete(index: number, car: CarSnapshot, skipped: boolean) {
    const m = this.track.modules[index];
    const st = this.ex.get(index) ?? { startT: car.t };
    const r = this.exercises.find((e) => e.module === index);
    if (!m.code) return;
    if (skipped) {
      this.add("EXERCISE_NOT_COMPLETED", car, EXERCISE_TITLES[m.code], index);
    } else {
      switch (m.cfg.type) {
        case "HILL":
          if (!st.stoppedInZone) this.add("HILL_STOP_ZONE_MISSED", car, undefined, index);
          break;
        case "PARALLEL":
          if (!st.parked) this.add("PARKING_NOT_IN_ZONE", car, undefined, index);
          break;
        case "ACCEL":
          if (!st.markerPassed && (st.maxKmh ?? 0) < m.cfg.targetKmh) this.add("ACCEL_SPEED_NOT_REACHED", car, undefined, index);
          break;
        case "EMERGENCY":
          if (!st.triggered && !st.speedFailReported) this.add("EXERCISE_NOT_COMPLETED", car, `Favqulodda to'xtash uchun tezlik yetarli emas (kamida ${m.cfg.minKmh} km/soat)`, index);
          else if (st.triggered && !st.stopEvaluated) this.add("EMERGENCY_STOP_LATE", car, undefined, index);
          break;
        case "SLALOM":
          if (st.patternBroken || (st.nextCone ?? 0) < m.cfg.cones) this.add("EXERCISE_NOT_COMPLETED", car, "Konuslar navbatma-navbat aylanib o'tilmadi", index);
          break;
        default:
          break;
      }
    }
    if (r && (r.status === "ACTIVE" || r.status === "PENDING")) {
      r.penalty = this.events.filter((e) => e.module === index).reduce((s, e) => s + e.points, 0);
      r.status = skipped ? "SKIPPED" : r.penalty > 0 ? "FAILED" : "PASSED";
      r.finishedAtMs = car.t;
      if (!skipped && this.opts.mode !== "TRAINING") this.notice("exercise-done", "Mashq yakunlandi");
    }
  }

  // ---------------- mashqlarga xos tekshiruvlar ----------------
  private moduleChecks(m: ModuleInstance, car: CarSnapshot, prev: CarSnapshot) {
    const st = this.ex.get(m.index) ?? { startT: car.t };
    this.ex.set(m.index, st);
    const L = toLocal(m.frame, car);
    const LF = toLocal(m.frame, car.front);
    const LF0 = toLocal(m.frame, prev.front);
    const stopped = Math.abs(car.v) < 0.08;
    const signalRecently = (dir: "left" | "right", ms = 4000) => car.t - this.lastSignal[dir] < ms;

    switch (m.cfg.type) {
      case "START": {
        if (!st.signalChecked && car.engineOn && L.a > 0.6 + 3.2) {
          st.signalChecked = true;
          if (!signalRecently("left", 6000)) this.add("NO_TURN_SIGNAL", car, "Harakatni boshlashdan oldin chapga burilish ishorasi berilmadi");
        }
        break;
      }
      case "CROSSWALK": {
        const cfg = m.cfg;
        const stopLine = cfg.crosswalkAt - 2;
        const ped = this.world.pedestrians[m.index];
        if (ped.phase === "waiting" && LF.a > stopLine - 22 && LF.a < stopLine) {
          ped.phase = "crossing";
          st.pedStart = car.t;
        }
        const pedOnRoad = ped.phase === "crossing";
        if (pedOnRoad && !st.pedViolated && LF0.a <= stopLine && LF.a > stopLine) {
          st.pedViolated = true;
          this.add("PEDESTRIAN_NOT_YIELDED", car);
        }
        break;
      }
      case "HILL": {
        const cfg = m.cfg;
        const LA = toLocal(m.frame, car.frontAxle);
        const zone = cfg.approach + cfg.stopZoneAt;
        if (stopped && !st.stoppedInZone && Math.abs(LA.a - zone) <= 0.75 && car.v === 0) {
          st.stopT ??= car.t;
          if (car.t - st.stopT > 700) {
            st.stoppedInZone = true;
            st.stopPos = L.a;
            this.notice("info", "Estakadada to'xtash bajarildi. Orqaga ketmasdan harakatni davom ettiring.");
          }
        } else if (!stopped) st.stopT = undefined;
        if (st.stoppedInZone && !st.rolledBack && st.stopPos !== undefined && L.a < st.stopPos - 0.3) {
          st.rolledBack = true;
          this.add("ROLLBACK", car);
        }
        break;
      }
      case "TURN90": {
        const turned = Math.abs(wrapAngle(car.h - m.frame.h));
        if (!st.signalChecked && turned > 18 * DEG) {
          st.signalChecked = true;
          if (!signalRecently(m.cfg.dir === "left" ? "left" : "right", 5000)) this.add("NO_TURN_SIGNAL", car);
        }
        break;
      }
      case "TRAFFIC_LIGHT": {
        const cfg = m.cfg;
        if (!st.lightTriggered && LF.a > cfg.stopLineAt - 20) {
          st.lightTriggered = true;
          st.lightPhaseStart = car.t;
        }
        const light = this.world.lights[m.index];
        // Qizilda: chiziqdan 3 m dan ko'p o'tish — qizilda o'tish; chiziq va +3 m oralig'ida to'xtash — chiziqdan o'tib to'xtash
        if ((light === "red" || light === "red-yellow") && LF.a > cfg.stopLineAt) {
          if (LF.a > cfg.stopLineAt + 3 && !st.redViolated && LF0.a <= cfg.stopLineAt + 3) {
            st.redViolated = true;
            this.add("RED_LIGHT", car);
          } else if (stopped && !st.overrunReported && !st.redViolated && LF.a <= cfg.stopLineAt + 3) {
            st.overrunReported = true;
            this.add("STOP_LINE_OVERRUN", car);
          }
        }
        break;
      }
      case "SLALOM": {
        const cfg = m.cfg;
        st.nextCone ??= 0;
        if (st.nextCone < cfg.cones) {
          const coneA = cfg.firstConeAt + st.nextCone * cfg.spacing;
          if (L.a >= coneA) {
            const side = Math.sign(L.l) || 1;
            if (st.lastSide !== undefined && side === st.lastSide) st.patternBroken = true;
            st.lastSide = side;
            st.nextCone++;
          }
        }
        break;
      }
      case "PARALLEL": {
        const cfg = m.cfg;
        const w = m.width;
        if (!st.inBaySignal && L.l < -w / 2 + 0.3 && L.a > cfg.bayAt - 1 && L.a < cfg.bayAt + cfg.bayLength + 1) {
          st.inBaySignal = true;
          if (!signalRecently("right", 8000)) this.add("NO_TURN_SIGNAL", car, "Joyga kirishdan oldin o'ngga burilish ishorasi berilmadi");
        }
        const bay = m.polys[1];
        const inside = obbCorners({ ...car.body, hl: car.body.hl - 0.12, hw: car.body.hw - 0.05 }).every((p) => pointInPolygon(p, bay));
        const aligned = Math.abs(wrapAngle(car.h - m.frame.h)) < 9 * DEG;
        if (!st.parked && inside && aligned && stopped) {
          st.parkedT ??= car.t;
          if (car.t - st.parkedT > 1000) {
            st.parked = true;
            this.notice("info", "Avtomobil joyga to'g'ri qo'yildi. Endi joydan chiqing.");
          }
        } else if (!st.parked) st.parkedT = undefined;
        if (!st.parked && !st.timeReported && car.t - st.startT > cfg.timeLimitSec * 1000) {
          st.timeReported = true;
          this.add("PARKING_TIME_EXCEEDED", car);
        }
        break;
      }
      case "RAILWAY": {
        const cfg = m.cfg;
        if (st.railStart === undefined && LF.a > cfg.railAt - 40) st.railStart = car.t;
        const rw = this.world.railway[m.index];
        const stopLine = cfg.railAt - 9;
        if (rw.flashing && !st.railViolated && LF0.a <= stopLine && LF.a > stopLine) {
          st.railViolated = true;
          this.add("RAILWAY_VIOLATION", car);
        }
        break;
      }
      case "ACCEL": {
        const cfg = m.cfg;
        st.maxKmh = Math.max(st.maxKmh ?? 0, car.kmh);
        if (!st.markerPassed && LF.a >= cfg.markerAt) {
          st.markerPassed = true;
          if (st.maxKmh < cfg.targetKmh - 0.5) this.add("ACCEL_SPEED_NOT_REACHED", car, `Eng yuqori tezlik ${Math.round(st.maxKmh)} km/soat (kerak: ${cfg.targetKmh})`);
        }
        break;
      }
      case "EMERGENCY": {
        const cfg = m.cfg;
        if (!st.triggered && L.a >= (st.triggerAt ?? cfg.triggerFrom) && car.kmh >= cfg.minKmh) {
          st.triggered = true;
          st.triggerT = car.t;
          st.triggerPos = { x: car.x, z: car.z };
          st.triggerKmh = car.kmh;
          this.world.emergency = { shown: true, module: m.index };
          this.notice("stop", "STOP");
        }
        if (!st.triggered && !st.speedFailReported && L.a > cfg.triggerTo && car.kmh < cfg.minKmh) {
          st.speedFailReported = true;
          this.add("EXERCISE_NOT_COMPLETED", car, `Favqulodda to'xtash uchun tezlik yetarli emas (kamida ${cfg.minKmh} km/soat)`);
        }
        if (st.triggered && !st.stopEvaluated && stopped) {
          st.stopEvaluated = true;
          const v = (st.triggerKmh ?? 0) / 3.6;
          // Ruxsat etilgan to'xtash yo'li: 1 s reaksiya + 5 m/s² sekinlashuv + 1.5 m zaxira
          const allowed = v * 1.0 + (v * v) / (2 * 5) + 1.5;
          const d = dist(st.triggerPos!, car);
          this.world.emergency = { shown: false, module: null };
          if (d > allowed) this.add("EMERGENCY_STOP_LATE", car, `To'xtash yo'li ${d.toFixed(1)} m (ruxsat: ${allowed.toFixed(1)} m)`);
          else this.notice("info", `To'xtash yo'li ${d.toFixed(1)} m — me'yorda.`);
        }
        break;
      }
      case "FINISH": {
        const cfg = m.cfg;
        const box = [cfg.length - 9, cfg.length - 2];
        const corners = obbCorners(car.body).map((p) => toLocal(m.frame, p));
        const inBox = corners.every((p) => p.a >= box[0] - 0.2 && p.a <= box[1] + 0.2 && Math.abs(p.l) <= 2.4);
        if (inBox && stopped && car.handbrake) {
          st.finishT ??= car.t;
          if (car.t - st.finishT > 600) {
            this.complete(m.index, car, false);
            if (this.opts.mode === "EXERCISE") this.finish(car.t, "Mashq yakunlandi");
            else this.finish(car.t, "Finish");
          }
        } else st.finishT = undefined;
        break;
      }
      default:
        break;
    }
  }

  /** Svetofor, temir yo'l, piyoda holatlarini vaqt bo'yicha yangilash */
  private updateWorld(car: CarSnapshot) {
    for (const m of this.track.modules) {
      const st = this.ex.get(m.index);
      if (m.cfg.type === "TRAFFIC_LIGHT") {
        if (!st?.lightTriggered || st.lightPhaseStart === undefined) {
          this.world.lights[m.index] = "green";
          continue;
        }
        const dt = car.t - st.lightPhaseStart;
        this.world.lights[m.index] = dt < LIGHT_YELLOW ? "yellow" : dt < LIGHT_YELLOW + LIGHT_RED ? "red" : dt < LIGHT_YELLOW + LIGHT_RED + LIGHT_RY ? "red-yellow" : "green";
      }
      if (m.cfg.type === "RAILWAY") {
        const rw = this.world.railway[m.index];
        if (st?.railStart === undefined) continue;
        const dt = (car.t - st.railStart) / 1000;
        // 0–1 s: chiroqlar; 2–5 s: shlagbaum tushadi; 5–13 s: poyezd; 13–16 s: shlagbaum ko'tariladi; 16.5 s: chiroqlar o'chadi
        rw.flashing = dt < 16.5;
        rw.barrier = dt < 2 ? 0 : dt < 5 ? (dt - 2) / 3 : dt < 13 ? 1 : dt < 16 ? 1 - (dt - 13) / 3 : 0;
        rw.trainPos = dt >= 5 && dt <= 13 ? (dt - 5) / 8 : null;
      }
      if (m.cfg.type === "CROSSWALK") {
        const ped = this.world.pedestrians[m.index];
        if (ped.phase === "crossing" && st?.pedStart !== undefined) {
          const total = m.width + 3;
          ped.progress = Math.min(1, ((car.t - st.pedStart) / 1000) * PED_SPEED / total);
          if (ped.progress >= 1) ped.phase = "done";
        }
      }
    }
  }

  // ---------------- yordamchilar ----------------
  private add(code: string, car: CarSnapshot, message?: string, moduleIndex?: number) {
    const rule = this.rules.get(code);
    if (!rule) return;
    const mi = moduleIndex ?? this.current;
    const m = this.track.modules[mi];
    const ev: SimEvent = {
      code,
      exerciseCode: m?.code ?? null,
      module: mi,
      tMs: Math.round(car.t),
      x: Math.round(car.x * 10) / 10,
      z: Math.round(car.z * 10) / 10,
      points: rule.points,
      severity: rule.severity,
      title: rule.titleUz,
      message,
    };
    this.events.push(ev);
    this.notice("error", `${rule.titleUz}${message ? ` — ${message}` : ""} (+${rule.points} ball)`, {
      code: rule.code,
      title: rule.titleUz,
      points: rule.points,
      severity: rule.severity,
    });
    if (this.isExam) {
      if (this.opts.grossErrorEndsExam && rule.severity === "GROSS") this.finish(car.t, "Qo'pol xato");
      else if (this.totalPenalty >= this.opts.failThreshold) this.finish(car.t, "Jarima ballari chegarasiga yetildi");
    }
  }

  private once(key: string, cond: boolean, car: CarSnapshot, code: string, message?: string) {
    if (cond && !this.episodes.get(key)) {
      this.episodes.set(key, true);
      this.add(code, car, message);
    }
  }

  /** Holat davom etayotgan bo'lsa qayta qayd etilmaydi; holat tugagach `reset` bilan qayta ochiladi */
  private episode(key: string, cond: boolean, car: CarSnapshot, code: string, message?: string) {
    if (cond) this.once(key, true, car, code, message);
    else if (key !== "speed" && key !== "line" && key !== "zone") this.reset(key);
  }

  private reset(key: string) {
    this.episodes.set(key, false);
  }

  private notice(kind: Notice["kind"], text: string, violation?: Notice["violation"]) {
    this.notices.push(violation ? { kind, text, violation } : { kind, text });
  }

  drainNotices(): Notice[] {
    const n = this.notices;
    this.notices = [];
    return n;
  }

  finish(t: number, reason: string) {
    if (this.finished) return;
    // Yakunlanmagan mashqlar
    for (const r of this.exercises) {
      if (r.status === "ACTIVE" || r.status === "PENDING") {
        if (this.isExam) {
          const m = this.track.modules[r.module];
          const rule = this.rules.get("EXERCISE_NOT_COMPLETED");
          if (rule && r.status === "ACTIVE" && reason !== "Finish") {
            this.events.push({ code: rule.code, exerciseCode: m.code, module: m.index, tMs: Math.round(t), x: 0, z: 0, points: rule.points, severity: rule.severity, title: rule.titleUz, message: EXERCISE_TITLES[r.code] });
          }
        }
        r.status = r.status === "ACTIVE" ? "FAILED" : "SKIPPED";
        r.finishedAtMs = r.status === "FAILED" ? t : null;
        r.penalty = this.events.filter((e) => e.module === r.module).reduce((s, e) => s + e.points, 0);
      }
    }
    this.finished = true;
    this.finishReason = reason;
    const allDone = this.exercises.every((e) => e.status === "PASSED" || e.status === "FAILED");
    this.passed = this.totalPenalty < this.opts.failThreshold && allDone && this.exercises.every((e) => e.status !== "SKIPPED");
    if (this.isExam) {
      this.notice("exam-end", "Imtihon yakunlandi");
      this.notice(this.passed ? "passed" : "failed", this.passed ? "Tabriklaymiz, imtihondan muvaffaqiyatli o'tdingiz" : "Imtihondan o'ta olmadingiz");
    } else {
      this.notice("exercise-done", "Mashq yakunlandi");
    }
  }
}

/** Server tomonida natijani qayta hisoblash: jarima ballari DB qoidalaridan olinadi */
export function scoreEvents(codes: string[], rules: Map<string, { points: number }>) {
  return codes.reduce((s, c) => s + (rules.get(c)?.points ?? 0), 0);
}
