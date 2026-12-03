import { json, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { categorySchema } from "@/lib/admin/schemas";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, categorySchema, 10_000);
  if (await prisma.category.findUnique({ where: { slug: body.slug } })) throw Errors.conflict("Bu slug bilan mavzu mavjud.");
  const c = await prisma.category.create({ data: body });
  await audit(req, admin.id, "create", "category", c.id, null, c);
  return json({ id: c.id }, { status: 201 });
});
