/**
 * Sketchfab'dan yuklangan "Generic Sedan Car" (MMC Works, CC BY 4.0) GLB faylini simulyator uchun tayyorlaydi.
 *
 *   npx tsx scripts/prepare-car-model.mts <manba.glb> [public/models/sedan.glb]
 *
 * Manba fayl repoda saqlanmaydi: uni Sketchfab API orqali o'z kalitingiz bilan yuklab oling
 * (GET https://api.sketchfab.com/v3/models/58c33766470d46e7b2aed542650494e5/download, "glb").
 *
 * Nima qilinadi:
 *  1. Koordinatalar simulyator tizimiga keltiriladi: +z — oldinga, +x — chapga, +y — yuqoriga,
 *     boshlang'ich nuqta — yerda, old va orqa o'qlar o'rtasida.
 *  2. Ierarxiya soddalashtiriladi: exterior / interior guruhlari, 4 ta g'ildirak (pivot → spin),
 *     rul (aylanish o'qi rul tekisligiga perpendikulyar), haydovchi eshigi (oshiq-moshiq o'qi),
 *     ikkita tozalagich (o'qi atrofida). Rig pozasidagi old g'ildiraklar burilishi bekor qilinadi.
 *  3. Ko'rinmaydigan qismlar (dvigatel, prujinalar, amortizatorlar) olib tashlanadi.
 *  4. Brend belgilari tozalanadi: shina yon devoridagi yozuvlar va "ZP" oval belgisi,
 *     salondagi kichik ekran/pribor rasmi (o'rniga simulyatorning jonli priborlari chiziladi).
 *  5. Chiroqlar alohida materiallarga ajratiladi (fara, burilish, stop/gabarit, orqaga yurish).
 *  6. Meshopt (kvantlash + siqish) va WebP teksturalar — natija ≤ 5 MB.
 * O'lchamlar va kamera/oyna nuqtalari sahna `extras` ga yoziladi (three.js da `scene.userData`).
 */
import { writeFile } from "node:fs/promises";
import { NodeIO, PropertyType, type Document, type Material, type Mesh, type Node, type Texture } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRMaterialsClearcoat } from "@gltf-transform/extensions";
import { dedup, join, meshopt, prune, textureCompress, transformMesh, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import * as THREE from "three";

const [src, out = "public/models/sedan.glb"] = process.argv.slice(2);
if (!src) {
  console.error("Ishlatish: npx tsx scripts/prepare-car-model.mts <manba.glb> [chiqish.glb]");
  process.exit(1);
}

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc: Document = await io.read(src);
const root = doc.getRoot();
const scene = root.listScenes()[0];

/** Sketchfab tugun nomlaridagi "_123" qo'shimchasini olib tashlash */
const base = (n: string) => n.replace(/_\d+$/, "");
const m4 = (n: Node) => new THREE.Matrix4().fromArray(n.getWorldMatrix() as unknown as number[]);

// ---------------------------------------------------------------------------------------------
// Qismlar ro'yxati: mesh tuguni → qism nomi (ota tugun nomi)
const oldNodes = root.listNodes();
const parts = new Map<string, { node: Node; mesh: Mesh; world: THREE.Matrix4 }>();
for (const n of oldNodes) {
  const mesh = n.getMesh();
  if (!mesh) continue;
  const name = base(n.getParentNode()?.getName() ?? n.getName());
  if (parts.has(name)) throw new Error(`Takroriy qism nomi: ${name}`);
  parts.set(name, { node: n, mesh, world: m4(n) });
}
const bones = new Map<string, THREE.Matrix4>();
for (const n of oldNodes) if (n.getName().startsWith("DEF-Wheel.")) bones.set(base(n.getName()), m4(n));
const need = (name: string) => {
  const p = parts.get(name);
  if (!p) throw new Error(`Qism topilmadi: ${name}`);
  return p;
};

/** Ko'rinmaydigan qismlar (kapot yopiq, pastki qism) — fayl hajmini kamaytirish uchun */
const DROP = /^(engine-parts|engine-transmission|engine-protector|shock-absorber.*|spring.*|suspension-front|suspension-rear)$/;

// ---------------------------------------------------------------------------------------------
// Koordinatalar: g'ildirak markazlari va yer sathi
const WHEELS = { FL: "Ft.L", FR: "Ft.R", RL: "Bk.L", RR: "Bk.R" } as const;
type WheelKey = keyof typeof WHEELS;
const wheelCenter = {} as Record<WheelKey, THREE.Vector3>;
for (const [k, b] of Object.entries(WHEELS) as [WheelKey, string][]) {
  const bone = bones.get(`DEF-Wheel.${b}`);
  if (!bone) throw new Error(`G'ildirak suyagi topilmadi: ${b}`);
  wheelCenter[k] = new THREE.Vector3().setFromMatrixPosition(bone);
}
function worldBox(name: string) {
  const p = need(name);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const prim of p.mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION")!;
    for (let i = 0; i < pos.getCount(); i++) box.expandByPoint(v.fromArray(pos.getElement(i, [0, 0, 0])).applyMatrix4(p.world));
  }
  return box;
}
const tireBox = worldBox("generic-tire-low.002");
const groundY = tireBox.min.y;
const tireRadius = (tireBox.max.y - tireBox.min.y) / 2;
const cx = (wheelCenter.FL.x + wheelCenter.FR.x + wheelCenter.RL.x + wheelCenter.RR.x) / 4;
const cz = (wheelCenter.FL.z + wheelCenter.RL.z) / 2;
const toCar = new THREE.Matrix4().makeTranslation(-cx, -groundY, -cz);
for (const p of parts.values()) p.world.premultiply(toCar);
for (const k of Object.keys(wheelCenter) as WheelKey[]) wheelCenter[k].applyMatrix4(toCar);
for (const b of bones.values()) b.premultiply(toCar);

