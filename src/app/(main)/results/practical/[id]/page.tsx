import type { Metadata } from "next";
import { getVehicleSpec } from "@/features/simulator/vehicles";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Download, RotateCcw, ShieldCheck, Wrench, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { isObjectId } from "@/lib/ids";
import { getPracticalResultView } from "@/lib/practical/service";
import { cn, formatDate, formatMs, shortId } from "@/lib/utils";
import { EXERCISE_TITLES, type ExerciseCode } from "@/features/simulator/track/types";
import { ReplayViewer } from "@/features/practical/replay-viewer";
import { HEALTH_CAUSES, HEALTH_PARTS, type HealthCause, type HealthPart } from "@/features/simulator/car-health";

const healthCls = (v: number) => (v >= 85 ? "text-success" : v >= 60 ? "text-warning" : "text-danger");

export const metadata: Metadata = { title: "Amaliy natija" };

const MODE = { TRAINING: "Erkin mashg'ulot", EXERCISE: "Alohida mashq", EXAM: "Amaliy imtihon", FULL: "To'liq imtihon — amaliy qism" } as const;
const STATUS: Record<string, { label: string; cls: string }> = {
  PASSED: { label: "Xatosiz", cls: "text-success" },
  FAILED: { label: "Xato bilan", cls: "text-warning" },
  SKIPPED: { label: "Bajarilmadi", cls: "text-muted" },
  PENDING: { label: "Boshlanmadi", cls: "text-muted" },
  ACTIVE: { label: "Yakunlanmadi", cls: "text-danger" },
};

