import type { Metadata } from "next";
import { Notice, PageHeader } from "@/components/ui/misc";
import { GearboxTrainer } from "@/features/practical/gearbox-trainer";

export const metadata: Metadata = { title: "Uzatmalar qutisi trenajori" };

export default function GearboxPage() {
  return (
    <div>
      <PageHeader
        eyebrow="3D amaliyot · trenajor"
        title="Mexanik uzatmalar qutisi trenajori"
        description="Haqiqiy mexanikadagidek H-sxemali dastak, mufta, gaz va tormoz bilan 1→5 va 5→1 almashtirishni mashq qiling. Har bir qadamda yordam beriladi, xatolar tushuntiriladi."
      />
      <GearboxTrainer />
      <Notice tone="primary" className="mt-5" title="Qanday ishlaydi">
        Fizika 3D simulyator bilan bir xil: mufta bosilmasa uzatma kirmaydi, past uzatma tezlikka mos kelmasa dvigatel haddan tashqari aylanadi, mufta erta qo&apos;yilsa dvigatel o&apos;chadi. Bu yerda o&apos;rgangan harakatlarni simulyatorda ekrandagi dastak bilan ham qo&apos;llashingiz mumkin.
      </Notice>
    </div>
  );
}
