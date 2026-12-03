import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import type { Role, User } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";

export const SESSION_COOKIE = "ae_sid";
const USER_TTL_DAYS = 30;
const GUEST_TTL_DAYS = 180;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET kamida 32 belgidan iborat bo'lishi kerak");
    return "insecure-development-secret-please-set-AUTH_SECRET";
  }
  return s;
}

export function hashToken(token: string) {
  return createHmac("sha256", secret()).update(token).digest("hex");
}

export type SessionUser = Pick<User, "id" | "email" | "role" | "createdAt"> & {
  displayName: string | null;
  avatarPreset: string | null;
  avatarMediaId: string | null;
};

async function readSession(): Promise<{ user: SessionUser; sessionId: string } | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token || token.length < 20 || token.length > 100) return null;
  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { profile: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const u = session.user;
  if (Date.now() - u.lastSeenAt.getTime() > 5 * 60_000) {
    prisma.user.update({ where: { id: u.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
  }
  return {
    sessionId: session.id,
    user: {
      id: u.id,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      displayName: u.profile?.displayName ?? null,
      avatarPreset: u.profile?.avatarPreset ?? null,
      avatarMediaId: u.profile?.avatarMediaId ?? null,
    },
  };
}

/** Joriy sessiya identifikatori (parol almashtirilganda boshqa sessiyalarni yopish uchun) */
export async function getSessionId(): Promise<string | null> {
  try {
    return (await readSession())?.sessionId ?? null;
  } catch {
    return null;
  }
}

/** Joriy foydalanuvchi (mehmon ham bo'lishi mumkin). Server komponentlarda va API'da ishlaydi. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  try {
    return (await readSession())?.user ?? null;
  } catch {
    return null;
  }
}

export async function createSession(userId: string, role: Role) {
  const token = randomBytes(32).toString("base64url");
  const ttlDays = role === "GUEST" ? GUEST_TTL_DAYS : USER_TTL_DAYS;
  const expiresAt = new Date(Date.now() + ttlDays * 86400_000);
  const h = await headers();
  await prisma.authSession.create({
    data: { userId, tokenHash: hashToken(token), expiresAt, userAgent: h.get("user-agent")?.slice(0, 300) ?? null },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && ((process.env.APP_URL ?? "").startsWith("https") || process.env.VERCEL === "1"),
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await prisma.authSession.deleteMany({ where: { tokenHash: hashToken(token) } });
  store.delete(SESSION_COOKIE);
}

/** API uchun: foydalanuvchi bo'lmasa — mehmon foydalanuvchi yaratiladi (ro'yxatdan o'tmasdan mashq qilish). */
export async function getOrCreateUser(): Promise<SessionUser> {
  const existing = await getCurrentUser();
  if (existing) return existing;
  const user = await prisma.user.create({
    data: {
      role: "GUEST",
      profile: { create: { displayName: "Mehmon" } },
      settings: { create: {} },
    },
  });
  await createSession(user.id, "GUEST");
  return {
    id: user.id,
    email: null,
    role: "GUEST",
    createdAt: user.createdAt,
    displayName: "Mehmon",
    avatarPreset: null,
    avatarMediaId: null,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw Errors.unauthorized();
  return u;
}

export async function requireRegistered(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.role === "GUEST") throw Errors.unauthorized();
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) throw Errors.unauthorized();
  if (u.role !== "ADMIN") throw Errors.forbidden();
  return u;
}

/** Mehmon ma'lumotlarini ro'yxatdan o'tgan akkauntga ko'chirish (login vaqtida). */
export async function mergeGuestInto(guestId: string, targetId: string) {
  if (guestId === targetId) return;
  await prisma.$transaction(async (tx) => {
    const guest = await tx.user.findUnique({ where: { id: guestId } });
    if (!guest || guest.role !== "GUEST") return;
    await tx.examSession.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    await tx.examResult.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    await tx.fullExam.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    await tx.practicalSession.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    await tx.answerLog.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    await tx.questionReport.updateMany({ where: { userId: guestId }, data: { userId: targetId } });
    const saved = await tx.savedQuestion.findMany({ where: { userId: guestId } });
    for (const s of saved) {
      await tx.savedQuestion.upsert({
        where: { userId_questionId: { userId: targetId, questionId: s.questionId } },
        create: { userId: targetId, questionId: s.questionId, createdAt: s.createdAt },
        update: {},
      });
    }
    const progress = await tx.userProgress.findMany({ where: { userId: guestId } });
    for (const p of progress) {
      const cur = await tx.userProgress.findUnique({
        where: { userId_questionId: { userId: targetId, questionId: p.questionId } },
      });
      if (!cur) {
        const { id: _omit, ...rest } = p;
        void _omit;
        await tx.userProgress.create({ data: { ...rest, userId: targetId } });
      } else {
        const newer = p.lastAnsweredAt > cur.lastAnsweredAt ? p : cur;
        await tx.userProgress.update({
          where: { userId_questionId: { userId: targetId, questionId: p.questionId } },
          data: {
            attempts: cur.attempts + p.attempts,
            correctCount: cur.correctCount + p.correctCount,
            wrongCount: cur.wrongCount + p.wrongCount,
            streak: newer.streak,
            lastCorrect: newer.lastCorrect,
            inMistakes: newer.inMistakes,
            lastAnsweredAt: newer.lastAnsweredAt,
          },
        });
      }
    }
    await tx.user.delete({ where: { id: guestId } });
  });
}
