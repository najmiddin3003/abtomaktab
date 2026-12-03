import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserOverview } from "@/lib/stats/service";
import { CategoryBars, DailyActivity, ScoreTimeline } from "@/features/stats/charts";
import { NoActivity } from "@/features/stats/no-activity";

export const metadata: Metadata = { title: "Statistika" };

export default async function StatsPage() {
  const user = await getCurrentUser();
  if (!user) return <NoActivity title="Statistika" />;
  const o = await getUserOverview(user.id);
  return (
    <div>
      <PageHeader eyebrow="Natijalar" title="Statistika" description="Barcha ko'rsatkichlar sizning haqiqiy javoblaringiz va urinishlaringiz asosida hisoblanadi." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="O'rtacha nazariy natija" value={`${o.theory.avgScore}%`} hint={`Eng yaxshi: ${o.theory.bestScore}%`} />
        <StatCard label="Jami javoblar" value={o.answers.total} hint={`Aniqlik: ${o.answers.accuracy}%`} tone="success" />
        <StatCard label="Amaliy imtihondan o'tish" value={`${o.practical.passed}/${o.practical.exams}`} hint={`Mashqlar: ${o.practical.exercisesPassed}/${o.practical.exercisesTotal} xatosiz`} tone="warning" />
        <StatCard label="Xatolar ro'yxati" value={o.mistakes} hint="2 marta ketma-ket to'g'ri javobdan keyin chiqariladi" tone="danger" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-1 font-semibold">Natijalar dinamikasi</h2>
          <p className="mb-3 text-xs text-muted">So&apos;nggi 30 ta urinish (yashil — o&apos;tilgan, qizil — o&apos;tilmagan). Uzuq chiziq — 90%.</p>
          <ScoreTimeline data={o.timeline} height={260} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-1 font-semibold">Faollik (14 kun)</h2>
          <p className="mb-3 text-xs text-muted">Kunlik to&apos;g&apos;ri va noto&apos;g&apos;ri javoblar soni.</p>
          <DailyActivity data={o.daily} />
        </Card>
      </div>
      <Card className="mt-5 p-5">
        <h2 className="mb-1 font-semibold">Mavzular bo&apos;yicha aniqlik</h2>
        <p className="mb-3 text-xs text-muted">Faqat javob berilgan mavzular ko&apos;rsatiladi.</p>
        <CategoryBars data={o.byCategory} />
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="py-2 font-medium">Mavzu</th>
                <th className="py-2 text-right font-medium">Ko&apos;rilgan savollar</th>
                <th className="py-2 text-right font-medium">Javoblar</th>
                <th className="py-2 text-right font-medium">Aniqlik</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {o.byCategory.map((c) => (
                <tr key={c.slug}>
                  <td className="py-2">{c.name}</td>
                  <td className="py-2 text-right tabular-nums">
                    {c.seen}/{c.questions}
                  </td>
                  <td className="py-2 text-right tabular-nums">{c.attempts}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{c.attempts ? `${c.accuracy}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
