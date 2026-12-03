import { json, parseBody, rateLimit, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { createSession, destroySession, getCurrentUser } from "@/lib/auth/session";
import { registerSchema } from "@/lib/validation";
import { Errors } from "@/lib/errors";

export const POST = route(async (req) => {
  rateLimit(req, "register", 5, 60_000);
  const body = await parseBody(req, registerSchema, 10_000);
  const exists = await prisma.user.findFirst({ where: { email: body.email } });
  if (exists) throw Errors.conflict("Bu elektron pochta bilan akkaunt allaqachon mavjud.");
  const passwordHash = await hashPassword(body.password);
  const current = await getCurrentUser();

  let userId: string;
  if (current && current.role === "GUEST") {
    // Mehmon profilini to'liq akkauntga aylantiramiz — barcha natijalar saqlanib qoladi.
    await prisma.user.update({
      where: { id: current.id },
      data: {
        email: body.email,
        passwordHash,
        role: "USER",
        profile: { upsert: { create: { displayName: body.displayName }, update: { displayName: body.displayName } } },
      },
    });
    userId = current.id;
    await destroySession();
  } else {
    const user = await prisma.user.create({
      data: {
        email: body.email,
        passwordHash,
        role: "USER",
        profile: { create: { displayName: body.displayName } },
        settings: { create: {} },
      },
    });
    userId = user.id;
    if (current) await destroySession();
  }
  await createSession(userId, "USER");
  return json({ ok: true }, { status: 201 });
});
