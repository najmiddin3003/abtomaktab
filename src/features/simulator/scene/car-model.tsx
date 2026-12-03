"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Quality } from "../store";
import type { BodyStyle, VehicleSpec } from "../vehicles";

/**
 * Protsedural o'quv sedanlari (original modellar — real brend nusxasi emas). Kuzov vehicles.ts dagi
 * profil nuqtalaridan quriladi: kuzov, g'ildiraklar, chiroqlar,
 * salon (rul, priborlar paneli, pedallar, uzatmalar dastagi, qo'l tormozi, o'rindiqlar),
 * yon va salon oynalari (real vaqtda render qilinadi), tozalagichlar, haydovchi eshigi.
 * Mahalliy o'qlar: +z — oldinga, +x — chapga, +y — yuqoriga. Haydovchi chap tomonda (x = +0.37).
 */
export interface CarVisual {
  x: number;
  y: number;
  z: number;
  h: number;
  pitch: number;
  steerAngle: number;
  wheelSpin: number;
  throttle: number;
  brake: number;
  clutch: number;
  gear: string;
  transmission: "AT" | "MT";
  handbrake: boolean;
  door: boolean;
  signal: "left" | "right" | "hazard" | null;
  blinkOn: boolean;
  lights: boolean;
  wipers: boolean;
  braking: boolean;
  reversing: boolean;
  kmh: number;
  rpm: number;
  belt: boolean;
  engineOn: boolean;
  ignition: boolean;
}

export function createCarVisual(): CarVisual {
  return { x: 0, y: 0, z: 0, h: 0, pitch: 0, steerAngle: 0, wheelSpin: 0, throttle: 0, brake: 0, clutch: 0, gear: "P", transmission: "AT", handbrake: true, door: false, signal: null, blinkOn: false, lights: false, wipers: false, braking: false, reversing: false, kmh: 0, rpm: 0, belt: false, engineOn: false, ignition: false };
}

/** Kabinaning asosiy nuqtalari va kamera/oyna joylashuvi — avtomobil turiga qarab hisoblanadi */
export interface CarLayout {
  /** Interyerning bazaviy modelga nisbatan siljishi (bazaviy model: old oyna asosi z=1.0, y=0.95) */
  dz: number;
  dy: number;
  eye: THREE.Vector3;
  mirrors: { left: THREE.Vector3; right: THREE.Vector3; rear: THREE.Vector3 };
  cabinWidth: number;
  /** Old oyna chizig'i: y balandlikdagi z */
  windshieldZ: (y: number) => number;
  /** Orqa oyna (C-ustun) chizig'i: y balandlikdagi z */
  rearGlassZ: (y: number) => number;
  /** Yon chiziq (beltline) balandligi z nuqtada */
  beltY: (z: number) => number;
}

const layoutCache = new Map<string, CarLayout>();

export function carLayout(spec: VehicleSpec): CarLayout {
  const hit = layoutCache.get(spec.id);
  if (hit) return hit;
  const b = spec.body;
  const [cz, cy] = b.cowl;
  const [fz, fy] = b.roofFront;
  const [rz, ry] = b.roofRear;
  const [dz0, dy0] = b.deck;
  const windshieldZ = (y: number) => cz + ((fz - cz) * (y - cy)) / (fy - cy);
  const rearGlassZ = (y: number) => rz + ((dz0 - rz) * (ry - y)) / (ry - dy0);
  const beltY = (z: number) => cy + ((dy0 - cy) * (cz - z)) / (cz - dz0);
  const dz = cz - 1.0;
  const dy = cy - 0.95;
  const eye = new THREE.Vector3(0.37, 1.18 + dy, -0.2 + dz);
  const rearY = eye.y + 0.13;
  const half = spec.width / 2;
  const l: CarLayout = {
    dz,
    dy,
    eye,
    mirrors: {
      left: new THREE.Vector3(half + 0.12, cy + 0.05, cz - 0.22),
      right: new THREE.Vector3(-half - 0.12, cy + 0.05, cz - 0.22),
      rear: new THREE.Vector3(0, rearY, windshieldZ(rearY) - 0.07),
    },
    cabinWidth: spec.width - 2 * b.tumblehome,
    windshieldZ,
    rearGlassZ,
    beltY,
  };
  layoutCache.set(spec.id, l);
  return l;
}

/** Kvadratik Bezye nuqtasi */
function qb(a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
}

function roofControl(b: BodyStyle): [number, number] {
  return [(b.roofFront[0] + b.roofRear[0]) / 2, Math.max(b.roofFront[1], b.roofRear[1]) + b.roofBulge];
}

/** Old qism: bamper pastidan old oyna asosigacha (shakl yo'li davom ettiriladi) */
function frontCurve(s: THREE.Shape, b: BodyStyle) {
  const [nlz, nly] = b.noseLow;
  const [ntz, nty] = b.noseTop;
  const [hz, hy] = b.hoodFront;
  const [cz, cy] = b.cowl;
  s.quadraticCurveTo(ntz + 0.015, (nly + nty) / 2, ntz, nty);
  s.quadraticCurveTo(ntz - 0.01 - 0.03 * (1 - b.round), hy + 0.005, hz, hy);
  s.quadraticCurveTo((hz + cz) / 2, (hy + cy) / 2 + 0.02 + 0.02 * b.round, cz, cy);
  void nlz;
}

