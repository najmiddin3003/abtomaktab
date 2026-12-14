import type { Metadata } from "next";
import Link from "next/link";
import { Box, Camera, CarFront, Cog, Gauge, Keyboard, ListChecks, Monitor, PlayCircle, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Kbd, Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { CAMERA_LABELS } from "@/features/simulator/constants";
import { CAR_MODEL_CREDIT } from "@/features/simulator/credits";
import { CONTROLS_HELP } from "@/features/simulator/input";
import { RecentPracticalList } from "@/features/practical/recent-sessions";

export const metadata: Metadata = { title: "3D amaliy mashg'ulot" };

export default async function PracticalPage() {
  const user = await getCurrentUser();
  const recent = user
    ? await prisma.practicalSession.findMany({ where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 6, select: { id: true, mode: true, status: true, exerciseCode: true, startedAt: true, durationMs: true, penaltyTotal: true, passed: true } })
    : [];
  return (
    <div>
      <PageHeader eyebrow="3D amaliyot" title="Avtodromda virtual mashg'ulot" description="Haqiqiy o'lchamdagi avtodrom, salon ichidan ko'rinish, real vaqtdagi oynalar va fizika. Mustaqil o'quv simulyatori — rasmiy imtihon o'rnini bosmaydi." />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/simulator?mode=TRAINING", icon: CarFront, title: "Erkin mashg'ulot", text: "Butun marshrut bo'ylab cheklovsiz harakatlaning. Xatolar tushuntiriladi.", cta: "Boshlash" },
          { href: "/practical/exercises", icon: ListChecks, title: "Alohida mashqlar", text: "12 ta mashqdan birini tanlab, alohida takrorlang.", cta: "Mashqni tanlash" },
          { href: "/practical/exam", icon: Gauge, title: "Amaliy imtihon", text: "Barcha mashqlar ketma-ket, vaqt va jarima ballari bilan.", cta: "Imtihon haqida" },
          { href: "/practical/gearbox", icon: Cog, title: "Uzatmalar trenajori", text: "Mexanika dastagi (H-sxema), mufta va pedallar: 1→5 va 5→1 almashtirishni yordam bilan mashq qilish.", cta: "Mashq qilish" },
        ].map((c) => (
          <Card key={c.href} className="flex flex-col p-6">
            <c.icon className="size-6 text-primary" />
            <h2 className="mt-3 font-semibold">{c.title}</h2>
            <p className="mt-1 flex-1 text-sm text-muted">{c.text}</p>
            <Button asChild className="mt-5 w-full" variant={c.href.startsWith("/simulator") ? "primary" : "secondary"}>
              <Link href={c.href}>
                <PlayCircle /> {c.cta}
              </Link>
            </Button>
          </Card>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <Keyboard className="size-5 text-primary" /> Boshqaruv
          </h2>
          <div className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            {CONTROLS_HELP.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-3">
                <span className="text-muted">{v}</span>
                <Kbd>{k}</Kbd>
              </div>
            ))}
          </div>
          <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold">
            <Camera className="size-4 text-primary" /> Kamera rejimlari
          </h3>
          <p className="mt-2 text-sm text-muted">{Object.values(CAMERA_LABELS).join(" · ")}</p>
        </Card>
        <div className="space-y-5">
          <Card className="p-6">
            <h2 className="font-semibold">Oxirgi urinishlar</h2>
            <div className="mt-2">
              <RecentPracticalList items={recent} empty="Birinchi mashg'ulotni boshlang — natijalar shu yerda ko'rinadi." />
            </div>
          </Card>
          <Card className="p-6 text-sm">
            <h2 className="font-semibold">Tizim talablari</h2>
            <ul className="mt-3 space-y-2 text-muted">
              <li className="flex gap-2">
                <Monitor className="mt-0.5 size-4 shrink-0" /> WebGL qo&apos;llab-quvvatlaydigan zamonaviy brauzer (Chrome, Edge, Firefox, Safari). Zaif qurilmalarda sozlamalardan «Past» sifatni tanlang.
              </li>
              <li className="flex gap-2">
                <Smartphone className="mt-0.5 size-4 shrink-0" /> Planshet va telefonda ekrandagi rul va pedallar paydo bo&apos;ladi (gorizontal holat tavsiya etiladi).
              </li>
            </ul>
          </Card>
          <Card className="p-6 text-sm" id="model-credits">
            <h2 className="flex items-center gap-2 font-semibold">
              <Box className="size-5 text-primary" /> Avtomobil 3D modeli
            </h2>
            <p className="mt-3 text-muted">
              «
              <a href={CAR_MODEL_CREDIT.url} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-2">
                {CAR_MODEL_CREDIT.title}
              </a>
              » — muallifi{" "}
              <a href={CAR_MODEL_CREDIT.authorUrl} target="_blank" rel="noopener noreferrer" className="text-fg underline underline-offset-2">
                {CAR_MODEL_CREDIT.author}
              </a>
              , litsenziya:{" "}
              <a href={CAR_MODEL_CREDIT.licenseUrl} target="_blank" rel="noopener noreferrer license" className="text-fg underline underline-offset-2">
                {CAR_MODEL_CREDIT.license}
              </a>
              .
            </p>
            <p className="mt-2 text-muted">{CAR_MODEL_CREDIT.changes} Logotip va brend belgilari yo&apos;q.</p>
          </Card>
        </div>
      </div>
      <Notice tone="warning" className="mt-5" title="Muhim">
        Simulyatordagi jarima ballari mustaqil o&apos;quv shkalasi bo&apos;lib, rasmiy imtihon mezoni emas. Avtodrom sxemasi umumlashtirilgan o&apos;quv modeli — biror imtihon markazining aniq nusxasi emas.
      </Notice>
    </div>
  );
}
