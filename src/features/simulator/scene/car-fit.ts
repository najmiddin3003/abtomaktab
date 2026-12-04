import * as THREE from "three";
import type { VehicleSpec } from "../vehicles";

/** Kamera va oynalar joylashuvi (avtomobilning mahalliy o'qlarida: +z — oldinga, +x — chapga, +y — yuqoriga) */
export interface CarLayout {
  eye: THREE.Vector3;
  mirrors: { left: THREE.Vector3; right: THREE.Vector3; rear: THREE.Vector3 };
}

type V3 = [number, number, number];
interface Box {
  min: V3;
  max: V3;
}

/**
 * GLB model sahnasining `extras.car` qismi (scripts/prepare-car-model.mts yozadi).
 * Barcha o'lchamlar model koordinatalarida (metr): yer — y=0, boshlang'ich nuqta — o'qlar o'rtasi.
 */
export interface GlbCarMeta {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  track: number;
  wheelRadius: number;
  wheels: Record<"FL" | "FR" | "RL" | "RR", V3>;
  mirrorL: Box;
  mirrorR: Box;
  dashboard: Box;
  seat: Box;
  backrest: Box;
  windshield: Box;
  console: Box;
  floor: Box;
  doorPanel: Box;
  cluster: { center: V3; normal: V3; width: number; height: number };
}

export function isGlbCarMeta(v: unknown): v is GlbCarMeta {
  const m = v as Partial<GlbCarMeta> | null;
  return !!m && typeof m.wheelbase === "number" && typeof m.wheelRadius === "number" && !!m.wheels?.FL && !!m.cluster && !!m.seat && !!m.windshield && !!m.mirrorL;
}

/** Vertikal cho'zilish chegarasi: model proporsiyalari ko'zga tashlanadigan darajada buzilmasin */
export const MAX_VERTICAL_STRETCH = 1.08;

export interface GlbFit {
  /** Kuzov masshtabi (model → avtomobil) */
  sx: number;
  sy: number;
  sz: number;
  /** Kuzovni pastga/yuqoriga siljitish: g'ildirak arkasi markazi g'ildirak markaziga to'g'ri kelsin */
  bodyY: number;
  /** G'ildiraklar uchun bir xil masshtab (shina doira bo'lib qolsin) */
  wheelScale: number;
  /** G'ildirak markazlari — fizika bilan bir xil (VehicleSpec: koleya, baza, radius) */
  wheels: Record<"FL" | "FR" | "RL" | "RR", THREE.Vector3>;
  /** Model koordinatasidagi nuqtadan avtomobil koordinatasiga */
  toCar: (p: THREE.Vector3 | V3) => THREE.Vector3;
  /** Model koordinatalaridagi kabina nuqtalari (kuzov guruhi ichida ishlatiladi) */
  cabin: {
    eye: THREE.Vector3;
    mirrorL: THREE.Vector3;
    mirrorR: THREE.Vector3;
    rearMirror: THREE.Vector3;
    /** Old oyna chizig'i: y balandlikdagi z (model koordinatasida) */
    windshieldZ: (y: number) => number;
  };
  layout: CarLayout;
  /** Natijaviy tashqi o'lchamlar (tekshiruv va hujjatlar uchun) */
  size: { length: number; width: number; height: number };
}

/**
 * Bitta GLB modelni VehicleSpec o'lchamlariga moslash.
 * - Baza (wheelbase) va kenglik aniq mos keladi: g'ildiraklar fizika hisoblaydigan nuqtalarda turadi va arkalarga tushadi.
 * - Balandlik spec'ga intiladi, lekin vertikal cho'zilish MAX_VERTICAL_STRETCH bilan cheklanadi.
 * - G'ildiraklar alohida, bir xil masshtabda (radius = spec.wheelRadius).
 */
export function glbFit(spec: VehicleSpec, m: GlbCarMeta): GlbFit {
  const sz = spec.wheelbase / m.wheelbase;
  const sx = spec.width / m.width;
  const archY = m.wheels.FL[1];
  const syWanted = (spec.height - spec.wheelRadius) / (m.height - archY);
  const sy = Math.min(syWanted, sz * MAX_VERTICAL_STRETCH);
  const bodyY = spec.wheelRadius - archY * sy;
  const toCar = (p: THREE.Vector3 | V3) => {
    const v = Array.isArray(p) ? new THREE.Vector3(...p) : p;
    return new THREE.Vector3(v.x * sx, v.y * sy + bodyY, v.z * sz);
  };

  const ws = m.windshield;
  const windshieldZ = (y: number) => ws.max[2] + ((y - ws.min[1]) * (ws.min[2] - ws.max[2])) / (ws.max[1] - ws.min[1]);
  // Haydovchi ko'zi: rul o'qida, o'rindiq ustidan ~0.68 m, suyanchiq yuqorisidan 0.25 m oldinda
  const eye = new THREE.Vector3(m.cluster.center[0], m.seat.max[1] + 0.68, m.backrest.min[2] + 0.25);
  const mirrorAt = (b: Box) => new THREE.Vector3((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, b.min[2] - 0.004);
  const mirrorL = mirrorAt(m.mirrorL);
  const mirrorR = mirrorAt(m.mirrorR);
  const rearY = eye.y + 0.14;
  const rearMirror = new THREE.Vector3(0, rearY, windshieldZ(rearY) - 0.08);

  const tw = spec.track / 2;
  const wb = spec.wheelbase / 2;
  const r = spec.wheelRadius;
  return {
    sx,
    sy,
    sz,
    bodyY,
    wheelScale: spec.wheelRadius / m.wheelRadius,
    wheels: {
      FL: new THREE.Vector3(tw, r, wb),
      FR: new THREE.Vector3(-tw, r, wb),
      RL: new THREE.Vector3(tw, r, -wb),
      RR: new THREE.Vector3(-tw, r, -wb),
    },
    toCar,
    cabin: { eye, mirrorL, mirrorR, rearMirror, windshieldZ },
    layout: { eye: toCar(eye), mirrors: { left: toCar(mirrorL), right: toCar(mirrorR), rear: toCar(rearMirror) } },
    size: { length: m.length * sz, width: m.width * sx, height: m.height * sy + bodyY },
  };
}