// Har bir qismning avtomobil tizimidagi chegaralari (geometriya pivotlarga o'tkazilishidan oldin)
const boxes = new Map([...parts.keys()].map((n) => [n, worldBox(n)]));
const carBox = (name: string) => {
  const b = boxes.get(name);
  if (!b) throw new Error(`Qism topilmadi: ${name}`);
  return b.clone();
};

/**
 * Tekstura sohasi (piksellarda, 1024 asosida) qoplagan uchburchaklar: markaz, normal (haydovchiga qaragan) va o'lcham.
 * Pribor paneli va multimedia ekrani shu yo'l bilan aniq topiladi (keyin bu joyga jonli priborlar chiziladi).
 */
function uvRegion(name: string, [u0, v0, u1, v1]: [number, number, number, number]) {
  const p = need(name);
  const pts: THREE.Vector3[] = [];
  const nrm = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (const prim of p.mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION")!;
    const uv = prim.getAttribute("TEXCOORD_0")!;
    const idx = prim.getIndices();
    const n = idx ? idx.getCount() : pos.getCount();
    const inside = (i: number) => {
      const [u, v] = uv.getElement(i, [0, 0]);
      return u * 1024 >= u0 && u * 1024 <= u1 && v * 1024 >= v0 && v * 1024 <= v1;
    };
    for (let t = 0; t < n; t += 3) {
      const ids = [0, 1, 2].map((k) => (idx ? idx.getScalar(t + k) : t + k));
      if (!ids.every(inside)) continue;
      [a, b, c].forEach((v, k) => v.fromArray(pos.getElement(ids[k], [0, 0, 0])).applyMatrix4(p.world));
      nrm.add(new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)));
      pts.push(a.clone(), b.clone(), c.clone());
    }
  }
  if (!pts.length) throw new Error(`Tekstura sohasi topilmadi: ${name}`);
  nrm.normalize();
  if (nrm.z > 0) nrm.negate(); // haydovchi tomonga (orqaga) qarasin
  const f = frame(new THREE.Vector3(), nrm, new THREE.Vector3(0, 1, 0), "z");
  const inv = f.clone().invert();
  const box = new THREE.Box3();
  pts.forEach((q) => box.expandByPoint(q.clone().applyMatrix4(inv)));
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3()).applyMatrix4(f);
  const r3 = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 1000) / 1000);
  return { center: r3(centre), normal: r3(nrm), width: Math.round(size.x * 1000) / 1000, height: Math.round(size.y * 1000) / 1000 };
}

