import { json, route } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const GET = route(async () => {
  const user = await getCurrentUser();
  if (!user) return json({ user: null, settings: null });
  const settings = await prisma.userSettings.findUnique({ where: { userId: user.id } });
  return json({ user, settings });
});
