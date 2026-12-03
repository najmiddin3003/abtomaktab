import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, ExternalLink, ListChecks } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { LEGAL_SOURCES, RULE_SECTIONS } from "@/data/rules";

export const metadata: Metadata = { title: "YHQ kutubxonasi" };
export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const [byRef, cats] = await Promise.all([
    prisma.question.groupBy({ by: ["ruleRef"], where: { status: { in: ["APPROVED", "REVIEW"] } }, _count: { _all: true } }).catch(() => []),
    prisma.category.findMany({ select: { slug: true, nameUz: true } }).catch(() => []),
  ]);
  const count = new Map(byRef.map((r) => [r.ruleRef, r._count._all]));
  const catName = new Map(cats.map((c) => [c.slug, c.nameUz]));
  return (
    <div>
      <PageHeader eyebrow="Bilim bazasi" title="YHQ kutubxonasi" description="Yo'l harakati qoidalarining asosiy bo'limlari bo'yicha qisqa o'quv konspektlari va tegishli savollarga havolalar." />
      <Notice tone="warning" title="Muhim" className="mb-6">
        Quyidagi matnlar rasmiy hujjat emas — ular loyiha tomonidan o&apos;z so&apos;zlari bilan yozilgan qisqa tushuntirishlar. Aniq talablar, raqamlar va amaldagi tahrir uchun har doim
        lex.uz dagi rasmiy matnga murojaat qiling.
      </Notice>

      <div className="mb-8 grid gap-3 md:grid-cols-3">
        {LEGAL_SOURCES.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="group rounded-xl border border-border bg-surface p-4 transition-colors hover:border-primary">
            <div className="flex items-start justify-between gap-2">
              <span className="font-semibold">{s.title}</span>
              <ExternalLink className="mt-0.5 h-4 w-4 shrink-0 text-muted group-hover:text-primary" />
            </div>
            <p className="mt-1 text-xs text-muted">{s.note}</p>
            <p className="mt-2 truncate font-mono text-xs text-primary">{s.url.replace("https://", "")}</p>
          </a>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Bo'limlar" className="hidden lg:block">
          <ul className="sticky top-20 space-y-1 text-sm">
            {RULE_SECTIONS.map((s) => (
              <li key={s.id}><a href={`#${s.id}`} className="block rounded-lg px-3 py-1.5 text-muted hover:bg-surface-2 hover:text-fg">{s.title}</a></li>
            ))}
          </ul>
        </nav>
        <div className="space-y-4">
          {RULE_SECTIONS.map((s) => {
            const n = count.get(s.ref) ?? 0;
            return (
              <Card key={s.id} id={s.id} className="scroll-mt-20 p-6">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <BookOpenText className="h-5 w-5 text-primary" />
                  <h2 className="text-lg font-semibold">{s.title}</h2>
                  {catName.get(s.category) && <Badge tone="neutral">{catName.get(s.category)}</Badge>}
                </div>
                <p className="mb-3 text-sm">{s.summary}</p>
                <ul className="mb-4 list-disc space-y-1.5 pl-5 text-sm text-muted">
                  {s.points.map((p) => <li key={p}>{p}</li>)}
                </ul>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                  <Link href={`/theory/topics/${s.category}`} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline">
                    <ListChecks className="h-4 w-4" /> Mavzu bo&apos;yicha mashq
                  </Link>
                  <span className="text-xs text-muted">Shu bo&apos;limga havola qilingan savollar: {n}</span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
