"use client";
import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { glbFit, isGlbCarMeta, type GlbCarMeta } from "./car-fit";
import { ProceduralCar } from "./car-procedural";
import { GearLever, Handbrake, Pedals, RearViewMirror, ackermann, lampLevels, useCabinMats, useDashboard, useMirrorRig, wiperAngle, type CarModelProps } from "./car-shared";

export { createCarVisual, type CarVisual, type CarModelProps } from "./car-shared";
export { carLayout } from "./car-procedural";
export type { CarLayout } from "./car-fit";

/**
 * O'quv sedani: Sketchfab'dagi "Generic Sedan Car" (MMC Works, CC BY 4.0) asosidagi GLB model
 * (scripts/prepare-car-model.mts tayyorlaydi). Bitta model uchta avtomobilga VehicleSpec bo'yicha moslanadi
 * (car-fit.ts), rangi spec'dan olinadi. Model yuklanayotganda yoki yuklanmasa — protsedural model.
 */
export const CAR_MODEL_URL = "/models/sedan.glb";

interface LoadedCarModel {
  scene: THREE.Object3D;
  meta: GlbCarMeta;
}

let loaded: LoadedCarModel | null = null;
let loading: Promise<LoadedCarModel> | null = null;

/**
 * GLB'ni bir marta yuklash (natija keshlanadi). Suspense/throw ishlatilmaydi: R3F render xatolarini
 * (error boundary ushlaganlarini ham) global xato sifatida e'lon qiladi, tarmoq xatosi esa oddiy holat —
 * u shunchaki protsedural modelga qaytishni bildiradi.
 */
function loadCarModel(): Promise<LoadedCarModel> {
  if (loaded) return Promise.resolve(loaded);
  if (!loading) {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    loading = loader.loadAsync(CAR_MODEL_URL).then((gltf) => {
      const meta = (gltf.scene.userData as { car?: unknown }).car;
      if (!isGlbCarMeta(meta)) throw new Error("GLB: o'lchamlar (extras.car) topilmadi");
      for (const k of WHEELS) if (!gltf.scene.getObjectByName(`wheel_${k}_spin`)) throw new Error(`GLB: wheel_${k} topilmadi`);
      loaded = { scene: gltf.scene, meta };
      return loaded;
    });
    // Muvaffaqiyatsiz bo'lsa, keyingi mashg'ulotda qayta uriniladi
    loading.catch(() => (loading = null));
  }
  return loading;
}

/** null — yuklanmoqda yoki yuklanmadi (ikkalasida ham protsedural model ko'rsatiladi) */
function useCarModel(): LoadedCarModel | null {
  const [model, setModel] = useState<LoadedCarModel | null>(loaded);
  useEffect(() => {
    if (model) return;
    let alive = true;
    loadCarModel().then(
      (m) => alive && setModel(m),
      (e: unknown) => console.warn("Avtomobil 3D modeli yuklanmadi, protsedural model ishlatiladi:", e),
    );
    return () => {
      alive = false;
    };
  }, [model]);
  return model;
}

const WHEELS = ["FL", "FR", "RL", "RR"] as const;
type WheelKey = (typeof WHEELS)[number];
type StdMat = THREE.MeshStandardMaterial;

interface GlbInstance {
  root: THREE.Object3D;
  wheels: Record<WheelKey, { pivot: THREE.Object3D; spin: THREE.Object3D }>;
  steering: THREE.Object3D | null;
  door: THREE.Object3D | null;
  wipers: THREE.Object3D[];
  paint: StdMat[];
  glassTinted: StdMat[];
  glassFront: StdMat[];
  interior: StdMat[];
  lamp: (name: string) => StdMat[];
  /** Orqa burilish linzalarining asl rangi (miltillaganda sarg'ayadi) */
  lensColor: THREE.Color;
  materials: THREE.Material[];
}

