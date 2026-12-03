import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, FileQuestion, ListChecks, PlayCircle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getPoolInfo } from "@/lib/theory/service";
import { StartExamButton } from "@/features/theory/start-exam-button";
import { formatDate, shortId } from "@/lib/utils";

export const metadata: Metadata = { title: "Nazariy imtihon" };

export default async function TheoryExamPage() {
  const [info, user] = await Promise.all([getPoolInfo(), getCurrentUser()]);
  const active = user
    ? await prisma.examSession.findFirst({ where: { userId: user.id, status: "IN_PROGRESS", expiresAt: { gt: new Date() } }, orderBy: { startedAt: "desc" } })
    : null;
  const s = info.settings;
  return (
    <div>
      <PageHeader
        eyebrow="Nazariy imtihon"
        title="B toifa nazariy imtihon formati"
        description={`${s.questionCount} ta savol, ${s.durationMinutes} daqiqa. O'tish uchun kamida ${s.questionCount - s.maxMistakes} ta to'g'ri javob kerak (ko'pi bilan ${s.maxMistakes} ta xato).`}
      />
      {active && (
        <Notice tone="primary" title="Yakunlanmagan imtihon mavjud" className="mb-5">
          <div className="flex flex-wrap items-center gap-3">
            <span>№ {shortId(active.id)} · boshlangan: {formatDate(active.startedAt)}</span>
            <Button asChild size="sm"><Link href={`/exam/${active.id}`}><PlayCircle className="h-4 w-4" /> Davom ettirish</Link></Button>
          </div>
        </Notice>
      )}
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-6">
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {[
              { icon: FileQuestion, label: "Savollar", value: s.questionCount },
              { icon: Clock, label: "Vaqt", value: `${s.durationMinutes} daq` },
              { icon: CheckCircle2, label: "Ruxsat etilgan xato", value: s.maxMistakes },
            ].map((x) => (
              <div key={x.label} className="rounded-xl border border-border bg-surface-2 p-4">
                <x.icon className="mb-2 h-5 w-5 text-primary" />
                <div className="text-2xl font-bold">{x.value}</div>
                <div className="text-xs text-muted">{x.label}</div>
              </div>
            ))}
          </div>
          <ul className="mb-6 space-y-2 text-sm text-muted">
            <li>• Savollar tasodifiy tanlanadi va bir imtihonda takrorlanmaydi; mavzular aralash bo&apos;ladi.</li>
            <li>• Har bir javob «Tasdiqlash» tugmasi (yoki Enter) bilan qabul qilinadi va keyin o&apos;zgartirilmaydi.</li>
            <li>• To&apos;g&apos;ri/noto&apos;g&apos;ri javoblar faqat imtihon yakunida ko&apos;rsatiladi.</li>
            <li>• Vaqt tugasa, imtihon avtomatik yakunlanadi. Sahifa yangilansa, imtihon davom etadi.</li>
          </ul>
          {info.verifiedAvailable ? (
            <StartExamButton mode="EXAM" pool="VERIFIED" size="lg">Imtihonni boshlash</StartExamButton>
          ) : (
            <div className="space-y-4">
              <Notice tone="warning" title="Tasdiqlangan savollar hali yetarli emas">
                Asosiy imtihon faqat administrator tekshirib tasdiqlagan savollardan tuziladi. Hozir tasdiqlangan: {info.approved} ta (kerak: {s.questionCount}).
                Tekshiruvdagi o&apos;quv savollari bilan <b>sinov imtihoni</b> topshirishingiz mumkin — natija rasmiy imtihon natijasi sifatida ko&apos;rsatilmaydi.
              </Notice>
              {info.educationalAvailable ? (
                <StartExamButton mode="EXAM" pool="EDUCATIONAL" size="lg">O&apos;quv sinovini boshlash</StartExamButton>
              ) : (
                <p className="text-sm text-muted">Savollar bankida savollar yetarli emas.</p>
              )}
            </div>
          )}
        </Card>
        <div className="space-y-5">
          <Card className="p-6">
            <div className="mb-3 flex items-center gap-2 font-semibold"><ListChecks className="h-5 w-5 text-primary" /> Savollar banki</div>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Tasdiqlangan savollar</dt><dd className="font-semibold">{info.approved}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Tekshiruvdagi o&apos;quv savollari</dt><dd className="font-semibold">{info.review}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Biletlar</dt><dd className="font-semibold">{info.tickets.length}</dd></div>
            </dl>
          </Card>
          <Notice tone="warning" title="Muhim">
            <span className="flex gap-2"><ShieldAlert className="h-4 w-4 shrink-0" /> AVTOEXAM 3D — mustaqil o&apos;quv simulyatori. U rasmiy imtihonni, avtomaktab o&apos;qituvchisini va amaldagi qonunchilikni almashtirmaydi.</span>
          </Notice>
        </div>
      </div>
    </div>
  );
}
