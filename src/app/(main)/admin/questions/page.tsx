import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma, QuestionStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { QuestionTable } from "@/features/admin/question-table";

export const metadata: Metadata = { title: "Savollar — admin" };

const STATUSES = ["ALL", "REVIEW", "APPROVED", "DRAFT", "REJECTED", "ARCHIVED"] as const;
const PER = 30;

export default async function AdminQuestions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof STATUSES)[number]) : "ALL";
  const cat = sp.cat && /^[a-f0-9]{24}$/i.test(sp.cat) ? sp.cat : undefined;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const where: Prisma.QuestionWhereInput = {
    ...(status !== "ALL" ? { status: status as QuestionStatus } : {}),
    ...(cat ? { categoryId: cat } : {}),
    ...(q ? { OR: [{ code: { contains: q, mode: "insensitive" } }, { text: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const [total, rows, cats, reports] = await Promise.all([
    prisma.question.count({ where }),
    prisma.question.findMany({ where, orderBy: [{ updatedAt: "desc" }], skip: (page - 1) * PER, take: PER, select: { id: true, code: true, text: true, status: true, difficulty: true, ticketNo: true, updatedAt: true, verifiedAt: true, category: { select: { nameUz: true } } } }),
    prisma.category.findMany({ orderBy: { order: "asc" }, select: { id: true, nameUz: true } }),
    prisma.questionReport.groupBy({ by: ["questionId"], where: { status: "OPEN" }, _count: { _all: true } }),
  ]);
  const rep = new Map(reports.map((r) => [r.questionId, r._count._all]));
  return (
    <div>
      <PageHeader
        eyebrow="Administrator"
        title="Savollar"
        description="Tasdiqlash — savolni rasmiy manba bilan solishtirib chiqqaningizdan keyin. Faqat tasdiqlangan savollar asosiy imtihonga kiradi."
        actions={<Button asChild><Link href="/admin/questions/new"><Plus className="h-4 w-4" /> Yangi savol</Link></Button>}
      />
      <QuestionTable
        rows={rows.map((r) => ({ id: r.id, code: r.code, text: r.text, status: r.status, difficulty: r.difficulty, ticketNo: r.ticketNo, category: r.category.nameUz, updatedAt: r.updatedAt.toISOString(), reports: rep.get(r.id) ?? 0 }))}
        total={total}
        page={page}
        pages={Math.max(1, Math.ceil(total / PER))}
        filters={{ status, cat: cat ?? "", q }}
        statuses={[...STATUSES]}
        categories={cats}
      />
    </div>
  );
}
