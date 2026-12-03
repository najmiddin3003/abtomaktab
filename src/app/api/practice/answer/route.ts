import { z } from "zod";
import { route, json, parseBody, rateLimit } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { recordProgress } from "@/lib/theory/service";

const schema = z.object({
  questionId: z.string().refine(isObjectId),
  optionId: z.string().refine(isObjectId),
  mode: z.enum(["LEARN", "TOPIC", "TICKET", "MARATHON", "MISTAKES", "SAVED"]),
});

/** Mashq rejimida javobni tekshirish va progressni saqlash. */
export const POST = route(async (req) => {
  rateLimit(req, "practice-answer", 240, 60_000);
  const body = await parseBody(req, schema, 2000);
  const q = await prisma.question.findUnique({ where: { id: body.questionId } });
  if (!q || !["APPROVED", "REVIEW"].includes(q.status)) throw Errors.notFound("Savol");
  const correct = q.options.find((o) => o.isCorrect);
  if (!q.options.some((o) => o.id === body.optionId) || !correct) throw Errors.badRequest("Bunday javob varianti yo'q.");
  const isCorrect = correct.id === body.optionId;
  const user = await getOrCreateUser();
  await recordProgress(user.id, [{ questionId: q.id, categoryId: q.categoryId, optionId: body.optionId, isCorrect }], body.mode);
  return json({ correct: isCorrect, correctOptionId: correct.id, explanation: q.explanation, ruleRef: q.ruleRef });
});
