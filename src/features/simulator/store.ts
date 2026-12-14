"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ExerciseResult, Notice, SimEvent, WorldState } from "./exam-engine";
import type { HealthPart } from "./car-health";
import { CAMERA_LABELS, type CameraMode, type Quality } from "./constants";
import { DEFAULT_VEHICLE, type VehicleId } from "./vehicles";

export { CAMERA_LABELS };
export type { CameraMode, Quality };

/** Foydalanuvchi sozlamalari (brauzerda saqlanadi, profil sozlamalari bilan sinxronlanadi) */
interface SimSettings {
  quality: Quality;
  volume: number;
  muted: boolean;
  voice: boolean;
  transmission: "AT" | "MT";
  vehicle: VehicleId;
  showHints: boolean;
  set: (p: Partial<Omit<SimSettings, "set">>) => void;
}

export const useSimSettings = create<SimSettings>()(
  persist(
    (set) => ({
      quality: "medium",
      volume: 80,
      muted: false,
      voice: true,
      transmission: "AT",
      vehicle: DEFAULT_VEHICLE,
      showHints: true,
      set: (p) => set(p),
    }),
    { name: "avtoexam-sim-settings" },
  ),
);

/** HUD holati — simulyatsiya siklidan ~10 Hz chastotada yangilanadi */
export interface HudState {
  kmh: number;
  rpm: number;
  gear: string;
  engineOn: boolean;
  belt: boolean;
  handbrake: boolean;
  doorOpen: boolean;
  signal: "left" | "right" | "hazard" | null;
  blink: boolean;
  lights: boolean;
  wipers: boolean;
  timeMs: number;
  penalty: number;
  currentExercise: string | null;
  completed: number;
  totalExercises: number;
  camera: CameraMode;
  events: SimEvent[];
  exercises: ExerciseResult[];
  world: WorldState | null;
  car: { x: number; z: number; h: number };
  lastNotice: (Notice & { id: number }) | null;
  fps: number;
  finished: boolean;
  passed: boolean | null;
  clutch: number;
  /** Avtomobil sog'lig'i (%): umumiy va uzellar bo'yicha */
  health: { total: number; parts: Record<HealthPart, number> };
  /** Avtopilot holati (yoqilmagan bo'lsa — null): nima qilayotgani va boshqaruv organlari */
  bot: { task: string; detail: string; wheelDeg: number; throttle: number; brake: number; clutch: number } | null;
  set: (p: Partial<Omit<HudState, "set">>) => void;
}

export const useHud = create<HudState>()((set) => ({
  kmh: 0,
  rpm: 0,
  gear: "P",
  engineOn: false,
  belt: false,
  handbrake: true,
  doorOpen: false,
  signal: null,
  blink: false,
  lights: false,
  wipers: false,
  timeMs: 0,
  penalty: 0,
  currentExercise: null,
  completed: 0,
  totalExercises: 0,
  camera: "first",
  events: [],
  exercises: [],
  world: null,
  car: { x: 0, z: 0, h: 0 },
  lastNotice: null,
  fps: 0,
  finished: false,
  passed: null,
  clutch: 0,
  health: { total: 100, parts: { engine: 100, transmission: 100, brakes: 100, body: 100 } },
  bot: null,
  set: (p) => set(p),
}));
