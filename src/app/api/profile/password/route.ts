import { z } from "zod";
import { json, parseBody, rateLimit, route } from "@/lib/api";
import { getSessionId, requireRegistered } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { passwordSchema } from "@/lib/validation";

const schema = z.object({ current: z.string().min(1).max(128), next: passwordSchema });

/** Parolni almashtirish. Boshqa qurilmalardagi sessiyalar yopiladi. */
export const POST = route(async (req) => {
  rateLimit(req, "password", 5, 60_000);
  const body = await parseBody(req, schema, 2_000);
  const user = await requireRegistered();
  const u = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!u?.passwordHash || !(await verifyPassword(body.current, u.passwordHash))) throw Errors.badRequest("Joriy parol noto'g'ri.");
  if (body.current === body.next) throw Errors.badRequest("Yangi parol joriy paroldan farq qilishi kerak.");
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
  const keep = await getSessionId();
  await prisma.authSession.deleteMany({ where: { userId: user.id, ...(keep ? { id: { not: keep } } : {}) } });
  return json({ ok: true });
});
