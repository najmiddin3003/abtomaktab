/** Simulyator uchun 2D geometriya (x, z tekisligi). Barcha funksiyalar sof va testlanadi. */
export interface V2 {
  x: number;
  z: number;
}
export interface Frame {
  x: number;
  z: number;
  /** Yo'nalish burchagi (rad): oldinga = (sin h, cos h) */
  h: number;
}

export const DEG = Math.PI / 180;
export const v2 = (x: number, z: number): V2 => ({ x, z });
export const add = (a: V2, b: V2): V2 => ({ x: a.x + b.x, z: a.z + b.z });
export const sub = (a: V2, b: V2): V2 => ({ x: a.x - b.x, z: a.z - b.z });
export const scale = (a: V2, s: number): V2 => ({ x: a.x * s, z: a.z * s });
export const dot = (a: V2, b: V2) => a.x * b.x + a.z * b.z;
export const cross = (a: V2, b: V2) => a.x * b.z - a.z * b.x;
export const len = (a: V2) => Math.hypot(a.x, a.z);
export const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.z - b.z);

export const fwd = (h: number): V2 => ({ x: Math.sin(h), z: Math.cos(h) });
/** Chap tomon vektori (three.js o'ng qo'l koordinatalarida, yuqori = +y) */
export const leftOf = (h: number): V2 => ({ x: Math.cos(h), z: -Math.sin(h) });

/** Mahalliy (oldinga a, chapga l) koordinatalarni dunyo koordinatalariga o'tkazish */
export function local(f: Frame, a: number, l: number): V2 {
  const F = fwd(f.h);
  const L = leftOf(f.h);
  return { x: f.x + F.x * a + L.x * l, z: f.z + F.z * a + L.z * l };
}

/** Dunyo nuqtasini kadr mahalliy koordinatalariga (a — oldinga, l — chapga) */
export function toLocal(f: Frame, p: V2): { a: number; l: number } {
  const d = sub(p, f);
  return { a: dot(d, fwd(f.h)), l: dot(d, leftOf(f.h)) };
}

export function wrapAngle(a: number) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function pointInPolygon(p: V2, poly: V2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** Ikki kesma kesishadimi (p1→p2 va q1→q2) */
export function segmentsIntersect(p1: V2, p2: V2, q1: V2, q2: V2): boolean {
  const d1 = cross(sub(q2, q1), sub(p1, q1));
  const d2 = cross(sub(q2, q1), sub(p2, q1));
  const d3 = cross(sub(p2, p1), sub(q1, p1));
  const d4 = cross(sub(p2, p1), sub(q2, p1));
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/**
 * Harakat kesmasi p0→p1 chiziq a–b ni F yo'nalishida kesib o'tdimi (yarim ochiq: p0 chiziq orqasida,
 * p1 chiziqda yoki undan oldinda). Replay nuqtasi aynan chiziq ustiga tushganda ham kesish bir marta sanaladi.
 */
export function crossesLineForward(p0: V2, p1: V2, a: V2, b: V2, F: V2): boolean {
  const s0 = dot(F, sub(p0, a));
  const s1 = dot(F, sub(p1, a));
  if (!(s0 < 0 && s1 >= 0)) return false;
  const t = s0 / (s0 - s1);
  const hit = add(p0, scale(sub(p1, p0), t));
  const ab = sub(b, a);
  const u = dot(sub(hit, a), ab) / Math.max(1e-9, dot(ab, ab));
  return u >= 0 && u <= 1;
}

/** Kesma bo'yicha nuqtagacha eng qisqa masofa */
export function distToSegment(p: V2, a: V2, b: V2): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / Math.max(1e-9, dot(ab, ab))));
  return dist(p, add(a, scale(ab, t)));
}

/** Yo'naltirilgan to'rtburchak (OBB) */
export interface OBB {
  x: number;
  z: number;
  h: number;
  /** yarim uzunlik (oldinga) va yarim kenglik */
  hl: number;
  hw: number;
}

export function obbCorners(o: OBB): V2[] {
  const f = { x: o.x, z: o.z, h: o.h };
  return [local(f, o.hl, o.hw), local(f, o.hl, -o.hw), local(f, -o.hl, -o.hw), local(f, -o.hl, o.hw)];
}

/** SAT bo'yicha OBB kesishuvi. Kesishsa — itarish vektori (a ni b dan chiqarish uchun), aks holda null. */
export function obbOverlap(a: OBB, b: OBB): V2 | null {
  const ca = obbCorners(a);
  const cb = obbCorners(b);
  const axes = [fwd(a.h), leftOf(a.h), fwd(b.h), leftOf(b.h)];
  let minDepth = Infinity;
  let best: V2 = { x: 0, z: 0 };
  for (const ax of axes) {
    const pa = ca.map((p) => dot(p, ax));
    const pb = cb.map((p) => dot(p, ax));
    const aMin = Math.min(...pa);
    const aMax = Math.max(...pa);
    const bMin = Math.min(...pb);
    const bMax = Math.max(...pb);
    const overlap = Math.min(aMax, bMax) - Math.max(aMin, bMin);
    if (overlap <= 0) return null;
    if (overlap < minDepth) {
      minDepth = overlap;
      const dir = (aMin + aMax) / 2 < (bMin + bMax) / 2 ? -1 : 1;
      best = scale(ax, overlap * dir);
    }
  }
  return best;
}

export function smoothstep(e0: number, e1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Deterministik tasodifiy sonlar generatori */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
