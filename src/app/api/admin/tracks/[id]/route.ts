import { z } from "zod";
import { Prisma } from "@prisma/client";
import { json, parseBody, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { validateTrackConfig } from "@/lib/admin/tracks";
import { trackMetaSchema } from "@/lib/admin/schemas";

const schema = trackMetaSchema.extend({ config: z.unknown() });

/** Konfiguratsiya o'zgarsa versiya oshiriladi. Avvalgi urinishlar o'z konfiguratsiyasini replay ichida saqlaydi. */
export const PUT = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Avtodrom");
  const body = await parseBody(req, schema, 500_000);
  const before = await prisma.drivingTrack.findUnique({ where: { id } });
  if (!before) throw Errors.notFound("Avtodrom");
  const config = validateTrackConfig(body.config);
  const changed = JSON.stringify(config) !== JSON.stringify(before.config);
  const { config: _c, ...meta } = body;
  if (!meta.active && meta.isDefault) throw Errors.badRequest("Asosiy avtodrom faol bo'lishi kerak.");
  if (meta.isDefault) await prisma.drivingTrack.updateMany({ where: { isDefault: true, id: { not: id } }, data: { isDefault: false } });
  if (!meta.active) {
    const others = await prisma.drivingTrack.count({ where: { active: true, id: { not: id } } });
    if (!others) throw Errors.badRequest("Kamida bitta faol avtodrom qolishi kerak.");
  }
  const after = await prisma.drivingTrack.update({ where: { id }, data: { ...meta, config: config as unknown as Prisma.InputJsonValue, version: changed ? before.version + 1 : before.version } });
  await audit(req, admin.id, "update", "track", id, { ...before, config: changed ? before.config : undefined }, { ...meta, version: after.version, configChanged: changed });
  return json({ id, version: after.version });
});
