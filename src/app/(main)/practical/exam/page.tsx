import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Gauge, PlayCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getPracticalConfig } from "@/lib/practical/service";
import { buildTrack, exerciseList } from "@/features/simulator/track/builder";
import { EXERCISE_TITLES } from "@/features/simulator/track/types";
import { RecentPracticalList } from "@/features/practical/recent-sessions";

export const metadata: Metadata = { title: "Amaliy imtihon" };

const SEV = { MINOR: "Yengil", MEDIUM: "O'rta", GROSS: "Qo'pol" } as const;

export default async function PracticalExamPage() {
  const [cfg, user] = await Promise.all([getPracticalConfig(), getCurrentUser()]);
  const list = exerciseList(buildTrack(cfg.track.config));
  const recent = user
    ? await prisma.practicalSession.findMany({ where: { userId: user.id, mode: { in: ["EXAM", "FULL"] } }, orderBy: { startedAt: "desc" }, take: 8, select: { id: true, mode: true, status: true, exerciseCode: true, startedAt: true, durationMs: true, penaltyTotal: true, passed: true } })
    : [];
  const s = cfg.settings;
  return (
    <div>
      <PageHeader eyebrow="3D amaliyot" title="Amaliy imtihon (virtual avtodrom)" description="Barcha mashqlar belgilangan tartibda bajariladi. Natija serverda harakat yozuvi asosida qayta tekshiriladi." />
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: Clock, label: "Vaqt", value: `${s.durationMinutes} daq` },
              { icon: ShieldAlert, label: "O'tmaslik chegarasi", value: `${s.failThreshold} ball` },
              { icon: Gauge, label: "Tezlik chegarasi", value: `${s.speedLimitKmh} km/soat` },
            ].map((x) => (
              <div key={x.label} className="rounded-xl border border-border bg-surface-2 p-4">
                <x.icon className="mb-2 size-5 text-primary" />
                <div className="text-xl font-bold">{x.value}</div>
                <div className="text-xs text-muted">{x.label}</div>
              </div>
            ))}
          </div>
          <h2 className="mt-6 text-sm font-semibold">Mashqlar tartibi</h2>
          <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {list.map((e, i) => (
              <li key={e.code} className="flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                <span className="grid size-6 place-items-center rounded-md bg-surface-3 text-xs font-semibold">{i + 1}</span>
                {EXERCISE_TITLES[e.code]}
              </li>
            ))}
          </ol>
          <ul className="mt-5 space-y-1.5 text-sm text-muted">
            <li>• Jarima ballari yig&apos;indisi {s.failThreshold} ga yetsa yoki mashq bajarilmasa — imtihondan o&apos;tilmaydi.</li>
            <li>• {s.grossErrorEndsExam ? "Qo'pol xato imtihonni darhol yakunlaydi." : "Qo'pol xatolar ko'p ball bilan baholanadi."}</li>
            <li>• Ruxsat etilgan kameralar administrator tomonidan belgilanadi; maslahatlar ko&apos;rsatilmaydi.</li>
          </ul>
          <Button asChild size="lg" className="mt-6">
            <Link href="/simulator?mode=EXAM">
              <PlayCircle /> Amaliy imtihonni boshlash
            </Link>
          </Button>
        </Card>
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="font-semibold">Jarima ballari</h2>
            <p className="mt-1 text-xs text-muted">{cfg.penaltySourceNote}</p>
            <ul className="mt-3 max-h-80 divide-y divide-border overflow-y-auto text-sm">
              {cfg.penalties.map((p) => (
                <li key={p.code} className="flex items-center justify-between gap-3 py-2">
                  <span>{p.titleUz}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    <Badge tone={p.severity === "GROSS" ? "danger" : p.severity === "MEDIUM" ? "warning" : "neutral"}>{SEV[p.severity]}</Badge>
                    <span className="w-6 text-right font-mono font-semibold">{p.points}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-6">
            <h2 className="font-semibold">Imtihon urinishlari</h2>
            <div className="mt-2">
              <RecentPracticalList items={recent} empty="Siz hali amaliy imtihon topshirmagansiz." />
            </div>
          </Card>
        </div>
      </div>
      <Notice tone="warning" className="mt-5" title="Rasmiy emas">
        Bu mustaqil o&apos;quv simulyatori. Natija haydovchilik guvohnomasi berish uchun asos bo&apos;lmaydi; rasmiy imtihon tartibi va mezonlarini lex.uz saytidagi amaldagi hujjatlardan tekshiring.
      </Notice>
    </div>
  );
}