export default async function PracticalResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isObjectId(id)) notFound();
  const user = await getCurrentUser();
  if (!user) notFound();
  const v = await getPracticalResultView(id, user);
  if (!v) notFound();
  const examMode = v.mode === "EXAM" || v.mode === "FULL";
  const title = MODE[v.mode] + (v.exerciseCode && v.exerciseCode in EXERCISE_TITLES ? `: ${EXERCISE_TITLES[v.exerciseCode as ExerciseCode]}` : "");
  const retry = v.mode === "EXERCISE" ? `/simulator?mode=EXERCISE&exercise=${v.exerciseCode}` : v.mode === "FULL" ? "/full-exam" : v.mode === "EXAM" ? "/practical/exam" : "/simulator?mode=TRAINING";
  return (
    <div>
      <PageHeader
        eyebrow={`Amaliy natija · № ${shortId(v.id)}`}
        title={title}
        description={`${formatDate(v.startedAt)} · ${v.track.name} (v${v.track.version}) · ${getVehicleSpec(v.vehicle).name}, ${v.transmission === "AT" ? "avtomat" : "mexanik"} uzatma${v.autopilotUsed ? " · avtopilot ishlatilgan" : ""}`}
        actions={
          <>
            {v.resultId && (
              <Button asChild variant="outline">
                <a href={`/api/results/${v.resultId}/pdf`}>
                  <Download /> PDF
                </a>
              </Button>
            )}
            <Button asChild>
              <Link href={retry}>
                <RotateCcw /> Yana urinish
              </Link>
            </Button>
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="text-xs text-muted">Natija</div>
          <div className="mt-2">
            {v.status === "ABORTED" ? (
              <Badge tone="danger" className="px-3 py-1 text-sm">
                <XCircle className="size-4" /> To&apos;xtatilgan
              </Badge>
            ) : v.passed === null ? (
              <Badge tone="primary" className="px-3 py-1 text-sm">Mashg&apos;ulot</Badge>
            ) : v.passed ? (
              <Badge tone="success" className="px-3 py-1 text-sm">
                <CheckCircle2 className="size-4" /> {examMode ? "O'tdi" : "Xatosiz"}
              </Badge>
            ) : (
              <Badge tone="danger" className="px-3 py-1 text-sm">
                <XCircle className="size-4" /> {examMode ? "O'tmadi" : v.exercises.some((e) => e.status === "SKIPPED") ? "Yakunlanmagan" : "Xatolar bor"}
              </Badge>
            )}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-muted">Jarima ballari</div>
          <div className={cn("mt-1 text-2xl font-bold", v.penaltyTotal === 0 ? "text-success" : examMode && v.penaltyTotal >= v.failThreshold ? "text-danger" : "text-warning")}>
            {v.penaltyTotal}
            {examMode && <span className="text-sm font-medium text-muted"> / {v.failThreshold}</span>}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-muted">Vaqt</div>
          <div className="mt-1 text-2xl font-bold">{v.durationMs !== null ? formatMs(v.durationMs) : "—"}</div>
        </Card>
        <Card className="p-5">
          <div className="text-xs text-muted">Mashqlar</div>
          <div className="mt-1 text-2xl font-bold">
            {v.exercises.filter((e) => e.status === "PASSED").length}/{v.exercises.length}
            <span className="text-sm font-medium text-muted"> xatosiz</span>
          </div>
        </Card>
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-3 font-semibold">Harakatni qayta ko&apos;rish</h2>
          <ReplayViewer config={v.track.config} frames={v.replay} events={v.events.map((e) => ({ tMs: e.tMs, x: e.x, z: e.z, title: e.title + (e.message ? ` — ${e.message}` : ""), points: e.points }))} />
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="font-semibold">Mashqlar bo&apos;yicha tahlil</h2>
            <ul className="mt-3 divide-y divide-border text-sm">
              {v.exercises.map((e) => {
                const st = STATUS[e.status] ?? STATUS.PENDING;
                const errs = v.events.filter((ev) => ev.exerciseCode === e.code);
                return (
                  <li key={e.code} className="py-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">
                        {e.order}. {EXERCISE_TITLES[e.code as ExerciseCode] ?? e.code}
                      </span>
                      <span className={cn("shrink-0 text-xs font-semibold", st.cls)}>
                        {st.label}
                        {e.penalty ? ` · ${e.penalty} b` : ""}
                      </span>
                    </div>
                    {e.startedAtMs !== null && e.finishedAtMs !== null && <div className="text-xs text-muted">Davomiyligi: {formatMs(e.finishedAtMs - e.startedAtMs)}</div>}
                    {errs.length > 0 && (
                      <ul className="mt-1 space-y-0.5 text-xs text-muted">
                        {errs.map((ev, i) => (
                          <li key={i}>
                            • {ev.title}
                            {ev.message ? ` — ${ev.message}` : ""} (+{ev.points})
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
          {v.health && (
            <Card className="p-5 text-sm" data-testid="result-car-health">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Wrench className="size-4 text-primary" /> Mashina holati
                </h2>
                <span className={cn("text-xl font-extrabold tabular-nums", healthCls(v.health.total))}>{Math.round(v.health.total)}%</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
                {(Object.keys(HEALTH_PARTS) as HealthPart[]).map((k) => (
                  <div key={k} className="flex items-center justify-between gap-2">
                    <span className="text-muted">{HEALTH_PARTS[k].title}</span>
                    <span className={cn("font-semibold tabular-nums", healthCls(v.health!.parts[k]))}>{Math.round(v.health!.parts[k])}%</span>
                  </div>
                ))}
              </div>
              {v.health.causes.length > 0 ? (
                <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                  {v.health.causes.map((c) => {
                    const info = HEALTH_CAUSES[c.code as HealthCause];
                    return (
                      <li key={c.code}>
                        <span className="font-medium">{info?.title ?? c.code}</span> <span className="text-danger">−{c.lost}%</span>
                        {info && <div className="text-muted">{info.advice}</div>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-success">Avtomobilga zarar yetkazilmadi — mufta, dvigatel va tormozlardan to&apos;g&apos;ri foydalanildi.</p>
              )}
              <p className="mt-3 text-xs text-muted">O&apos;quv ko&apos;rsatkichi: jarima ballariga va imtihon natijasiga ta&apos;sir qilmaydi.</p>
            </Card>
          )}
          <Card className="p-5 text-sm">
            <h2 className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Server tekshiruvi
            </h2>
            <p className="mt-2 text-muted">
              Natija harakat yozuvi asosida serverda qayta tekshirildi: vaqt, trayektoriya yaxlitligi, mashqlar bajarilishi; ballar ma&apos;lumotlar bazasidagi qoidalardan hisoblandi.
              {v.verification.serverDetected > 0 && ` Server ${v.verification.serverDetected} ta qo'shimcha xatoni aniqladi.`}
            </p>
            {v.verification.issues.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-warning">
                {v.verification.issues.map((i, k) => (
                  <li key={k}>• {i}</li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
      <Notice tone="warning" className="mt-5" title="Rasmiy natija emas">
        {v.penaltySourceNote}. Bu natija mustaqil o&apos;quv simulyatorida olingan va haydovchilik guvohnomasi berish uchun asos bo&apos;lmaydi.
      </Notice>
    </div>
  );
}
