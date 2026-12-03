import { z } from "zod";
import { route, json, parseBody } from "@/lib/api";
import { getCurrentUser, getOrCreateUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

export const GET = route(async () => {
  const user = await getCurrentUser();
  if (!user) return json({ ids: [] });
  const rows = await prisma.savedQuestion.findMany({ where: { userId: user.id }, select: { questionId: true } });
  return json({ ids: rows.map((r) => r.questionId) });
});

/** Savolni saqlash / saqlanganlardan olib tashlash. */
export const POST = route(async (req) => {
  const { questionId } = await parseBody(req, z.object({ questionId: z.string().refine(isObjectId) }), 500);
  const exists = await prisma.question.count({ where: { id: questionId } });
  if (!exists) throw Errors.notFound("Savol");
  const user = await getOrCreateUser();
  const cur = await prisma.savedQuestion.findUnique({ where: { userId_questionId: { userId: user.id, questionId } } });
  if (cur) {
    await prisma.savedQuestion.delete({ where: { id: cur.id } });
    return json({ saved: false });
  }
  await prisma.savedQuestion.create({ data: { userId: user.id, questionId } });
  return json({ saved: true });
});
