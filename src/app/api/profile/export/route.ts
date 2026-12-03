import { NextResponse } from "next/server";
import { rateLimit, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

/** Foydalanuvchining o'z ma'lumotlarini JSON ko'rinishida yuklab olish (zaxira nusxa / shaffoflik) */
export const GET = route(async (req) => {
  rateLimit(req, "export-self", 5, 60_000);
  const user = await requireUser();
  const [u, results, theory, practical, progress, saved] = await Promise.all([
    prisma.user.findUnique({ where: { id: user.id }, select: { email: true, role: true, createdAt: true, profile: { select: { displayName: true, city: true, avatarPreset: true, targetDate: true } }, settings: true } }),
    prisma.examResult.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }),
    prisma.examSession.findMany({ where: { userId: user.id }, select: { id: true, mode: true, pool: true, ticketNo: true, status: true, startedAt: true, finishedAt: true, answers: { select: { position: true, questionId: true, selectedOptionId: true, isCorrect: true } } } }),
    prisma.practicalSession.findMany({ where: { userId: user.id }, select: { id: true, mode: true, transmission: true, status: true, startedAt: true, finishedAt: true, penaltyTotal: true, passed: true, exercises: { select: { code: true, status: true, penalty: true } }, events: { select: { tMs: true, message: true, points: true } } } }),
    prisma.userProgress.findMany({ where: { userId: user.id }, select: { questionId: true, attempts: true, correctCount: true, wrongCount: true, inMistakes: true, lastAnsweredAt: true } }),
    prisma.savedQuestion.findMany({ where: { userId: user.id }, select: { questionId: true, createdAt: true } }),
  ]);
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), note: "AVTOEXAM 3D — mustaqil o'quv simulyatori ma'lumotlari", account: u, results, theorySessions: theory, practicalSessions: practical, progress, saved }, null, 2);
  return new NextResponse(body, { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="avtoexam-malumotlarim.json"`, "cache-control": "private, no-store" } });
});
