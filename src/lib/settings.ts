import "server-only";
import {
  DEFAULT_PRACTICAL_EXAM,
  DEFAULT_THEORY_EXAM,
  practicalExamSettingsSchema,
  SETTINGS_KEYS,
  theoryExamSettingsSchema,
  type PracticalExamSettings,
  type TheoryExamSettings,
} from "@/config/exam";
import { prisma } from "@/lib/db";

export async function getTheorySettings(): Promise<TheoryExamSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: SETTINGS_KEYS.theory } });
  const parsed = theoryExamSettingsSchema.safeParse({ ...DEFAULT_THEORY_EXAM, ...((row?.value as object) ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_THEORY_EXAM;
}

export async function getPracticalSettings(): Promise<PracticalExamSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: SETTINGS_KEYS.practical } });
  const parsed = practicalExamSettingsSchema.safeParse({ ...DEFAULT_PRACTICAL_EXAM, ...((row?.value as object) ?? {}) });
  return parsed.success ? parsed.data : DEFAULT_PRACTICAL_EXAM;
}