// Yo'nalishni tekshirish: old bamper +z da, chap oyna +x da bo'lishi shart
if (carBox("bumper-front").getCenter(new THREE.Vector3()).z < 0 || carBox("side-mirror-l").getCenter(new THREE.Vector3()).x < 0) {
  throw new Error("Kutilmagan o'qlar yo'nalishi");
}
const cluster = uvRegion("dashboard", [150, 810, 220, 845]);
const screen = uvRegion("dashboard", [230, 815, 295, 862]);

// ---------------------------------------------------------------------------------------------
// Yangi ierarxiya
const car = doc.createNode("car");
const group = (name: string, parent: Node = car) => {
  const n = doc.createNode(name);
  parent.addChild(n);
  return n;
};
const exterior = group("exterior");
const interior = group("interior");
const usedMeshes = new Set<Mesh>();

/** Qism geometriyasini pivot tizimiga o'tkazib, yangi tugun sifatida biriktirish */
function attach(name: string, parent: Node, pivotWorld: THREE.Matrix4 = new THREE.Matrix4()) {
  const p = need(name);
  if (usedMeshes.has(p.mesh)) throw new Error(`Mesh ikki marta ishlatilgan: ${name}`);
  usedMeshes.add(p.mesh);
  const local = pivotWorld.clone().invert().multiply(p.world);
  transformMesh(p.mesh, local.toArray() as unknown as Parameters<typeof transformMesh>[1]);
  const n = doc.createNode(name).setMesh(p.mesh);
  parent.addChild(n);
  return n;
}
function setPivot(n: Node, m: THREE.Matrix4) {
  const t = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  m.decompose(t, q, s);
  n.setTranslation(t.toArray() as [number, number, number]).setRotation(q.toArray() as [number, number, number, number]);
}
const vertsOf = (name: string) => {
  const p = need(name);
  const out: THREE.Vector3[] = [];
  for (const prim of p.mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION")!;
    for (let i = 0; i < pos.getCount(); i++) out.push(new THREE.Vector3().fromArray(pos.getElement(i, [0, 0, 0])).applyMatrix4(p.world));
  }
  return out;
};

/** 3x3 simmetrik matritsaning xos vektorlari (Jacobi) — kamayish tartibida */
function pca(points: THREE.Vector3[]) {
  const c = new THREE.Vector3();
  points.forEach((p) => c.add(p));
  c.multiplyScalar(1 / points.length);
  const a = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (const p of points) {
    const d = [p.x - c.x, p.y - c.y, p.z - c.z];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) a[i][j] += d[i] * d[j];
  }
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 50; sweep++) {
    for (const [p, q] of [
      [0, 1],
      [0, 2],
      [1, 2],
    ]) {
      if (Math.abs(a[p][q]) < 1e-12) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const co = 1 / Math.sqrt(t * t + 1);
      const si = t * co;
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p];
        const akq = a[k][q];
        a[k][p] = co * akp - si * akq;
        a[k][q] = si * akp + co * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k];
        const aqk = a[q][k];
        a[p][k] = co * apk - si * aqk;
        a[q][k] = si * apk + co * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p];
        const vkq = v[k][q];
        v[k][p] = co * vkp - si * vkq;
        v[k][q] = si * vkp + co * vkq;
      }
    }
  }
  return [0, 1, 2]
    .map((i) => ({ value: a[i][i], vec: new THREE.Vector3(v[0][i], v[1][i], v[2][i]).normalize() }))
    .sort((x, y) => y.value - x.value);
}

/** Berilgan o'q (z) va taxminiy "yuqori" yo'nalish bo'yicha ortonormal tizim */
function frame(origin: THREE.Vector3, axis: THREE.Vector3, upHint: THREE.Vector3, axisIs: "y" | "z") {
  const a = axis.clone().normalize();
  const u = upHint.clone().sub(a.clone().multiplyScalar(upHint.dot(a))).normalize();
  const m = new THREE.Matrix4();
  if (axisIs === "z") {
    const x = new THREE.Vector3().crossVectors(u, a);
    m.makeBasis(x, u, a);
  } else {
    // y — o'q, x — upHint proyeksiyasi
    const z = new THREE.Vector3().crossVectors(u, a);
    m.makeBasis(u, a, z);
  }
  m.setPosition(origin);
  return m;
}

