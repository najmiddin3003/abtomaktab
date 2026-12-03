import { describe, expect, it } from "vitest";
import { createVehicle, shiftAT, shiftMT, stepVehicle, type Controls, type VehicleState } from "@/features/simulator/vehicle";

const idle: Controls = { throttle: 0, brake: 0, steer: 0, clutch: 0 };
const run = (s: ReturnType<typeof createVehicle>, c: Controls, sec: number, grade = 0) => {
  for (let t = 0; t < sec; t += 1 / 60) s = stepVehicle(s, c, 1 / 60, grade);
  return s;
};

describe("avtomobil modeli (AT)", () => {
  it("P holatida joyidan qo'zg'almaydi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true, handbrake: false };
    s = run(s, { ...idle, throttle: 1 }, 2);
    expect(s.v).toBe(0);
  });
  it("P dan D ga faqat tormoz bosilganda o'tadi", () => {
    const s = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true };
    expect(shiftAT(s, "D", false).ok).toBe(false);
    expect(shiftAT(s, "D", true).ok).toBe(true);
  });
  it("D da gazsiz sekin sudraladi va tormoz bilan to'xtaydi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true, handbrake: false, gear: "D" };
    s = run(s, idle, 6);
    expect(s.v * 3.6).toBeGreaterThan(3);
    expect(s.v * 3.6).toBeLessThan(10);
    expect(s.z).toBeGreaterThan(2);
    s = run(s, { ...idle, brake: 1 }, 2);
    expect(s.v).toBe(0);
  });
  it("gaz bilan tezlashadi va uzatmalar almashadi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true, handbrake: false, gear: "D" };
    s = run(s, { ...idle, throttle: 1 }, 8);
    expect(s.v * 3.6).toBeGreaterThan(40);
    expect(s.atGear).toBeGreaterThan(2);
  });
  it("qiyalikda tormoz avtomobilni ushlab turadi, qo'yib yuborilsa orqaga ketadi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true, handbrake: false, gear: "N" };
    s = run(s, { ...idle, brake: 0.6 }, 1, 0.13);
    expect(s.v).toBe(0);
    s = run(s, idle, 1.5, 0.13);
    expect(s.v).toBeLessThan(-0.3);
  });
  it("rul bilan buriladi (chapga — yo'nalish burchagi ortadi)", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "AT"), engineOn: true, handbrake: false, gear: "D" };
    s = run(s, { ...idle, throttle: 0.3, steer: 1 }, 3);
    expect(s.h).toBeGreaterThan(0.3);
    expect(s.x).toBeGreaterThan(0);
  });
});

describe("avtomobil modeli (MT)", () => {
  it("muftani keskin qo'yib yuborsa dvigatel o'chadi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "MT"), engineOn: true, handbrake: false };
    s = shiftMT(s, 1, 1).state;
    let stalled = false;
    for (let i = 0; i < 30; i++) {
      s = stepVehicle(s, idle, 1 / 60);
      stalled ||= s.stalledNow;
    }
    expect(stalled).toBe(true);
    expect(s.engineOn).toBe(false);
  });
  it("muftani silliq qo'yib yuborib, gaz bilan joyidan qo'zg'aladi", () => {
    let s: VehicleState = { ...createVehicle({ x: 0, z: 0, h: 0 }, "MT"), engineOn: true, handbrake: false };
    s = shiftMT(s, 1, 1).state;
    let clutch = 1;
    for (let i = 0; i < 240; i++) {
      clutch = Math.max(0, clutch - 1 / 90);
      s = stepVehicle(s, { ...idle, throttle: 0.4, clutch }, 1 / 60);
    }
    expect(s.engineOn).toBe(true);
    expect(s.v).toBeGreaterThan(1);
  });
  it("muftasiz uzatma almashtirilmaydi", () => {
    const s = createVehicle({ x: 0, z: 0, h: 0 }, "MT");
    expect(shiftMT(s, 2, 0).ok).toBe(false);
  });
});
