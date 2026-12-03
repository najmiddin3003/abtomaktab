import "server-only";
import { prisma } from "@/lib/db";
import { SIGNS } from "@/data/signs";
import { getPracticalConfig } from "@/lib/practical/service";
import { buildTrack, exerciseList } from "@/features/simulator/track/builder";

/** Bosh sahifa uchun platformaning haqiqiy ko'rsatkichlari (ma'lumotlar bazasidan) */
export async function getPlatformStats() {
  const [approved, review, categories, tickets, results, cfg] = await Promise.all([
    prisma.question.count({ where: { status: "APPROVED" } }),
    prisma.question.count({ where: { status: "REVIEW" } }),
    prisma.category.count(),
    prisma.question.groupBy({ by: ["ticketNo"], where: { ticketNo: { not: null } } }),
    prisma.examResult.count(),
    getPracticalConfig(),
  ]);
  return {
    approved,
    review,
    categories,
    tickets: tickets.filter((t) => t.ticketNo !== null).length,
    signs: SIGNS.length,
    exercises: exerciseList(buildTrack(cfg.track.config)).length,
    trackName: cfg.track.name,
    results,
  };
}

export interface UserOverview {
  theory: { exams: number; passed: number; avgScore: number; bestScore: number };
  practical: { sessions: number; exams: number; passed: number; exercisesPassed: number; exercisesTotal: number };
  answers: { total: number; correct: number; accuracy: number };
  mistakes: number;
  saved: number;
  byCategory: { slug: string; name: string; attempts: number; correct: number; accuracy: number; questions: number; seen: number }[];
  timeline: { date: string; kind: "THEORY" | "PRACTICAL" | "FULL"; score: number; passed: boolean; id: string }[];
  daily: { day: string; answers: number; correct: number }[];
  fullExam: { status: string; id: string } | null;
}

export async function getUserOverview(userId: string): Promise<UserOverview> {
  const since = new Date(Date.now() - 13 * 86400_000);
  since.setHours(0, 0, 0, 0);
  const [theory, practicalSessions, exercises, logsByCat, mistakes, saved, cats, qByCat, seenByCat, results, daily, fullExam] = await Promise.all([
    prisma.examResult.findMany({ where: { userId, kind: "THEORY" }, select: { scorePercent: true, passed: true } }),
    prisma.practicalSession.findMany({ where: { userId, status: { not: "IN_PROGRESS" } }, select: { mode: true, passed: true } }),
    prisma.practicalExercise.groupBy({ by: ["status"], where: { session: { userId } }, _count: { _all: true } }),
    prisma.answerLog.groupBy({ by: ["categoryId", "isCorrect"], where: { userId }, _count: { _all: true } }),
    prisma.userProgress.count({ where: { userId, inMistakes: true } }),
    prisma.savedQuestion.count({ where: { userId } }),
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, slug: true, nameUz: true } }),
    prisma.question.groupBy({ by: ["categoryId"], where: { status: { in: ["APPROVED", "REVIEW"] } }, _count: { _all: true } }),
    prisma.userProgress.groupBy({ by: ["categoryId"], where: { userId }, _count: { _all: true } }),
    prisma.examResult.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 30, select: { id: true, kind: true, scorePercent: true, passed: true, createdAt: true } }),
    prisma.answerLog.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true, isCorrect: true }, take: 20_000 }),
    prisma.fullExam.findFirst({ where: { userId }, orderBy: { startedAt: "desc" }, select: { id: true, status: true } }),
  ]);
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const byCat = new Map<string, { attempts: number; correct: number }>();
  let total = 0;
  let correct = 0;
  for (const g of logsByCat) {
    const e = byCat.get(g.categoryId) ?? { attempts: 0, correct: 0 };
    e.attempts += g._count._all;
    if (g.isCorrect) e.correct += g._count._all;
    byCat.set(g.categoryId, e);
    total += g._count._all;
    if (g.isCorrect) correct += g._count._all;
  }
  const qCount = new Map(qByCat.map((q) => [q.categoryId, q._count._all]));
  const seen = new Map(seenByCat.map((q) => [q.categoryId, q._count._all]));
  const days: UserOverview["daily"] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(since.getTime() + i * 86400_000);
    days.push({ day: d.toISOString().slice(0, 10), answers: 0, correct: 0 });
  }
  const dayIdx = new Map(days.map((d, i) => [d.day, i]));
  for (const l of daily) {
    const key = new Date(l.createdAt.getTime() - l.createdAt.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    const i = dayIdx.get(key);
    if (i === undefined) continue;
    days[i].answers++;
    if (l.isCorrect) days[i].correct++;
  }
  const exTotal = exercises.filter((e) => e.status !== "SKIPPED").reduce((s, e) => s + e._count._all, 0);
  const exPassed = exercises.find((e) => e.status === "PASSED")?._count._all ?? 0;
  return {
    theory: {
      exams: theory.length,
      passed: theory.filter((t) => t.passed).length,
      avgScore: theory.length ? Math.round(theory.reduce((s, t) => s + t.scorePercent, 0) / theory.length) : 0,
      bestScore: theory.length ? Math.round(Math.max(...theory.map((t) => t.scorePercent))) : 0,
    },
    practical: {
      sessions: practicalSessions.length,
      exams: practicalSessions.filter((s) => s.mode === "EXAM" || s.mode === "FULL").length,
      passed: practicalSessions.filter((s) => (s.mode === "EXAM" || s.mode === "FULL") && s.passed).length,
      exercisesPassed: exPassed,
      exercisesTotal: exTotal,
    },
    answers: { total, correct, accuracy: total ? Math.round((correct / total) * 100) : 0 },
    mistakes,
    saved,
    byCategory: cats.map((c) => {
      const e = byCat.get(c.id) ?? { attempts: 0, correct: 0 };
      return { slug: c.slug, name: catMap.get(c.id)!.nameUz, attempts: e.attempts, correct: e.correct, accuracy: e.attempts ? Math.round((e.correct / e.attempts) * 100) : 0, questions: qCount.get(c.id) ?? 0, seen: seen.get(c.id) ?? 0 };
    }),
    timeline: results
      .slice()
      .reverse()
      .map((r) => ({ id: r.id, date: r.createdAt.toISOString(), kind: r.kind, score: Math.round(r.scorePercent), passed: r.passed })),
    daily: days,
    fullExam,
  };
}