// G'ildiraklar: pivot (faqat siljish) → spin; old g'ildiraklarda rig burilishi bekor qilinadi
for (const [k, b] of Object.entries(WHEELS) as [WheelKey, string][]) {
  const side = b.endsWith("L") ? "l" : "r";
  const front = b.startsWith("Ft");
  const idx = { FL: "", FR: ".001", RL: ".002", RR: ".003" }[k];
  const pivotM = new THREE.Matrix4().makeTranslation(wheelCenter[k]);
  const pivot = group(`wheel_${k}`);
  setPivot(pivot, pivotM);
  const spin = group(`wheel_${k}_spin`, pivot);
  const bone = bones.get(`DEF-Wheel.${b}`)!;
  // Suyak tizimida (burilishsiz) geometriya, keyin pivot tizimiga: local = bone^-1 * world
  for (const name of [`generic-tire-low${idx}`, `generic-wheel${idx}`]) {
    const p = need(name);
    usedMeshes.add(p.mesh);
    const local = bone.clone().invert().multiply(p.world);
    transformMesh(p.mesh, local.toArray() as unknown as Parameters<typeof transformMesh>[1]);
    spin.addChild(doc.createNode(name.startsWith("generic-tire") ? `tire_${k}` : `rim_${k}`).setMesh(p.mesh));
  }
  attach(`brake-disc-${front ? "front" : "rear"}-${side}`, spin, pivotM);
  attach(`brake-caliper-${front ? "front" : "rear"}-${side}`, pivot, pivotM);
}

// Rul: aylanish o'qi — rul tekisligining normali (oldinga qaragan), markaz — shu tizimdagi chegaralar o'rtasi
{
  const pts = vertsOf("steering-wheel");
  const axes = pca(pts);
  const n = axes[2].vec;
  if (n.z < 0) n.negate();
  const f0 = frame(new THREE.Vector3(), n, new THREE.Vector3(0, 1, 0), "z");
  const inv = f0.clone().invert();
  const box = new THREE.Box3();
  pts.forEach((p) => box.expandByPoint(p.clone().applyMatrix4(inv)));
  const centre = box.getCenter(new THREE.Vector3()).applyMatrix4(f0);
  const fm = frame(centre, n, new THREE.Vector3(0, 1, 0), "z");
  const steer = group("steering", interior);
  setPivot(steer, fm);
  // Pivot rul tekisligiga og'gan; aylanish uchun alohida bo'sh tugun (lokal z o'qi atrofida)
  attach("steering-wheel", group("steering_spin", steer), fm);
}

// Haydovchi eshigi (chap old): oshiq-moshiq — eshikning old va tashqi chetida, vertikal o'q
{
  const box = carBox("door-front-l");
  const hinge = new THREE.Matrix4().makeTranslation(box.max.x - 0.06, 0, box.max.z - 0.06);
  const door = group("door_FL");
  setPivot(door, hinge);
  attach("door-front-l", door, hinge);
  attach("door-front-window-glass-l", door, hinge);
  const panel = attach("door-front-interior-panel-l", door, hinge);
  panel.setName("door-front-interior-panel-l");
}

// Tozalagichlar: o'q — "Main Axle" tugunining y o'qi (old oynaga perpendikulyar)
const WIPERS = {
  A: ["Arm 1", "Arm 2", "Arm 3", "Main Axle", "Pegs 1", "Pegs 2", "Rubber", "Wiper"],
  B: ["Arm 1.001", "Arm 2.001", "Arm 3.001", "Main Axle.001", "Wiper.001"],
};
const wiperInfo: Record<string, { pivot: number[]; axis: number[] }> = {};
for (const [k, names] of Object.entries(WIPERS)) {
  const axleName = `Windshield Wiper - Left - ${names.find((n) => n.startsWith("Main Axle"))}`;
  const axle = need(axleName).world;
  const yAxis = new THREE.Vector3().setFromMatrixColumn(axle, 1).normalize();
  const origin = new THREE.Vector3().setFromMatrixPosition(axle);
  const fm = frame(origin, yAxis, new THREE.Vector3(1, 0, 0), "y");
  const w = group(`wiper_${k}`, exterior);
  setPivot(w, fm);
  // Pivot o'q bo'yicha og'gan; tozalagich lokal y o'qi atrofida aylanadi (manfiy burchak — oyna bo'ylab yuqoriga)
  const arm = group(`wiper_${k}_arm`, w);
  for (const n of names) attach(`Windshield Wiper - Left - ${n}`, arm, fm);
  wiperInfo[k] = { pivot: origin.toArray(), axis: yAxis.toArray() };
}

