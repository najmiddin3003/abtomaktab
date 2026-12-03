import Link from "next/link";
import { ArrowRight, BookOpenText, CarFront, ClipboardCheck, Gauge, LineChart, ShieldCheck, Signpost, Timer, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/misc";
import { getPlatformStats } from "@/lib/stats/service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let stats: Awaited<ReturnType<typeof getPlatformStats>> | null = null;
  try {
    stats = await getPlatformStats();
  } catch {
    stats = null;
  }
  return (
    <div className="space-y-10">
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">B toifa haydovchilik guvohnomasiga tayyorgarlik</p>
          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">Nazariya va 3D avtodrom — bitta platformada</h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
            Yo&apos;l harakati qoidalari bo&apos;yicha imtihon formatidagi testlar, xatolar ustida ishlash va salon ichidan boshqariladigan virtual avtodrom. Har bir xato tushuntiriladi, har bir urinish tahlil qilinadi.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/theory/exam">
                <Timer /> Nazariy imtihon
              </Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link href="/practical">
                <CarFront /> 3D simulyator
              </Link>
            </Button>
          </div>
          <p className="mt-5 max-w-xl text-xs leading-relaxed text-muted">
            AVTOEXAM 3D — mustaqil o&apos;quv simulyatori. Davlat organlari bilan bog&apos;liq emas, rasmiy imtihon o&apos;rnini bosmaydi va guvohnoma berish uchun asos bo&apos;lmaydi.
          </p>
        </div>
        <Card className="p-6">
          <h2 className="text-sm font-semibold">Platforma ma&apos;lumotlari</h2>
          {stats ? (
            <dl className="mt-4 grid grid-cols-2 gap-3">
              {[
                { label: "Tasdiqlangan savollar", value: stats.approved },
                { label: "Tekshiruvdagi o'quv savollari", value: stats.review },
                { label: "Mavzular", value: stats.categories },
                { label: "Biletlar", value: stats.tickets },
                { label: "Yo'l belgilari katalogi", value: stats.signs },
                { label: "Avtodrom mashqlari", value: stats.exercises },
              ].map((x) => (
                <div key={x.label} className="rounded-xl bg-surface-2 p-3">
                  <dd className="text-2xl font-bold tabular-nums">{x.value}</dd>
                  <dt className="mt-0.5 text-xs text-muted">{x.label}</dt>
                </div>
              ))}
            </dl>
          ) : (
            <Notice tone="danger" className="mt-4" title="Ma'lumotlar bazasi bilan aloqa yo'q">
              Ko&apos;rsatkichlarni yuklab bo&apos;lmadi. Sahifani birozdan keyin yangilang.
            </Notice>
          )}
          {stats && stats.approved === 0 && (
            <p className="mt-4 text-xs leading-relaxed text-muted">
              Savollar mustaqil tuzilgan va administrator tomonidan rasmiy manbalar (lex.uz) bilan solishtirib tasdiqlanishi kutilmoqda. Tasdiqlanmagan savollar asosiy imtihonga kiritilmaydi.
            </p>
          )}
        </Card>
      </section>

      <section>
        <h2 className="text-lg font-bold">Imkoniyatlar</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: ClipboardCheck, title: "Imtihon formati", text: "20 savol, 25 daqiqa, ko'pi bilan 2 xato. Sahifa yangilansa ham imtihon davom etadi.", href: "/theory/exam" },
            { icon: BookOpenText, title: "Mavzular va biletlar", text: "16 mavzu, biletlar, marafon va shaxsiy xatolar ro'yxati.", href: "/theory/topics" },
            { icon: Signpost, title: "Yo'l belgilari", text: "Guruhlar bo'yicha katalog va har bir belgining ma'nosi.", href: "/signs" },
            { icon: CarFront, title: "3D avtodrom", text: "12 mashq, 7 kamera, real vaqtdagi oynalar, AT va MT uzatmalar.", href: "/practical" },
            { icon: Gauge, title: "Amaliy imtihon", text: "Jarima ballari, ovozli xabarlar va harakatni qayta ko'rish.", href: "/practical/exam" },
            { icon: Trophy, title: "To'liq imtihon", text: "Nazariy qismdan o'tgach, amaliy qism ochiladi.", href: "/full-exam" },
            { icon: LineChart, title: "Statistika", text: "Mavzular bo'yicha aniqlik, faollik va natijalar dinamikasi.", href: "/stats" },
            { icon: ShieldCheck, title: "Serverda tekshiruv", text: "Imtihon natijalari server tomonida qayta hisoblanadi.", href: "/history" },
          ].map((f) => (
            <Link key={f.title} href={f.href} className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-primary/50">
              <f.icon className="size-5 text-primary" />
              <h3 className="mt-3 font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{f.text}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                O&apos;tish <ArrowRight className="size-3" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        {[
          { n: 1, title: "Nazariyani o'rganing", text: "Mavzular va biletlar bo'yicha mashq qiling. Har bir javobdan keyin izoh va YHQ bandiga havola ko'rsatiladi." },
          { n: 2, title: "Avtodromda mashq qiling", text: "Har bir mashqni alohida takrorlang: estakada, parallel to'xtash, svetofor, temir yo'l kesishmasi va boshqalar." },
          { n: 3, title: "Imtihon topshiring", text: "Nazariy va amaliy qismni ketma-ket topshirib, natijani PDF ko'rinishida yuklab oling." },
        ].map((s) => (
          <div key={s.n} className="rounded-2xl border border-border bg-surface p-5">
            <span className="grid size-8 place-items-center rounded-lg bg-primary-soft text-sm font-bold text-primary">{s.n}</span>
            <h3 className="mt-3 font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted">{s.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
