"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Sky } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { SimCore } from "../sim-core";
import type { CameraMode, Quality } from "../store";
import type { BuiltTrack } from "../track/builder";
import { CarModel, carLayout, type CarLayout, type CarVisual } from "./car-model";
import type { VehicleSpec } from "../vehicles";
import { TrackMesh } from "./track-mesh";
import { Props, type WorldRef } from "./props";
import { PhysicsWorld } from "./physics-world";

export interface HeadLook {
  yaw: number;
  pitch: number;
}

/** Avtomobil kadri (pozitsiya + burilish + qiyalik) — kameralar uchun */
function carObject(o: THREE.Object3D, v: CarVisual) {
  o.position.set(v.x, v.y, v.z);
  o.rotation.set(-v.pitch, v.h, 0, "YXZ");
  o.updateMatrixWorld(true);
}

/** Kamera haydovchi ko'zi va oynalar nuqtalarini joriy modeldan (GLB yoki protsedural) oladi — layoutRef har kadrda o'qiladi */
function CameraRig({ visualRef, mode, head, layoutRef }: { visualRef: React.RefObject<CarVisual>; mode: CameraMode; head: React.RefObject<HeadLook>; layoutRef: React.RefObject<CarLayout> }) {
  const { camera } = useThree();
  const carObj = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, "YXZ"), look: new THREE.Vector3() }), []);
  const smooth = useRef<THREE.Vector3 | null>(null);
  const controls = useRef<OrbitControlsImpl>(null);
  const freeReady = useRef(false);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = mode === "first" ? 72 : mode === "top" ? 50 : mode.startsWith("mirror") || mode === "rear" ? 32 : 60;
    cam.near = mode === "first" || mode.startsWith("mirror") || mode === "rear" ? 0.05 : 0.2;
    cam.updateProjectionMatrix();
    cam.up.set(0, 1, 0);
    smooth.current = null;
    freeReady.current = false;
  }, [mode, camera]);

  useFrame((_, dt) => {
    const v = visualRef.current;
    if (!v) return;
    carObject(carObj, v);
    const layout = layoutRef.current;
    const cam = camera;
    switch (mode) {
      case "first": {
        cam.position.copy(carObj.localToWorld(tmp.v.copy(layout.eye)));
        tmp.e.set(head.current.pitch, Math.PI + head.current.yaw, 0, "YXZ");
        tmp.q.setFromEuler(tmp.e);
        cam.quaternion.copy(carObj.quaternion).multiply(tmp.q);
        break;
      }
      case "third": {
        const desired = carObj.localToWorld(tmp.v.set(0, 2.7, -7.2));
        if (!smooth.current) smooth.current = desired.clone();
        smooth.current.lerp(desired, 1 - Math.exp(-dt * 5));
        cam.position.copy(smooth.current);
        tmp.look.set(v.x + Math.sin(v.h) * 3, v.y + 1.0, v.z + Math.cos(v.h) * 3);
        cam.lookAt(tmp.look);
        break;
      }
      case "top": {
        cam.position.set(v.x, v.y + 36, v.z);
        cam.up.set(Math.sin(v.h), 0, Math.cos(v.h));
        cam.lookAt(v.x, v.y, v.z);
        break;
      }
      case "free": {
        // OrbitControls nishoni avtomobilga ergashadi; kamera nishon bilan birga siljiydi (burchak saqlanadi)
        const ctl = controls.current;
        if (!ctl) break;
        tmp.look.set(v.x, v.y + 0.8, v.z);
        if (!freeReady.current) {
          cam.position.set(v.x - Math.sin(v.h + 0.6) * 9, v.y + 4.5, v.z - Math.cos(v.h + 0.6) * 9);
          freeReady.current = true;
        } else {
          cam.position.add(tmp.v.copy(tmp.look).sub(ctl.target));
        }
        ctl.target.copy(tmp.look);
        ctl.update();
        break;
      }
      default: {
        const key = mode === "mirrorLeft" ? "left" : mode === "mirrorRight" ? "right" : "rear";
        const p = layout.mirrors[key].clone();
        if (key !== "rear") p.z -= 0.05;
        cam.position.copy(carObj.localToWorld(p));
        const yaw = key === "left" ? -0.22 : key === "right" ? 0.22 : 0;
        cam.quaternion.setFromEuler(tmp.e.set(-0.04, v.h + yaw, 0, "YXZ"));
      }
    }
  });

  if (mode === "free") return <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={4} maxDistance={80} maxPolarAngle={Math.PI / 2 - 0.05} />;
  return null;
}

