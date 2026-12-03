import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { PracticeRunner } from "@/features/theory/practice-runner";

export const metadata: Metadata = { title: "Marafon" };

export default function MarathonPage() {
  return (
    <div>
      <PageHeader eyebrow="Mashq" title="Marafon" description="Savollar bankidagi barcha savollar tasodifiy tartibda. Har bir javobdan so'ng izoh ko'rsatiladi; xato javoblar «Xatolar ustida ishlash» bo'limiga tushadi." />
      <PracticeRunner mode="MARATHON" />
    </div>
  );
}