/** Sahnani klonlash: materiallar har bir nusxa uchun alohida (rang va chiroqlar mustaqil), geometriya umumiy */
function instantiate(src: THREE.Object3D, shadows: boolean): GlbInstance {
  const root = src.clone(true);
  const cache = new Map<THREE.Material, StdMat>();
  const byName = new Map<string, StdMat[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const old = mesh.material as StdMat;
    let m = cache.get(old);
    if (!m) {
      m = old.clone();
      cache.set(old, m);
      byName.set(m.name, [...(byName.get(m.name) ?? []), m]);
    }
    mesh.material = m;
    const see = m.name.startsWith("glass") || m.name.startsWith("lamp");
    mesh.castShadow = shadows && !see;
    mesh.receiveShadow = shadows;
  });
  const get = (n: string) => byName.get(n) ?? [];
  const node = (n: string) => root.getObjectByName(n) ?? null;
  const wheels = {} as GlbInstance["wheels"];
  for (const k of WHEELS) {
    const pivot = node(`wheel_${k}`);
    const spin = node(`wheel_${k}_spin`);
    if (!pivot || !spin) throw new Error(`GLB: wheel_${k} topilmadi`);
    // G'ildiraklar kuzovning (bir xil bo'lmagan) masshtabidan tashqarida turadi — shina doira bo'lib qoladi
    pivot.removeFromParent();
    wheels[k] = { pivot, spin };
  }
  // Chiroqlar: emissiya rangi va yorqinligi (tone mapping'siz — yorqin ko'rinsin)
  const glow = (name: string, color: string) =>
    get(name).forEach((m) => {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = 0;
      m.toneMapped = false;
    });
  glow("lamp_head", "#fff6dc");
  glow("lamp_signal_L", "#ffa000");
  glow("lamp_signal_R", "#ffa000");
  glow("lamp_signal_RL", "#ffa000");
  glow("lamp_signal_RR", "#ffa000");
  glow("lamp_tail", "#ff1a1a");
  glow("lamp_reverse", "#ffffff");
  // Salon: tom soyasida ham ko'rinsin — oynalardan tushadigan sochma yorug'lik o'rniga teksturaning o'zi kuchsiz nurlanadi.
  // emissiveMap doim ulangan (shader bir marta kompilyatsiya qilinadi), yorqinlik `emissive` rangi bilan boshqariladi.
  for (const m of get("interior")) {
    m.emissiveMap = m.map;
    m.emissive = new THREE.Color(0, 0, 0);
  }
  for (const m of [...get("glass_tinted"), ...get("glass_windshield")]) {
    m.side = THREE.DoubleSide;
    m.depthWrite = false;
  }
  return {
    root,
    wheels,
    steering: node("steering_spin"),
    door: node("door_FL"),
    wipers: [node("wiper_A_arm"), node("wiper_B_arm")].filter((n): n is THREE.Object3D => !!n),
    paint: get("paint"),
    glassTinted: get("glass_tinted"),
    glassFront: get("glass_windshield"),
    interior: get("interior"),
    lamp: get,
    lensColor: get("lamp_signal_RL")[0]?.color.clone() ?? new THREE.Color("#3a0000"),
    materials: [...cache.values()],
  };
}

/** Kabina to'ldiruvchilari: GLB'da oyoq qismi (pol va old devor) yo'q — pastdan yer ko'rinmasin */
function CabinFill({ meta }: { meta: GlbCarMeta }) {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1b1e23", roughness: 0.95 }), []);
  useEffect(() => () => mat.dispose(), [mat]);
  const halfW = meta.doorPanel.min[0] + 0.02;
  const front = meta.dashboard.min[2] + 0.3;
  const floorY = meta.seat.min[1] - 0.02;
  const rear = meta.backrest.min[2];
  return (
    <group>
      {/* Oyoq ostidagi pol */}
      <mesh position={[0, floorY, (front + rear) / 2]} material={mat}>
        <boxGeometry args={[halfW * 2, 0.03, front - rear]} />
      </mesh>
      {/* Torpedo ostidagi old devor */}
      <mesh position={[0, (floorY + meta.dashboard.min[1] + 0.25) / 2, front]} rotation-x={-0.35} material={mat}>
        <boxGeometry args={[halfW * 2, meta.dashboard.min[1] + 0.3 - floorY, 0.03]} />
      </mesh>
    </group>
  );
}

