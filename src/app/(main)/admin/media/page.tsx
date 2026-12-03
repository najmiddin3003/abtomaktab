import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { MediaManager } from "@/features/admin/media-manager";

export const metadata: Metadata = { title: "Rasmlar — admin" };

export default async function AdminMedia() {
  const items = await prisma.mediaAsset.findMany({ orderBy: { createdAt: "desc" }, take: 200, select: { id: true, mime: true, size: true, purpose: true, createdAt: true } });
  const urls = items.map((m) => `/api/media/${m.id}`);
  const used = await prisma.question.groupBy({ by: ["imageUrl"], where: { imageUrl: { in: urls } }, _count: { _all: true } });
  const usage = new Map(used.map((u) => [u.imageUrl, u._count._all]));
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Rasmlar" description="Savollar uchun rasmlar. PNG, JPEG, WEBP yoki GIF, 2 MB gacha. Fayl turi tarkibi bo'yicha tekshiriladi; SVG qabul qilinmaydi." />
      <MediaManager items={items.map((m) => ({ id: m.id, mime: m.mime, size: m.size, createdAt: m.createdAt.toISOString(), url: `/api/media/${m.id}`, used: usage.get(`/api/media/${m.id}`) ?? 0 }))} />
    </div>
  );
}
