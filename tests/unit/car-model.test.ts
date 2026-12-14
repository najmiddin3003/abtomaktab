import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { glbFit, isGlbCarMeta, MAX_VERTICAL_STRETCH, type GlbCarMeta } from "@/features/simulator/scene/car-fit";
import { CAR_MODEL_CREDIT } from "@/features/simulator/credits";
import { VEHICLE_IDS, VEHICLES } from "@/features/simulator/vehicles";

const GLB = path.resolve(import.meta.dirname, "../../public/models/sedan.glb");

/** GLB'ning JSON qismini o'qish (geometriyani dekodlamasdan) */
function readGltfJson(file: string) {
  const buf = readFileSync(file);
  expect(buf.readUInt32LE(0)).toBe(0x46546c67); // "glTF"
  const len = buf.readUInt32LE(12);
  expect(buf.readUInt32LE(16)).toBe(0x4e4f534a); // "JSON"
  return JSON.parse(buf.subarray(20, 20 + len).toString("utf8")) as {
    asset: { extras?: Record<string, string> };
    extensionsUsed?: string[];
    scenes: { extras?: { car?: unknown } }[];
    nodes: { name?: string }[];
    materials: { name?: string }[];
  };
}

describe("Avtomobil GLB modeli", () => {
  const json = readGltfJson(GLB);
  const meta = json.scenes[0].extras?.car as GlbCarMeta;

  it("hajmi 5 MB dan oshmaydi, meshopt va WebP bilan siqilgan", () => {
    expect(statSync(GLB).size).toBeLessThanOrEqual(5 * 1024 * 1024);
    expect(json.extensionsUsed).toEqual(expect.arrayContaining(["EXT_meshopt_compression", "EXT_texture_webp"]));
  });

  it("animatsiya uchun kerakli tugunlar va materiallar bor", () => {
    const nodes = new Set(json.nodes.map((n) => n.name));
    for (const n of ["car", "exterior", "interior", "steering", "steering_spin", "door_FL", "wiper_A_arm", "wiper_B_arm"]) expect(nodes).toContain(n);
    for (const k of ["FL", "FR", "RL", "RR"]) {
      expect(nodes).toContain(`wheel_${k}`);
      expect(nodes).toContain(`wheel_${k}_spin`);
    }
    const mats = new Set(json.materials.map((m) => m.name));
    for (const m of ["paint", "glass_tinted", "glass_windshield", "interior", "lamp_head", "lamp_signal_L", "lamp_signal_R", "lamp_signal_RL", "lamp_signal_RR", "lamp_tail", "lamp_reverse", "mirror_glass_L", "mirror_glass_R"]) expect(mats).toContain(m);
  });

  it("logotip/nishon qismlari yo'q", () => {
    const names = [...json.nodes.map((n) => n.name ?? ""), ...json.materials.map((m) => m.name ?? "")];
    expect(names.filter((n) => /logo|badge|emblem|brand/i.test(n))).toEqual([]);
  });

  it("CC BY mualliflik ma'lumoti faylda va saytda bir xil", () => {
    expect(json.asset.extras?.license).toMatch(/CC-BY-4\.0/);
    expect(json.asset.extras?.source).toBe(CAR_MODEL_CREDIT.url);
    expect(isGlbCarMeta(meta)).toBe(true);
    expect((meta as unknown as { source: { url: string } }).source.url).toBe(CAR_MODEL_CREDIT.url);
    expect(CAR_MODEL_CREDIT.license).toBe("CC BY 4.0");
    expect(CAR_MODEL_CREDIT.licenseUrl).toMatch(/creativecommons\.org\/licenses\/by\/4\.0/);
  });

  describe.each(VEHICLE_IDS)("%s — VehicleSpec ga moslash", (id) => {
    const spec = VEHICLES[id];
    const fit = glbFit(spec, meta);

    it("g'ildiraklar fizikadagi nuqtalarda va arkalar ostida", () => {
      expect(fit.wheels.FL.z - fit.wheels.RL.z).toBeCloseTo(spec.wheelbase, 6);
      expect(fit.wheels.FL.x - fit.wheels.FR.x).toBeCloseTo(spec.track, 6);
      expect(fit.wheels.FL.y).toBeCloseTo(spec.wheelRadius, 6);
      expect(meta.wheelRadius * fit.wheelScale).toBeCloseTo(spec.wheelRadius, 6);
      // Kuzovdagi arka markazi g'ildirak markaziga to'g'ri keladi
      const arch = fit.toCar(meta.wheels.FL);
      expect(arch.z).toBeCloseTo(fit.wheels.FL.z, 3);
      expect(arch.y).toBeCloseTo(fit.wheels.FL.y, 3);
      expect(Math.abs(arch.x - fit.wheels.FL.x)).toBeLessThan(0.03);
    });

    it("tashqi o'lchamlar spec'ga yaqin, proporsiya buzilmaydi", () => {
      expect(fit.size.width).toBeCloseTo(spec.width, 6);
      expect(Math.abs(fit.size.length - spec.length) / spec.length).toBeLessThan(0.03);
      expect(fit.sy / fit.sz).toBeLessThanOrEqual(MAX_VERTICAL_STRETCH + 1e-9);
      expect(fit.size.height).toBeGreaterThan(1.3);
      expect(fit.size.height).toBeLessThanOrEqual(spec.height + 1e-6);
    });

    it("haydovchi ko'zi salon ichida, oynalar kuzovdan tashqarida", () => {
      const { eye, mirrors } = fit.layout;
      expect(eye.x).toBeGreaterThan(0.2);
      expect(eye.x).toBeLessThan(spec.width / 2 - 0.25);
      expect(eye.y).toBeGreaterThan(1.0);
      expect(eye.y).toBeLessThan(fit.size.height - 0.12);
      expect(Math.abs(eye.z)).toBeLessThan(spec.wheelbase / 2);
      expect(mirrors.left.x).toBeGreaterThan(spec.width / 2 - 0.05);
      expect(mirrors.right.x).toBeLessThan(-spec.width / 2 + 0.05);
      expect(mirrors.left.z).toBeGreaterThan(eye.z);
      expect(mirrors.rear.z).toBeGreaterThan(eye.z + 0.3);
      expect(mirrors.rear.y).toBeGreaterThan(eye.y);
    });
  });
});