/** Pribor paneli joyidagi jonli priborlar (GLB'da shu joy UV bo'yicha topilgan) */
function GaugeFace({ meta, tex }: { meta: GlbCarMeta; tex: THREE.Texture }) {
  const { position, quaternion } = useMemo(() => {
    const n = new THREE.Vector3(...meta.cluster.normal).normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(n).normalize();
    const y = new THREE.Vector3().crossVectors(n, x);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
    return { position: new THREE.Vector3(...meta.cluster.center).addScaledVector(n, 0.006), quaternion: q };
  }, [meta]);
  return (
    <mesh position={position} quaternion={quaternion}>
      <planeGeometry args={[meta.cluster.width * 0.98, meta.cluster.height * 0.96]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

function GlbCar({ model, carRef, spec, quality, mirrorsActive, layoutRef, inside }: CarModelProps & { model: LoadedCarModel }) {
  const { meta } = model;
  const fit = useMemo(() => glbFit(spec, meta), [spec, meta]);
  const shadows = quality !== "low";
  const car = useMemo(() => instantiate(model.scene, shadows), [model.scene, shadows]);
  useEffect(() => () => car.materials.forEach((m) => m.dispose()), [car]);
  useLayoutEffect(() => {
    car.paint.forEach((m) => m.color.set(spec.body.color));
  }, [car, spec.body.color]);
  useEffect(() => {
    // Ichkaridan qaraganda oynalar deyarli shaffof, tashqaridan — tonirovkali
    car.glassTinted.forEach((m) => (m.opacity = inside ? 0.22 : 0.82));
    car.glassFront.forEach((m) => (m.opacity = inside ? 0.06 : 0.3));
    car.interior.forEach((m) => m.emissive.setScalar(inside ? 0.32 : 0.08));
  }, [car, inside]);
  useLayoutEffect(() => {
    if (layoutRef) layoutRef.current = fit.layout;
  }, [layoutRef, fit]);
  const gl = useThree((st) => st.gl);
  useEffect(() => {
    gl.domElement.dataset.carModel = "glb";
  }, [gl]);

  const root = useRef<THREE.Group>(null);
  const pitchG = useRef<THREE.Group>(null);
  const unsway = useRef<THREE.Group>(null);
  const headLight = useRef<THREE.SpotLight>(null);
  const headTarget = useMemo(() => new THREE.Object3D(), []);
  const cabinMats = useCabinMats();
  const gaugeTex = useDashboard(carRef);
  const lamps = useMemo(
    () => ({
      head: car.lamp("lamp_head"),
      signalL: [...car.lamp("lamp_signal_L"), ...car.lamp("lamp_signal_RL")],
      signalR: [...car.lamp("lamp_signal_R"), ...car.lamp("lamp_signal_RR")],
      rearLensL: car.lamp("lamp_signal_RL"),
      rearLensR: car.lamp("lamp_signal_RR"),
      tail: car.lamp("lamp_tail"),
      reverse: car.lamp("lamp_reverse"),
    }),
    [car],
  );
  const amber = useMemo(() => new THREE.Color("#ff9a1a"), []);

  useFrame((state, dt) => {
    const s = carRef.current;
    if (!s || !root.current) return;
    root.current.position.set(s.x, s.y, s.z);
    root.current.rotation.y = s.h;
    // Yo'l qiyaligi + kuzov tebranishi; g'ildiraklar tebranishni qaytaradi (yerda qoladi)
    if (pitchG.current) pitchG.current.rotation.set(-(s.pitch + s.dive), 0, s.roll);
    if (unsway.current) unsway.current.rotation.set(s.dive, 0, -s.roll, "ZYX");
    const ack = ackermann(s.steerAngle);
    car.wheels.FL.pivot.rotation.y = ack.left;
    car.wheels.FR.pivot.rotation.y = ack.right;
    for (const k of WHEELS) car.wheels[k].spin.rotation.x = s.wheelSpin;
    if (car.steering) car.steering.rotation.z = -s.steerAngle * 14;
    // Chap eshik tashqariga ochiladi
    if (car.door) car.door.rotation.y = THREE.MathUtils.damp(car.door.rotation.y, s.door ? -1.0 : 0, 6, dt);
    // Tozalagichlar o'qi atrofida manfiy yo'nalishda oyna bo'ylab ko'tariladi
    const wipe = -wiperAngle(s, state.clock.elapsedTime) * 0.88;
    for (const w of car.wipers) w.rotation.y = THREE.MathUtils.damp(w.rotation.y, wipe, 12, dt);

    const lv = lampLevels(s);
    lamps.head.forEach((m) => (m.emissiveIntensity = lv.head));
    lamps.signalL.forEach((m) => (m.emissiveIntensity = lv.blinkL ? 3 : 0));
    lamps.signalR.forEach((m) => (m.emissiveIntensity = lv.blinkR ? 3 : 0));
    lamps.rearLensL.forEach((m) => m.color.copy(lv.blinkL ? amber : car.lensColor));
    lamps.rearLensR.forEach((m) => m.color.copy(lv.blinkR ? amber : car.lensColor));
    lamps.tail.forEach((m) => (m.emissiveIntensity = lv.tail));
    lamps.reverse.forEach((m) => (m.emissiveIntensity = lv.reverse));
    if (headLight.current) headLight.current.intensity = lv.beam;
  });
  const mirror = useMirrorRig(root, carRef, fit.layout, quality, mirrorsActive);

  const c = fit.cabin;
  const pedalAt: [number, number, number] = [c.eye.x, meta.seat.max[1] + 0.06, c.eye.z + 0.86];
  const consoleTop = meta.console.max[1] - 0.01;
  const front = fit.toCar([0, 0.69, meta.length / 2]);
  return (
    <group ref={root}>
      <group ref={pitchG}>
        <group position={[0, fit.bodyY, 0]} scale={[fit.sx, fit.sy, fit.sz]}>
          <primitive object={car.root} />
          <CabinFill meta={meta} />
          <GaugeFace meta={meta} tex={gaugeTex} />
          <Pedals carRef={carRef} mats={cabinMats} position={pedalAt} />
          <GearLever carRef={carRef} mats={cabinMats} position={[0, consoleTop, c.eye.z + 0.5]} />
          <Handbrake carRef={carRef} mats={cabinMats} position={[0, consoleTop, c.eye.z + 0.18]} />
          <RearViewMirror position={c.rearMirror} mats={cabinMats} mirror={mirror.mats.rear} bind={mirror.bind(2)} />
          {/* Yon oynalar sirti — GLB korpusining orqa yuzida */}
          {([["left", c.mirrorL], ["right", c.mirrorR]] as const).map(([k, p], i) => (
            <mesh key={k} ref={mirror.bind(i)} position={p} rotation-y={Math.PI + (k === "left" ? -0.25 : 0.25)} material={mirror.mats[k]}>
              <planeGeometry args={[0.18, 0.1]} />
            </mesh>
          ))}
        </group>
        <group ref={unsway}>
          {WHEELS.map((k) => (
            <primitive key={k} object={car.wheels[k].pivot} position={fit.wheels[k]} scale={fit.wheelScale} />
          ))}
        </group>
        <spotLight ref={headLight} position={front} angle={0.5} penumbra={0.5} distance={60} intensity={0} target={headTarget} color="#fff3d6" />
        <primitive object={headTarget} position={[0, 0, 12]} />
      </group>
    </group>
  );
}

/** Zaxira himoya: GLB sahnasini qurishda kutilmagan xato bo'lsa — protsedural modelga qaytish */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("Avtomobil 3D modelini ko'rsatib bo'lmadi, protsedural model ishlatiladi:", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function CarModel(props: CarModelProps) {
  const model = useCarModel();
  const procedural = <ProceduralCar {...props} />;
  if (!model) return procedural;
  return (
    <ModelBoundary fallback={procedural}>
      <GlbCar {...props} model={model} />
    </ModelBoundary>
  );
}

/** Simulyator brifingi vaqtida modelni oldindan yuklash */
export function preloadCarModel() {
  loadCarModel().catch(() => undefined);
}
