import type { Metadata } from "next";
import type { ReportStatus } from "@prisma/client";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { ReportList } from "@/features/admin/report-list";

export const metadata: Metadata = { title: "Xabarlar — admin" };

export default async function AdminReports({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (["OPEN", "RESOLVED", "REJECTED"] as const).find((s) => s === sp.status) ?? "OPEN";
  const rows = await prisma.questionReport.findMany({
    where: { status: status as ReportStatus },
    orderBy: { createdAt: status === "OPEN" ? "asc" : "desc" },
    take: 100,
    include: { question: { select: { id: true, code: true, text: true, status: true } }, user: { select: { email: true, role: true } }, resolvedBy: { select: { email: true } } },
  });
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Foydalanuvchi xabarlari" description="Savollardagi xato yoki noaniqliklar haqida foydalanuvchilar yuborgan xabarlar." />
      <ReportList
        status={status}
        rows={rows.map((r) => ({ id: r.id, message: r.message, adminNote: r.adminNote ?? "", createdAt: r.createdAt.toISOString(), resolvedAt: r.resolvedAt?.toISOString() ?? null, resolvedBy: r.resolvedBy?.email ?? null, author: r.user ? (r.user.email ?? "Mehmon") : "O'chirilgan foydalanuvchi", question: { id: r.question.id, code: r.question.code, text: r.question.text, status: r.question.status } }))}
      />
    </div>
  );
}
