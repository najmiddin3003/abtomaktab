/**
 * Trassa quruvchisi: TrackConfig → geometriya (yo'l qismlari, chiziqlar, to'siqlar, konuslar, mashq zonalari).
 * Sof funksiya — brauzerda (3D, minikarta), serverda (natijani tekshirish) va testlarda ishlatiladi.
 */
import { DEG, local, type Frame, type OBB, type V2, toLocal } from "../math";
import type { ExerciseCode, ModuleConfig, TrackConfig } from "./types";

export interface Marking {
  a: V2;
  b: V2;
  width: number;
  color: "white" | "yellow" | "red";
  dashed?: boolean;
}

export interface RoadPoly {
  pts: V2[];
  module: number;
}

export interface EdgeLine {
  a: V2;
  b: V2;
  module: number;
}

export type ObstacleKind = "parked-car" | "guard" | "pole" | "building" | "barrier-post";

export interface StaticObstacle {
  id: string;
  kind: ObstacleKind;
  obb: OBB;
  height: number;
  module: number;
  color?: string;
}

export interface ConeDef {
  id: string;
  x: number;
  z: number;
  module: number;
}

export interface ModuleInstance {
  index: number;
  cfg: ModuleConfig;
  code: ExerciseCode | null;
  /** Kirish kadri (mahalliy koordinatalar boshi) */
  frame: Frame;
  exit: Frame;
  width: number;
  entryLine: [V2, V2];
  exitLine: [V2, V2];
  polys: V2[][];
  /** Modul uzunligi marshrut bo'yicha (taxminiy) */
  length: number;
}

export interface BuiltTrack {
  config: TrackConfig;
  modules: ModuleInstance[];
  polys: RoadPoly[];
  edges: EdgeLine[];
  markings: Marking[];
  obstacles: StaticObstacle[];
  cones: ConeDef[];
  spawn: Frame;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Marshrut markaz chizig'i (minikarta va progress uchun) */
  centerline: V2[];
  totalLength: number;
}

/** Modulning qatnov qismi kengligi */
export function moduleWidth(cfg: ModuleConfig, roadWidth: number) {
  if (cfg.type === "TURN90") return cfg.width;
  if (cfg.type === "SLALOM") return roadWidth + 1;
  return roadWidth;
}

function rect(f: Frame, a0: number, a1: number, l0: number, l1: number): V2[] {
  return [local(f, a0, l0), local(f, a1, l0), local(f, a1, l1), local(f, a0, l1)];
}

function line(f: Frame, a0: number, l0: number, a1: number, l1: number): [V2, V2] {
  return [local(f, a0, l0), local(f, a1, l1)];
}

/** Silliq rampa funksiyasi: x<-s da 0, x>s da x, orasida kvadratik o'tish */
function softRamp(x: number, s: number) {
  if (x <= -s) return 0;
  if (x >= s) return x;
  return ((x + s) * (x + s)) / (4 * s);
}

/** Estakada profili: mahalliy a bo'yicha balandlik (burilish nuqtalari 0.8 m da silliqlangan) */
export function hillProfile(cfg: Extract<ModuleConfig, { type: "HILL" }>, a: number) {
  const s = 0.8;
  const k = cfg.height / cfg.ramp;
  const up0 = cfg.approach;
  const up1 = up0 + cfg.ramp;
  // Tushish rampasi silliq qismi bilan birga modul oxirigacha tugashi uchun s ga oldinroq boshlanadi
  const dn0 = up1 + cfg.top - s;
  const dn1 = dn0 + cfg.ramp;
  const h = k * (softRamp(a - up0, s) - softRamp(a - up1, s)) - k * (softRamp(a - dn0, s) - softRamp(a - dn1, s));
  return Math.max(0, Math.min(cfg.height, h));
}

export function hillLength(cfg: Extract<ModuleConfig, { type: "HILL" }>) {
  return cfg.approach + cfg.ramp * 2 + cfg.top;
}