/** Quyosh nuri soyasi avtomobil atrofida (soya kamerasi kichik — sifat yuqori) */
function SunLight({ visualRef, quality }: { visualRef: React.RefObject<CarVisual>; quality: Quality }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  const size = quality === "low" ? 0 : quality === "medium" ? 1024 : quality === "high" ? 2048 : 4096;
  const sun = useMemo(() => new THREE.Vector3(60, 90, -40), []);
  useFrame(() => {
    const v = visualRef.current;
    if (!light.current || !v) return;
    light.current.position.set(v.x + sun.x, v.y + sun.y, v.z + sun.z);
    target.position.set(v.x, v.y, v.z);
    target.updateMatrixWorld();
  });
  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={light}
        intensity={2.4}
        color="#fff4e0"
        target={target}
        castShadow={size > 0}
        shadow-mapSize={[size || 512, size || 512]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-camera-near={10}
        shadow-camera-far={260}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
    </>
  );
}

/** Simulyatsiya sikli — har kadrda fizika va imtihon dvigatelini yangilaydi (render'dan oldin) */
function SimLoop({ coreRef, visualRef, worldRef, paused, onFrame }: { coreRef: React.RefObject<SimCore | null>; visualRef: React.RefObject<CarVisual>; worldRef: WorldRef; paused: boolean; onFrame: (dt: number) => void }) {
  useFrame((_, dt) => {
    const core = coreRef.current;
    if (!core) return;
    if (!paused) core.advance(dt);
    worldRef.current = core.engine.world;
    const v = visualRef.current;
    const c = core.car;
    v.x = c.x;
    v.y = core.y;
    v.z = c.z;
    v.h = c.h;
    v.pitch = core.pitch;
    v.steerAngle = c.steer;
    v.wheelSpin = c.wheelSpin;
    v.throttle = core.input.throttle;
    v.brake = core.input.brake;
    v.clutch = core.input.clutch;
    v.gear = core.gear;
    v.transmission = c.transmission;
    v.handbrake = c.handbrake;
    v.door = core.door;
    v.signal = core.signal;
    v.blinkOn = core.blinkOn;
    v.lights = core.lights;
    v.wipers = core.wipers;
    v.braking = core.input.brake > 0.05 && c.engineOn;
    v.reversing = c.gear === "R";
    v.kmh = core.kmh;
    v.rpm = c.rpm;
    v.belt = core.belt;
    v.engineOn = c.engineOn;
    v.ignition = true;
    onFrame(dt);
  }, -1);
  return null;
}

export function SimScene({
  track,
  coreRef,
  visualRef,
  worldRef,
  quality,
  camera,
  paused,
  head,
  vehicle,
  onFrame,
}: {
  track: BuiltTrack;
  coreRef: React.RefObject<SimCore | null>;
  visualRef: React.RefObject<CarVisual>;
  worldRef: WorldRef;
  quality: Quality;
  camera: CameraMode;
  paused: boolean;
  head: React.RefObject<HeadLook>;
  vehicle: VehicleSpec;
  onFrame: (dt: number) => void;
}) {
  const mirrorsActive = useRef(true);
  mirrorsActive.current = camera === "first" || camera === "third";
  const layoutRef = useRef<CarLayout>(carLayout(vehicle));
  const b = track.bounds;
  return (
    <>
      <color attach="background" args={["#bcd3e6"]} />
      <fog attach="fog" args={["#c9d8e4", 120, quality === "low" ? 320 : 520]} />
      <Sky distance={4500} sunPosition={[60, 90, -40]} turbidity={6} rayleigh={1.2} mieCoefficient={0.004} mieDirectionalG={0.85} />
      <hemisphereLight args={["#dbeafe", "#5b6b3a", 0.85]} />
      <ambientLight intensity={0.15} />
      <SunLight visualRef={visualRef} quality={quality} />
      <SimLoop coreRef={coreRef} visualRef={visualRef} worldRef={worldRef} paused={paused} onFrame={onFrame} />
      <TrackMesh track={track} quality={quality} />
      <Props track={track} worldRef={worldRef} quality={quality} />
      <PhysicsWorld track={track} coreRef={coreRef} paused={paused} vehicle={vehicle} />
      <CarModel carRef={visualRef} spec={vehicle} quality={quality} mirrorsActive={mirrorsActive} layoutRef={layoutRef} inside={camera === "first"} />
      <CameraRig visualRef={visualRef} mode={camera} head={head} layoutRef={layoutRef} />
      {/* Uzoqdagi tog'lar silueti — sahna chegarasi */}
      <mesh position={[(b.minX + b.maxX) / 2, -0.04, (b.minZ + b.maxZ) / 2]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[600, 1400, 48]} />
        <meshBasicMaterial color="#8fa07a" fog />
      </mesh>
    </>
  );
}
