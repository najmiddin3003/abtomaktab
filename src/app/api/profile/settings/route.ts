import { json, parseBody, rateLimit, route } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { userSettingsSchema } from "@/lib/validation";

export const PUT = route(async (req) => {
  rateLimit(req, "settings", 30, 60_000);
  const body = await parseBody(req, userSettingsSchema, 2_000);
  const user = await getOrCreateUser();
  const s = await prisma.userSettings.upsert({ where: { userId: user.id }, create: { userId: user.id, ...body }, update: body });
  const { id: _id, userId: _u, updatedAt: _t, ...rest } = s;
  return json(rest);
});
