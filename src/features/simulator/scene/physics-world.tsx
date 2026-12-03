"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ConeCollider, CuboidCollider, CylinderCollider, Physics, RigidBody, type RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleSpec } from "../vehicles";
import type { SimCore } from "../sim-core";
import type { BuiltTrack, ConeDef } from "../track/builder";

/**
 * Rapier fizika dunyosi: mashq konuslari dinamik jismlar sifatida (urilsa yiqiladi, siljiydi),
 * avtomobil esa kinematik jism — fizik konuslarni itaradi. Konus 10 sm dan ko'p siljisa yoki
 * og'sa — imtihon dvigateliga "konusga tegildi" sifatida uzatiladi.
 */
export function PhysicsWorld({ track, coreRef, paused, vehicle }: { track: BuiltTrack; coreRef: React.RefObject<SimCore | null>; paused: boolean; vehicle: VehicleSpec }) {
  const b = track.bounds;
  return (
    <Physics gravity={[0, -9.81, 0]} paused={paused} timeStep={1 / 60}>
      <CuboidCollider args={[(b.maxX - b.minX) / 2 + 100, 0.1, (b.maxZ - b.minZ) / 2 + 100]} position={[(b.minX + b.maxX) / 2, -0.1, (b.minZ + b.maxZ) / 2]} friction={0.9} />
      <CarBody coreRef={coreRef} vehicle={vehicle} />
      {track.cones.map((c) => (
        <Cone key={c.id} cone={c} coreRef={coreRef} />
      ))}
    </Physics>
  );
}

function CarBody({ coreRef, vehicle }: { coreRef: React.RefObject<SimCore | null>; vehicle: VehicleSpec }) {
  const hw = vehicle.width / 2;
  const hl = vehicle.length / 2;
  const body = useRef<RapierRigidBody>(null);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(0, 0, 0, "YXZ"), []);
  useFrame(() => {
    const core = coreRef.current;
    if (!core || !body.current) return;
    e.set(-core.pitch, core.car.h, 0);
    q.setFromEuler(e);
    body.current.setNextKinematicTranslation({ x: core.car.x, y: core.y, z: core.car.z });
    body.current.setNextKinematicRotation(q);
  });
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false}>
      <CuboidCollider key={`${hw}-${hl}`} args={[hw, 0.45, hl]} position={[0, 0.6, 0]} />
    </RigidBody>
  );
}

const coneGeo = new THREE.ConeGeometry(0.14, 0.62, 18, 1, true);
const baseGeo = new THREE.BoxGeometry(0.36, 0.03, 0.36);
const stripeGeo = new THREE.CylinderGeometry(0.048, 0.07, 0.1, 18, 1, true);

function Cone({ cone, coreRef }: { cone: ConeDef; coreRef: React.RefObject<SimCore | null> }) {
  const body = useRef<RapierRigidBody>(null);
  const reported = useRef(false);
  useFrame(() => {
    if (reported.current || !body.current || !coreRef.current) return;
    const p = body.current.translation();
    const r = body.current.rotation();
    const moved = Math.hypot(p.x - cone.x, p.z - cone.z);
    // Og'ish: lokal yuqori o'qning vertikaldan chetlanishi
    const upY = 1 - 2 * (r.x * r.x + r.z * r.z);
    if (moved > 0.1 || upY < 0.94) {
      reported.current = true;
      coreRef.current.conesHit.add(cone.id);
    }
  });
  return (
    <RigidBody ref={body} position={[cone.x, 0, cone.z]} colliders={false} mass={1.2} linearDamping={0.6} angularDamping={0.6} canSleep>
      <ConeCollider args={[0.31, 0.16]} position={[0, 0.34, 0]} friction={0.8} />
      <CylinderCollider args={[0.015, 0.2]} position={[0, 0.015, 0]} friction={0.9} />
      <mesh geometry={coneGeo} position={[0, 0.34, 0]} castShadow>
        <meshStandardMaterial color="#f97316" roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={stripeGeo} position={[0, 0.4, 0]}>
        <meshStandardMaterial color="#f8fafc" roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={baseGeo} position={[0, 0.015, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#1f1f1f" roughness={0.9} />
      </mesh>
    </RigidBody>
  );
}