export function buildTrack(config: TrackConfig): BuiltTrack {
  const W = config.roadWidth;
  let f: Frame = { x: 0, z: 0, h: 0 };
  const modules: ModuleInstance[] = [];
  const polys: RoadPoly[] = [];
  const edges: EdgeLine[] = [];
  const markings: Marking[] = [];
  const obstacles: StaticObstacle[] = [];
  const cones: ConeDef[] = [];
  const centerline: V2[] = [{ x: 0, z: 0 }];
  let spawn: Frame = { x: 0, z: 0, h: 0 };
  let total = 0;

  const addEdge = (m: number, pts: V2[]) => {
    for (let i = 0; i < pts.length - 1; i++) edges.push({ a: pts[i], b: pts[i + 1], module: m });
  };
  const edgeMark = (pts: V2[]) => {
    for (let i = 0; i < pts.length - 1; i++) markings.push({ a: pts[i], b: pts[i + 1], width: 0.15, color: "white" });
  };
  const straightEdges = (m: number, fr: Frame, a0: number, a1: number, w: number, gaps: [number, number][] = [], side: "both" | "left" | "right" = "both") => {
    const segs: [number, number][] = [];
    let cur = a0;
    for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
      if (g0 > cur) segs.push([cur, g0]);
      cur = Math.max(cur, g1);
    }
    if (cur < a1) segs.push([cur, a1]);
    for (const [s0, s1] of segs) {
      for (const l of side === "both" ? [w / 2, -w / 2] : side === "left" ? [w / 2] : [-w / 2]) {
        const pts = [local(fr, s0, l), local(fr, s1, l)];
        addEdge(m, pts);
        edgeMark(pts);
      }
    }
  };

  config.modules.forEach((cfg, i) => {
    const w = moduleWidth(cfg, W);
    const start = { ...f };
    const mPolys: V2[][] = [];
    let exit: Frame = f;
    let length = 0;
    let code: ExerciseCode | null = null;

    const straight = (L: number, gaps: [number, number][] = []) => {
      mPolys.push(rect(start, 0, L, -w / 2, w / 2));
      straightEdges(i, start, 0, L, w, gaps);
      exit = { ...local(start, L, 0), h: start.h };
      length = L;
    };

    switch (cfg.type) {
      case "STRAIGHT":
        straight(cfg.length);
        break;
      case "START": {
        code = "START";
        straight(cfg.length);
        spawn = { ...local(start, 3.2, 0), h: start.h };
        // Start maydonchasi
        for (const seg of [line(start, 0.6, -2, 0.6, 2), line(start, 6, -2, 6, 2), line(start, 0.6, -2, 6, -2), line(start, 0.6, 2, 6, 2)])
          markings.push({ a: seg[0], b: seg[1], width: 0.2, color: "yellow" });
        break;
      }
      case "FINISH": {
        code = "FINISH";
        straight(cfg.length);
        const a0 = cfg.length - 9;
        const a1 = cfg.length - 2;
        for (const seg of [line(start, a0, -2.2, a0, 2.2), line(start, a1, -2.2, a1, 2.2), line(start, a0, -2.2, a1, -2.2), line(start, a0, 2.2, a1, 2.2)])
          markings.push({ a: seg[0], b: seg[1], width: 0.2, color: "yellow" });
        break;
      }
      case "TURN": {
        const dir = cfg.dir === "left" ? 1 : -1;
        const ang = cfg.angle * DEG;
        const steps = Math.max(4, Math.ceil(cfg.angle / 5));
        const center = local(start, 0, dir * cfg.radius);
        const sec = (k: number) => {
          const t = (k / steps) * ang;
          const h = start.h + dir * t;
          // Markazdan nuqtaga radial vektor
          const fr: Frame = { x: center.x, z: center.z, h };
          const c = local(fr, 0, -dir * cfg.radius);
          return { c, l: local({ ...c, h }, 0, w / 2), r: local({ ...c, h }, 0, -w / 2), h };
        };
        const secs = Array.from({ length: steps + 1 }, (_, k) => sec(k));
        for (let k = 0; k < steps; k++) mPolys.push([secs[k].r, secs[k + 1].r, secs[k + 1].l, secs[k].l]);
        const lp = secs.map((s) => s.l);
        const rp = secs.map((s) => s.r);
        addEdge(i, lp);
        addEdge(i, rp);
        edgeMark(lp);
        edgeMark(rp);
        exit = { ...secs[steps].c, h: secs[steps].h };
        length = cfg.radius * ang;
        secs.forEach((s) => centerline.push(s.c));
        break;
      }
      case "CROSSWALK": {
        code = "CROSSWALK";
        straight(cfg.length);
        // Zebra (4 m) va undan 2 m oldin to'xtash chizig'i
        for (let l = -w / 2 + 0.5; l < w / 2 - 0.3; l += 0.9) {
          const p = line(start, cfg.crosswalkAt, l + 0.25, cfg.crosswalkAt + 4, l + 0.25);
          markings.push({ a: p[0], b: p[1], width: 0.5, color: "white" });
        }
        const sl = line(start, cfg.crosswalkAt - 2, -w / 2, cfg.crosswalkAt - 2, w / 2);
        markings.push({ a: sl[0], b: sl[1], width: 0.4, color: "white" });
        break;
      }
      case "HILL": {
        code = "HILL";
        const L = hillLength(cfg);
        straight(L);
        const zA = cfg.approach + cfg.stopZoneAt;
        for (const a of [zA - 0.6, zA + 0.6]) {
          const p = line(start, a, -w / 2, a, w / 2);
          markings.push({ a: p[0], b: p[1], width: 0.12, color: "yellow" });
        }
        // Estakada yon to'siqlari (qulab tushmaslik uchun)
        const up0 = cfg.approach + 1;
        const dn1 = L - 1;
        for (const s of [1, -1]) {
          const c = local(start, (up0 + dn1) / 2, s * (w / 2 + 0.35));
          obstacles.push({ id: `guard-${i}-${s}`, kind: "guard", obb: { x: c.x, z: c.z, h: start.h, hl: (dn1 - up0) / 2, hw: 0.12 }, height: cfg.height + 0.6, module: i });
        }
        break;
      }
      case "TURN90": {
        code = "TURN90";
        const dir = cfg.dir === "left" ? 1 : -1;
        const A = cfg.legA;
        // A yo'lak + burchak kvadrati
        mPolys.push(rect(start, 0, A + w, -w / 2, w / 2));
        // B yo'lak (burilish tomoniga)
        mPolys.push(dir < 0 ? rect(start, A, A + w, -w / 2 - cfg.legB, -w / 2) : rect(start, A, A + w, w / 2, w / 2 + cfg.legB));
        const outer = [local(start, 0, -dir * w / 2), local(start, A + w, -dir * w / 2), local(start, A + w, dir * (w / 2 + cfg.legB))];
        const inner = [local(start, 0, dir * w / 2), local(start, A, dir * w / 2), local(start, A, dir * (w / 2 + cfg.legB))];
        addEdge(i, outer);
        addEdge(i, inner);
        edgeMark(outer);
        edgeMark(inner);
        exit = { ...local(start, A + w / 2, dir * (w / 2 + cfg.legB)), h: start.h + dir * 90 * DEG };
        length = A + w / 2 + cfg.legB + w / 2;
        centerline.push(local(start, A + w / 2, 0));
        break;
      }
      case "BOX": {
        code = "BOX";
        const dir = cfg.dir === "left" ? 1 : -1;
        const off = cfg.offset;
        // Maydoncha: kirish yo'lagidan chiqish yo'lagigacha
        mPolys.push(dir < 0 ? rect(start, 0, cfg.depth, -off - w / 2, w / 2) : rect(start, 0, cfg.depth, -w / 2, off + w / 2));
        const outline = [local(start, 0, -dir * w / 2), local(start, cfg.depth, -dir * w / 2), local(start, cfg.depth, dir * (off + w / 2)), local(start, 0, dir * (off + w / 2))];
        const median = [local(start, 0, dir * w / 2), local(start, 0, dir * (off - w / 2))];
        addEdge(i, outline);
        addEdge(i, median);
        edgeMark(outline);
        edgeMark(median);
        exit = { ...local(start, 0, dir * off), h: start.h + Math.PI };
        length = cfg.depth * 2 + off;
        centerline.push(local(start, cfg.depth / 2, 0), local(start, cfg.depth / 2, dir * off));
        break;
      }
      case "TRAFFIC_LIGHT": {
        code = "TRAFFIC_LIGHT";
        const i0 = cfg.stopLineAt + 2;
        const i1 = i0 + W;
        mPolys.push(rect(start, 0, cfg.length, -w / 2, w / 2));
        straightEdges(i, start, 0, cfg.length, w, [[i0, i1]]);
        exit = { ...local(start, cfg.length, 0), h: start.h };
        length = cfg.length;
        // Kesib o'tuvchi yo'l (vizual + harakatlanish mumkin bo'lgan hudud)
        const cross = 22;
        mPolys.push(rect(start, i0, i1, w / 2, cross));
        mPolys.push(rect(start, i0, i1, -cross, -w / 2));
        for (const s of [1, -1]) {
          for (const a of [i0, i1]) {
            const pts = [local(start, a, s * w / 2), local(start, a, s * cross)];
            addEdge(i, pts);
            edgeMark(pts);
          }
        }
        const sl = line(start, cfg.stopLineAt, -w / 2, cfg.stopLineAt, w / 2);
        markings.push({ a: sl[0], b: sl[1], width: 0.4, color: "white" });
        const pc = local(start, cfg.stopLineAt + 1, -w / 2 - 0.9);
        obstacles.push({ id: `light-${i}`, kind: "pole", obb: { x: pc.x, z: pc.z, h: start.h, hl: 0.12, hw: 0.12 }, height: 4.2, module: i });
        break;
      }
      case "SLALOM": {
        code = "SLALOM";
        straight(cfg.length);
        for (let k = 0; k < cfg.cones; k++) {
          const p = local(start, cfg.firstConeAt + k * cfg.spacing, 0);
          cones.push({ id: `cone-${i}-${k}`, x: p.x, z: p.z, module: i });
        }
        break;
      }
      case "PARALLEL": {
        code = "PARALLEL";
        const b0 = cfg.bayAt;
        const b1 = cfg.bayAt + cfg.bayLength;
        mPolys.push(rect(start, 0, cfg.length, -w / 2, w / 2));
        mPolys.push(rect(start, b0, b1, -w / 2 - cfg.bayWidth, -w / 2));
        straightEdges(i, start, 0, cfg.length, w, [], "left");
        straightEdges(i, start, 0, cfg.length, w, [[b0, b1]], "right");
        const bay = [local(start, b0, -w / 2), local(start, b0, -w / 2 - cfg.bayWidth), local(start, b1, -w / 2 - cfg.bayWidth), local(start, b1, -w / 2)];
        addEdge(i, bay);
        edgeMark(bay);
        exit = { ...local(start, cfg.length, 0), h: start.h };
        length = cfg.length;
        // Joyning oldi va orqasida turgan avtomobillar
        for (const [k, a] of [[0, b0 - 2.7], [1, b1 + 2.7]] as const) {
          const c = local(start, a, -w / 2 - cfg.bayWidth / 2);
          obstacles.push({ id: `parked-${i}-${k}`, kind: "parked-car", obb: { x: c.x, z: c.z, h: start.h, hl: 2.2, hw: 0.88 }, height: 1.45, module: i, color: k ? "#9CA3AF" : "#B91C1C" });
        }
        break;
      }
      case "RAILWAY": {
        code = "RAILWAY";
        straight(cfg.length);
        const sl = line(start, cfg.railAt - 9, -w / 2, cfg.railAt - 9, w / 2);
        markings.push({ a: sl[0], b: sl[1], width: 0.4, color: "white" });
        const bp = local(start, cfg.railAt - 4, -w / 2 - 0.6);
        obstacles.push({ id: `barrier-post-${i}`, kind: "barrier-post", obb: { x: bp.x, z: bp.z, h: start.h, hl: 0.2, hw: 0.2 }, height: 1.2, module: i });
        break;
      }
      case "ACCEL": {
        code = "ACCEL";
        straight(cfg.length);
        const ml = line(start, cfg.markerAt, -w / 2, cfg.markerAt, w / 2);
        markings.push({ a: ml[0], b: ml[1], width: 0.3, color: "yellow", dashed: true });
        break;
      }
      case "EMERGENCY": {
        code = "EMERGENCY";
        straight(cfg.length);
        break;
      }
    }

    if (cfg.type !== "TURN") centerline.push({ x: exit.x, z: exit.z });

    const mod: ModuleInstance = {
      index: i,
      cfg,
      code,
      frame: start,
      exit,
      width: w,
      entryLine: line(start, 0, -w / 2 - 0.5, 0, w / 2 + 0.5),
      exitLine: [local(exit, 0, -w / 2 - 0.5), local(exit, 0, w / 2 + 0.5)],
      polys: mPolys,
      length,
    };
    modules.push(mod);
    mPolys.forEach((pts) => polys.push({ pts, module: i }));
    total += length;
    f = exit;
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of polys) for (const v of p.pts) {
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }
  return { config, modules, polys, edges, markings, obstacles, cones, spawn, bounds: { minX, maxX, minZ, maxZ }, centerline, totalLength: total };
}

/** Yer balandligi (faqat estakada yo'l qismida noldan farq qiladi) */
export function heightAt(track: BuiltTrack, x: number, z: number): number {
  for (const m of track.modules) {
    if (m.cfg.type !== "HILL") continue;
    const { a, l } = toLocal(m.frame, { x, z });
    if (Math.abs(l) <= m.width / 2 + 0.3 && a >= 0 && a <= hillLength(m.cfg)) return hillProfile(m.cfg, a);
  }
  return 0;
}

export function onRoad(track: BuiltTrack, p: V2): boolean {
  return track.polys.some((poly) => pointInPolygonFast(p, poly.pts));
}

function pointInPolygonFast(p: V2, poly: V2[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Konfiguratsiyadagi har bir mashq (START…FINISH) ro'yxati — tartib bilan */
export function exerciseList(track: BuiltTrack) {
  return track.modules.filter((m) => m.code !== null).map((m) => ({ code: m.code as ExerciseCode, module: m.index }));
}
