import type { Metadata } from "next";
import Link from "next/link";
import { BookMarked, CarFront, CheckCircle2, ClipboardCheck, PlayCircle, RotateCcw, Target, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice, PageHeader, Progress, StatCard } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { NoActivity } from "@/features/stats/no-activity";
import { prisma } from "@/lib/db";
import { getUserOverview } from "@/lib/stats/service";
import { ScoreTimeline } from "@/features/stats/charts";

export const metadata: Metadata = { title: "Kabinet" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return <NoActivity title="Shaxsiy kabinet" />;
  const [o, active] = await Promise.all([
    getUserOverview(user.id),
    prisma.examSession.findFirst({ where: { userId: user.id, status: "IN_PROGRESS", expiresAt: { gt: new Date() } }, orderBy: { startedAt: "desc" }, select: { id: true } }),
  ]);
  const weak = o.byCategory.filter((c) => c.attempts >= 3).sort((a, b) => a.accuracy - b.accuracy).slice(0, 4);
  const coverage = o.byCategory.reduce((s, c) => s + c.seen, 0);
  const pool = o.byCategory.reduce((s, c) => s + c.questions, 0);
  return (
    <div>
      <PageHeader eyebrow="Kabinet" title={user.displayName ? `Salom, ${user.displayName}` : "Shaxsiy kabinet"} description={user.role === "GUEST" ? "Mehmon rejimi: natijalar shu qurilmadagi profilda saqlanadi. Ro'yxatdan o'tsangiz, ular hisobingizga ko'chiriladi." : "Tayyorgarlik holatingiz va keyingi qadamlar."} />
      {active && (
        <Notice tone="primary" className="mb-5" title="Yakunlanmagan nazariy imtihon">
          <Button asChild size="sm" className="mt-2">
            <Link href={`/exam/${active.id}`}>
              <PlayCircle /> Davom ettirish
            </Link>
          </Button>
        </Notice>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Nazariy imtihonlar" value={`${o.theory.passed}/${o.theory.exams}`} hint="o'tilgan / jami" icon={<ClipboardCheck />} />
        <StatCard label="Javoblar aniqligi" value={`${o.answers.accuracy}%`} hint={`${o.answers.correct} / ${o.answers.total} to'g'ri`} icon={<Target />} tone="success" />
        <StatCard label="Amaliy imtihonlar" value={`${o.practical.passed}/${o.practical.exams}`} hint={`${o.practical.sessions} ta 3D mashg'ulot`} icon={<CarFront />} tone="warning" />
        <StatCard label="Xatolar ro'yxatida" value={o.mistakes} hint={`${o.saved} ta saqlangan savol`} icon={<RotateCcw />} tone="danger" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">So&apos;nggi natijalar</h2>
            <Link href="/stats" className="text-xs font-semibold text-primary">Batafsil statistika</Link>
          </div>
          <ScoreTimeline data={o.timeline} />
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-semibold">Keyingi qadam</h2>
            <div className="mt-3 grid gap-2">
              {o.mistakes > 0 && (
                <Button asChild variant="secondary" className="justify-start">
                  <Link href="/theory/mistakes">
                    <RotateCcw /> Xatolar ustida ishlash ({o.mistakes})
                  </Link>
                </Button>
              )}
              <Button asChild variant="secondary" className="justify-start">
                <Link href="/theory/exam">
                  <ClipboardCheck /> Nazariy imtihon topshirish
                </Link>
              </Button>
              <Button asChild variant="secondary" className="justify-start">
                <Link href="/practical/exercises">
                  <CarFront /> Avtodrom mashqlari
                </Link>
              </Button>
              <Button asChild variant="secondary" className="justify-start">
                <Link href="/full-exam">
                  <Trophy /> To&apos;liq imtihon
                  {o.fullExam?.status === "PRACTICAL" ? " — amaliy qism ochiq" : ""}
                </Link>
              </Button>
              <Button asChild variant="ghost" className="justify-start">
                <Link href="/theory/saved">
                  <BookMarked /> Saqlangan savollar
                </Link>
              </Button>
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Savollar bankini qamrab olish</h2>
            <p className="mt-1 text-xs text-muted">
              {coverage} / {pool} ta savolga kamida bir marta javob berilgan
            </p>
            <Progress value={pool ? (coverage / pool) * 100 : 0} className="mt-3" />
            {weak.length > 0 && (
              <>
                <h3 className="mt-5 text-sm font-semibold">E&apos;tibor talab qiladigan mavzular</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {weak.map((w) => (
                    <li key={w.slug} className="flex items-center justify-between gap-3">
                      <Link href={`/theory/topics/${w.slug}`} className="truncate hover:text-primary">
                        {w.name}
                      </Link>
                      <span className={w.accuracy < 70 ? "font-semibold text-danger" : "font-semibold text-warning"}>{w.accuracy}%</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {o.practical.exercisesTotal > 0 && (
              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <CheckCircle2 className="size-3.5 text-success" /> Avtodrom mashqlari: {o.practical.exercisesPassed}/{o.practical.exercisesTotal} xatosiz bajarilgan
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
