import { json, parseBody, rateLimit, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { saveQuestion } from "@/lib/admin/questions";
import { questionInputSchema } from "@/lib/validation";

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  rateLimit(req, "admin-write", 120, 60_000);
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Savol");
  const body = await parseBody(req, questionInputSchema, 200_000);
  const { before, after } = await saveQuestion(body, { id, adminId: admin.id });
  await audit(req, admin.id, "update", "question", id, before, after);
  return json({ id });
});

/** O'chirish: imtihon tarixida ishlatilgan savol o'chirilmaydi — arxivlanadi (natijalar buzilmasligi uchun). */
export const DELETE = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Savol");
  const q = await prisma.question.findUnique({ where: { id } });
  if (!q) throw Errors.notFound("Savol");
  const used = await prisma.examAnswer.count({ where: { questionId: id } });
  if (used > 0) {
    await prisma.question.update({ where: { id }, data: { status: "ARCHIVED" } });
    await audit(req, admin.id, "archive", "question", id, { status: q.status }, { status: "ARCHIVED" });
    return json({ archived: true });
  }
  await prisma.question.delete({ where: { id } });
  await audit(req, admin.id, "delete", "question", id, q, null);
  return json({ deleted: true });
});
