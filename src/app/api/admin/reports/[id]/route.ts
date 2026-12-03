import { z } from "zod";
import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

const schema = z.object({ status: z.enum(["OPEN", "RESOLVED", "REJECTED"]), adminNote: z.string().trim().max(1000).nullable().optional() });

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Xabar");
  const body = await parseBody(req, schema, 5_000);
  const before = await prisma.questionReport.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Xabar");
  const closed = body.status !== "OPEN";
  const after = await prisma.questionReport.update({
    where: { id },
    data: { status: body.status, adminNote: body.adminNote ?? null, resolvedAt: closed ? new Date() : null, resolvedById: closed ? admin.id : null },
  });
  await audit(req, admin.id, "update", "report", id, { status: before.status, adminNote: before.adminNote }, { status: after.status, adminNote: after.adminNote });
  return json({ ok: true });
});
