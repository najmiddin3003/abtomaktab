import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader, Progress } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Mavzular bo'yicha testlar" };

export default async function TopicsPage() {
  const user = await getCurrentUser();
  const [cats, counts, progress] = await Promise.all([
    prisma.category.findMany({ orderBy: { order: "asc" } }),
    prisma.question.groupBy({ by: ["categoryId"], where: { status: { in: ["APPROVED", "REVIEW"] } }, _count: true }),
    user
      ? prisma.userProgress.groupBy({ by: ["categoryId", "lastCorrect"], where: { userId: user.id }, _count: true })
      : Promise.resolve([] as { categoryId: string; lastCorrect: boolean; _count: number }[]),
  ]);
  const countOf = new Map(counts.map((c) => [c.categoryId, c._count]));
  return (
    <div>
      <PageHeader eyebrow="Mashq" title="Mavzular bo'yicha testlar" description="Har bir mavzu bo'yicha savollarni ishlang: javobdan so'ng darhol to'g'ri javob va izoh ko'rsatiladi." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cats.map((c) => {
          const total = countOf.get(c.id) ?? 0;
          const right = progress.filter((p) => p.categoryId === c.id && p.lastCorrect).reduce((s, p) => s + p._count, 0);
          const seen = progress.filter((p) => p.categoryId === c.id).reduce((s, p) => s + p._count, 0);
          return (
            <Link key={c.id} href={`/theory/topics/${c.slug}`} className="group">
              <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-primary/50">
                <div className="mb-1 flex items-start justify-between gap-3">
                  <h2 className="font-semibold leading-snug">{c.nameUz}</h2>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </div>
                <p className="mb-4 text-sm text-muted">{c.description}</p>
                <div className="mt-auto space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>{total} ta savol</span>
                    <span>{seen ? `${right} to'g'ri / ${seen} ishlangan` : "hali boshlanmagan"}</span>
                  </div>
                  <Progress value={total ? (right / total) * 100 : 0} tone="success" className="h-1.5" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