// ---------------------------------------------------------------------------------------------
// Materiallar: nomlarni soddalashtirish va chiroqlarni ajratish
const mat = (n: string) => {
  const m = root.listMaterials().find((x) => x.getName() === n);
  if (!m) throw new Error(`Material topilmadi: ${n}`);
  return m;
};
const RENAME: Record<string, string> = {
  "Car_Paint_-_All_Colors": "paint",
  "Glass_ext-tinted": "glass_tinted",
  Glass_ext: "glass_windshield",
  "Glass_-_Clear": "lamp_cover",
  "tire-low": "tire",
};
for (const [from, to] of Object.entries(RENAME)) mat(from).setName(to);
const lampMats = new Map<string, Material>();
function lamp(newName: string, from: string) {
  let m = lampMats.get(newName);
  if (!m) {
    m = mat(from).clone().setName(newName);
    lampMats.set(newName, m);
  }
  return m;
}
const LAMPS: [RegExp, string, string][] = [
  [/^headlights-led-[lr]$/, "lamp_head", "Glass_-_Clear_-_Bumps"],
  [/^headlights-drl-l$/, "lamp_signal_L", "Glass_-_Clear_-_Bumps"],
  [/^headlights-drl\.001$/, "lamp_signal_R", "Glass_-_Clear_-_Bumps"],
  [/^taillight-(led|trim-01|trim|trim-top)-[lr]$/, "lamp_tail", "Glass_-_Red_-_Rough"],
  [/^taillight-lens-l$/, "lamp_signal_RL", "Glass_-_Red"],
  [/^taillight-lens-r$/, "lamp_signal_RR", "Glass_-_Red"],
  [/^taillight-led-02-[lr]$/, "lamp_reverse", "Headlight_Metal"],
];
for (const [name, p] of parts) {
  const hit = LAMPS.find(([re]) => re.test(name));
  if (!hit) continue;
  for (const prim of p.mesh.listPrimitives()) prim.setMaterial(lamp(hit[1], hit[2]));
}

// Orqaga yurish chirog'i yukxona qopqog'idagi qizil linza ortida: linzaning shu qismi shaffof oynaga ajratiladi
const reverseLens = mat("lamp_cover").clone().setName("lamp_reverse_lens");
for (const side of ["l", "r"]) {
  const led = carBox(`taillight-led-02-${side}`).expandByScalar(0.004);
  const lens = need(`taillight-lens-trunk-${side}`);
  for (const prim of lens.mesh.listPrimitives()) {
    const pos = prim.getAttribute("POSITION")!;
    const idx = prim.getIndices()!;
    const rest: number[] = [];
    const rev: number[] = [];
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let t = 0; t < idx.getCount(); t += 3) {
      const ids = [idx.getScalar(t), idx.getScalar(t + 1), idx.getScalar(t + 2)];
      c.set(0, 0, 0);
      for (const i of ids) c.add(v.fromArray(pos.getElement(i, [0, 0, 0])).applyMatrix4(lens.world));
      c.multiplyScalar(1 / 3);
      (c.x >= led.min.x && c.x <= led.max.x && c.y >= led.min.y && c.y <= led.max.y ? rev : rest).push(...ids);
    }
    if (!rev.length || !rest.length) throw new Error(`Orqaga yurish linzasini ajratib bo'lmadi (${side})`);
    const acc = (arr: number[]) => doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(arr)).setBuffer(idx.getBuffer());
    lens.mesh.addPrimitive(prim.clone().setIndices(acc(rev)).setMaterial(reverseLens));
    prim.setIndices(acc(rest));
  }
}

// Bo'yoq: to'liq metall (xromga o'xshash) o'rniga metallik bo'yoq + lak qatlami; salon — metall emas
const clearcoat = doc.createExtension(KHRMaterialsClearcoat);
mat("paint")
  .setMetallicFactor(0.3)
  .setExtension("KHR_materials_clearcoat", clearcoat.createClearcoat().setClearcoatFactor(1).setClearcoatRoughnessFactor(0.06));
mat("interior").setMetallicFactor(0);
// Radiator panjara ortida qoladi: dvigatel teksturasi (fotosuratlar) o'rniga to'q metall
for (const prim of need("radiator").mesh.listPrimitives()) prim.setMaterial(mat("Metal-dark"));

