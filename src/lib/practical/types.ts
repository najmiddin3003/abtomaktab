import { z } from "zod";
import type { TrackConfig } from "@/features/simulator/track/types";
import type { PracticalExamSettings } from "@/config/exam";
import type { VehicleId } from "@/features/simulator/vehicles";

export type PracticalModeT = "TRAINING" | "EXERCISE" | "EXAM" | "FULL";

export interface PenaltyRuleView {
  code: string;
  titleUz: string;
  points: number;
  severity: "MINOR" | "MEDIUM" | "GROSS";
  isOfficial: boolean;
  description: string | null;
}

export interface PracticalConfig {
  track: { id: string; slug: string; name: string; version: number; config: TrackConfig };
  penalties: PenaltyRuleView[];
  settings: PracticalExamSettings;
  penaltySourceNote: string;
}

export interface PracticalSessionStart extends PracticalConfig {
  id: string;
  mode: PracticalModeT;
  exerciseCode: string | null;
  transmission: "AT" | "MT";
  vehicle: VehicleId;
  seed: number;
  startedAt: string;
  serverNow: string;
  fullExamId: string | null;
}

const replayFrame = z.tuple([z.number().int().min(0), z.number().finite(), z.number().finite(), z.number().finite(), z.number().min(0).max(400), z.number().int().min(0).max(63)]);

export const practicalFinishSchema = z.object({
  durationMs: z.number().int().min(0).max(4 * 3600_000),
  reason: z.string().max(120),
  aborted: z.boolean().default(false),
  events: z
    .array(
      z.object({
        code: z.string().regex(/^[A-Z_]{3,40}$/),
        exerciseCode: z.string().regex(/^[A-Z0-9_]{2,20}$/).nullable(),
        module: z.number().int().min(0).max(200),
        tMs: z.number().int().min(0),
        x: z.number().finite(),
        z: z.number().finite(),
        message: z.string().max(200).optional(),
      }),
    )
    .max(300),
  exercises: z
    .array(
      z.object({
        code: z.string().regex(/^[A-Z0-9_]{2,20}$/),
        module: z.number().int().min(0).max(200),
        status: z.enum(["PENDING", "ACTIVE", "PASSED", "FAILED", "SKIPPED"]),
        startedAtMs: z.number().int().nullable(),
        finishedAtMs: z.number().int().nullable(),
      }),
    )
    .max(60),
  replay: z.array(replayFrame).max(30_000),
  /** Avtomobil sog'lig'i (o'quv ko'rsatkichi, brauzerda hisoblanadi; jarima ballariga ta'sir qilmaydi) */
  health: z
    .object({
      total: z.number().min(0).max(100),
      parts: z.object({ engine: z.number().min(0).max(100), transmission: z.number().min(0).max(100), brakes: z.number().min(0).max(100), body: z.number().min(0).max(100) }),
      causes: z.array(z.object({ code: z.string().regex(/^[A-Z_]{3,40}$/), lost: z.number().min(0).max(100) })).max(20),
    })
    .optional(),
  /** Shu urinishda avtopilot ishlatilganmi (faqat o'quv rejimlarida mumkin) */
  autopilot: z.boolean().optional(),
});
export type CarHealthView = NonNullable<PracticalFinishInput["health"]>;
export type PracticalFinishInput = z.infer<typeof practicalFinishSchema>;

export interface PracticalResultView {
  id: string;
  mode: PracticalModeT;
  status: string;
  exerciseCode: string | null;
  transmission: string;
  vehicle: VehicleId;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  penaltyTotal: number;
  passed: boolean | null;
  failThreshold: number;
  resultId: string | null;
  fullExamId: string | null;
  track: { name: string; version: number; config: TrackConfig };
  exercises: { code: string; order: number; status: string; startedAtMs: number | null; finishedAtMs: number | null; penalty: number }[];
  events: { ruleCode: string; title: string; points: number; severity: string; tMs: number; x: number | null; z: number | null; exerciseCode: string | null; message: string | null }[];
  replay: [number, number, number, number, number, number][];
  verification: { issues: string[]; serverDetected: number };
  /** Eski yozuvlarda yo'q */
  health: CarHealthView | null;
  autopilotUsed: boolean;
  penaltySourceNote: string;
}
