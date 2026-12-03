import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getPoolInfo } from "@/lib/theory/service";
import { StartExamButton } from "@/features/theory/start-exam-button";

export const metadata: Metadata = { title: "Biletlar" };

export default async function TicketsPage() {
  const [info, user] = await Promise.all([getPoolInfo(), getCurrentUser()]);
  const results = user
    ? await prisma.examResult.findMany({
        where: { userId: user.id, kind: "THEORY", theorySession: { mode: "TICKET" } },
        include: { theorySession: { select: { ticketNo: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const best = new Map<number, { passed: boolean; correct: number; total: number }>();
  for (const r of results) {
    const no = r.theorySession?.ticketNo;
    if (!no) continue;
    const prev = best.get(no);
    if (!prev || (r.correct ?? 0) > prev.correct) best.set(no, { passed: r.passed, correct: r.correct ?? 0, total: r.total ?? 0 });
  }
  return (
    <div>
      <PageHeader
        eyebrow="Mashq"
        title="Biletlar bo'yicha testlar"
        description="Har bir bilet — mavzular aralash 20 ta savol. Biletni mashq rejimida ishlash yoki imtihon formatida (vaqt bilan) topshirish mumkin. Biletlar loyiha ichida tuzilgan va rasmiy biletlar emas."
      />
      {info.tickets.length === 0 ? (
        <EmptyState title="Biletlar hali tuzilmagan" description="Administrator savollar bankini to'ldirgach, biletlar paydo bo'ladi." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {info.tickets.map((t) => {
            const b = best.get(t.ticketNo);
            return (
              <Card key={t.ticketNo} className="flex flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <div className="text-lg font-bold">Bilet №{t.ticketNo}</div>
                  {b ? <Badge tone={b.passed ? "success" : "danger"}>{b.correct}/{b.total}</Badge> : <Badge>{t.count} savol</Badge>}
                </div>
                <div className="flex gap-2">
                  <Button asChild size="sm" variant="outline" className="flex-1"><Link href={`/theory/tickets/${t.ticketNo}`}>Mashq</Link></Button>
                  <StartExamButton mode="TICKET" pool="EDUCATIONAL" ticketNo={t.ticketNo} size="sm" className="flex-1">Imtihon</StartExamButton>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
