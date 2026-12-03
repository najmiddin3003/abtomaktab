import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { getPracticalSettings, getTheorySettings } from "@/lib/settings";
import { SettingsForms } from "@/features/admin/settings-forms";

export const metadata: Metadata = { title: "Imtihon sozlamalari — admin" };

export default async function AdminSettings() {
  const [theory, practical, penalties] = await Promise.all([getTheorySettings(), getPracticalSettings(), prisma.penaltyRule.findMany({ orderBy: [{ severity: "desc" }, { points: "desc" }, { code: "asc" }] })]);
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Imtihon sozlamalari" description="Nazariy va amaliy imtihon parametrlari hamda simulyator jarima ballari. O'zgarishlar keyingi urinishlardan boshlab amal qiladi." />
      <SettingsForms
        theory={theory}
        practical={practical}
        penalties={penalties.map((p) => ({ id: p.id, code: p.code, titleUz: p.titleUz, description: p.description ?? "", points: p.points, severity: p.severity, isOfficial: p.isOfficial, sourceNote: p.sourceNote ?? "", active: p.active }))}
      />
    </div>
  );
}
