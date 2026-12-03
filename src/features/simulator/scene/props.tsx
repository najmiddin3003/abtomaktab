"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { local, rng, type Frame } from "../math";
import { heightAt, hillLength, onRoad, type BuiltTrack, type ModuleInstance } from "../track/builder";
import type { WorldState } from "../exam-engine";
import { buildingTexture, concreteTexture, labelTexture, signTexture } from "./textures";
import type { Quality } from "../store";

const lampOff = "#2a2a2a";

/** Dunyo holati (svetofor, temir yo'l, piyoda) — har kadrda ref orqali o'qiladi (React qayta chizilmaydi) */
export type WorldRef = { current: WorldState };

function placeAt(f: Frame, a: number, l: number, y = 0): [number, number, number] {
  const p = local(f, a, l);
  return [p.x, y, p.z];
}

export function SignPost({ frame, a, l, code, value, height = 2.2 }: { frame: Frame; a: number; l: number; code: string; value?: number; height?: number }) {
  const tex = useMemo(() => signTexture(code, value), [code, value]);
  return (
    <group position={placeAt(frame, a, l)} rotation-y={frame.h + Math.PI}>
      <mesh position={[0, height / 2, 0.02]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, height, 8]} />
        <meshStandardMaterial color="#8a8f98" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, height + 0.3, 0]}>
        <planeGeometry args={[0.7, 0.7]} />
        <meshStandardMaterial map={tex} transparent alphaTest={0.1} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function TrafficLightHead({ worldRef, index, position, rotationY }: { worldRef: WorldRef; index: number; position: [number, number, number]; rotationY: number }) {
  const red = useRef<THREE.MeshStandardMaterial>(null);
  const yellow = useRef<THREE.MeshStandardMaterial>(null);
  const green = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const s = worldRef.current.lights[index] ?? "green";
    const set = (m: THREE.MeshStandardMaterial | null, on: boolean, color: string) => {
      if (!m) return;
      m.color.set(on ? color : lampOff);
      m.emissive.set(on ? color : "#000");
      m.emissiveIntensity = on ? 2.2 : 0;
    };
    set(red.current, s === "red" || s === "red-yellow", "#ff2a1a");
    set(yellow.current, s === "yellow" || s === "red-yellow", "#ffb300");
    set(green.current, s === "green", "#19d65b");
  });
  return (
    <group position={position} rotation-y={rotationY}>
      <mesh position={[0, 1.9, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.08, 3.8, 10]} />
        <meshStandardMaterial color="#3d4148" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, 3.6, 0.12]} castShadow>
        <boxGeometry args={[0.36, 1.05, 0.26]} />
        <meshStandardMaterial color="#15171a" roughness={0.6} />
      </mesh>
      {([[red, 3.92], [yellow, 3.6], [green, 3.28]] as const).map(([ref, y], i) => (
        <mesh key={i} position={[0, y, 0.255]}>
          <circleGeometry args={[0.11, 20]} />
          <meshStandardMaterial ref={ref} color={lampOff} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function RailwayCrossing({ m, worldRef, quality }: { m: ModuleInstance; worldRef: WorldRef; quality: Quality }) {
  const cfg = m.cfg as Extract<ModuleInstance["cfg"], { type: "RAILWAY" }>;
  const arm = useRef<THREE.Group>(null);
  const l1 = useRef<THREE.MeshStandardMaterial>(null);
  const l2 = useRef<THREE.MeshStandardMaterial>(null);
  const train = useRef<THREE.Group>(null);
  const railFrame: Frame = useMemo(() => ({ ...local(m.frame, cfg.railAt, 0), h: m.frame.h }), [m.frame, cfg.railAt]);
  const sleepers = useMemo(() => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.12, 2.6), new THREE.MeshStandardMaterial({ color: "#5b4636", roughness: 1 }), 150);
    const o = new THREE.Object3D();
    let k = 0;
    for (let l = -45; l <= 45; l += 0.6) {
      if (Math.abs(l) < m.width / 2 + 0.5) continue;
      const p = local(railFrame, 0, l);
      o.position.set(p.x, 0.02, p.z);
      o.rotation.set(0, railFrame.h + Math.PI / 2, 0);
      o.updateMatrix();
      mesh.setMatrixAt(k++, o.matrix);
    }
    mesh.count = k;
    mesh.receiveShadow = true;
    return mesh;
  }, [railFrame, m.width]);
  useFrame(({ clock }) => {
    const rw = worldRef.current.railway[m.index];
    if (!rw) return;
    if (arm.current) arm.current.rotation.z = (1 - rw.barrier) * (Math.PI / 2 - 0.05);
    const blink = Math.floor(clock.elapsedTime * 2.4) % 2 === 0;
    for (const [mat, on] of [[l1.current, rw.flashing && blink], [l2.current, rw.flashing && !blink]] as const) {
      if (!mat) continue;
      mat.color.set(on ? "#ff2a1a" : lampOff);
      mat.emissive.set(on ? "#ff2a1a" : "#000");
      mat.emissiveIntensity = on ? 2.5 : 0;
    }
    if (train.current) {
      train.current.visible = rw.trainPos !== null;
      if (rw.trainPos !== null) {
        const l = 60 - rw.trainPos * 140;
        const p = local(railFrame, 0, l);
        train.current.position.set(p.x, 0, p.z);
      }
    }
  });
  const post = placeAt(m.frame, cfg.railAt - 4, -m.width / 2 - 0.6);
  return (
    <group>
      <primitive object={sleepers} />
      {/* Relslar */}
      {[-0.76, 0.76].map((o) => {
        const p = local(railFrame, o, 0);
        return (
          <mesh key={o} position={[p.x, 0.1, p.z]} rotation-y={railFrame.h} castShadow>
            <boxGeometry args={[90, 0.12, 0.08]} />
            <meshStandardMaterial color="#9aa0a6" metalness={0.8} roughness={0.35} />
          </mesh>
        );
      })}
      {/* Shag'al to'shamasi */}
      <mesh position={[railFrame.x, 0.0, railFrame.z]} rotation-y={railFrame.h} receiveShadow>
        <boxGeometry args={[90, 0.04, 3.4]} />
        <meshStandardMaterial color="#77736c" roughness={1} />
      </mesh>
      {/* Shlagbaum */}
      <group position={post} rotation-y={m.frame.h}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[0.35, 1.1, 0.35]} />
          <meshStandardMaterial color="#e9e9e9" />
        </mesh>
        <group ref={arm} position={[0, 1.0, 0]}>
          <mesh position={[3.4, 0, 0]} castShadow>
            <boxGeometry args={[6.8, 0.1, 0.1]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          {[0.6, 2, 3.4, 4.8, 6.2].map((x) => (
            <mesh key={x} position={[x, 0, 0.001]}>
              <boxGeometry args={[0.6, 0.11, 0.11]} />
              <meshStandardMaterial color="#d62828" />
            </mesh>
          ))}
        </group>
        {/* Svetofor (ikki qizil chiroq) */}
        <mesh position={[-0.6, 1.5, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 3, 8]} />
          <meshStandardMaterial color="#3d4148" />
        </mesh>
        <mesh position={[-0.6, 2.6, 0.06]}>
          <boxGeometry args={[0.8, 0.3, 0.1]} />
          <meshStandardMaterial color="#111" />
        </mesh>
        {[[-0.85, l1], [-0.35, l2]].map(([x, ref], i) => (
          <mesh key={i} position={[x as number, 2.6, -0.0]} rotation-y={Math.PI}>
            <circleGeometry args={[0.11, 16]} />
            <meshStandardMaterial ref={ref as React.RefObject<THREE.MeshStandardMaterial>} color={lampOff} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <SignPost frame={m.frame} a={cfg.railAt - 30} l={-m.width / 2 - 1.2} code="1.1" />
      {/* Poyezd */}
      <group ref={train} visible={false} rotation-y={railFrame.h + Math.PI / 2}>
        {[0, 1, 2].map((k) => (
          <group key={k} position={[0, 0, k * 17]}>
            <mesh position={[0, 2.05, 0]} castShadow={quality !== "low"}>
              <boxGeometry args={[3.1, 3.6, 16.2]} />
              <meshStandardMaterial color={k === 0 ? "#1f6f43" : "#2c7a4d"} roughness={0.6} metalness={0.2} />
            </mesh>
            <mesh position={[0, 2.6, 0]}>
              <boxGeometry args={[3.14, 0.8, 14]} />
              <meshStandardMaterial color="#1b2a35" roughness={0.2} metalness={0.4} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function Pedestrian({ m, worldRef }: { m: ModuleInstance; worldRef: WorldRef }) {
  const g = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Mesh>(null);
  const a = (m.cfg as Extract<ModuleInstance["cfg"], { type: "CROSSWALK" }>).crosswalkAt + 2;
  const half = m.width / 2 + 1.5;
  useFrame(({ clock }) => {
    const ped = worldRef.current.pedestrians[m.index];
    if (!g.current || !ped) return;
    const l = -half + ped.progress * half * 2;
    const p = local(m.frame, a, l);
    g.current.position.set(p.x, 0, p.z);
    g.current.rotation.y = m.frame.h + Math.PI / 2;
    const walking = ped.phase === "crossing";
    const sw = walking ? Math.sin(clock.elapsedTime * 7) * 0.45 : 0;
    if (legL.current) legL.current.rotation.x = sw;
    if (legR.current) legR.current.rotation.x = -sw;
  });
  return (
    <group ref={g}>
      <mesh position={[0, 1.25, 0]} castShadow>
        <capsuleGeometry args={[0.2, 0.55, 4, 10]} />
        <meshStandardMaterial color="#c2410c" />
      </mesh>
      <mesh position={[0, 1.75, 0]} castShadow>
        <sphereGeometry args={[0.13, 14, 12]} />
        <meshStandardMaterial color="#e0b48a" />
      </mesh>
      <mesh ref={legL} position={[0.09, 0.85, 0]} castShadow>
        <boxGeometry args={[0.13, 0.85, 0.15]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh ref={legR} position={[-0.09, 0.85, 0]} castShadow>
        <boxGeometry args={[0.13, 0.85, 0.15]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
}

export function ParkedCar({ x, z, h, color }: { x: number; z: number; h: number; color: string }) {
  return (
    <group position={[x, 0, z]} rotation-y={h}>
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.74, 0.62, 4.4]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.35} />
      </mesh>
      <mesh position={[0, 1.15, -0.2]} castShadow>
        <boxGeometry args={[1.5, 0.48, 2.2]} />
        <meshStandardMaterial color="#1f2937" metalness={0.3} roughness={0.15} />
      </mesh>
      {[[0.78, 1.35], [-0.78, 1.35], [0.78, -1.35], [-0.78, -1.35]].map(([wx, wz], i) => (
        <mesh key={i} position={[wx, 0.31, wz]} rotation-z={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.31, 0.31, 0.2, 16]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      ))}
    </group>
  );
}

function Trees({ track, quality }: { track: BuiltTrack; quality: Quality }) {
  const { trunks, crowns } = useMemo(() => {
    const b = track.bounds;
    const r = rng(1234);
    const count = quality === "low" ? 60 : quality === "medium" ? 140 : 260;
    const positions: [number, number, number][] = [];
    let guard = 0;
    while (positions.length < count && guard++ < count * 20) {
      const x = b.minX - 45 + r() * (b.maxX - b.minX + 90);
      const z = b.minZ - 45 + r() * (b.maxZ - b.minZ + 90);
      // Yo'ldan va binodan uzoqroq
      let ok = true;
      for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) if (onRoad(track, { x: x + dx, z: z + dz })) ok = false;
      if (!ok) continue;
      if (Math.abs(x - (b.maxX + 22)) < 16 && Math.abs(z - (b.minZ + 14)) < 14) continue;
      positions.push([x, z, 0.7 + r() * 0.7]);
    }
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 2.4, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.6, quality === "low" ? 0 : 1);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: "#5a4632", roughness: 1 }), positions.length);
    const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: "#3f6b34", roughness: 0.95, flatShading: true }), positions.length);
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    positions.forEach(([x, z, s], i) => {
      o.position.set(x, 1.2 * s, z);
      o.scale.setScalar(s);
      o.rotation.set(0, i, 0);
      o.updateMatrix();
      trunks.setMatrixAt(i, o.matrix);
      o.position.set(x, 3.3 * s, z);
      o.scale.set(s * 1.1, s * 1.35, s * 1.1);
      o.updateMatrix();
      crowns.setMatrixAt(i, o.matrix);
      crowns.setColorAt(i, c.setHSL(0.27 + (i % 7) * 0.008, 0.38, 0.28 + (i % 5) * 0.02));
    });
    trunks.castShadow = crowns.castShadow = quality !== "low";
    return { trunks, crowns };
  }, [track, quality]);
  return (
    <>
      <primitive object={trunks} />
      <primitive object={crowns} />
    </>
  );
}

function Fence({ track }: { track: BuiltTrack }) {
  const mesh = useMemo(() => {
    const b = track.bounds;
    const m = 30;
    const pts: [number, number][] = [];
    const x0 = b.minX - m;
    const x1 = b.maxX + m + 20;
    const z0 = b.minZ - m;
    const z1 = b.maxZ + m;
    for (let x = x0; x <= x1; x += 3) pts.push([x, z0], [x, z1]);
    for (let z = z0; z <= z1; z += 3) pts.push([x0, z], [x1, z]);
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), new THREE.MeshStandardMaterial({ color: "#6b7280", metalness: 0.5 }), pts.length);
    const o = new THREE.Object3D();
    pts.forEach(([x, z], i) => {
      o.position.set(x, 0.9, z);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    return inst;
  }, [track]);
  return <primitive object={mesh} />;
}

function ExamBuilding({ track }: { track: BuiltTrack }) {
  const tex = useMemo(() => {
    const t = buildingTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(2, 1);
    return t;
  }, []);
  const label = useMemo(() => labelTexture("AVTODROM", { bg: "#1d4ed8", fg: "#ffffff" }), []);
  const concrete = useMemo(() => concreteTexture(), []);
  const b = track.bounds;
  const x = b.maxX + 24;
  const z = b.minZ + 14;
  return (
    <group position={[x, 0, z]} rotation-y={-Math.PI / 2}>
      <mesh position={[0, 3.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[22, 7, 10]} />
        <meshStandardMaterial map={tex} roughness={0.8} />
      </mesh>
      <mesh position={[0, 7.15, 0]} castShadow>
        <boxGeometry args={[22.6, 0.3, 10.6]} />
        <meshStandardMaterial color="#6b7280" />
      </mesh>
      <mesh position={[0, 6.2, 5.02]}>
        <planeGeometry args={[8, 1.6]} />
        <meshStandardMaterial map={label} />
      </mesh>
      <mesh position={[0, 0.06, 9]} receiveShadow>
        <boxGeometry args={[24, 0.12, 8]} />
        <meshStandardMaterial map={concrete} />
      </mesh>
    </group>
  );
}

/** Estakada to'siqlari: balandlikka mos ustunchalar va to'siq */
function GuardRails({ track, m }: { track: BuiltTrack; m: ModuleInstance }) {
  const mesh = useMemo(() => {
    const cfg = m.cfg as Extract<ModuleInstance["cfg"], { type: "HILL" }>;
    const a0 = cfg.approach + 1;
    const a1 = hillLength(cfg) - 1;
    const items: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();
    for (const s of [1, -1]) {
      for (let a = a0; a <= a1; a += 1) {
        const c = local(m.frame, a, 0);
        const h = heightAt(track, c.x, c.z);
        const p = local(m.frame, a, s * (m.width / 2 + 0.35));
        o.position.set(p.x, h + 0.35, p.z);
        o.rotation.set(0, m.frame.h, 0);
        o.scale.set(1, 1, 1);
        o.updateMatrix();
        items.push(o.matrix.clone());
      }
    }
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.7, 1.02), new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.7 }), items.length);
    items.forEach((mx, i) => inst.setMatrixAt(i, mx));
    inst.castShadow = true;
    return inst;
  }, [track, m]);
  return <primitive object={mesh} />;
}

