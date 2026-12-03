import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { ImportPanel } from "@/features/admin/import-panel";
import { CSV_COLUMNS } from "@/lib/admin/questions";

export const metadata: Metadata = { title: "Import va eksport — admin" };

export default function AdminImport() {
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Import va eksport" description="Savollarni JSON yoki CSV fayldan yuklash va zaxira nusxasini olish. Import avval tekshiriladi, keyin tasdiqlanadi." />
      <ImportPanel columns={[...CSV_COLUMNS]} />
    </div>
  );
}
