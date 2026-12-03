import type { Metadata } from "next";
import Link from "next/link";
import { PlayCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getPracticalConfig } from "@/lib/practical/service";
import { buildTrack, exerciseList } from "@/features/simulator/track/builder";
import { EXERCISE_HINTS, EXERCISE_TITLES } from "@/features/simulator/track/types";

export const metadata: Metadata = { title: "Amaliy mashqlar" };

export default async function ExercisesPage() {
  const [cfg, user] = await Promise.all([getPracticalConfig(), getCurrentUser()]);
  const list = exerciseList(buildTrack(cfg.track.config));
  // Foydalanuvchining har bir mashq bo'yicha urinishlari (alohida mashq va imtihonlardagi)
  const rows = user
    ? await prisma.practicalExercise.findMany({ where: { session: { userId: user.id, status: "FINISHED" } }, select: { code: true, status: true, penalty: true }, take: 2000, orderBy: { id: "desc" } })
    : [];
  const stats = new Map<string, { attempts: number; passed: number }>();
  for (const r of rows) {
    const s = stats.get(r.code) ?? { attempts: 0, passed: 0 };
    if (r.status !== "SKIPPED") s.attempts++;
    if (r.status === "PASSED") s.passed++;
    stats.set(r.code, s);
  }
  return (
    <div>
      <PageHeader eyebrow="3D amaliyot" title="Alohida mashqlar" description={`${cfg.track.name} — ${list.length} ta mashq. Har birini alohida takrorlab, xatolar tahlilini oling.`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((e, i) => {
          const st = stats.get(e.code);
          return (
            <Card key={e.code} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-8 place-items-center rounded-lg bg-primary-soft text-sm font-bold text-primary">{i + 1}</span>
                {st && st.attempts > 0 ? (
                  <Badge tone={st.passed > 0 ? "success" : "warning"}>
                    {st.passed}/{st.attempts} xatosiz
                  </Badge>
                ) : (
                  <Badge>Bajarilmagan</Badge>
                )}
              </div>
              <h2 className="mt-3 font-semibold">{EXERCISE_TITLES[e.code]}</h2>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{EXERCISE_HINTS[e.code]}</p>
              <Button asChild className="mt-4" variant="secondary">
                <Link href={`/simulator?mode=EXERCISE&exercise=${e.code}`}>
                  <PlayCircle /> Mashq qilish
                </Link>
              </Button>
            </Card>
          );
        })}
      </div>
      <Notice tone="primary" className="mt-5" title="Mashq rejimida">
        Tayyorgarlik bosqichi (kamar, dvigatel) o&apos;tkazib yuboriladi: avtomobil mashq boshlanishidan biroz oldinda, dvigatel ishlab turgan holda turadi.
      </Notice>
    </div>
  );
}
