import { z } from "zod";
import { Prisma } from "@prisma/client";
import { json, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { validateTrackConfig } from "@/lib/admin/tracks";
import { trackMetaSchema } from "@/lib/admin/schemas";

const schema = trackMetaSchema.extend({ slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/), config: z.unknown() });

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  const body = await parseBody(req, schema, 500_000);
  if (await prisma.drivingTrack.findUnique({ where: { slug: body.slug } })) throw Errors.conflict("Bu slug bilan avtodrom mavjud.");
  const config = validateTrackConfig(body.config);
  const { config: _c, ...meta } = body;
  if (meta.isDefault) await prisma.drivingTrack.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  const t = await prisma.drivingTrack.create({ data: { ...meta, config: config as unknown as Prisma.InputJsonValue } });
  await audit(req, admin.id, "create", "track", t.id, null, { ...meta, version: 1 });
  return json({ id: t.id }, { status: 201 });
});
