import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { categorySchema } from "@/lib/admin/schemas";

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Mavzu");
  const body = await parseBody(req, categorySchema, 10_000);
  const before = await prisma.category.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Mavzu");
  const dupe = await prisma.category.findUnique({ where: { slug: body.slug } });
  if (dupe && dupe.id !== id) throw Errors.conflict("Bu slug bilan mavzu mavjud.");
  const after = await prisma.category.update({ where: { id }, data: body });
  await audit(req, admin.id, "update", "category", id, before, after);
  return json({ id });
});

export const DELETE = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Mavzu");
  const n = await prisma.question.count({ where: { categoryId: id } });
  if (n) throw Errors.conflict(`Mavzuda ${n} ta savol bor. Avval savollarni boshqa mavzuga o'tkazing.`);
  const before = await prisma.category.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Mavzu");
  await prisma.category.delete({ where: { id } });
  await audit(req, admin.id, "delete", "category", id, before, null);
  return json({ ok: true });
});
