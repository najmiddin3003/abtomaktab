"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Quality } from "../store";
import type { VehicleSpec } from "../vehicles";
import type { CarLayout } from "./car-fit";

/**
 * Avtomobil modellarining (GLB va protsedural) umumiy qismlari: holat, priborlar paneli,
 * real vaqtda render qilinadigan oynalar, pedallar, uzatmalar dastagi, qo'l tormozi, salon oynasi.
 * Mahalliy o'qlar: +z — oldinga, +x — chapga, +y — yuqoriga. Haydovchi chap tomonda.
 */
export interface CarVisual {
  x: number;
  y: number;
  z: number;
  h: number;
  pitch: number;
  /** Kuzov tebranishi (faqat ko'rinish, g'ildiraklarga ta'sir qilmaydi): yon engashish (rad, + — chap tomon ko'tariladi)
   *  va bo'ylama cho'kish (rad, + — burun ko'tariladi) */
  roll: number;
  dive: number;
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
  return { x: 0, y: 0, z: 0, h: 0, pitch: 0, roll: 0, dive: 0, steerAngle: 0, wheelSpin: 0, throttle: 0, brake: 0, clutch: 0, gear: "P", transmission: "AT", handbrake: true, door: false, signal: null, blinkOn: false, lights: false, wipers: false, braking: false, reversing: false, kmh: 0, rpm: 0, belt: false, engineOn: false, ignition: false };
}

export interface CarModelProps {
  carRef: React.RefObject<CarVisual>;
  spec: VehicleSpec;
  quality: Quality;
  mirrorsActive: React.RefObject<boolean>;
  /** Joriy model kabinasining kamera/oyna nuqtalari shu yerga yoziladi (CameraRig o'qiydi) */
  layoutRef?: React.RefObject<CarLayout>;
  /** Haydovchi o'rnidan ko'rinish: oynalar shaffofroq */
  inside?: boolean;
}

/** Chiroqlar holati (ikkala model uchun bir xil qoida) */
export function lampLevels(s: CarVisual) {
  return {
    blinkL: (s.signal === "left" || s.signal === "hazard") && s.blinkOn,
    blinkR: (s.signal === "right" || s.signal === "hazard") && s.blinkOn,
    head: s.lights ? 2.5 : s.engineOn ? 0.4 : 0,
    tail: s.braking ? 3 : s.lights ? 0.9 : 0.15,
    reverse: s.reversing ? 2 : 0,
    beam: s.lights ? 60 : 0,
  };
}

/** Ackermann: ichki g'ildirak ko'proq buriladi */
export function ackermann(steer: number) {
  const k = Math.tan(steer);
  return { left: Math.atan(k / (1 - k * 0.3)), right: Math.atan(k / (1 + k * 0.3)) };
}

/** Tozalagichlar burchagi (0 — pastda) */
export function wiperAngle(s: CarVisual, t: number) {
  return s.wipers ? Math.abs(Math.sin(t * 2.6)) * 1.6 : 0;
}

