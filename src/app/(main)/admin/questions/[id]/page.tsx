import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { QuestionEditor } from "@/features/admin/question-editor";
import { editorOptions } from "@/features/admin/editor-data";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Savolni tahrirlash — admin" };

export default async function EditQuestion({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/i.test(id)) notFound();
  const [q, opts, reports, history, used] = await Promise.all([
    prisma.question.findUnique({ where: { id }, include: { category: { select: { slug: true } }, source: { select: { name: true } }, verifiedBy: { select: { email: true } } } }),
    editorOptions(),
    prisma.questionReport.findMany({ where: { questionId: id }, orderBy: { createdAt: "desc" }, take: 10 }),
    prisma.auditLog.findMany({ where: { entity: "question", entityId: id }, orderBy: { createdAt: "desc" }, take: 10, include: { actor: { select: { email: true } } } }),
    prisma.examAnswer.count({ where: { questionId: id } }),
  ]);
  if (!q) notFound();
  const sorted = [...q.options].sort((a, b) => a.position - b.position);
  return (
    <div>
      <PageHeader
        eyebrow={`Savol · ${q.code}`}
        title="Savolni tahrirlash"
        description={q.verifiedAt ? `Tasdiqlangan: ${formatDate(q.verifiedAt)}${q.verifiedBy?.email ? ` · ${q.verifiedBy.email}` : ""}` : "Hali tasdiqlanmagan"}
      />
      <QuestionEditor
        id={q.id}
        usedInExams={used}
        initial={{
          code: q.code,
          text: q.text,
          options: sorted.map((o) => o.text),
          correctIndex: Math.max(0, sorted.findIndex((o) => o.isCorrect)),
          explanation: q.explanation,
          category: q.category.slug,
          difficulty: q.difficulty,
          ruleRef: q.ruleRef ?? "",
          source: q.source?.name ?? "",
          signCode: q.signCode ?? "",
          imageUrl: q.imageUrl ?? "",
          scene: q.scene ? JSON.stringify(q.scene, null, 2) : "",
          animated: q.animated,
          status: q.status,
          ticketNo: q.ticketNo,
          ticketPos: q.ticketPos,
        }}
        {...opts}
        reports={reports.map((r) => ({ id: r.id, message: r.message, status: r.status, createdAt: r.createdAt.toISOString() }))}
        history={history.map((h) => ({ id: h.id, action: h.action, actor: h.actor?.email ?? "—", at: h.createdAt.toISOString() }))}
      />
    </div>
  );
}
