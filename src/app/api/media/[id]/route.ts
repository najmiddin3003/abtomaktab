import { NextResponse } from "next/server";
import { route, type RouteCtx } from "@/lib/api";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

const ALLOWED = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

/** Yuklangan rasmlarni berish (savol rasmlari). Faqat tekshirilgan rasm turlari, nosniff va qat'iy CSP bilan. */
export const GET = route<RouteCtx<{ id: string }>>(async (_req, { params }) => {
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Fayl");
  const m = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!m || !ALLOWED.has(m.mime)) throw Errors.notFound("Fayl");
  return new NextResponse(Buffer.from(m.data), {
    headers: {
      "content-type": m.mime,
      "content-length": String(m.size),
      "cache-control": "public, max-age=86400, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
});
