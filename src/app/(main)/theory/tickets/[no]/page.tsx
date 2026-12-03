import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { PracticeRunner } from "@/features/theory/practice-runner";

export default async function TicketPage({ params }: { params: Promise<{ no: string }> }) {
  const { no } = await params;
  const n = Number(no);
  if (!Number.isInteger(n) || n < 1 || n > 500) notFound();
  return (
    <div>
      <PageHeader eyebrow="Bilet bo'yicha mashq" title={`Bilet №${n}`} actions={<Button asChild variant="ghost"><Link href="/theory/tickets"><ArrowLeft className="h-4 w-4" /> Biletlar</Link></Button>} />
      <PracticeRunner mode="TICKET" ticket={n} emptyTitle="Bilet topilmadi" />
    </div>
  );
}
