import "server-only";
import type { ExamMode, PracticeMode, Prisma, QuestionPool, QuestionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { getPracticalSettings, getTheorySettings } from "@/lib/settings";
import { gradeExam, isExpired, selectQuestions } from "./engine";
import type { PublicQuestion, TheorySessionView } from "./types";

export const questionInclude = { category: { select: { slug: true, nameUz: true } }, source: { select: { name: true, type: true } } } satisfies Prisma.QuestionInclude;
type QuestionRow = Prisma.QuestionGetPayload<{ include: typeof questionInclude }>;

/** Savolni mijozga yuborish. `reveal` bo'lmasa to'g'ri javob, izoh va band havolasi yuborilmaydi. */
export function toPublicQuestion(q: QuestionRow, reveal = false): PublicQuestion {
  const options = [...q.options].sort((a, b) => a.position - b.position);
  return {
    id: q.id,
    code: q.code,
    text: q.text,
    options: options.map((o) => ({ id: o.id, text: o.text })),
    scene: (q.scene as PublicQuestion["scene"]) ?? null,
    signCode: q.signCode,
    signValue: q.signValue,
    imageUrl: q.imageMediaId ? `/api/media/${q.imageMediaId}` : q.imageUrl,
    animated: q.animated,
    category: q.category,
    status: q.status,
    difficulty: q.difficulty,
    ...(reveal
      ? {
          correctOptionId: options.find((o) => o.isCorrect)?.id ?? null,
          explanation: q.explanation,
          ruleRef: q.ruleRef,
          source: q.source?.name ?? null,
        }
      : {}),
  };
}

export function poolStatuses(pool: QuestionPool): QuestionStatus[] {
  return pool === "VERIFIED" ? ["APPROVED"] : ["APPROVED", "REVIEW"];
}

export async function getPoolInfo() {
  const settings = await getTheorySettings();
  const [approved, review, tickets] = await Promise.all([
    prisma.question.count({ where: { status: "APPROVED" } }),
    prisma.question.count({ where: { status: "REVIEW" } }),
    prisma.question.groupBy({ by: ["ticketNo"], where: { ticketNo: { not: null }, status: { in: ["APPROVED", "REVIEW"] } }, _count: true }),
  ]);
  return {
    settings,
    approved,
    review,
    verifiedAvailable: approved >= settings.questionCount,
    educationalAvailable: settings.allowEducationalFallback && approved + review >= settings.questionCount,
    tickets: tickets
      .filter((t) => t.ticketNo !== null)
      .map((t) => ({ ticketNo: t.ticketNo as number, count: t._count }))
      .sort((a, b) => a.ticketNo - b.ticketNo),
  };
}

export async function startTheoryExam(
  userId: string,
  input: { mode: ExamMode; pool: QuestionPool; ticketNo?: number; fullExamId?: string },
) {
  const settings = await getTheorySettings();
  let pool = input.pool;
  if (pool === "EDUCATIONAL" && !settings.allowEducationalFallback) throw Errors.badRequest("O'quv savollari bilan sinov imtihoni o'chirilgan.");
  if (input.mode === "FULL") pool = "VERIFIED";

  let ids: string[];
  if (input.mode === "TICKET") {
    if (!input.ticketNo) throw Errors.badRequest("Bilet raqami ko'rsatilmagan.");
    const rows = await prisma.question.findMany({
      where: { ticketNo: input.ticketNo, status: { in: poolStatuses(pool) } },
      select: { id: true },
      orderBy: { ticketPos: "asc" },
    });
    if (rows.length === 0) throw Errors.notFound("Bilet");
    ids = rows.map((r) => r.id);
  } else {
    const candidates = await prisma.question.findMany({ where: { status: { in: poolStatuses(pool) } }, select: { id: true, categoryId: true } });
    if (candidates.length < settings.questionCount) {
      throw Errors.conflict(
        pool === "VERIFIED"
          ? `Asosiy imtihon uchun tasdiqlangan savollar yetarli emas (${candidates.length}/${settings.questionCount}). Administrator savollarni tekshirib tasdiqlashi kerak.`
          : "Savollar bankida savollar yetarli emas.",
      );
    }
    // Oxirgi 3 imtihonda tushgan savollar imkon qadar takrorlanmaydi.
    const recent = await prisma.examAnswer.findMany({
      where: { session: { userId, mode: { in: ["EXAM", "FULL"] } } },
      orderBy: { id: "desc" },
      take: settings.questionCount * 3,
      select: { questionId: true },
    });
    ids = selectQuestions(candidates, settings.questionCount, { balance: settings.balanceByCategory, avoid: new Set(recent.map((r) => r.questionId)) });
  }

  const durationSec = settings.durationMinutes * 60;
  const session = await prisma.examSession.create({
    data: {
      userId,
      mode: input.mode,
      pool,
      ticketNo: input.mode === "TICKET" ? input.ticketNo : null,
      questionCount: ids.length,
      maxMistakes: settings.maxMistakes,
      durationSec,
      settings: settings as unknown as Prisma.InputJsonValue,
      expiresAt: new Date(Date.now() + durationSec * 1000),
      answers: { create: ids.map((questionId, i) => ({ questionId, position: i + 1, selectedOptionId: null, isCorrect: null, answeredAt: null })) },
    },
  });
  if (input.fullExamId) {
    const updated = await prisma.fullExam.updateMany({
      where: { id: input.fullExamId, userId, status: "THEORY" },
      data: { theorySessionId: session.id },
    });
    if (updated.count === 0) throw Errors.badRequest("To'liq imtihon topilmadi yoki nazariy bosqich yakunlangan.");
  }
  return session;
}

async function loadSession(sessionId: string, userId: string) {
  const s = await prisma.examSession.findUnique({
    where: { id: sessionId },
    include: { answers: { orderBy: { position: "asc" }, include: { question: { include: questionInclude } } }, results: { select: { id: true } } },
  });
  if (!s || s.userId !== userId) throw Errors.notFound("Imtihon");
  return s;
}

export async function getTheorySessionView(sessionId: string, userId: string): Promise<TheorySessionView> {
  let s = await loadSession(sessionId, userId);
  if (s.status === "IN_PROGRESS" && isExpired(s.expiresAt)) {
    await finishTheoryExam(sessionId, userId, "timeout");
    s = await loadSession(sessionId, userId);
  }
  const finished = s.status !== "IN_PROGRESS";
  const fullExam = await prisma.fullExam.findFirst({ where: { theorySessionId: s.id }, select: { id: true } });
  return {
    id: s.id,
    mode: s.mode,
    pool: s.pool,
    status: s.status,
    ticketNo: s.ticketNo,
    questionCount: s.questionCount,
    maxMistakes: s.maxMistakes,
    durationSec: s.durationSec,
    startedAt: s.startedAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    serverNow: new Date().toISOString(),
    resultId: s.results[0]?.id ?? null,
    fullExamId: fullExam?.id ?? null,
    items: s.answers.map((a) => ({
      position: a.position,
      selectedOptionId: a.selectedOptionId,
      isCorrect: finished ? a.isCorrect : null,
      question: toPublicQuestion(a.question, finished),
    })),
  };
}

export async function answerTheoryQuestion(sessionId: string, userId: string, position: number, optionId: string) {
  const s = await prisma.examSession.findUnique({ where: { id: sessionId }, select: { userId: true, status: true, expiresAt: true } });
  if (!s || s.userId !== userId) throw Errors.notFound("Imtihon");
  if (s.status !== "IN_PROGRESS") throw Errors.conflict("Imtihon yakunlangan.");
  if (isExpired(s.expiresAt)) {
    await finishTheoryExam(sessionId, userId, "timeout");
    throw Errors.conflict("Imtihon vaqti tugadi.");
  }
  const ans = await prisma.examAnswer.findUnique({
    where: { sessionId_position: { sessionId, position } },
    include: { question: { select: { options: true } } },
  });
  if (!ans) throw Errors.notFound("Savol");
  if (!ans.question.options.some((o) => o.id === optionId)) throw Errors.badRequest("Bunday javob varianti yo'q.");
  // Javob tasdiqlangandan keyin o'zgartirilmaydi (atomar shart bilan).
  const upd = await prisma.examAnswer.updateMany({
    // MongoDB: maydon null yoki umuman yo'q bo'lishi mumkin
    where: { id: ans.id, OR: [{ selectedOptionId: null }, { selectedOptionId: { isSet: false } }] },
    data: { selectedOptionId: optionId, answeredAt: new Date() },
  });
  if (upd.count === 0) throw Errors.conflict("Bu savolga javob allaqachon berilgan.");
  return { ok: true };
}

export async function finishTheoryExam(sessionId: string, userId: string, reason: "user" | "timeout") {
  const s = await loadSession(sessionId, userId);
  if (s.status !== "IN_PROGRESS") return { resultId: s.results[0]?.id ?? null, already: true };
  // Faqat bitta so'rov yakunlay oladi (poyga holatidan himoya).
  const lock = await prisma.examSession.updateMany({
    where: { id: sessionId, status: "IN_PROGRESS" },
    data: { status: reason === "timeout" ? "EXPIRED" : "FINISHED", finishedAt: new Date() },
  });
  if (lock.count === 0) {
    const r = await prisma.examResult.findFirst({ where: { theorySessionId: sessionId }, select: { id: true } });
    return { resultId: r?.id ?? null, already: true };
  }

  const graded = s.answers.map((a) => {
    const correct = a.question.options.find((o) => o.isCorrect)?.id ?? "";
    return { a, correct, isCorrect: a.selectedOptionId ? a.selectedOptionId === correct : false };
  });
  const g = gradeExam({
    questionCount: s.questionCount,
    maxMistakes: s.maxMistakes,
    answers: graded.map((x) => ({ selectedOptionId: x.a.selectedOptionId, correctOptionId: x.correct })),
  });
  const finishedAt = new Date();
  const timeSpentSec = Math.min(s.durationSec, Math.round((finishedAt.getTime() - s.startedAt.getTime()) / 1000));

  for (const x of graded) {
    await prisma.examAnswer.update({ where: { id: x.a.id }, data: { isCorrect: x.a.selectedOptionId ? x.isCorrect : false } });
  }
  const fullExam = await prisma.fullExam.findFirst({ where: { theorySessionId: s.id, userId } });
  const result = await prisma.examResult.create({
    data: {
      userId,
      kind: "THEORY",
      theorySessionId: s.id,
      fullExamId: fullExam?.id ?? null,
      pool: s.pool,
      total: g.total,
      correct: g.correct,
      wrong: g.wrong,
      unanswered: g.unanswered,
      scorePercent: g.scorePercent,
      passed: g.passed,
      timeSpentSec,
    },
  });

  await recordProgress(
    userId,
    graded.filter((x) => x.a.selectedOptionId).map((x) => ({ questionId: x.a.questionId, categoryId: x.a.question.categoryId, optionId: x.a.selectedOptionId, isCorrect: x.isCorrect })),
    "EXAM",
  );

  if (fullExam && fullExam.status === "THEORY") {
    if (g.passed) {
      await prisma.fullExam.update({ where: { id: fullExam.id }, data: { status: "PRACTICAL", theoryPassedAt: finishedAt } });
    } else {
      await prisma.fullExam.update({ where: { id: fullExam.id }, data: { status: "FAILED", finishedAt } });
      await prisma.examResult.create({
        data: { userId, kind: "FULL", fullExamId: fullExam.id, scorePercent: g.scorePercent, passed: false, timeSpentSec, total: g.total, correct: g.correct, wrong: g.wrong, unanswered: g.unanswered },
      });
    }
  }
  return { resultId: result.id, already: false };
}

/** Foydalanuvchi progressini yangilash: xatolar ro'yxati, ketma-ket to'g'ri javoblar, statistika. */
export async function recordProgress(
  userId: string,
  items: { questionId: string; categoryId: string; optionId: string | null; isCorrect: boolean }[],
  mode: PracticeMode,
) {
  if (!items.length) return;
  const now = new Date();
  await prisma.answerLog.createMany({
    data: items.map((i) => ({ userId, questionId: i.questionId, categoryId: i.categoryId, optionId: i.optionId, isCorrect: i.isCorrect, mode })),
  });
  for (const i of items) {
    const cur = await prisma.userProgress.findUnique({ where: { userId_questionId: { userId, questionId: i.questionId } } });
    const streak = i.isCorrect ? (cur?.streak ?? 0) + 1 : 0;
    // Xato javob — "Xatolar" ro'yxatiga tushadi; ketma-ket 2 marta to'g'ri javob berilsa, ro'yxatdan chiqadi.
    const inMistakes = i.isCorrect ? Boolean(cur?.inMistakes) && streak < 2 : true;
    await prisma.userProgress.upsert({
      where: { userId_questionId: { userId, questionId: i.questionId } },
      create: {
        userId,
        questionId: i.questionId,
        categoryId: i.categoryId,
        attempts: 1,
        correctCount: i.isCorrect ? 1 : 0,
        wrongCount: i.isCorrect ? 0 : 1,
        streak,
        lastCorrect: i.isCorrect,
        inMistakes,
        lastAnsweredAt: now,
      },
      update: {
        attempts: { increment: 1 },
        correctCount: { increment: i.isCorrect ? 1 : 0 },
        wrongCount: { increment: i.isCorrect ? 0 : 1 },
        streak,
        lastCorrect: i.isCorrect,
        inMistakes,
        lastAnsweredAt: now,
        categoryId: i.categoryId,
      },
    });
  }
}

/** To'liq imtihon: nazariy → amaliy (muddat ichida). */
export async function startFullExam(userId: string) {
  const active = await prisma.fullExam.findFirst({ where: { userId, status: { in: ["THEORY", "PRACTICAL"] } }, orderBy: { startedAt: "desc" } });
  if (active) {
    const ok = await refreshFullExamExpiry(active.id);
    if (ok) return active;
  }
  return prisma.fullExam.create({ data: { userId } });
}

export async function refreshFullExamExpiry(fullExamId: string) {
  const fe = await prisma.fullExam.findUnique({ where: { id: fullExamId } });
  if (!fe) return false;
  if (fe.status === "PRACTICAL" && fe.theoryPassedAt) {
    const p = await getPracticalSettings();
    if (Date.now() - fe.theoryPassedAt.getTime() > p.fullExamWindowHours * 3600_000) {
      await prisma.fullExam.update({ where: { id: fe.id }, data: { status: "EXPIRED", finishedAt: new Date() } });
      return false;
    }
  }
  if (fe.status === "THEORY" && Date.now() - fe.startedAt.getTime() > 24 * 3600_000 && !fe.theorySessionId) {
    await prisma.fullExam.update({ where: { id: fe.id }, data: { status: "EXPIRED", finishedAt: new Date() } });
    return false;
  }
  return fe.status === "THEORY" || fe.status === "PRACTICAL";
}
