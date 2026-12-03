import { z } from "zod";
import { json, parseBody, rateLimit, route } from "@/lib/api";
import { destroySession, getOrCreateUser, requireUser } from "@/lib/auth/session";
import { verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { profileSchema } from "@/lib/validation";
import { AVATAR_PRESETS } from "@/components/layout/avatar";

/** Profilni yangilash: faqat ism, shahar (ixtiyoriy) va avatar rangi — ortiqcha shaxsiy ma'lumot so'ralmaydi. */
export const PUT = route(async (req) => {
  rateLimit(req, "profile", 20, 60_000);
  const body = await parseBody(req, profileSchema, 5_000);
  if (body.avatarPreset && !AVATAR_PRESETS[body.avatarPreset]) throw Errors.badRequest("Avatar rangi noto'g'ri.");
  const user = await getOrCreateUser();
  const data = {
    displayName: body.displayName,
    city: body.city || null,
    avatarPreset: body.avatarPreset ?? null,
    targetDate: body.targetDate ? new Date(`${body.targetDate}T00:00:00Z`) : null,
  };
  const p = await prisma.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  return json({ displayName: p.displayName, city: p.city, avatarPreset: p.avatarPreset, targetDate: p.targetDate });
});

const deleteSchema = z.object({ password: z.string().max(128).optional(), confirm: z.literal("O'CHIRISH") });

/** Akkaunt va unga tegishli barcha ma'lumotlarni butunlay o'chirish */
export const DELETE = route(async (req) => {
  rateLimit(req, "profile-delete", 5, 60_000);
  const body = await parseBody(req, deleteSchema, 2_000);
  const user = await requireUser();
  if (user.role === "ADMIN") throw Errors.forbidden();
  if (user.role === "USER") {
    const u = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
    if (!u?.passwordHash || !body.password || !(await verifyPassword(body.password, u.passwordHash))) throw Errors.badRequest("Parol noto'g'ri.");
  }
  await destroySession();
  await prisma.user.delete({ where: { id: user.id } });
  return json({ ok: true });
});
