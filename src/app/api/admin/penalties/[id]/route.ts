import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { penaltySchema } from "@/lib/admin/schemas";

export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Jarima qoidasi");
  const body = await parseBody(req, penaltySchema, 10_000);
  if (body.isOfficial && !body.sourceNote) throw Errors.badRequest("Rasmiy deb belgilash uchun manba (hujjat va band) ko'rsatilishi shart.");
  const before = await prisma.penaltyRule.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Jarima qoidasi");
  const after = await prisma.penaltyRule.update({ where: { id }, data: body });
  await audit(req, admin.id, "update", "penalty", id, before, after);
  return json({ id });
});