// Yon oyna shishasi: korpusning orqaga qaragan tekis yuzasi (chetlaridagi egilgan qismlarsiz).
// Ko'zgu tasviri (render-tekstura) runtime'da shu meshga beriladi — shakli aynan korpusnikidek bo'ladi.
{
  const buffer = root.listBuffers()[0];
  for (const [side, K] of [["l", "L"], ["r", "R"]] as const) {
    const p = need(`side-mirror-${side}`);
    const pts: THREE.Vector3[] = [];
    const nsum = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (const prim of p.mesh.listPrimitives()) {
      const pos = prim.getAttribute("POSITION")!;
      const idx = prim.getIndices()!;
      for (let t = 0; t < idx.getCount(); t += 3) {
        [a, b, c].forEach((v, k) => v.fromArray(pos.getElement(idx.getScalar(t + k), [0, 0, 0])).applyMatrix4(p.world));
        const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
        const area = n.length() / 2;
        n.normalize();
        if (n.z > -0.85) continue;
        pts.push(a.clone(), b.clone(), c.clone());
        nsum.addScaledVector(n, area);
      }
    }
    if (pts.length < 30) throw new Error(`Oyna shishasi sirti topilmadi (${side})`);
    const n = nsum.normalize();
    // Tekstura o'qlari: u — haydovchidan qaraganda chapdan o'ngga (PlaneGeometry bilan bir xil), v — yuqoriga.
    // Eslatma: materialda tekstura yo'q, shuning uchun prune() UV'ni olib tashlaydi — runtime'da qayta hisoblanadi.
    const xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), n).normalize();
    const yAxis = new THREE.Vector3().crossVectors(n, xAxis).normalize();
    const us = pts.map((q) => q.dot(xAxis));
    const vs = pts.map((q) => q.dot(yAxis));
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const position = new Float32Array(pts.length * 3);
    const normal = new Float32Array(pts.length * 3);
    const uv = new Float32Array(pts.length * 2);
    pts.forEach((q, i) => {
      // Korpus yuzasidan 2 mm oldinda (z-fighting bo'lmasin)
      q.clone().addScaledVector(n, 0.002).toArray(position, i * 3);
      n.toArray(normal, i * 3);
      uv[i * 2] = (us[i] - u0) / (u1 - u0);
      uv[i * 2 + 1] = (vs[i] - v0) / (v1 - v0);
    });
    const acc = (type: "VEC3" | "VEC2" | "SCALAR", arr: Float32Array | Uint32Array) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const glassMat = doc.createMaterial(`mirror_glass_${K}`).setBaseColorFactor([0.55, 0.6, 0.66, 1]).setMetallicFactor(1).setRoughnessFactor(0.12);
    const prim = doc
      .createPrimitive()
      .setAttribute("POSITION", acc("VEC3", position))
      .setAttribute("NORMAL", acc("VEC3", normal))
      .setAttribute("TEXCOORD_0", acc("VEC2", uv))
      .setIndices(acc("SCALAR", Uint32Array.from(pts.keys())))
      .setMaterial(glassMat);
    exterior.addChild(doc.createNode(`mirror_glass_${K}`).setMesh(doc.createMesh(`mirror_glass_${K}`).addPrimitive(prim)));
  }
}

// Qolgan statik qismlar: salon materialidagilar — interior, boshqalari — exterior
for (const [name, p] of parts) {
  if (usedMeshes.has(p.mesh) || DROP.test(name)) continue;
  const isInterior = p.mesh.listPrimitives().every((pr) => pr.getMaterial()?.getName() === "interior");
  attach(name, isInterior ? interior : exterior);
}

// Eski ierarxiyani olib tashlash
for (const n of scene.listChildren()) scene.removeChild(n);
scene.addChild(car).setName("sedan");
const keep = new Set<Node>();
const walk = (n: Node) => {
  keep.add(n);
  n.listChildren().forEach(walk);
};
walk(car);
for (const n of oldNodes) if (!keep.has(n)) n.dispose();
for (const [name, p] of parts) if (DROP.test(name)) p.mesh.dispose();
for (const s of root.listSkins()) s.dispose();
for (const a of root.listAnimations()) a.dispose();

