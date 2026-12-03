import { z } from "zod";
import { json, parseBody, rateLimit, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isObjectId } from "@/lib/ids";

const schema = z.object({
  ids: z.array(z.string().refine(isObjectId)).min(1).max(500),
  status: z.enum(["DRAFT", "REVIEW", "APPROVED", "REJECTED", "ARCHIVED"]),
  note: z.string().trim().max(500).optional(),
});

/** Ommaviy holat o'zgartirish (tasdiqlash, rad etish, arxivlash) */
export const POST = route(async (req) => {
  const admin = await requireAdmin();
  rateLimit(req, "admin-write", 120, 60_000);
  const body = await parseBody(req, schema, 50_000);
  const before = await prisma.question.findMany({ where: { id: { in: body.ids } }, select: { id: true, code: true, status: true } });
  const approved = body.status === "APPROVED";
  // Allaqachon tasdiqlanganlarning tasdiqlash sanasi o'zgarmaydi
  const res = await prisma.question.updateMany({
    where: { id: { in: body.ids }, ...(approved ? { status: { not: "APPROVED" } } : {}) },
    data: { status: body.status, reviewNote: body.note ?? null, ...(approved ? { verifiedAt: new Date(), verifiedById: admin.id } : { verifiedAt: null, verifiedById: null }) },
  });
  await audit(req, admin.id, `bulk-${body.status.toLowerCase()}`, "question", null, before, { status: body.status, count: res.count, note: body.note });
  return json({ updated: res.count });
});
