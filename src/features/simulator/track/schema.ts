import { z } from "zod";
import type { TrackConfig } from "./types";

/**
 * Trassa konfiguratsiyasini tekshirish (admin paneldan JSON yuklanganda va DB'dan o'qilganda).
 * Chegaralar geometriya buzilmasligi va brauzer haddan tashqari og'ir sahna qurmasligi uchun.
 */
const len = (min: number, max: number) => z.number().finite().min(min).max(max);
const dir = z.enum(["left", "right"]);

export const moduleConfigSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("START"), length: len(10, 80) }),
  z.object({ type: z.literal("FINISH"), length: len(12, 80) }),
  z.object({ type: z.literal("STRAIGHT"), length: len(1, 300) }),
  z.object({ type: z.literal("TURN"), dir, radius: len(6, 80), angle: len(5, 180) }),
  z.object({ type: z.literal("CROSSWALK"), length: len(15, 120), crosswalkAt: len(6, 100) }),
  z.object({ type: z.literal("HILL"), approach: len(3, 40), ramp: len(6, 40), top: len(4, 30), height: len(0.5, 4), stopZoneAt: len(1, 30) }),
  z.object({ type: z.literal("TURN90"), dir, legA: len(8, 40), legB: len(8, 40), width: len(3.5, 10) }),
  z.object({ type: z.literal("BOX"), dir, offset: len(6, 30), depth: len(4, 15) }),
  z.object({ type: z.literal("TRAFFIC_LIGHT"), length: len(25, 120), stopLineAt: len(8, 100) }),
  z.object({ type: z.literal("SLALOM"), length: len(20, 150), cones: z.number().int().min(3).max(12), spacing: len(4, 15), firstConeAt: len(3, 40) }),
  z.object({ type: z.literal("PARALLEL"), length: len(20, 100), bayAt: len(4, 80), bayLength: len(5.5, 12), bayWidth: len(2.2, 4), timeLimitSec: z.number().int().min(30).max(600) }),
  z.object({ type: z.literal("RAILWAY"), length: len(30, 120), railAt: len(12, 100) }),
  z.object({ type: z.literal("ACCEL"), length: len(25, 150), markerAt: len(10, 140), targetKmh: len(10, 60) }),
  z.object({ type: z.literal("EMERGENCY"), length: len(25, 150), minKmh: len(10, 60), triggerFrom: len(2, 100), triggerTo: len(4, 140) }),
]);

export const trackConfigSchema: z.ZodType<TrackConfig> = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]{2,60}$/),
    name: z.string().min(2).max(120),
    version: z.number().int().min(1),
    roadWidth: len(5, 12),
    speedLimitKmh: z.number().int().min(5).max(90),
    modules: z.array(moduleConfigSchema).min(2).max(60),
  })
  .superRefine((c, ctx) => {
    if (c.modules[0]?.type !== "START") ctx.addIssue({ code: "custom", message: "Birinchi modul START bo'lishi kerak", path: ["modules", 0] });
    if (c.modules[c.modules.length - 1]?.type !== "FINISH") ctx.addIssue({ code: "custom", message: "Oxirgi modul FINISH bo'lishi kerak", path: ["modules"] });
    c.modules.forEach((m, i) => {
      if ("length" in m && "crosswalkAt" in m && m.crosswalkAt + 6 > m.length) ctx.addIssue({ code: "custom", message: "Piyodalar o'tish joyi modul ichida bo'lishi kerak", path: ["modules", i] });
      if (m.type === "TRAFFIC_LIGHT" && m.stopLineAt + 10 > m.length) ctx.addIssue({ code: "custom", message: "To'xtash chizig'i modul ichida bo'lishi kerak", path: ["modules", i] });
      if (m.type === "SLALOM" && m.firstConeAt + (m.cones - 1) * m.spacing + 3 > m.length) ctx.addIssue({ code: "custom", message: "Konuslar modul uzunligiga sig'maydi", path: ["modules", i] });
      if (m.type === "PARALLEL" && m.bayAt + m.bayLength + 6 > m.length) ctx.addIssue({ code: "custom", message: "Parkovka joyi modul ichida bo'lishi kerak", path: ["modules", i] });
      if (m.type === "RAILWAY" && m.railAt + 6 > m.length) ctx.addIssue({ code: "custom", message: "Temir yo'l modul ichida bo'lishi kerak", path: ["modules", i] });
      if (m.type === "ACCEL" && m.markerAt + 4 > m.length) ctx.addIssue({ code: "custom", message: "Belgi chizig'i modul ichida bo'lishi kerak", path: ["modules", i] });
      if (m.type === "EMERGENCY" && (m.triggerTo <= m.triggerFrom || m.triggerTo + 10 > m.length)) ctx.addIssue({ code: "custom", message: "Favqulodda to'xtash oralig'i noto'g'ri", path: ["modules", i] });
      if (m.type === "HILL" && m.stopZoneAt > m.top) ctx.addIssue({ code: "custom", message: "To'xtash zonasi estakada tepasida bo'lishi kerak", path: ["modules", i] });
    });
  });
