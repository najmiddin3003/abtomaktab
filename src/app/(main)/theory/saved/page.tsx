import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { PracticeRunner } from "@/features/theory/practice-runner";

export const metadata: Metadata = { title: "Saqlangan savollar" };

export default function SavedPage() {
  return (
    <div>
      <PageHeader eyebrow="Mashq" title="Saqlangan savollar" description="Keyinroq takrorlash uchun saqlagan savollaringiz." />
      <PracticeRunner mode="SAVED" emptyTitle="Saqlangan savollar yo'q" emptyText="Mashq paytida «Saqlash» tugmasini bosing." />
    </div>
  );
}
