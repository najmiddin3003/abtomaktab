"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { local, type V2 } from "../math";
import { heightAt, hillLength, type BuiltTrack, type Marking } from "../track/builder";
import { asphaltTexture, concreteTexture, grassTexture } from "./textures";
import type { Quality } from "../store";

/** Oddiy geometriya yig'uvchi (bitta BufferGeometry ga birlashtirish — draw call'larni kamaytiradi) */
class GeoBuilder {
  pos: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, uvScale = 0.25, uvs?: [number, number][]) {
    const i = this.pos.length / 3;
    for (const [k, p] of [a, b, c, d].entries()) {
      this.pos.push(p.x, p.y, p.z);
      if (uvs) this.uv.push(uvs[k][0], uvs[k][1]);
      else this.uv.push(p.x * uvScale, p.z * uvScale);
    }
    this.idx.push(i, i + 2, i + 1, i, i + 3, i + 2);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    // Teskari tomonga qaragan uchburchaklarni tuzatish (normal yuqoriga)
    return g;
  }
}

const V = (p: V2, y: number) => new THREE.Vector3(p.x, y, p.z);

function bilinear(q: V2[], u: number, v: number): V2 {
  // q: [p0, p1, p2, p3] — p0→p1 bir tomon, p3→p2 qarama-qarshi tomon
  const a = { x: q[0].x + (q[1].x - q[0].x) * u, z: q[0].z + (q[1].z - q[0].z) * u };
  const b = { x: q[3].x + (q[2].x - q[3].x) * u, z: q[3].z + (q[2].z - q[3].z) * u };
  return { x: a.x + (b.x - a.x) * v, z: a.z + (b.z - a.z) * v };
}

