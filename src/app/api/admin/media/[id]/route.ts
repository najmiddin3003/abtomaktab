import { json, route, type RouteCtx } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";

export const DELETE = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Fayl");
  const url = `/api/media/${id}`;
  const used = await prisma.question.count({ where: { OR: [{ imageMediaId: id }, { imageUrl: url }] } });
  if (used) throw Errors.conflict(`Bu rasm ${used} ta savolda ishlatilmoqda. Avval savollardan olib tashlang.`);
  const m = await prisma.mediaAsset.findUnique({ where: { id }, select: { id: true, mime: true, size: true } });
  if (!m) throw Errors.notFound("Fayl");
  await prisma.mediaAsset.delete({ where: { id } });
  await prisma.profile.updateMany({ where: { avatarMediaId: id }, data: { avatarMediaId: null } });
  await audit(req, admin.id, "delete", "media", id, m, null);
  return json({ ok: true });
});
