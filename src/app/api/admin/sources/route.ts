import { json, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { sourceSchema } from "@/lib/admin/schemas";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, sourceSchema, 10_000);
  if (await prisma.questionSource.findUnique({ where: { name: body.name } })) throw Errors.conflict("Bu nomli manba mavjud.");
  const s = await prisma.questionSource.create({ data: body });
  await audit(req, admin.id, "create", "source", s.id, null, s);
  return json({ id: s.id }, { status: 201 });
});
