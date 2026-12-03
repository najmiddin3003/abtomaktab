import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { Prisma } from "@prisma/client";
import { ApiError, Errors } from "@/lib/errors";

export type RouteCtx<P extends Record<string, string> = Record<string, string>> = { params: Promise<P> };

/** JSON javob — BigInt qiymatlarini satrga aylantiradi. */
export function json(data: unknown, init?: ResponseInit) {
  const body = JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v));
  return new NextResponse(body, {
    ...init,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(init?.headers ?? {}) },
  });
}

/** Same-origin tekshiruvi (CSRF himoyasi) — o'zgartiruvchi so'rovlar uchun. */
function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw Errors.forbidden();
  const origin = req.headers.get("origin");
  if (origin) {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    try {
      if (new URL(origin).host !== host) throw Errors.forbidden();
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw Errors.forbidden();
    }
  }
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

export function route<C = RouteCtx>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown) {
  if (e instanceof ApiError) {
    return json({ error: { code: e.code, message: e.message, details: e.details } }, { status: e.status });
  }
  if (e instanceof ZodError) {
    return json(
      {
        error: {
          code: "VALIDATION",
          message: "Kiritilgan ma'lumotlar noto'g'ri.",
          details: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        },
      },
      { status: 400 },
    );
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return json({ error: { code: "CONFLICT", message: "Bunday yozuv allaqachon mavjud." } }, { status: 409 });
    if (e.code === "P2025") return json({ error: { code: "NOT_FOUND", message: "Ma'lumot topilmadi." } }, { status: 404 });
    if (e.code === "P2003") return json({ error: { code: "CONFLICT", message: "Bog'liq yozuvlar mavjud — amalni bajarib bo'lmaydi." } }, { status: 409 });
  }
  if (e instanceof Prisma.PrismaClientInitializationError) {
    console.error(e);
    return json({ error: { code: "DB_UNAVAILABLE", message: "Ma'lumotlar bazasiga ulanib bo'lmadi. Keyinroq urinib ko'ring." } }, { status: 503 });
  }
  console.error(e);
  return json({ error: { code: "INTERNAL", message: "Serverda kutilmagan xatolik yuz berdi." } }, { status: 500 });
}

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>, maxBytes = 1_000_000): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > maxBytes) throw Errors.badRequest("So'rov hajmi juda katta.");
  let raw: unknown;
  try {
    const text = await req.text();
    if (text.length > maxBytes) throw Errors.badRequest("So'rov hajmi juda katta.");
    raw = text ? JSON.parse(text) : {};
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw Errors.badRequest("JSON formati noto'g'ri.");
  }
  return schema.parse(raw);
}

export function parseQuery<T>(req: NextRequest, schema: ZodType<T>): T {
  return schema.parse(Object.fromEntries(req.nextUrl.searchParams.entries()));
}

const buckets = new Map<string, { count: number; reset: number }>();

/** Oddiy xotiradagi rate limiter (bitta server instansiyasi uchun). */
export function rateLimit(req: NextRequest, key: string, limit: number, windowMs: number) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "local";
  const k = `${key}:${ip}`;
  const now = Date.now();
  const b = buckets.get(k);
  if (!b || b.reset < now) {
    buckets.set(k, { count: 1, reset: now + windowMs });
    if (buckets.size > 10_000) for (const [kk, v] of buckets) if (v.reset < now) buckets.delete(kk);
    return;
  }
  b.count++;
  if (b.count > limit) throw Errors.tooMany();
}

export function clientIp(req: NextRequest) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
