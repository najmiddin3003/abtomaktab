import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { PracticeRunner } from "@/features/theory/practice-runner";

export const metadata: Metadata = { title: "Xatolar ustida ishlash" };

export default function MistakesPage() {
  return (
    <div>
      <PageHeader eyebrow="Mashq" title="Xatolar ustida ishlash" description="Xato javob bergan savollaringiz. Savolga ketma-ket 2 marta to'g'ri javob bersangiz, u ro'yxatdan chiqadi." />
      <PracticeRunner mode="MISTAKES" emptyTitle="Xatolar ro'yxati bo'sh" emptyText="Test ishlaganingizda xato javob bergan savollar shu yerga tushadi." />
    </div>
  );
}
