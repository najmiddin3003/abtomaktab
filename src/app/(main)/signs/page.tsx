import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { SIGNS, SIGN_GROUPS } from "@/data/signs";
import { SignsCatalog } from "@/features/signs/signs-catalog";

export const metadata: Metadata = { title: "Yo'l belgilari" };
export const dynamic = "force-dynamic";

export default async function SignsPage() {
  const rows = await prisma.question
    .groupBy({ by: ["signCode"], where: { signCode: { not: null }, status: { in: ["APPROVED", "REVIEW"] } }, _count: { _all: true } })
    .catch(() => []);
  const counts = Object.fromEntries(rows.filter((r) => r.signCode).map((r) => [r.signCode as string, r._count._all]));
  const signs = SIGNS.map((s) => ({ code: s.code, name: s.name, group: s.group, meaning: s.meaning, value: s.value }));
  return (
    <div>
      <PageHeader
        eyebrow="Bilim bazasi"
        title="Yo'l belgilari katalogi"
        description={`${SIGNS.length} ta belgi, ${SIGN_GROUPS.length} ta guruh. Chizmalar loyiha uchun noldan tayyorlangan; raqamlanishni amaldagi rasmiy matn bilan solishtiring.`}
      />
      <SignsCatalog signs={signs} groups={SIGN_GROUPS} counts={counts} />
    </div>
  );
}
