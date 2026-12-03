import { json, parseBody, rateLimit, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession, getCurrentUser, mergeGuestInto } from "@/lib/auth/session";
import { loginSchema } from "@/lib/validation";
import { ApiError } from "@/lib/errors";

export const POST = route(async (req) => {
  rateLimit(req, "login", 8, 60_000);
  const body = await parseBody(req, loginSchema, 10_000);
  const user = await prisma.user.findFirst({ where: { email: body.email } });
  const ok = user?.passwordHash ? await verifyPassword(body.password, user.passwordHash) : false;
  if (!user || !ok) throw new ApiError(401, "INVALID_CREDENTIALS", "Elektron pochta yoki parol noto'g'ri.");

  const current = await getCurrentUser();
  if (current) {
    if (current.role === "GUEST") await mergeGuestInto(current.id, user.id);
    await destroySession();
  }
  await createSession(user.id, user.role);
  return json({ ok: true, role: user.role });
});
