import { z } from "zod";
import { route, json, parseBody, rateLimit } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

const schema = z.object({ questionId: z.string().refine(isObjectId), message: z.string().trim().min(5).max(1000) });

/** Foydalanuvchi savoldagi xatolik haqida xabar beradi — admin paneldagi "Xatolik xabarlari" bo'limiga tushadi. */
export const POST = route(async (req) => {
  rateLimit(req, "report", 10, 10 * 60_000);
  const body = await parseBody(req, schema, 4000);
  const exists = await prisma.question.count({ where: { id: body.questionId } });
  if (!exists) throw Errors.notFound("Savol");
  const user = await getCurrentUser();
  await prisma.questionReport.create({ data: { questionId: body.questionId, userId: user?.id ?? null, message: body.message } });
  return json({ ok: true }, { status: 201 });
});