// ---------------------------------------------------------------------------------------------
// Teksturalar: nom berish va brend belgilarini tozalash
function nameTextures() {
  for (const m of root.listMaterials()) {
    const slots: [string, Texture | null][] = [
      ["base", m.getBaseColorTexture()],
      ["mr", m.getMetallicRoughnessTexture()],
      ["normal", m.getNormalTexture()],
      ["ao", m.getOcclusionTexture()],
      ["emissive", m.getEmissiveTexture()],
    ];
    for (const [slot, t] of slots) if (t && !t.getName()) t.setName(`${m.getName()}_${slot}`);
  }
}
nameTextures();

async function editPixels(tex: Texture, fn: (px: Buffer, w: number, h: number, ch: number) => void) {
  const { data, info } = await sharp(Buffer.from(tex.getImage()!)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  fn(data, info.width, info.height, info.channels);
  tex.setImage(new Uint8Array(await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).png().toBuffer())).setMimeType("image/png");
}

/** Shina yon devori (halqa) — burchak bo'yicha mediana: yozuv va belgilar yo'qoladi, halqa relyefi qoladi */
const TIRE = { cx: 604, cy: 517, r0: 303, r1: 378 };
function radialMedian(px: Buffer, w: number, h: number, ch: number, normalMap: boolean) {
  const S = w / 1024;
  const cxs = TIRE.cx * S;
  const cys = TIRE.cy * S;
  const r0 = TIRE.r0 * S;
  const r1 = TIRE.r1 * S;
  const rings = new Map<number, number[][]>();
  const at: [number, number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = x + 0.5 - cxs;
      const dy = y + 0.5 - cys;
      const r = Math.hypot(dx, dy);
      if (r < r0 || r > r1) continue;
      const ri = Math.round(r * 2);
      const i = (y * w + x) * ch;
      let vals: number[];
      if (normalMap) {
        // Tangent fazodagi normalni radial/tangensial tashkil etuvchilarga ajratish (rasm o'qlari: y pastga)
        const nx = px[i] / 127.5 - 1;
        const ny = -(px[i + 1] / 127.5 - 1);
        const rx = dx / r;
        const ry = dy / r;
        vals = [nx * rx + ny * ry, -nx * ry + ny * rx, px[i + 2]];
      } else vals = [px[i], px[i + 1], px[i + 2]];
      if (!rings.has(ri)) rings.set(ri, [[], [], []]);
      const ring = rings.get(ri)!;
      vals.forEach((v, c) => ring[c].push(v));
      at.push([x, y, ri]);
    }
  }
  const med = new Map<number, number[]>();
  for (const [ri, ring] of rings) med.set(ri, ring.map((arr) => arr.sort((a, b) => a - b)[arr.length >> 1]));
  for (const [x, y, ri] of at) {
    const m = med.get(ri)!;
    const i = (y * w + x) * ch;
    if (normalMap) {
      const dx = x + 0.5 - cxs;
      const dy = y + 0.5 - cys;
      const r = Math.hypot(dx, dy);
      const rx = dx / r;
      const ry = dy / r;
      const nx = m[0] * rx - m[1] * ry;
      const ny = m[0] * ry + m[1] * rx;
      px[i] = Math.round((nx + 1) * 127.5);
      px[i + 1] = Math.round((-ny + 1) * 127.5);
      px[i + 2] = m[2];
    } else for (let c = 0; c < 3; c++) px[i + c] = m[c];
  }
}
const tire = mat("tire");
await editPixels(tire.getBaseColorTexture()!, (px, w, h, ch) => radialMedian(px, w, h, ch, false));
await editPixels(tire.getNormalTexture()!, (px, w, h, ch) => radialMedian(px, w, h, ch, true));

// Salon: kichik pribor va multimedia ekrani rasmlari (real interfeysga o'xshash) — to'q rangga bo'yash
await editPixels(mat("interior").getBaseColorTexture()!, (px, w, _h, ch) => {
  const S = w / 1024;
  const fill = (x0: number, y0: number, x1: number, y1: number, rgb: number[]) => {
    for (let y = Math.floor(y0 * S); y < Math.ceil(y1 * S); y++)
      for (let x = Math.floor(x0 * S); x < Math.ceil(x1 * S); x++) rgb.forEach((v, c) => (px[(y * w + x) * ch + c] = v));
  };
  fill(160, 818, 215, 839, [14, 16, 20]);
  fill(237, 823, 289, 855, [10, 12, 16]);
});

