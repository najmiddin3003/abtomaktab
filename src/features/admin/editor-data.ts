import "server-only";
import { prisma } from "@/lib/db";
import { SIGNS } from "@/data/signs";

export async function editorOptions() {
  const [categories, sources, media] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { slug: true, nameUz: true } }),
    prisma.questionSource.findMany({ orderBy: { name: "asc" }, select: { name: true, type: true } }),
    prisma.mediaAsset.findMany({ where: { purpose: "question" }, orderBy: { createdAt: "desc" }, take: 60, select: { id: true } }),
  ]);
  return { categories, sources, signs: SIGNS.map((s) => ({ code: s.code, name: s.name })), media: media.map((m) => `/api/media/${m.id}`) };
}
