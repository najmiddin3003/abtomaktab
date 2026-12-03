import type { Metadata } from "next";
import Link from "next/link";
import { CarFront, CheckCircle2, ClipboardCheck, Clock, Download, Lock, PlayCircle, Trophy, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getPoolInfo, refreshFullExamExpiry } from "@/lib/theory/service";
import { getPracticalSettings } from "@/lib/settings";
import { StartFullExam } from "@/features/full-exam/start-full-exam";
import { formatDate, shortId } from "@/lib/utils";

export const metadata: Metadata = { title: "To'liq imtihon" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; tone: "primary" | "success" | "danger" | "warning" | "neutral" }> = {
  THEORY: { label: "Nazariy qism", tone: "primary" },
  PRACTICAL: { label: "Amaliy qism ochiq", tone: "warning" },
  PASSED: { label: "O'tdi", tone: "success" },
  FAILED: { label: "O'tmadi", tone: "danger" },
  EXPIRED: { label: "Muddati o'tgan", tone: "neutral" },
};

export default async function FullExamPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const sp = await searchParams;
  const [info, practical, user] = await Promise.all([getPoolInfo(), getPracticalSettings(), getCurrentUser()]);
  const t = info.settings;

  let active = user ? await prisma.fullExam.findFirst({ where: { userId: user.id, status: { in: ["THEORY", "PRACTICAL"] } }, orderBy: { startedAt: "desc" } }) : null;
  if (active && !(await refreshFullExamExpiry(active.id))) active = null;
  const theorySession = active?.theorySessionId ? await prisma.examSession.findUnique({ where: { id: active.theorySessionId }, select: { id: true, status: true } }) : null;
  const history = user
    ? await prisma.fullExam.findMany({
        where: { userId: user.id },
        orderBy: { startedAt: "desc" },
        take: 10,
        include: { results: { select: { id: true, kind: true, passed: true, scorePercent: true, penaltyPoints: true, correct: true, total: true } } },
      })
    : [];
  const highlighted = sp.id && /^[a-f0-9]{24}$/i.test(sp.id) ? sp.id : null;
  const deadline = active?.status === "PRACTICAL" && active.theoryPassedAt ? new Date(active.theoryPassedAt.getTime() + practical.fullExamWindowHours * 3600_000) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Imtihon"
        title="To'liq imtihon"
        description="Nazariy va amaliy qism ketma-ket topshiriladi. Amaliy qism faqat nazariy qismdan o'tilgandan keyin ochiladi."
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <ol className="mb-6 grid gap-3 sm:grid-cols-2">
            <Step
              n={1}
              icon={<ClipboardCheck className="h-5 w-5" />}
              title="Nazariy qism"
              text={`${t.questionCount} ta savol, ${t.durationMinutes} daqiqa, ko'pi bilan ${t.maxMistakes} ta xato. Faqat tasdiqlangan savollar.`}
              state={!active ? "idle" : active.status === "THEORY" ? "current" : "done"}
            />
            <Step
              n={2}
              icon={<CarFront className="h-5 w-5" />}
              title="Amaliy qism (3D avtodrom)"
              text={`Barcha mashqlar ketma-ket, ${practical.durationMinutes} daqiqa. Jarima ballari ${practical.failThreshold} dan kam bo'lishi kerak.`}
              state={active?.status === "PRACTICAL" ? "current" : "locked"}
            />
          </ol>

          {!active && (
            <div className="space-y-4">
              {!info.verifiedAvailable && (
                <Notice tone="warning" title="Tasdiqlangan savollar yetarli emas">
                  To&apos;liq imtihonning nazariy qismi faqat administrator tasdiqlagan savollardan tuziladi. Hozir tasdiqlangan: {info.approved} ta (kerak: {t.questionCount}).
                  Shu vaqtgacha <Link className="font-semibold underline" href="/theory/exam">o&apos;quv sinovi</Link> va <Link className="font-semibold underline" href="/practical/exam">alohida amaliy imtihon</Link>dan foydalanishingiz mumkin.
                </Notice>
              )}
              <StartFullExam disabled={!info.verifiedAvailable} />
            </div>
          )}

          {active?.status === "THEORY" && (
            <div className="space-y-3">
              <p className="text-sm text-muted">Boshlangan: {formatDate(active.startedAt)} · № {shortId(active.id)}</p>
              {theorySession && theorySession.status === "IN_PROGRESS" ? (
                <Button asChild size="lg"><Link href={`/exam/${theorySession.id}`}><PlayCircle className="h-4 w-4" /> Nazariy qismni davom ettirish</Link></Button>
              ) : (
                <StartFullExam disabled={!info.verifiedAvailable} label="Nazariy qismni boshlash" />
              )}
            </div>
          )}

          {active?.status === "PRACTICAL" && (
            <div className="space-y-3">
              <Notice tone="success" title="Nazariy qismdan o'tdingiz">
                Amaliy qismni {deadline ? <b>{formatDate(deadline)}</b> : "belgilangan muddat"} gacha topshiring. Muddat o&apos;tsa, to&apos;liq imtihon yaroqsiz bo&apos;ladi.
              </Notice>
              <Button asChild size="lg"><Link href={`/simulator?mode=FULL&fullExam=${active.id}`}><CarFront className="h-4 w-4" /> Amaliy qismni boshlash</Link></Button>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-3 flex items-center gap-2 font-semibold"><Trophy className="h-5 w-5 text-primary" /> Qoidalar</div>
          <ul className="space-y-2 text-sm text-muted">
            <li>• Nazariy qismdan o&apos;tilmasa, to&apos;liq imtihon shu yerda yakunlanadi.</li>
            <li>• Amaliy qism nazariy qismdan keyin {practical.fullExamWindowHours} soat ichida topshirilishi kerak.</li>
            <li>• Amaliy qism bir marta topshiriladi; tark etilgan urinish o&apos;tilmagan hisoblanadi.</li>
            <li>• Natijalar serverda qayta tekshiriladi va PDF ko&apos;rinishida yuklab olinadi.</li>
            <li>• Bu mustaqil o&apos;quv simulyatori — natija rasmiy imtihon natijasi emas.</li>
          </ul>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Avvalgi urinishlar</h2>
      {history.length === 0 ? (
        <p className="text-sm text-muted">Hali to&apos;liq imtihon topshirilmagan.</p>
      ) : (
        <div className="space-y-2">
          {history.map((fe) => {
            const st = STATUS[fe.status];
            const theory = fe.results.find((r) => r.kind === "THEORY");
            const prac = fe.results.find((r) => r.kind === "PRACTICAL");
            const final = fe.results.find((r) => r.kind === "FULL");
            return (
              <Card key={fe.id} className={`flex flex-wrap items-center justify-between gap-3 p-4 ${highlighted === fe.id ? "ring-2 ring-primary" : ""}`}>
                <div className="min-w-0">
                  <div className="font-medium">№ {shortId(fe.id)} · {formatDate(fe.startedAt)}</div>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <ClipboardCheck className="h-3.5 w-3.5" /> Nazariy: {theory ? <Link className="underline" href={`/results/theory/${theory.id}`}>{theory.correct}/{theory.total}</Link> : "—"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {fe.status === "THEORY" || (fe.status !== "PRACTICAL" && !prac) ? <Lock className="h-3.5 w-3.5" /> : <CarFront className="h-3.5 w-3.5" />} Amaliy:{" "}
                      {prac && fe.practicalSessionId ? <Link className="underline" href={`/results/practical/${fe.practicalSessionId}`}>{prac.penaltyPoints ?? 0} ball</Link> : "—"}
                    </span>
                    {fe.status === "PRACTICAL" && fe.theoryPassedAt && (
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> muddat: {formatDate(new Date(fe.theoryPassedAt.getTime() + practical.fullExamWindowHours * 3600_000))}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={st.tone}>
                    {fe.status === "PASSED" ? <CheckCircle2 className="h-3.5 w-3.5" /> : fe.status === "FAILED" ? <XCircle className="h-3.5 w-3.5" /> : null}
                    {st.label}
                  </Badge>
                  {final && (
                    <Button asChild size="icon-sm" variant="ghost" aria-label="PDF yuklab olish">
                      <a href={`/api/results/${final.id}/pdf`}><Download className="h-4 w-4" /></a>
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Step({ n, icon, title, text, state }: { n: number; icon: React.ReactNode; title: string; text: string; state: "idle" | "current" | "done" | "locked" }) {
  return (
    <li className={`rounded-xl border p-4 ${state === "current" ? "border-primary bg-primary-soft" : "border-border bg-surface-2"}`}>
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-2 text-primary">{icon}<span className="text-xs font-semibold text-muted">{n}-bosqich</span></span>
        {state === "done" && <CheckCircle2 className="h-4 w-4 text-success" />}
        {state === "locked" && <Lock className="h-4 w-4 text-muted" />}
      </div>
      <div className="font-semibold">{title}</div>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </li>
  );
}