// Kuzov bo'yog'i: kulrang asos → oq (rang material omili bilan beriladi, qora qoplamalar saqlanadi)
await editPixels(mat("paint").getBaseColorTexture()!, (px, w, h, ch) => {
  const hist = new Array(256).fill(0);
  for (let i = 0; i < w * h; i++) hist[px[i * ch + 1]]++;
  const mode = hist.indexOf(Math.max(...hist));
  const k = 255 / Math.max(1, mode);
  for (let i = 0; i < w * h * ch; i++) px[i] = Math.min(255, Math.round(px[i] * k));
});
mat("paint").setBaseColorFactor([1, 1, 1, 1]);

// Asal ari panjarasi: BLEND o'rniga MASK (saralash muammolarisiz)
for (const n of ["honeycomb-grill-pattern", "honeycomb-grill-pattern-small"]) mat(n).setAlphaMode("MASK").setAlphaCutoff(0.5);

// ---------------------------------------------------------------------------------------------
// Metama'lumotlar (runtime moslash uchun)
const v3 = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 1000) / 1000);
const full = new THREE.Box3();
for (const [name] of parts) if (!DROP.test(name) && !/^(escape-pipes|frame-middle|frame-rear)$/.test(name)) full.union(carBox(name));
const box3 = (name: string) => {
  const b = carBox(name);
  return { min: v3(b.min), max: v3(b.max) };
};
const mirrorL = carBox("side-mirror-l");
const mirrorR = carBox("side-mirror-r");
const dash = carBox("dashboard");
const seat = carBox("front-seat");
const back = carBox("front-seat-backrest");
const roofIn = carBox("roof-pillars-interior");
const wsBox = carBox("windshield");
const meta = {
  source: {
    title: "Generic Sedan Car",
    author: "MMC Works (Márcio Meireles)",
    authorUrl: "https://sketchfab.com/mmcworks",
    url: "https://sketchfab.com/3d-models/generic-sedan-car-58c33766470d46e7b2aed542650494e5",
    license: "CC BY 4.0",
  },
  length: full.max.z - full.min.z,
  width: carBox("sedan-unibody").max.x - carBox("sedan-unibody").min.x,
  height: full.max.y,
  bounds: { min: v3(full.min), max: v3(full.max) },
  wheelbase: wheelCenter.FL.z - wheelCenter.RL.z,
  track: wheelCenter.FL.x - wheelCenter.FR.x,
  wheelRadius: tireRadius,
  wheels: Object.fromEntries(Object.entries(wheelCenter).map(([k, v]) => [k, v3(v)])),
  mirrorL: { min: v3(mirrorL.min), max: v3(mirrorL.max) },
  mirrorR: { min: v3(mirrorR.min), max: v3(mirrorR.max) },
  dashboard: { min: v3(dash.min), max: v3(dash.max) },
  seat: { min: v3(seat.min), max: v3(seat.max) },
  backrest: { min: v3(back.min), max: v3(back.max) },
  roofInterior: { min: v3(roofIn.min), max: v3(roofIn.max) },
  windshield: { min: v3(wsBox.min), max: v3(wsBox.max) },
  wipers: wiperInfo,
  console: box3("center-console"),
  floor: box3("frame-middle"),
  doorPanel: box3("door-front-interior-panel-l"),
  cluster,
  screen,
};
scene.setExtras({ car: meta });
console.log(JSON.stringify(meta, null, 1));

// ---------------------------------------------------------------------------------------------
// Optimallashtirish
await doc.transform(
  prune(),
  // Materiallar birlashtirilmaydi: chiroq materiallari nomi bo'yicha boshqariladi
  dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }),
  weld(),
  join({ keepNamed: false }),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [256, 256], pattern: /^car-bottom_/ }),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], pattern: /^(suspension-pipe-brakes|MetalStainless|Metal_-_Chrome|tire)/ }),
  textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024], quality: 82, formats: /png|jpeg/ }),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
const glb = await io.writeBinary(doc);
await writeFile(out, glb);
const tris = root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
console.log(`\n${out}: ${(glb.byteLength / 1024 / 1024).toFixed(2)} MB, ${root.listMeshes().length} mesh, ${tris} uchburchak, ${root.listTextures().length} tekstura`);
