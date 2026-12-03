import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { CatalogManager } from "@/features/admin/catalog-manager";

export const metadata: Metadata = { title: "Mavzular va manbalar — admin" };

export default async function AdminCatalog() {
  const [cats, sources, qByCat, qBySrc] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" } }),
    prisma.questionSource.findMany({ orderBy: { name: "asc" } }),
    prisma.question.groupBy({ by: ["categoryId"], _count: { _all: true } }),
    prisma.question.groupBy({ by: ["sourceId"], _count: { _all: true } }),
  ]);
  const cc = new Map(qByCat.map((x) => [x.categoryId, x._count._all]));
  const sc = new Map(qBySrc.map((x) => [x.sourceId, x._count._all]));
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Mavzular va manbalar" description="Savollar mavzulari (16 ta o'quv mavzusi) va savollar manbalari. Rasmiy deb faqat qonuniy foydalanish mumkin bo'lgan manbalarni belgilang." />
      <CatalogManager
        categories={cats.map((c) => ({ id: c.id, slug: c.slug, nameUz: c.nameUz, nameRu: c.nameRu ?? "", nameEn: c.nameEn ?? "", nameKaa: c.nameKaa ?? "", description: c.description ?? "", icon: c.icon ?? "", order: c.order, questions: cc.get(c.id) ?? 0 }))}
        sources={sources.map((s) => ({ id: s.id, name: s.name, type: s.type, url: s.url ?? "", license: s.license ?? "", description: s.description ?? "", questions: sc.get(s.id) ?? 0 }))}
      />
    </div>
  );
}
