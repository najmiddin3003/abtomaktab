import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { PracticeRunner } from "@/features/theory/practice-runner";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await prisma.category.findUnique({ where: { slug } }).catch(() => null);
  return { title: c?.nameUz ?? "Mavzu" };
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await prisma.category.findUnique({ where: { slug } });
  if (!c) notFound();
  return (
    <div>
      <PageHeader eyebrow="Mavzu bo'yicha test" title={c.nameUz} description={c.description} actions={<Button asChild variant="ghost"><Link href="/theory/topics"><ArrowLeft className="h-4 w-4" /> Mavzular</Link></Button>} />
      <PracticeRunner mode="TOPIC" category={slug} />
    </div>
  );
}