export function useGaugeCanvas() {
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

export function drawDashboard(g: CanvasRenderingContext2D, s: CarVisual) {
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


/** Priborlar panelini ~12 Hz da qayta chizish */
export function useDashboard(carRef: React.RefObject<CarVisual>, enabled = true) {
  const gauge = useGaugeCanvas();
  const last = useRef(0);
  useFrame((state) => {
    const s = carRef.current;
    if (!enabled || !s || state.clock.elapsedTime - last.current < 0.08) return;
    last.current = state.clock.elapsedTime;
    drawDashboard(gauge.ctx, s);
    gauge.tex.needsUpdate = true;
  });
  return gauge.tex;
}

/**
 * Yon va salon oynalari: avtomobil nuqtalaridan orqaga qaragan kameralar render-target'ga chiziladi.
 * `bind(i)` — oyna sirti (0 — chap, 1 — o'ng, 2 — salon oynasi): oyna render qilinayotganda yashiriladi.
 * Avtomobil pozitsiyasi yangilangandan keyin chaqirilishi uchun hook komponentning asosiy useFrame'idan keyin chaqiriladi.
 */
export function useMirrorRig(rootRef: React.RefObject<THREE.Object3D | null>, carRef: React.RefObject<CarVisual>, layout: CarLayout, quality: Quality, mirrorsActive: React.RefObject<boolean>) {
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
  const cams = useMemo(() => {
    const mk = (fov: number, aspect: number) => new THREE.PerspectiveCamera(fov, aspect, 0.3, 300);
    return { left: mk(28, 1.6), right: mk(28, 1.6), rear: mk(30, 4) };
  }, []);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const mats = useMemo(() => {
    const mk = (t: THREE.Texture) => {
      t.repeat.set(-1, 1);
      t.offset.set(1, 0);
      return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    };
    return { left: mk(rts.left.texture), right: mk(rts.right.texture), rear: mk(rts.rear.texture) };
  }, [rts]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const frameNo = useRef(0);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ") }), []);
  const { gl, scene } = useThree();
  useFrame(() => {
    const s = carRef.current;
    const root = rootRef.current;
    if (!s || !root) return;
    // Oynalarni render qilish (sifat darajasiga qarab har kadrda yoki kamroq)
    frameNo.current++;
    const every = quality === "low" ? 3 : quality === "medium" ? 2 : 1;
    if (!mirrorsActive.current || frameNo.current % every !== 0) return;
    root.updateMatrixWorld();
    meshes.current.forEach((m) => m && (m.visible = false));
    const prevTarget = gl.getRenderTarget();
    for (const key of ["left", "right", "rear"] as const) {
      const cam = cams[key];
      tmp.p.copy(layout.mirrors[key]);
      if (key !== "rear") tmp.p.z -= 0.05;
      cam.position.copy(root.localToWorld(tmp.p));
      const yaw = key === "left" ? -0.22 : key === "right" ? 0.22 : 0;
      // Kamera −z ga qaraydi: avtomobil +z ga qaraganda oyna orqaga qaraydi
      cam.quaternion.copy(tmp.q.setFromEuler(tmp.e.set(-0.04, s.h + yaw, 0, "YXZ")));
      cam.updateMatrixWorld();
      gl.setRenderTarget(rts[key]);
      gl.render(scene, cam);
    }
    gl.setRenderTarget(prevTarget);
    meshes.current.forEach((m) => m && (m.visible = true));
  });
  const bind = (i: number) => (m: THREE.Mesh | null) => {
    meshes.current[i] = m;
  };
  return { mats, bind };
}

export interface CabinMats {
  trim: THREE.Material;
  chrome: THREE.Material;
}

export function useCabinMats(): CabinMats {
  const mats = useMemo(
    () => ({
      trim: new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.7 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c7ccd3", metalness: 0.9, roughness: 0.2 }),
    }),
    [],
  );
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}

/** Pedallar (chapdan: ilashish, tormoz, gaz). `x` — rul o'qi; pedal yuqori nuqtasida aylanadi */
export function Pedals({ carRef, mats, position }: { carRef: React.RefObject<CarVisual>; mats: CabinMats; position: [number, number, number] }) {
  const pedals = useRef<(THREE.Group | null)[]>([]);
  useFrame(() => {
    const s = carRef.current;
    if (!s) return;
    const pv = [s.clutch, s.brake, s.throttle];
    pedals.current.forEach((p, i) => {
      if (!p) return;
      p.visible = !(i === 0 && s.transmission === "AT");
      p.rotation.x = -(s.transmission === "AT" && i === 0 ? 0 : pv[i]) * 0.45;
    });
  });
  return (
    <group position={position}>
      {[0.15, 0.01, -0.12].map((x, i) => (
        <group key={i} ref={(g) => { pedals.current[i] = g; }} position={[x, 0, 0]}>
          <mesh position={[0, -0.14, 0.04]} material={mats.chrome}>
            <boxGeometry args={[i === 1 ? 0.09 : 0.06, 0.08, 0.015]} />
          </mesh>
          <mesh position={[0, -0.07, 0.04]} material={mats.trim}>
            <boxGeometry args={[0.015, 0.14, 0.015]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Uzatmalar dastagi: AT — P/R/N/D, MT — H-sxema */
export function GearLever({ carRef, mats, position }: { carRef: React.RefObject<CarVisual>; mats: CabinMats; position: [number, number, number] }) {
  const lever = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const s = carRef.current;
    if (!s || !lever.current) return;
    const pos: Record<string, [number, number]> = s.transmission === "AT"
      ? { P: [0, 0.25], R: [0, 0.12], N: [0, 0], D: [0, -0.15] }
      : { "1": [0.12, 0.18], "2": [0.12, -0.18], "3": [0, 0.18], "4": [0, -0.18], "5": [-0.12, 0.18], R: [-0.12, -0.18], N: [0, 0] };
    const key = s.gear.startsWith("D") ? "D" : s.gear;
    const [gx, gz] = pos[key] ?? [0, 0];
    lever.current.rotation.x = THREE.MathUtils.damp(lever.current.rotation.x, gz, 14, dt);
    lever.current.rotation.z = THREE.MathUtils.damp(lever.current.rotation.z, -gx, 14, dt);
  });
  return (
    <group ref={lever} position={position}>
      <mesh position={[0, 0.1, 0]} material={mats.trim}>
        <cylinderGeometry args={[0.012, 0.015, 0.2, 8]} />
      </mesh>
      <mesh position={[0, 0.21, 0]} material={mats.trim}>
        <sphereGeometry args={[0.03, 12, 10]} />
      </mesh>
    </group>
  );
}

export function Handbrake({ carRef, mats, position }: { carRef: React.RefObject<CarVisual>; mats: CabinMats; position: [number, number, number] }) {
  const lever = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const s = carRef.current;
    if (s && lever.current) lever.current.rotation.x = THREE.MathUtils.damp(lever.current.rotation.x, s.handbrake ? -0.55 : -0.05, 10, dt);
  });
  return (
    <group ref={lever} position={position}>
      <mesh position={[0, 0.02, -0.12]} material={mats.trim}>
        <boxGeometry args={[0.04, 0.035, 0.26]} />
      </mesh>
    </group>
  );
}

/** Salon oynasi (old oyna yuqorisida) */
export function RearViewMirror({ position, mats, mirror, bind }: { position: THREE.Vector3; mats: CabinMats; mirror: THREE.Material; bind: (m: THREE.Mesh | null) => void }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.06, 0.03]} material={mats.trim}>
        <boxGeometry args={[0.02, 0.08, 0.02]} />
      </mesh>
      <mesh material={mats.trim}>
        <boxGeometry args={[0.27, 0.075, 0.03]} />
      </mesh>
      <mesh ref={bind} position={[0, 0, -0.016]} rotation-y={Math.PI} material={mirror}>
        <planeGeometry args={[0.25, 0.062]} />
      </mesh>
    </group>
  );
}