export function useTrackGeometry(track: BuiltTrack) {
  return useMemo(() => {
    const road = new GeoBuilder();
    for (const poly of track.polys) {
      const q = poly.pts;
      const lu = Math.hypot(q[1].x - q[0].x, q[1].z - q[0].z);
      const lv = Math.hypot(q[3].x - q[0].x, q[3].z - q[0].z);
      const isHill = track.modules[poly.module].cfg.type === "HILL";
      const nu = Math.max(1, Math.ceil(lu / (isHill ? 0.5 : 6)));
      const nv = Math.max(1, Math.ceil(lv / (isHill ? 2 : 8)));
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const pts = [bilinear(q, i / nu, j / nv), bilinear(q, (i + 1) / nu, j / nv), bilinear(q, (i + 1) / nu, (j + 1) / nv), bilinear(q, i / nu, (j + 1) / nv)];
          const vs = pts.map((p) => V(p, heightAt(track, p.x, p.z) + 0.005));
          // Yuqoriga qaragan tartibni ta'minlash
          const cr = (vs[1].x - vs[0].x) * (vs[3].z - vs[0].z) - (vs[1].z - vs[0].z) * (vs[3].x - vs[0].x);
          if (cr > 0) road.quad(vs[0], vs[1], vs[2], vs[3]);
          else road.quad(vs[0], vs[3], vs[2], vs[1]);
        }
    }

    // Estakada yon devorlari
    const walls = new GeoBuilder();
    for (const m of track.modules) {
      if (m.cfg.type !== "HILL") continue;
      const L = hillLength(m.cfg);
      for (const s of [1, -1]) {
        for (let a = 0; a < L; a += 0.5) {
          const p0 = local(m.frame, a, (s * m.width) / 2);
          const p1 = local(m.frame, a + 0.5, (s * m.width) / 2);
          const h0 = heightAt(track, local(m.frame, a, 0).x, local(m.frame, a, 0).z);
          const h1 = heightAt(track, local(m.frame, a + 0.5, 0).x, local(m.frame, a + 0.5, 0).z);
          if (h0 < 0.01 && h1 < 0.01) continue;
          const quadPts = [V(p0, -0.02), V(p1, -0.02), V(p1, h1), V(p0, h0)];
          if (s > 0) walls.quad(quadPts[0], quadPts[1], quadPts[2], quadPts[3], 0.5, [[a * 0.5, 0], [(a + 0.5) * 0.5, 0], [(a + 0.5) * 0.5, h1 * 0.5], [a * 0.5, h0 * 0.5]]);
          else walls.quad(quadPts[1], quadPts[0], quadPts[3], quadPts[2], 0.5, [[(a + 0.5) * 0.5, 0], [a * 0.5, 0], [a * 0.5, h0 * 0.5], [(a + 0.5) * 0.5, h1 * 0.5]]);
        }
      }
    }

    // Yo'l chiziqlari (rang bo'yicha)
    const byColor: Record<Marking["color"], GeoBuilder> = { white: new GeoBuilder(), yellow: new GeoBuilder(), red: new GeoBuilder() };
    const addSeg = (b: GeoBuilder, a: V2, c: V2, w: number) => {
      const len = Math.hypot(c.x - a.x, c.z - a.z);
      if (len < 1e-3) return;
      const n = { x: -(c.z - a.z) / len, z: (c.x - a.x) / len };
      const steps = Math.max(1, Math.ceil(len / 1));
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps;
        const t1 = (k + 1) / steps;
        const p0 = { x: a.x + (c.x - a.x) * t0, z: a.z + (c.z - a.z) * t0 };
        const p1 = { x: a.x + (c.x - a.x) * t1, z: a.z + (c.z - a.z) * t1 };
        const y0 = heightAt(track, p0.x, p0.z) + 0.02;
        const y1 = heightAt(track, p1.x, p1.z) + 0.02;
        const q = [
          new THREE.Vector3(p0.x + n.x * w / 2, y0, p0.z + n.z * w / 2),
          new THREE.Vector3(p1.x + n.x * w / 2, y1, p1.z + n.z * w / 2),
          new THREE.Vector3(p1.x - n.x * w / 2, y1, p1.z - n.z * w / 2),
          new THREE.Vector3(p0.x - n.x * w / 2, y0, p0.z - n.z * w / 2),
        ];
        const cr = (q[1].x - q[0].x) * (q[3].z - q[0].z) - (q[1].z - q[0].z) * (q[3].x - q[0].x);
        if (cr > 0) b.quad(q[0], q[1], q[2], q[3]);
        else b.quad(q[0], q[3], q[2], q[1]);
      }
    };
    for (const mk of track.markings) {
      const b = byColor[mk.color];
      if (!mk.dashed) addSeg(b, mk.a, mk.b, mk.width);
      else {
        const len = Math.hypot(mk.b.x - mk.a.x, mk.b.z - mk.a.z);
        for (let s = 0; s < len; s += 1.2) {
          const e = Math.min(len, s + 0.6);
          addSeg(b, { x: mk.a.x + ((mk.b.x - mk.a.x) * s) / len, z: mk.a.z + ((mk.b.z - mk.a.z) * s) / len }, { x: mk.a.x + ((mk.b.x - mk.a.x) * e) / len, z: mk.a.z + ((mk.b.z - mk.a.z) * e) / len }, mk.width);
        }
      }
    }
    return { road: road.build(), walls: walls.build(), white: byColor.white.build(), yellow: byColor.yellow.build(), red: byColor.red.build() };
  }, [track]);
}

export function TrackMesh({ track, quality }: { track: BuiltTrack; quality: Quality }) {
  const geo = useTrackGeometry(track);
  const asphalt = useMemo(() => asphaltTexture(quality), [quality]);
  const grass = useMemo(() => {
    const t = grassTexture(quality).clone();
    t.needsUpdate = true;
    t.repeat.set(120, 120);
    return t;
  }, [quality]);
  const concrete = useMemo(() => concreteTexture(), []);
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 400;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.03, cz]} receiveShadow>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial map={grass} roughness={1} color="#9fb88a" />
      </mesh>
      <mesh geometry={geo.road} receiveShadow>
        <meshStandardMaterial map={asphalt} roughness={0.92} metalness={0} color="#9a9ca2" polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh geometry={geo.walls} castShadow receiveShadow>
        <meshStandardMaterial map={concrete} roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geo.white} receiveShadow>
        <meshStandardMaterial color="#f2f2ee" roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh geometry={geo.yellow} receiveShadow>
        <meshStandardMaterial color="#f4c20d" roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh geometry={geo.red} receiveShadow>
        <meshStandardMaterial color="#d62828" roughness={0.6} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </group>
  );
}
