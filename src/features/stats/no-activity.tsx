import Link from "next/link";
import { ClipboardCheck, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";

/** Foydalanuvchi hali hech narsa qilmagan (sessiya yo'q) holat */
export function NoActivity({ title }: { title: string }) {
  return (
    <div>
      <PageHeader title={title} />
      <EmptyState
        title="Hali faollik yo'q"
        description="Birinchi testni yoki 3D mashg'ulotni boshlang — mehmon profili avtomatik yaratiladi va natijalar shu yerda ko'rinadi. Hisobingiz bo'lsa, tizimga kiring."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/theory/topics">
                <ClipboardCheck /> Mashq qilishni boshlash
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/login">
                <LogIn /> Kirish
              </Link>
            </Button>
          </div>
        }
      />
    </div>
  );
}