export interface HistoryItem {
  id: string;
  kind: "THEORY" | "PRACTICAL" | "FULL";
  title: string;
  href: string | null;
  createdAt: Date;
  passed: boolean;
  scorePercent: number;
  detail: string;
}

/** Barcha natijalar (nazariy, amaliy, to'liq) — sahifalab */
export async function getHistory(userId: string, opts: { kind?: "THEORY" | "PRACTICAL" | "FULL"; page: number; perPage: number }) {
  const where = { userId, ...(opts.kind ? { kind: opts.kind } : {}) };
  const [total, rows] = await Promise.all([
    prisma.examResult.count({ where }),
    prisma.examResult.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (opts.page - 1) * opts.perPage,
      take: opts.perPage,
      include: { theorySession: { select: { mode: true, ticketNo: true, pool: true } }, practicalSession: { select: { id: true, mode: true } } },
    }),
  ]);
  const items: HistoryItem[] = rows.map((r) => {
    if (r.kind === "THEORY") {
      const m = r.theorySession?.mode;
      return {
        id: r.id,
        kind: r.kind,
        title: m === "TICKET" ? `Bilet №${r.theorySession?.ticketNo}` : m === "FULL" ? "To'liq imtihon — nazariy qism" : r.pool === "EDUCATIONAL" ? "Nazariy o'quv sinovi" : "Nazariy imtihon",
        href: `/results/theory/${r.id}`,
        createdAt: r.createdAt,
        passed: r.passed,
        scorePercent: r.scorePercent,
        detail: `${r.correct ?? 0}/${r.total ?? 0} to'g'ri`,
      };
    }
    if (r.kind === "PRACTICAL") {
      return {
        id: r.id,
        kind: r.kind,
        title: r.practicalSession?.mode === "FULL" ? "To'liq imtihon — amaliy qism" : "Amaliy imtihon (3D)",
        href: r.practicalSession ? `/results/practical/${r.practicalSession.id}` : null,
        createdAt: r.createdAt,
        passed: r.passed,
        scorePercent: r.scorePercent,
        detail: `${r.penaltyPoints ?? 0} jarima balli`,
      };
    }
    return { id: r.id, kind: r.kind, title: "To'liq imtihon (yakuniy)", href: r.fullExamId ? `/full-exam?id=${r.fullExamId}` : null, createdAt: r.createdAt, passed: r.passed, scorePercent: r.scorePercent, detail: r.total ? `${r.correct}/${r.total} · ${r.penaltyPoints ?? 0} ball` : "Nazariy qismdan o'tilmagan" };
  });
  return { total, items, pages: Math.max(1, Math.ceil(total / opts.perPage)) };
}
