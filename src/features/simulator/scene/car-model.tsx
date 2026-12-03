"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Quality } from "../store";

/**
 * Protsedural yengil sedan (original model — real brend nusxasi emas): kuzov, g'ildiraklar, chiroqlar,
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

export const DRIVER_EYE = new THREE.Vector3(0.37, 1.18, -0.2);
export const MIRROR_POS = {
  left: new THREE.Vector3(0.99, 1.0, 0.78),
  right: new THREE.Vector3(-0.99, 1.0, 0.78),
  rear: new THREE.Vector3(0.0, 1.3, 0.5),
};

const BODY_COLOR = "#e8ecf0";

/** Yon panel profili (g'ildirak arkalari bilan) — kuzov ikki yon devor + old va orqa bloklardan yig'iladi, salon ichi bo'sh */
function sideProfile() {
  const s = new THREE.Shape();
  const arch = (cz: number) => {
    const r = 0.41;
    const a = Math.asin(0.07 / r);
    s.lineTo(cz - Math.cos(a) * r, 0.38);
    s.absarc(cz, 0.31, r, Math.PI - a, a, true);
  };
  s.moveTo(-2.2, 0.38);
  arch(-1.31);
  arch(1.31);
  s.lineTo(2.18, 0.38);
  s.quadraticCurveTo(2.25, 0.45, 2.24, 0.62);
  s.quadraticCurveTo(2.22, 0.76, 2.08, 0.8);
  s.lineTo(1.0, 0.95);
  s.lineTo(-1.45, 0.98);
  s.lineTo(-2.06, 0.96);
  s.quadraticCurveTo(-2.22, 0.92, -2.23, 0.74);
  s.quadraticCurveTo(-2.24, 0.45, -2.2, 0.38);
  return s;
}

function extrudeX(shape: THREE.Shape, depth: number, x0: number, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 });
  // Shakl tekisligi (x→z, y→y), ekstruziya o'qi −x tomonga
  g.rotateY(-Math.PI / 2);
  g.translate(x0, 0, 0);
  return g;
}

function bodyGeometries(width: number) {
  const half = width / 2;
  const side = sideProfile();
  const panel = 0.09;
  // Old blok (kapot, bamper) — g'ildiraklar orasidagi kenglikda
  const front = new THREE.Shape();
  front.moveTo(0.98, 0.5);
  front.lineTo(2.18, 0.5);
  front.quadraticCurveTo(2.25, 0.52, 2.24, 0.62);
  front.quadraticCurveTo(2.22, 0.76, 2.08, 0.8);
  front.lineTo(0.98, 0.95);
  front.closePath();
  const rear = new THREE.Shape();
  rear.moveTo(-1.45, 0.5);
  rear.lineTo(-1.45, 0.98);
  rear.lineTo(-2.06, 0.96);
  rear.quadraticCurveTo(-2.22, 0.92, -2.23, 0.74);
  rear.quadraticCurveTo(-2.24, 0.52, -2.2, 0.5);
  rear.closePath();
  const inner = width - 2 * panel + 0.02;
  return {
    left: extrudeX(side, panel, half - 0.03),
    right: extrudeX(side, panel, -half + panel + 0.03),
    front: extrudeX(front, inner, inner / 2, 0.02),
    rear: extrudeX(rear, inner, inner / 2, 0.02),
  };
}

