import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { EmptyState } from "@/components/ui/misc";
import { AdminNav } from "@/features/admin/admin-nav";

export const dynamic = "force-dynamic";

/** Admin bo'limi: har bir sahifa serverda rol bo'yicha tekshiriladi (API'lar ham alohida requireAdmin bilan himoyalangan). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user || user.role === "GUEST") redirect("/login?next=/admin");
  if (user.role !== "ADMIN") {
    return <EmptyState icon={<ShieldAlert className="h-6 w-6" />} title="Ruxsat yo'q" description="Bu bo'lim faqat administratorlar uchun." />;
  }
  return (
    <div>
      <AdminNav />
      {children}
    </div>
  );
}