/** Orqa qism: orqa oyna asosidan bamper pastigacha */
function rearCurve(s: THREE.Shape, b: BodyStyle) {
  const [dz, dy] = b.deck;
  const [tz, ty] = b.tailTop;
  const [lz, ly] = b.tailLow;
  s.quadraticCurveTo((dz + tz) / 2, Math.max(dy, ty) + 0.012 + 0.012 * b.round, tz, ty);
  const r = 0.06 + 0.08 * b.round;
  s.quadraticCurveTo(lz - 0.005, ty - 0.01, lz, ty - r);
  s.quadraticCurveTo(lz - 0.012, (ty - r + ly) / 2, lz, ly);
}

/** Yon panel profili (g'ildirak arkalari bilan) */
function sideProfile(spec: VehicleSpec) {
  const b = spec.body;
  const s = new THREE.Shape();
  const ar = spec.wheelRadius + 0.1;
  const arch = (cz: number) => {
    const a = Math.asin(Math.min(0.95, (b.sill - spec.wheelRadius) / ar));
    s.lineTo(cz - Math.cos(a) * ar, b.sill);
    s.absarc(cz, spec.wheelRadius, ar, Math.PI - a, a, true);
  };
  const [lz] = b.tailLow;
  s.moveTo(lz + 0.08, b.sill);
  arch(-spec.wheelbase / 2);
  arch(spec.wheelbase / 2);
  s.lineTo(b.noseLow[0] - 0.08, b.sill);
  s.quadraticCurveTo(b.noseLow[0], b.sill, b.noseLow[0], b.noseLow[1]);
  frontCurve(s, b);
  s.lineTo(b.deck[0], b.deck[1]);
  rearCurve(s, b);
  s.quadraticCurveTo(lz, b.sill, lz + 0.08, b.sill);
  return s;
}

function extrudeX(shape: THREE.Shape, depth: number, x0: number, bevel = 0.03, curveSegments = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments });
  // Shakl tekisligi (x→z, y→y), ekstruziya o'qi −x tomonga
  g.rotateY(-Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}

function bodyGeometries(spec: VehicleSpec) {
  const b = spec.body;
  const L = carLayout(spec);
  const half = spec.width / 2;
  const panel = 0.09;
  const side = sideProfile(spec);
  // Old blok (kapot, bamper) va orqa blok (yukxona) — yon panellar orasida
  const front = new THREE.Shape();
  front.moveTo(b.cowl[0], 0.5);
  front.lineTo(b.noseLow[0], 0.5);
  frontCurve(front, b);
  front.closePath();
  const rear = new THREE.Shape();
  rear.moveTo(b.deck[0], 0.5);
  rear.lineTo(b.deck[0], b.deck[1]);
  rearCurve(rear, b);
  rear.lineTo(b.tailLow[0], 0.5);
  rear.closePath();
  const inner = spec.width - 2 * panel + 0.02;

  // Shisha kabina (old, orqa va yon oynalar)
  const rc = roofControl(b);
  const cabin = new THREE.Shape();
  cabin.moveTo(b.cowl[0], b.cowl[1] - 0.02);
  cabin.lineTo(b.roofFront[0], b.roofFront[1]);
  cabin.quadraticCurveTo(rc[0], rc[1], b.roofRear[0], b.roofRear[1]);
  cabin.lineTo(b.deck[0], b.deck[1] - 0.02);
  cabin.closePath();
  const cw = L.cabinWidth;

  // Tom — kabina yuqori egri chizig'i bo'ylab qalinlik bilan
  const N = 14;
  const top: [number, number][] = [];
  for (let i = 0; i <= N; i++) top.push(qb(b.roofFront, rc, b.roofRear, i / N));
  const roof = new THREE.Shape();
  const t0 = top[0];
  roof.moveTo(t0[0] + 0.01, t0[1] + 0.012);
  for (const p of top.slice(1)) roof.lineTo(p[0], p[1] + 0.014);
  for (const p of [...top].reverse()) roof.lineTo(p[0], p[1] - 0.035);
  roof.closePath();

  // Yon ramka: A/B/C ustunlar va tom yoni (kuzov rangi), oyna o'rinlari — teshik
  const frame = new THREE.Shape();
  frame.moveTo(b.cowl[0], b.cowl[1] - 0.01);
  frame.lineTo(b.roofFront[0], b.roofFront[1] + 0.01);
  for (const p of top.slice(1)) frame.lineTo(p[0], p[1] + 0.01);
  frame.lineTo(b.deck[0], b.deck[1] - 0.01);
  frame.closePath();
  const yt = Math.min(b.roofFront[1], b.roofRear[1]) - 0.075;
  const ybAt = (z: number) => L.beltY(z) + 0.03;
  const zf0 = L.windshieldZ(ybAt(b.cowl[0] - 0.1)) - 0.085;
  const zf1 = L.windshieldZ(yt) - 0.075;
  const frontWin = new THREE.Path();
  frontWin.moveTo(zf0, ybAt(zf0));
  frontWin.lineTo(b.bPillarZ + 0.05, ybAt(b.bPillarZ + 0.05));
  frontWin.lineTo(b.bPillarZ + 0.05, yt);
  frontWin.lineTo(zf1, yt);
  frontWin.closePath();
  const zr1 = L.rearGlassZ(yt) + 0.06 + b.cPillarWidth * 0.3;
  const zr0 = L.rearGlassZ(ybAt(b.deck[0]) + 0.02) + b.cPillarWidth;
  const rearWin = new THREE.Path();
  rearWin.moveTo(b.bPillarZ - 0.05, ybAt(b.bPillarZ - 0.05));
  rearWin.lineTo(zr0, ybAt(zr0));
  rearWin.lineTo(zr1, yt);
  rearWin.lineTo(b.bPillarZ - 0.05, yt);
  rearWin.closePath();
  frame.holes.push(frontWin, rearWin);

  return {
    left: extrudeX(side, panel, half - 0.03),
    right: extrudeX(side, panel, -half + panel + 0.03),
    front: extrudeX(front, inner, inner / 2, 0.02),
    rear: extrudeX(rear, inner, inner / 2, 0.02),
    cabin: extrudeX(cabin, cw - 0.01, (cw - 0.01) / 2, 0.01, 12),
    roof: extrudeX(roof, cw - 0.02, (cw - 0.02) / 2, 0.02),
    frameL: extrudeX(frame, 0.022, cw / 2 + 0.02, 0.006),
    frameR: extrudeX(frame, 0.022, -cw / 2 + 0.002, 0.006),
    windows: { yt, zf0, zf1, zr0, zr1 },
  };
}

