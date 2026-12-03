import { z } from "zod";
import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

const schema = z.object({ role: z.enum(["USER", "ADMIN"]) });

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Foydalanuvchi");
  if (id === admin.id) throw Errors.badRequest("O'z rolingizni o'zgartira olmaysiz.");
  const body = await parseBody(req, schema, 1_000);
  const u = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, email: true } });
  if (!u) throw Errors.notFound("Foydalanuvchi");
  if (u.role === "GUEST") throw Errors.badRequest("Mehmon profiliga rol berib bo'lmaydi — avval ro'yxatdan o'tishi kerak.");
  await prisma.user.update({ where: { id }, data: { role: body.role } });
  // Rol o'zgarganda sessiyalar yopiladi
  await prisma.authSession.deleteMany({ where: { userId: id } });
  await audit(req, admin.id, "role", "user", id, { role: u.role }, { role: body.role });
  return json({ ok: true });
});

export const DELETE = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Foydalanuvchi");
  if (id === admin.id) throw Errors.badRequest("O'zingizni o'chira olmaysiz.");
  const u = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true, email: true, createdAt: true } });
  if (!u) throw Errors.notFound("Foydalanuvchi");
  if (u.role === "ADMIN") throw Errors.badRequest("Administratorni o'chirishdan oldin rolini o'zgartiring.");
  await prisma.user.delete({ where: { id } });
  await audit(req, admin.id, "delete", "user", id, u, null);
  return json({ ok: true });
});
