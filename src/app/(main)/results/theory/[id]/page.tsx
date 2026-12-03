import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, Download, RotateCcw, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader, RingProgress } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { isObjectId } from "@/lib/ids";
import { questionInclude, toPublicQuestion } from "@/lib/theory/service";
import { formatDate, formatDuration, shortId } from "@/lib/utils";
import { TheoryReview } from "@/features/theory/theory-review";

export const metadata: Metadata = { title: "Nazariy imtihon natijasi" };

export default async function TheoryResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isObjectId(id)) notFound();
  const user = await getCurrentUser();
  const r = await prisma.examResult.findUnique({ where: { id } });
  if (!r || r.kind !== "THEORY" || !r.theorySessionId || !user || (r.userId !== user.id && user.role !== "ADMIN")) notFound();
  const s = await prisma.examSession.findUnique({
    where: { id: r.theorySessionId },
    include: { answers: { orderBy: { position: "asc" }, include: { question: { include: questionInclude } } } },
  });
  if (!s) notFound();
  const items = s.answers.map((a) => ({
    position: a.position,
    selectedOptionId: a.selectedOptionId,
    isCorrect: Boolean(a.isCorrect),
    question: toPublicQuestion(a.question, true),
  }));
  const fullExam = r.fullExamId ? await prisma.fullExam.findUnique({ where: { id: r.fullExamId } }) : null;
  const title = s.mode === "TICKET" ? `Bilet №${s.ticketNo}` : s.mode === "FULL" ? "To'liq imtihon — nazariy qism" : "Nazariy imtihon";
  return (
    <div>
      <PageHeader
        eyebrow={`Natija · № ${shortId(s.id)}`}
        title={title}
        description={`${formatDate(r.createdAt)} · ${s.pool === "EDUCATIONAL" ? "o'quv sinovi (tekshiruvdagi savollar bilan)" : "tasdiqlangan savollar"}`}
        actions={
          <>
            <Button asChild variant="outline"><a href={`/api/results/${r.id}/pdf`}><Download className="h-4 w-4" /> PDF</a></Button>
            <Button asChild><Link href={s.mode === "TICKET" ? "/theory/tickets" : "/theory/exam"}><RotateCcw className="h-4 w-4" /> Yana topshirish</Link></Button>
          </>
        }
      />
      <div className="mb-6 grid gap-5 lg:grid-cols-[320px_1fr]">
        <Card className="flex flex-col items-center gap-4 p-6 text-center">
          <RingProgress value={r.scorePercent} size={150} tone={r.passed ? "success" : "danger"}>
            <div>
              <div className="text-3xl font-extrabold">{r.correct}/{r.total}</div>
              <div className="text-xs text-muted">{r.scorePercent}%</div>
            </div>
          </RingProgress>
          {r.passed ? (
            <Badge tone="success" className="px-4 py-1.5 text-sm"><CheckCircle2 className="h-4 w-4" /> O&apos;tdi</Badge>
          ) : (
            <Badge tone="danger" className="px-4 py-1.5 text-sm"><XCircle className="h-4 w-4" /> O&apos;tmadi</Badge>
          )}
          <p className="text-xs text-muted">O&apos;tish sharti: ko&apos;pi bilan {s.maxMistakes} ta xato</p>
        </Card>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { l: "To'g'ri", v: r.correct, c: "text-success" },
              { l: "Noto'g'ri", v: r.wrong, c: "text-danger" },
              { l: "Javobsiz", v: r.unanswered, c: "text-warning" },
              { l: "Sarflangan vaqt", v: formatDuration(r.timeSpentSec), c: "" , icon: true },
            ].map((x) => (
              <Card key={x.l} className="p-4">
                <div className={`text-2xl font-bold ${x.c}`}>{x.v}</div>
                <div className="flex items-center gap-1 text-xs text-muted">{x.icon && <Clock className="h-3 w-3" />}{x.l}</div>
              </Card>
            ))}
          </div>
          {fullExam && (
            <Notice tone={fullExam.status === "PRACTICAL" ? "success" : "danger"} title="To'liq imtihon">
              {fullExam.status === "PRACTICAL" ? (
                <span>Nazariy qism muvaffaqiyatli topshirildi. Endi amaliy (3D avtodrom) qismga o&apos;ting. <Link className="font-semibold text-primary underline" href="/full-exam">Davom etish</Link></span>
              ) : (
                <span>Nazariy qism topshirilmadi — to&apos;liq imtihon yakunlandi. Amaliy qism ochilmadi.</span>
              )}
            </Notice>
          )}
          <Notice tone="warning">Natija mustaqil o&apos;quv simulyatorida olingan va rasmiy imtihon natijasi hisoblanmaydi.</Notice>
        </div>
      </div>
      <h2 className="mb-3 text-lg font-semibold">Har bir savol tahlili</h2>
      <TheoryReview items={items} />
    </div>
  );
}
