import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { sourceSchema } from "@/lib/admin/schemas";

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Manba");
  const body = await parseBody(req, sourceSchema, 10_000);
  const before = await prisma.questionSource.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Manba");
  const dupe = await prisma.questionSource.findUnique({ where: { name: body.name } });
  if (dupe && dupe.id !== id) throw Errors.conflict("Bu nomli manba mavjud.");
  const after = await prisma.questionSource.update({ where: { id }, data: body });
  await audit(req, admin.id, "update", "source", id, before, after);
  return json({ id });
});

export const DELETE = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Manba");
  const n = await prisma.question.count({ where: { sourceId: id } });
  if (n) throw Errors.conflict(`Bu manbaga ${n} ta savol bog'langan.`);
  const before = await prisma.questionSource.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Manba");
  await prisma.questionSource.delete({ where: { id } });
  await audit(req, admin.id, "delete", "source", id, before, null);
  return json({ ok: true });
});