export function Props({ track, worldRef, quality }: { track: BuiltTrack; worldRef: WorldRef; quality: Quality }) {
  return (
    <group>
      {track.modules.map((m) => {
        switch (m.cfg.type) {
          case "TRAFFIC_LIGHT": {
            const a = m.cfg.stopLineAt + 1;
            return (
              <group key={m.index}>
                <TrafficLightHead worldRef={worldRef} index={m.index} position={placeAt(m.frame, a, -m.width / 2 - 0.9)} rotationY={m.frame.h + Math.PI} />
                <SignPost frame={m.frame} a={m.cfg.stopLineAt - 25} l={-m.width / 2 - 1} code="1.8" />
              </group>
            );
          }
          case "RAILWAY":
            return <RailwayCrossing key={m.index} m={m} worldRef={worldRef} quality={quality} />;
          case "CROSSWALK": {
            const cw = m.cfg.crosswalkAt;
            return (
              <group key={m.index}>
                <Pedestrian m={m} worldRef={worldRef} />
                <SignPost frame={m.frame} a={cw - 0.3} l={-m.width / 2 - 0.7} code="5.19.1" />
                <SignPost frame={m.frame} a={cw + 4.3} l={m.width / 2 + 0.7} code="5.19.2" />
                {[-1, 1].map((s) => (
                  <mesh key={s} position={placeAt(m.frame, cw + 2, s * (m.width / 2 + 1.6), 0.06)} rotation-y={m.frame.h} receiveShadow>
                    <boxGeometry args={[3, 0.12, 4.6]} />
                    <meshStandardMaterial color="#b8b4aa" />
                  </mesh>
                ))}
              </group>
            );
          }
          case "HILL":
            return <SignPost key={m.index} frame={m.frame} a={1} l={-m.width / 2 - 1} code="1.14" />;
          case "START":
            return <SignPost key={m.index} frame={m.frame} a={10} l={-m.width / 2 - 1} code="3.24" value={40} />;
          default:
            return null;
        }
      })}
      {track.obstacles
        .filter((o) => o.kind === "parked-car")
        .map((o) => (
          <ParkedCar key={o.id} x={o.obb.x} z={o.obb.z} h={o.obb.h} color={o.color ?? "#999"} />
        ))}
      {track.modules.filter((m) => m.cfg.type === "HILL").map((m) => (
        <GuardRails key={m.index} track={track} m={m} />
      ))}
      <Trees track={track} quality={quality} />
      <Fence track={track} />
      <ExamBuilding track={track} />
    </group>
  );
}
