import { z } from "zod";
import { json, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { practicalExamSettingsSchema, SETTINGS_KEYS, theoryExamSettingsSchema } from "@/config/exam";
import { getPracticalSettings, getTheorySettings } from "@/lib/settings";

const schema = z.object({ theory: theoryExamSettingsSchema.optional(), practical: practicalExamSettingsSchema.optional() });

export const PUT = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, schema, 10_000);
  if (body.theory && body.theory.maxMistakes >= body.theory.questionCount) throw Errors.badRequest("Ruxsat etilgan xatolar soni savollar sonidan kam bo'lishi kerak.");
  if (body.theory) {
    const before = await getTheorySettings();
    await prisma.appSetting.upsert({ where: { key: SETTINGS_KEYS.theory }, create: { key: SETTINGS_KEYS.theory, value: body.theory, updatedById: admin.id }, update: { value: body.theory, updatedById: admin.id } });
    await audit(req, admin.id, "update", "setting", SETTINGS_KEYS.theory, before, body.theory);
  }
  if (body.practical) {
    const before = await getPracticalSettings();
    await prisma.appSetting.upsert({ where: { key: SETTINGS_KEYS.practical }, create: { key: SETTINGS_KEYS.practical, value: body.practical, updatedById: admin.id }, update: { value: body.practical, updatedById: admin.id } });
    await audit(req, admin.id, "update", "setting", SETTINGS_KEYS.practical, before, body.practical);
  }
  return json({ ok: true });
});