function cabinGeometry(width: number) {
  const s = new THREE.Shape();
  s.moveTo(1.0, 0.95);
  s.lineTo(0.12, 1.42);
  s.quadraticCurveTo(-0.4, 1.47, -0.95, 1.42);
  s.lineTo(-1.5, 0.99);
  s.lineTo(1.0, 0.95);
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  g.rotateY(-Math.PI / 2);
  g.translate(width / 2, 0, 0);
  return g;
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

function Wheel({ front, side, spinRef, steerRef }: { front: boolean; side: 1 | -1; spinRef: React.RefObject<number>; steerRef: React.RefObject<number> }) {
  const steer = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  useFrame(() => {
    if (steer.current && front) steer.current.rotation.y = steerRef.current ?? 0;
    if (spin.current) spin.current.rotation.x = spinRef.current ?? 0;
  });
  return (
    <group position={[side * 0.74, 0.31, front ? 1.31 : -1.31]}>
      <group ref={steer}>
        <group ref={spin}>
          <mesh rotation-z={Math.PI / 2} castShadow>
            <cylinderGeometry args={[0.31, 0.31, 0.2, 24]} />
            <meshStandardMaterial color="#121212" roughness={0.9} />
          </mesh>
          <mesh rotation-z={Math.PI / 2} position={[side * 0.101, 0, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.01, 18]} />
            <meshStandardMaterial color="#b8bec7" metalness={0.85} roughness={0.25} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[side * 0.105, 0, 0]} rotation-x={(k * Math.PI * 2) / 5}>
              <boxGeometry args={[0.012, 0.36, 0.045]} />
              <meshStandardMaterial color="#8b929c" metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

export function CarModel({ carRef, quality, interior = true, mirrorsActive }: { carRef: React.RefObject<CarVisual>; quality: Quality; interior?: boolean; mirrorsActive: React.RefObject<boolean> }) {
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
  const mats = useMemo(
    () => ({
      body: new THREE.MeshPhysicalMaterial({ color: BODY_COLOR, metalness: 0.55, roughness: 0.32, clearcoat: quality === "low" ? 0 : 0.8, clearcoatRoughness: 0.15 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#16232e", metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }),
      trim: new THREE.MeshStandardMaterial({ color: "#16181c", roughness: 0.7 }),
      pillar: new THREE.MeshStandardMaterial({ color: "#3a3d43", roughness: 0.8 }),
      interior: new THREE.MeshStandardMaterial({ color: "#2a2d33", roughness: 0.85 }),
      seat: new THREE.MeshStandardMaterial({ color: "#3a3d44", roughness: 0.95 }),
      chrome: new THREE.MeshStandardMaterial({ color: "#c7ccd3", metalness: 0.9, roughness: 0.2 }),
      head: new THREE.MeshStandardMaterial({ color: "#f8fafc", emissive: "#fff6dc", emissiveIntensity: 0, toneMapped: false }),
      tail: new THREE.MeshStandardMaterial({ color: "#7f1d1d", emissive: "#ff1a1a", emissiveIntensity: 0.2, toneMapped: false }),
      signalL: new THREE.MeshStandardMaterial({ color: "#7c4a03", emissive: "#ffa000", emissiveIntensity: 0, toneMapped: false }),
      signalR: new THREE.MeshStandardMaterial({ color: "#7c4a03", emissive: "#ffa000", emissiveIntensity: 0, toneMapped: false }),
      reverse: new THREE.MeshStandardMaterial({ color: "#d1d5db", emissive: "#ffffff", emissiveIntensity: 0, toneMapped: false }),
    }),
    [quality],
  );
  const geos = useMemo(() => ({ ...bodyGeometries(1.74), cabin: cabinGeometry(1.56) }), []);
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
        const p = MIRROR_POS[key].clone();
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
  return (
    <group ref={root}>
      <group ref={pitchG}>
        {(["left", "right", "front", "rear"] as const).map((k) => (
          <mesh key={k} geometry={geos[k]} material={mats.body} castShadow={shadows} receiveShadow />
        ))}
        <mesh geometry={geos.cabin} material={mats.glass} />
        {/* Tom va ustunlar */}
        <mesh position={[0, 1.445, -0.42]} material={mats.body} castShadow={shadows}>
          <boxGeometry args={[1.5, 0.05, 1.05]} />
        </mesh>
        <mesh position={[0, 1.415, -0.42]} material={mats.interior}>
          <boxGeometry args={[1.44, 0.02, 1.0]} />
        </mesh>
        {[0.77, -0.77].map((x) => (
          <group key={x}>
            <mesh position={[x, 1.185, 0.56]} rotation-x={0.49} material={mats.pillar}>
              <boxGeometry args={[0.05, 0.05, 1.0]} />
            </mesh>
            <mesh position={[x, 1.2, -0.3]} material={mats.pillar}>
              <boxGeometry args={[0.05, 0.46, 0.09]} />
            </mesh>
            <mesh position={[x, 1.205, -1.225]} rotation-x={-0.66} material={mats.pillar}>
              <boxGeometry args={[0.06, 0.08, 0.74]} />
            </mesh>
          </group>
        ))}
        {/* Chiroqlar */}
        {[0.6, -0.6].map((x) => (
          <mesh key={`h${x}`} position={[x, 0.7, 2.2]} rotation-x={0.25} material={mats.head}>
            <boxGeometry args={[0.38, 0.12, 0.08]} />
          </mesh>
        ))}
        {[0.62, -0.62].map((x) => (
          <mesh key={`t${x}`} position={[x, 0.82, -2.2]} material={mats.tail}>
            <boxGeometry args={[0.36, 0.13, 0.07]} />
          </mesh>
        ))}
        <mesh position={[0.82, 0.62, 2.12]} material={mats.signalL}>
          <boxGeometry args={[0.1, 0.08, 0.1]} />
        </mesh>
        <mesh position={[-0.82, 0.62, 2.12]} material={mats.signalR}>
          <boxGeometry args={[0.1, 0.08, 0.1]} />
        </mesh>
        <mesh position={[0.84, 0.9, -2.18]} material={mats.signalL}>
          <boxGeometry args={[0.08, 0.1, 0.06]} />
        </mesh>
        <mesh position={[-0.84, 0.9, -2.18]} material={mats.signalR}>
          <boxGeometry args={[0.08, 0.1, 0.06]} />
        </mesh>
        <mesh position={[0, 0.82, -2.2]} material={mats.reverse}>
          <boxGeometry args={[0.2, 0.08, 0.06]} />
        </mesh>
        {/* Panjara va raqam o'rni */}
        <mesh position={[0, 0.58, 2.24]} material={mats.trim}>
          <boxGeometry args={[0.9, 0.16, 0.04]} />
        </mesh>
        <mesh position={[0, 0.5, -2.255]}>
          <boxGeometry args={[0.52, 0.11, 0.01]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <spotLight ref={headLight} position={[0, 0.7, 2.3]} angle={0.5} penumbra={0.5} distance={60} intensity={0} target={headTarget} color="#fff3d6" />
        <primitive object={headTarget} position={[0, 0, 12]} />

        {/* Haydovchi eshigi (chap) */}
        <group ref={door} position={[0.885, 0, 0.88]}>
          <mesh position={[0, 0.66, -0.55]} material={mats.body} castShadow={shadows}>
            <boxGeometry args={[0.03, 0.56, 1.06]} />
          </mesh>
          <mesh position={[-0.03, 0.66, -0.55]} material={mats.interior}>
            <boxGeometry args={[0.03, 0.54, 1.0]} />
          </mesh>
        </group>

        {/* Yon oynalar korpusi va oyna sirtlari */}
        {(["left", "right"] as const).map((k) => {
          const p = MIRROR_POS[k];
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
          <group key={i} position={[x as number, 0.99, 0.97]} rotation-x={-1.07}>
            <group ref={ref as React.RefObject<THREE.Group>}>
              <mesh position={[0.25, 0, 0.01]} material={mats.trim}>
                <boxGeometry args={[0.5, 0.015, 0.02]} />
              </mesh>
            </group>
          </group>
        ))}

        {/* G'ildiraklar */}
        <Wheel front side={1} spinRef={spin} steerRef={wheelSteerL} />
        <Wheel front side={-1} spinRef={spin} steerRef={wheelSteerR} />
        <Wheel front={false} side={1} spinRef={spin} steerRef={wheelSteerL} />
        <Wheel front={false} side={-1} spinRef={spin} steerRef={wheelSteerR} />

        {interior && (
          <group>
            {/* Pol va eshik qoplamalari */}
            <mesh position={[0, 0.36, -0.2]} material={mats.interior}>
              <boxGeometry args={[1.6, 0.04, 2.6]} />
            </mesh>
            {[0.81, -0.81].map((x) => (
              <mesh key={x} position={[x, 0.66, -0.25]} material={mats.interior}>
                <boxGeometry args={[0.04, 0.58, 2.3]} />
              </mesh>
            ))}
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
            {/* O'rindiqlar */}
            {[0.37, -0.37].map((x) => (
              <group key={x} position={[x, 0, -0.45]}>
                <mesh position={[0, 0.55, 0]} material={mats.seat}>
                  <boxGeometry args={[0.5, 0.12, 0.52]} />
                </mesh>
                <mesh position={[0, 0.92, -0.25]} rotation-x={-0.18} material={mats.seat}>
                  <boxGeometry args={[0.48, 0.66, 0.1]} />
                </mesh>
                <mesh position={[0, 1.33, -0.32]} material={mats.seat}>
                  <boxGeometry args={[0.26, 0.18, 0.1]} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, 0.62, -1.3]} material={mats.seat}>
              <boxGeometry args={[1.4, 0.14, 0.5]} />
            </mesh>
            <mesh position={[0, 0.92, -1.55]} rotation-x={-0.15} material={mats.seat}>
              <boxGeometry args={[1.4, 0.6, 0.12]} />
            </mesh>
            {/* Salon oynasi */}
            <group position={[MIRROR_POS.rear.x, MIRROR_POS.rear.y, MIRROR_POS.rear.z]}>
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
