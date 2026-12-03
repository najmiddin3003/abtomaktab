import { z } from "zod";
import { route, json, parseQuery } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { secureRandom } from "@/lib/theory/engine";
import { questionInclude, toPublicQuestion } from "@/lib/theory/service";
import { shuffle } from "@/lib/utils";

const schema = z.object({
  mode: z.enum(["TOPIC", "TICKET", "MARATHON", "MISTAKES", "SAVED", "LEARN"]).optional(),
  category: z.string().max(60).optional(),
  ticket: z.coerce.number().int().min(1).max(500).optional(),
  ids: z.string().max(2600).optional(),
  shuffle: z.enum(["0", "1"]).optional(),
});

const BATCH = 20;
const PRACTICE_STATUSES = ["APPROVED", "REVIEW"] as const;

async function fetchByIds(ids: string[]) {
  const rows = await prisma.question.findMany({ where: { id: { in: ids }, status: { in: [...PRACTICE_STATUSES] } }, include: questionInclude });
  const map = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => map.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r)).map((r) => toPublicQuestion(r));
}

/** Mashq rejimlari uchun savollar. To'g'ri javoblar bu yerda yuborilmaydi — ular /api/practice/answer orqali tekshiriladi. */
export const GET = route(async (req) => {
  const q = parseQuery(req, schema);
  if (q.ids) {
    const ids = q.ids.split(",").filter(isObjectId).slice(0, 50);
    return json({ questions: await fetchByIds(ids) });
  }
  const user = await getCurrentUser();
  let ids: string[] = [];
  const statusFilter = { status: { in: [...PRACTICE_STATUSES] } };
  switch (q.mode) {
    case "TOPIC": {
      if (!q.category) throw Errors.badRequest("Mavzu ko'rsatilmagan.");
      const cat = await prisma.category.findUnique({ where: { slug: q.category } });
      if (!cat) throw Errors.notFound("Mavzu");
      ids = (await prisma.question.findMany({ where: { categoryId: cat.id, ...statusFilter }, select: { id: true }, orderBy: { code: "asc" } })).map((r) => r.id);
      break;
    }
    case "TICKET": {
      if (!q.ticket) throw Errors.badRequest("Bilet raqami ko'rsatilmagan.");
      ids = (await prisma.question.findMany({ where: { ticketNo: q.ticket, ...statusFilter }, select: { id: true }, orderBy: { ticketPos: "asc" } })).map((r) => r.id);
      break;
    }
    case "MISTAKES": {
      if (!user) break;
      ids = (await prisma.userProgress.findMany({ where: { userId: user.id, inMistakes: true }, select: { questionId: true }, orderBy: { lastAnsweredAt: "desc" } })).map((r) => r.questionId);
      break;
    }
    case "SAVED": {
      if (!user) break;
      ids = (await prisma.savedQuestion.findMany({ where: { userId: user.id }, select: { questionId: true }, orderBy: { createdAt: "desc" } })).map((r) => r.questionId);
      break;
    }
    case "MARATHON":
    case "LEARN":
    default: {
      ids = (await prisma.question.findMany({ where: statusFilter, select: { id: true }, orderBy: { code: "asc" } })).map((r) => r.id);
      if (q.mode === "MARATHON") ids = shuffle(ids, secureRandom);
    }
  }
  if (q.shuffle === "1" && q.mode !== "MARATHON") ids = shuffle(ids, secureRandom);
  const saved = user ? (await prisma.savedQuestion.findMany({ where: { userId: user.id }, select: { questionId: true } })).map((s) => s.questionId) : [];
  const first = await fetchByIds(ids.slice(0, BATCH));
  return json({ ids, questions: first, saved, batch: BATCH });
});