/** Old yuzning y balandlikdagi z koordinatasi (taxminiy, chiroqlarni joylash uchun) */
function noseZAt(b: BodyStyle, y: number) {
  const [ntz, nty] = b.noseTop;
  const [hz, hy] = b.hoodFront;
  if (y <= nty) return ntz;
  const t = Math.min(1, (y - nty) / (hy - nty));
  return ntz - (ntz - hz) * t * t;
}

function tailZAt(b: BodyStyle, y: number) {
  const [tz, ty] = b.tailTop;
  const [lz] = b.tailLow;
  const r = 0.06 + 0.08 * b.round;
  if (y <= ty - r) return lz;
  const t = Math.min(1, (y - (ty - r)) / r);
  return lz + (tz - lz) * t * t;
}

function useGaugeCanvas() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 768;
    canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { canvas, tex, ctx: canvas.getContext("2d")! };
  }, []);
}

function drawGauge(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, value: number, max: number, step: number, label: string, red?: number) {
  const a0 = Math.PI * 0.75;
  const a1 = Math.PI * 2.25;
  g.lineWidth = 4;
  g.strokeStyle = "#3b4352";
  g.beginPath();
  g.arc(cx, cy, r, a0, a1);
  g.stroke();
  if (red) {
    g.strokeStyle = "#dc2626";
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy, r - 4, a0 + ((a1 - a0) * red) / max, a1);
    g.stroke();
  }
  g.fillStyle = "#e5e7eb";
  g.font = "600 17px Inter, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let v = 0; v <= max; v += step) {
    const a = a0 + ((a1 - a0) * v) / max;
    g.strokeStyle = "#cbd5e1";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4));
    g.lineTo(cx + Math.cos(a) * (r - 16), cy + Math.sin(a) * (r - 16));
    g.stroke();
    g.fillText(String(max > 20 ? v : v), cx + Math.cos(a) * (r - 32), cy + Math.sin(a) * (r - 32));
  }
  const a = a0 + ((a1 - a0) * Math.min(value, max)) / max;
  g.strokeStyle = "#f97316";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
  g.stroke();
  g.fillStyle = "#111827";
  g.beginPath();
  g.arc(cx, cy, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#94a3b8";
  g.font = "600 15px Inter, sans-serif";
  g.fillText(label, cx, cy + r * 0.5);
}

function drawDashboard(g: CanvasRenderingContext2D, s: CarVisual) {
  g.fillStyle = "#07090d";
  g.fillRect(0, 0, 768, 256);
  if (!s.ignition) {
    g.fillStyle = "#1f2937";
    g.font = "600 20px Inter, sans-serif";
    g.textAlign = "center";
    g.fillText("START/STOP — I", 384, 128);
    return;
  }
  drawGauge(g, 140, 135, 110, s.kmh, 200, 20, "km/soat");
  drawGauge(g, 628, 135, 110, s.rpm / 1000, 8, 1, "x1000 ayl/daq", 6.2);
  // Markaz: uzatma va indikatorlar
  g.textAlign = "center";
  g.fillStyle = "#f8fafc";
  g.font = "800 64px Inter, sans-serif";
  g.fillText(s.gear, 384, 118);
  g.font = "700 26px Inter, sans-serif";
  g.fillStyle = "#cbd5e1";
  g.fillText(`${Math.round(s.kmh)} km/soat`, 384, 170);
  const icon = (x: number, y: number, on: boolean, color: string, text: string) => {
    g.fillStyle = on ? color : "#1f2937";
    g.font = "800 20px Inter, sans-serif";
    g.fillText(text, x, y);
  };
  icon(300, 40, s.signal === "left" || s.signal === "hazard" ? s.blinkOn : false, "#22c55e", "◀");
  icon(468, 40, s.signal === "right" || s.signal === "hazard" ? s.blinkOn : false, "#22c55e", "▶");
  icon(330, 225, !s.belt, "#ef4444", "KAMAR");
  icon(420, 225, s.handbrake, "#ef4444", "(P)");
  icon(470, 225, !s.engineOn, "#f59e0b", "DVIG");
  icon(384, 40, s.lights, "#3b82f6", "≡D");
  icon(250, 225, s.door, "#ef4444", "ESHIK");
}

function Wheel({ front, side, spec, spinRef, steerRef }: { front: boolean; side: 1 | -1; spec: VehicleSpec; spinRef: React.RefObject<number>; steerRef: React.RefObject<number> }) {
  const steer = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  useFrame(() => {
    if (steer.current && front) steer.current.rotation.y = steerRef.current ?? 0;
    if (spin.current) spin.current.rotation.x = spinRef.current ?? 0;
  });
  const r = spec.wheelRadius;
  return (
    <group position={[(side * spec.track) / 2, r, ((front ? 1 : -1) * spec.wheelbase) / 2]}>
      <group ref={steer}>
        <group ref={spin}>
          <mesh rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[r, r, 0.2, 28]} />
            <meshStandardMaterial color="#121212" roughness={0.9} />
          </mesh>
          <mesh rotation-z={Math.PI / 2} position={[side * 0.101, 0, 0]}>
            <cylinderGeometry args={[r * 0.66, r * 0.66, 0.01, 22]} />
            <meshStandardMaterial color="#b8bec7" metalness={0.85} roughness={0.25} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[side * 0.105, 0, 0]} rotation-x={(k * Math.PI * 2) / 5}>
              <boxGeometry args={[0.012, r * 1.16, 0.045]} />
              <meshStandardMaterial color="#8b929c" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export function CarModel({ carRef, spec, quality, interior = true, mirrorsActive }: { carRef: React.RefObject<CarVisual>; spec: VehicleSpec; quality: Quality; interior?: boolean; mirrorsActive: React.RefObject<boolean> }) {
  const root = useRef<THREE.Group>(null);
  const pitchG = useRef<THREE.Group>(null);
  const wheelSteerL = useRef(0);
  const wheelSteerR = useRef(0);
  const spin = useRef(0);
  const steeringWheel = useRef<THREE.Group>(null);
  const door = useRef<THREE.Group>(null);
  const wiperL = useRef<THREE.Group>(null);
  const wiperR = useRef<THREE.Group>(null);
  const gearLever = useRef<THREE.Group>(null);
  const handbrake = useRef<THREE.Group>(null);
  const pedals = useRef<(THREE.Group | null)[]>([]);
  const b = spec.body;
  const L = carLayout(spec);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: b.color, metalness: 0.5, roughness: 0.3, clearcoat: quality === "low" ? 0 : 0.8, clearcoatRoughness: 0.12 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#0d1820", metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }),
      trim: new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.7 }),
      seam: new THREE.MeshStandardMaterial({ color: "#0b0c0e", roughness: 0.9 }),
      interior: new THREE.MeshStandardMaterial({ color: "#454a53", roughness: 0.85 }),
      seat: new THREE.MeshStandardMaterial({ color: "#5b616b", roughness: 0.95 }),
      headliner: new THREE.MeshStandardMaterial({ color: "#b8bdc4", roughness: 0.95 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c7ccd3", metalness: 0.9, roughness: 0.2 }),
      head: new THREE.MeshStandardMaterial({ color: "#f8fafc", emissive: "#fff6dc", emissiveIntensity: 0, toneMapped: false }),
      headHousing: new THREE.MeshStandardMaterial({ color: "#1f2328", metalness: 0.4, roughness: 0.3 }),
      tail: new THREE.MeshStandardMaterial({ color: "#7f1d1d", emissive: "#ff1a1a", emissiveIntensity: 0.2, toneMapped: false }),
      signalL: new THREE.MeshStandardMaterial({ color: "#7c4a03", emissive: "#ffa000", emissiveIntensity: 0, toneMapped: false }),
      signalR: new THREE.MeshStandardMaterial({ color: "#7c4a03", emissive: "#ffa000", emissiveIntensity: 0, toneMapped: false }),
      reverse: new THREE.MeshStandardMaterial({ color: "#d1d5db", emissive: "#ffffff", emissiveIntensity: 0, toneMapped: false }),
    }),
    [quality, b.color],
  );
  const geos = useMemo(() => bodyGeometries(spec), [spec]);
  useEffect(() => () => Object.values(geos).forEach((g) => g instanceof THREE.BufferGeometry && g.dispose()), [geos]);
  const gauge = useGaugeCanvas();
  const lastGauge = useRef(0);
  const headLight = useRef<THREE.SpotLight>(null);
  const headTarget = useMemo(() => new THREE.Object3D(), []);

  // Oyna render nishonlari
  const rtSize = quality === "low" ? 128 : quality === "medium" ? 256 : 512;
  const rts = useMemo(
    () => ({
      left: new THREE.WebGLRenderTarget(rtSize, Math.round(rtSize * 0.62)),
      right: new THREE.WebGLRenderTarget(rtSize, Math.round(rtSize * 0.62)),
      rear: new THREE.WebGLRenderTarget(rtSize * 2, Math.round(rtSize * 0.5)),
    }),
    [rtSize],
  );
  useEffect(() => () => Object.values(rts).forEach((r) => r.dispose()), [rts]);
  const mirrorCams = useMemo(() => {
    const mk = (fov: number, aspect: number) => new THREE.PerspectiveCamera(fov, aspect, 0.3, 300);
    return { left: mk(28, 1.6), right: mk(28, 1.6), rear: mk(30, 4) };
  }, []);
  const mirrorMeshes = useRef<THREE.Mesh[]>([]);
  const mirrorMats = useMemo(() => {
    const mk = (t: THREE.Texture) => {
      t.repeat.set(-1, 1);
      t.offset.set(1, 0);
      return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    };
    return { left: mk(rts.left.texture), right: mk(rts.right.texture), rear: mk(rts.rear.texture) };
  }, [rts]);
  const frameNo = useRef(0);
  const { gl, scene } = useThree();

  useFrame((state, dt) => {
    const s = carRef.current;
    if (!s || !root.current) return;
    root.current.position.set(s.x, s.y, s.z);
    root.current.rotation.y = s.h;
    if (pitchG.current) pitchG.current.rotation.x = -s.pitch;
    // Ackermann: ichki g'ildirak ko'proq buriladi
    const k = Math.tan(s.steerAngle);
    wheelSteerL.current = Math.atan(k / (1 - k * 0.3));
    wheelSteerR.current = Math.atan(k / (1 + k * 0.3));
    spin.current = s.wheelSpin;
    if (steeringWheel.current) steeringWheel.current.rotation.z = -s.steerAngle * 14;
    if (door.current) door.current.rotation.y = THREE.MathUtils.damp(door.current.rotation.y, s.door ? 1.05 : 0, 6, dt);
    const wipeA = s.wipers ? Math.abs(Math.sin(state.clock.elapsedTime * 2.6)) * 1.6 : 0;
    if (wiperL.current) wiperL.current.rotation.z = THREE.MathUtils.damp(wiperL.current.rotation.z, wipeA, 12, dt);
    if (wiperR.current) wiperR.current.rotation.z = THREE.MathUtils.damp(wiperR.current.rotation.z, wipeA, 12, dt);
    if (handbrake.current) handbrake.current.rotation.x = THREE.MathUtils.damp(handbrake.current.rotation.x, s.handbrake ? -0.55 : -0.05, 10, dt);
    if (gearLever.current) {
      const pos: Record<string, [number, number]> = s.transmission === "AT"
        ? { P: [0, 0.25], R: [0, 0.12], N: [0, 0], D: [0, -0.15] }
        : { "1": [0.12, 0.18], "2": [0.12, -0.18], "3": [0, 0.18], "4": [0, -0.18], "5": [-0.12, 0.18], R: [-0.12, -0.18], N: [0, 0] };
      const key = s.gear.startsWith("D") ? "D" : s.gear;
      const [gx, gz] = pos[key] ?? [0, 0];
      gearLever.current.rotation.x = THREE.MathUtils.damp(gearLever.current.rotation.x, gz, 14, dt);
      gearLever.current.rotation.z = THREE.MathUtils.damp(gearLever.current.rotation.z, -gx, 14, dt);
    }
    const pv = [s.clutch, s.brake, s.throttle];
    pedals.current.forEach((p, i) => {
      if (p) p.rotation.x = -(s.transmission === "AT" && i === 0 ? 0 : pv[i]) * 0.45;
    });
    // Chiroqlar
    const blinkL = (s.signal === "left" || s.signal === "hazard") && s.blinkOn;
    const blinkR = (s.signal === "right" || s.signal === "hazard") && s.blinkOn;
    mats.signalL.emissiveIntensity = blinkL ? 3 : 0;
    mats.signalR.emissiveIntensity = blinkR ? 3 : 0;
    mats.head.emissiveIntensity = s.lights ? 2.5 : s.engineOn ? 0.4 : 0;
    mats.tail.emissiveIntensity = s.braking ? 3 : s.lights ? 0.9 : 0.15;
    mats.reverse.emissiveIntensity = s.reversing ? 2 : 0;
    if (headLight.current) headLight.current.intensity = s.lights ? 60 : 0;

    // Priborlar paneli (~12 Hz)
    if (interior && state.clock.elapsedTime - lastGauge.current > 0.08) {
      lastGauge.current = state.clock.elapsedTime;
      drawDashboard(gauge.ctx, s);
      gauge.tex.needsUpdate = true;
    }

    // Oynalarni render qilish (sifat darajasiga qarab har kadrda yoki kamroq)
    frameNo.current++;
    const every = quality === "low" ? 3 : quality === "medium" ? 2 : 1;
    if (mirrorsActive.current && frameNo.current % every === 0) {
      root.current.updateMatrixWorld();
      mirrorMeshes.current.forEach((m) => m && (m.visible = false));
      const prevTarget = gl.getRenderTarget();
      for (const key of ["left", "right", "rear"] as const) {
        const cam = mirrorCams[key];
        const p = L.mirrors[key].clone();
        if (key !== "rear") p.z -= 0.05;
        cam.position.copy(root.current.localToWorld(p));
        const yaw = key === "left" ? -0.22 : key === "right" ? 0.22 : 0;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.04, s.h + yaw, 0, "YXZ"));
        // Kamera −z ga qaraydi: avtomobil +z ga qaraganda oyna orqaga qaraydi
        cam.quaternion.copy(q);
        cam.updateMatrixWorld();
        gl.setRenderTarget(rts[key]);
        gl.render(scene, cam);
      }
      gl.setRenderTarget(prevTarget);
      mirrorMeshes.current.forEach((m) => m && (m.visible = true));
    }
  });

  const shadows = quality !== "low";
  const half = spec.width / 2;
  const ar = spec.wheelRadius + 0.1;
  const frontDoorZ = spec.wheelbase / 2 - ar - 0.07;
  const rearDoorZ = -spec.wheelbase / 2 + ar + 0.02;
  const beltAt = (z: number) => L.beltY(z);
  const doorTop = beltAt(b.bPillarZ) - 0.02;
  const doorH = doorTop - (b.sill + 0.06);
  const hlZ = noseZAt(b, b.headlight.y);
  const tlZ = tailZAt(b, b.taillight.y);
  const wsAngle = Math.atan2(b.roofFront[1] - b.cowl[1], b.cowl[0] - b.roofFront[0]);
  // Orqa o'rindiq suyanchig'i orqa oyna chizig'idan oldinda va pastda bo'ladi
  const rearBackTop = Math.min(b.deck[1] + 0.16, b.roofRear[1] - 0.3);
  const rearBackZ = L.rearGlassZ(rearBackTop) + 0.12;
  const rearBenchZ = rearBackZ + 0.24;
  const seamX = half + 0.004;
  return (
    <group ref={root}>
      <group ref={pitchG}>
        {(["left", "right", "front", "rear"] as const).map((k) => (
          <mesh key={k} geometry={geos[k]} material={mats.body} castShadow={shadows} receiveShadow />
        ))}
        <mesh geometry={geos.cabin} material={mats.glass} />
        <mesh geometry={geos.roof} material={mats.body} castShadow={shadows} />
        <mesh geometry={geos.frameL} material={mats.body} castShadow={shadows} />
        <mesh geometry={geos.frameR} material={mats.body} castShadow={shadows} />

        {/* Eshik choklari, tutqichlar, yon molding */}
        {[1, -1].map((sx) => (
          <group key={`side${sx}`}>
            {[frontDoorZ, b.bPillarZ, rearDoorZ].map((z) => (
              <mesh key={z} position={[sx * seamX, (b.sill + 0.06 + beltAt(z)) / 2, z]} material={mats.seam}>
                <boxGeometry args={[0.004, beltAt(z) - b.sill - 0.08, 0.008]} />
              </mesh>
            ))}
            {[b.bPillarZ + 0.14, rearDoorZ + 0.14].map((z) => (
              <mesh key={`hd${z}`} position={[sx * (half + 0.012), beltAt(z) - 0.1, z]} material={b.sideMoldingY ? mats.chrome : mats.body}>
                <boxGeometry args={[0.02, 0.035, 0.14]} />
              </mesh>
            ))}
            {b.sideMoldingY > 0 && (
              <mesh position={[sx * (half + 0.006), b.sideMoldingY, (frontDoorZ + rearDoorZ) / 2]} material={mats.trim}>
                <boxGeometry args={[0.012, 0.04, frontDoorZ - rearDoorZ]} />
              </mesh>
            )}
            {/* Oyna pastidagi qora chiziq */}
            <mesh position={[sx * (L.cabinWidth / 2 + 0.012), beltAt((b.cowl[0] + b.deck[0]) / 2) + 0.012, (b.cowl[0] + b.deck[0]) / 2]} rotation-x={Math.atan2(b.deck[1] - b.cowl[1], b.cowl[0] - b.deck[0])} material={mats.trim}>
              <boxGeometry args={[0.02, 0.018, b.cowl[0] - b.deck[0] - 0.1]} />
            </mesh>
          </group>
        ))}

        {/* Old chiroqlar (korpus + nur manbai), burilish ko'rsatkichlari */}
        {[1, -1].map((sx) => (
          <group key={`hl${sx}`} position={[sx * b.headlight.x, b.headlight.y, hlZ - 0.01]} rotation-x={b.headlight.tilt}>
            <mesh material={mats.headHousing}>
              <boxGeometry args={[b.headlight.w, b.headlight.h, 0.12]} />
            </mesh>
            <mesh position={[sx * -0.04, 0, 0.062]} material={mats.head}>
              <boxGeometry args={[b.headlight.w * 0.55, b.headlight.h * 0.62, 0.01]} />
            </mesh>
            <mesh position={[sx * (b.headlight.w / 2 - 0.045), 0, 0.058]} material={sx > 0 ? mats.signalL : mats.signalR}>
              <boxGeometry args={[0.07, b.headlight.h * 0.6, 0.03]} />
            </mesh>
          </group>
        ))}
        {/* Panjara */}
        <mesh position={[0, b.grille.y, noseZAt(b, b.grille.y) + 0.01]} material={mats.trim}>
          <boxGeometry args={[b.grille.w, b.grille.h, 0.06]} />
        </mesh>
        <mesh position={[0, b.grille.y + b.grille.h / 2 - 0.015, noseZAt(b, b.grille.y) + 0.045]} material={mats.chrome}>
          <boxGeometry args={[b.grille.w * 0.9, 0.012, 0.01]} />
        </mesh>
        {/* Orqa chiroqlar */}
        {[1, -1].map((sx) => (
          <group key={`tl${sx}`} position={[sx * b.taillight.x, b.taillight.y, tlZ - 0.005]}>
            <mesh material={mats.tail}>
              <boxGeometry args={[b.taillight.w, b.taillight.h, 0.08]} />
            </mesh>
            <mesh position={[sx * (b.taillight.w / 2 - 0.05), 0, -0.002]} material={sx > 0 ? mats.signalL : mats.signalR}>
              <boxGeometry args={[0.08, b.taillight.h * 0.8, 0.082]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, b.taillight.y - 0.02, tailZAt(b, b.taillight.y - 0.02) - 0.01]} material={mats.reverse}>
          <boxGeometry args={[0.16, 0.05, 0.06]} />
        </mesh>
        {/* Bamper qoplamalari va raqam o'rni */}
        {b.lowerTrim && (
          <>
            <mesh position={[0, b.noseLow[1] + 0.03, b.noseLow[0] - 0.005]} material={mats.trim}>
              <boxGeometry args={[spec.width - 0.3, 0.08, 0.08]} />
            </mesh>
            <mesh position={[0, b.tailLow[1] + 0.03, b.tailLow[0] + 0.005]} material={mats.trim}>
              <boxGeometry args={[spec.width - 0.3, 0.08, 0.08]} />
            </mesh>
          </>
        )}
        <mesh position={[0, (b.noseLow[1] + b.noseTop[1]) / 2 - 0.03, b.noseTop[0] + 0.035]}>
          <boxGeometry args={[0.52, 0.11, 0.01]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0, b.tailLow[1] + 0.17, b.tailLow[0] - 0.035]}>
          <boxGeometry args={[0.52, 0.11, 0.01]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <spotLight ref={headLight} position={[0, b.headlight.y, b.noseTop[0] + 0.1]} angle={0.5} penumbra={0.5} distance={60} intensity={0} target={headTarget} color="#fff3d6" />
        <primitive object={headTarget} position={[0, 0, 12]} />

        {/* Haydovchi eshigi (chap) — oshiq-moshiq old chetida */}
        <group ref={door} position={[half + 0.012, 0, frontDoorZ]}>
          <mesh position={[0, b.sill + 0.06 + doorH / 2, (b.bPillarZ - frontDoorZ) / 2]} material={mats.body} castShadow={shadows}>
            <boxGeometry args={[0.025, doorH, frontDoorZ - b.bPillarZ - 0.01]} />
          </mesh>
          <mesh position={[-0.026, b.sill + 0.06 + doorH / 2, (b.bPillarZ - frontDoorZ) / 2]} material={mats.interior}>
            <boxGeometry args={[0.025, doorH - 0.02, frontDoorZ - b.bPillarZ - 0.06]} />
          </mesh>
        </group>

        {/* Yon oynalar korpusi va oyna sirtlari */}
        {(["left", "right"] as const).map((k) => {
          const p = L.mirrors[k];
          const sx = k === "left" ? 1 : -1;
          return (
            <group key={k} position={[p.x, p.y, p.z]}>
              <mesh position={[sx * 0.02, 0, 0.04]} material={mats.body}>
                <boxGeometry args={[0.2, 0.13, 0.08]} />
              </mesh>
              <mesh position={[-sx * 0.08, -0.02, 0.06]} material={mats.trim}>
                <boxGeometry args={[0.12, 0.03, 0.03]} />
              </mesh>
              <mesh ref={(m) => { if (m) mirrorMeshes.current[k === "left" ? 0 : 1] = m; }} position={[sx * 0.02, 0, -0.002]} rotation-y={Math.PI + (k === "left" ? -0.25 : 0.25)} material={mirrorMats[k]}>
                <planeGeometry args={[0.18, 0.11]} />
              </mesh>
            </group>
          );
        })}

        {/* Tozalagichlar */}
        {[[0.35, wiperL], [-0.15, wiperR]].map(([x, ref], i) => (
          <group key={i} position={[x as number, b.cowl[1] + 0.035, b.cowl[0] - 0.03]} rotation-x={-(Math.PI / 2 - wsAngle)}>
            <group ref={ref as React.RefObject<THREE.Group>}>
              <mesh position={[0.25, 0, 0.01]} material={mats.trim}>
                <boxGeometry args={[0.5, 0.015, 0.02]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* G'ildiraklar */}
        <Wheel front side={1} spec={spec} spinRef={spin} steerRef={wheelSteerL} />
        <Wheel front side={-1} spec={spec} spinRef={spin} steerRef={wheelSteerR} />
        <Wheel front={false} side={1} spec={spec} spinRef={spin} steerRef={wheelSteerL} />
        <Wheel front={false} side={-1} spec={spec} spinRef={spin} steerRef={wheelSteerR} />

        {interior && (
          <group>
            {/* Shift qoplamasi */}
            <mesh position={[0, Math.min(b.roofFront[1], b.roofRear[1]) - 0.045, (b.roofFront[0] + b.roofRear[0]) / 2]} material={mats.headliner}>
              <boxGeometry args={[L.cabinWidth - 0.06, 0.01, b.roofFront[0] - b.roofRear[0] - 0.06]} />
            </mesh>
            {/* Orqa o'rindiq — orqa oyna chizig'idan hisoblanadi */}
            <mesh position={[0, 0.62, rearBenchZ]} material={mats.seat}>
              <boxGeometry args={[spec.width - 0.34, 0.14, 0.44]} />
            </mesh>
            <mesh position={[0, (0.66 + rearBackTop) / 2, rearBackZ]} rotation-x={-0.15} material={mats.seat}>
              <boxGeometry args={[spec.width - 0.34, rearBackTop - 0.66, 0.12]} />
            </mesh>
            {/* Orqa tokcha */}
            <mesh position={[0, b.deck[1] - 0.02, (rearBackZ + b.deck[0]) / 2 - 0.03]} material={mats.trim}>
              <boxGeometry args={[spec.width - 0.3, 0.02, Math.max(0.05, rearBackZ - b.deck[0] - 0.08)]} />
            </mesh>
            {/* Pol va eshik qoplamalari */}
            <mesh position={[0, 0.36, -0.2]} material={mats.interior}>
              <boxGeometry args={[spec.width - 0.14, 0.04, 2.6]} />
            </mesh>
            {[1, -1].map((sx) => (
              <mesh key={sx} position={[sx * (half - 0.06), 0.66, -0.25]} material={mats.interior}>
                <boxGeometry args={[0.04, 0.58, 2.3]} />
              </mesh>
            ))}
            <group position={[0, L.dy, L.dz]}>
            {/* Torpedo */}
            <mesh position={[0, 0.86, 0.78]} material={mats.interior}>
              <boxGeometry args={[1.6, 0.22, 0.42]} />
            </mesh>
            <mesh position={[0, 0.98, 0.84]} rotation-x={-0.25} material={mats.trim}>
              <boxGeometry args={[1.58, 0.04, 0.5]} />
            </mesh>
            {/* Priborlar paneli */}
            <mesh position={[0.37, 0.995, 0.6]} material={mats.trim}>
              <boxGeometry args={[0.46, 0.17, 0.12]} />
            </mesh>
            <mesh position={[0.37, 0.995, 0.538]} rotation-y={Math.PI}>
              <planeGeometry args={[0.42, 0.14]} />
              <meshBasicMaterial map={gauge.tex} toneMapped={false} />
            </mesh>
            {/* Rul */}
            <group position={[0.37, 0.93, 0.36]} rotation-x={0.42}>
              <mesh position={[0, 0, 0.12]} rotation-x={Math.PI / 2} material={mats.trim}>
                <cylinderGeometry args={[0.03, 0.04, 0.25, 10]} />
              </mesh>
              <group ref={steeringWheel}>
                <mesh material={mats.trim}>
                  <torusGeometry args={[0.185, 0.022, 10, 36]} />
                </mesh>
                <mesh material={mats.trim}>
                  <cylinderGeometry args={[0.055, 0.055, 0.04, 16]} />
                </mesh>
                <mesh position={[0, 0, 0]} rotation-x={Math.PI / 2} material={mats.trim}>
                  <cylinderGeometry args={[0.06, 0.06, 0.04, 16]} />
                </mesh>
                {[0, 2.2, -2.2].map((a) => (
                  <mesh key={a} rotation-z={a} position={[Math.sin(-a) * 0.09, Math.cos(a) * -0.09 * (a === 0 ? 1 : 0.5), 0]} material={mats.trim}>
                    <boxGeometry args={[0.03, 0.15, 0.015]} />
                  </mesh>
                ))}
                <mesh position={[0, 0.17, 0.006]} material={mats.chrome}>
                  <boxGeometry args={[0.03, 0.02, 0.01]} />
                </mesh>
              </group>
            </group>
            {/* Markaziy konsol, uzatmalar dastagi, qo'l tormozi */}
            <mesh position={[0, 0.5, 0.3]} material={mats.interior}>
              <boxGeometry args={[0.24, 0.3, 0.9]} />
            </mesh>
            <group ref={gearLever} position={[0, 0.66, 0.42]}>
              <mesh position={[0, 0.1, 0]} material={mats.trim}>
                <cylinderGeometry args={[0.012, 0.015, 0.2, 8]} />
              </mesh>
              <mesh position={[0, 0.21, 0]} material={mats.trim}>
                <sphereGeometry args={[0.03, 12, 10]} />
              </mesh>
            </group>
            <group ref={handbrake} position={[0.0, 0.66, 0.05]}>
              <mesh position={[0, 0.02, -0.12]} material={mats.trim}>
                <boxGeometry args={[0.04, 0.035, 0.26]} />
              </mesh>
            </group>
            {/* Pedallar */}
            {[0.52, 0.38, 0.25].map((x, i) => (
              <group key={i} ref={(g) => { pedals.current[i] = g; }} position={[x, 0.62, 0.62]} visible={!(i === 0 && carRef.current?.transmission === "AT")}>
                <mesh position={[0, -0.14, 0.04]} material={mats.chrome}>
                  <boxGeometry args={[i === 1 ? 0.09 : 0.06, 0.08, 0.015]} />
                </mesh>
                <mesh position={[0, -0.07, 0.04]} material={mats.trim}>
                  <boxGeometry args={[0.015, 0.14, 0.015]} />
                </mesh>
              </group>
            ))}
            {/* Old o'rindiqlar */}
            {[0.37, -0.37].map((x) => (
              <group key={x} position={[x, 0, -0.45]}>
                <mesh position={[0, 0.55, 0]} material={mats.seat}>
                  <boxGeometry args={[0.5, 0.12, 0.52]} />
                </mesh>
                <mesh position={[0, 0.88, -0.25]} rotation-x={-0.18} material={mats.seat}>
                  <boxGeometry args={[0.48, 0.58, 0.1]} />
                </mesh>
                <mesh position={[0, 1.23, -0.3]} material={mats.seat}>
                  <boxGeometry args={[0.24, 0.15, 0.09]} />
                </mesh>
              </group>
            ))}
            </group>
            {/* Salon oynasi */}
            <group position={[L.mirrors.rear.x, L.mirrors.rear.y, L.mirrors.rear.z]}>
              <mesh position={[0, 0.06, 0.03]} material={mats.trim}>
                <boxGeometry args={[0.02, 0.08, 0.02]} />
              </mesh>
              <mesh material={mats.trim}>
                <boxGeometry args={[0.27, 0.075, 0.03]} />
              </mesh>
              <mesh ref={(m) => { if (m) mirrorMeshes.current[2] = m; }} position={[0, 0, -0.016]} rotation-y={Math.PI} material={mirrorMats.rear}>
                <planeGeometry args={[0.25, 0.062]} />
              </mesh>
            </group>
          </group>
        )}
      </group>
    </group>
  );
}
