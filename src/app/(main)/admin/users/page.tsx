import type { Metadata } from "next";
import type { Prisma, Role } from "@prisma/client";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { UserTable } from "@/features/admin/user-table";

export const metadata: Metadata = { title: "Foydalanuvchilar — admin" };
const PER = 40;

export default async function AdminUsers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const me = await getCurrentUser();
  const role = (["USER", "ADMIN", "GUEST"] as const).find((r) => r === sp.role);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const where: Prisma.UserWhereInput = {
    ...(role ? { role: role as Role } : { role: { in: ["USER", "ADMIN"] } }),
    ...(q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { profile: { is: { displayName: { contains: q, mode: "insensitive" } } } }] } : {}),
  };
  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, select: { id: true, email: true, role: true, createdAt: true, lastSeenAt: true, profile: { select: { displayName: true } }, _count: { select: { examResults: true } } } }),
  ]);
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Foydalanuvchilar" description="Platforma faqat ism va elektron pochtani saqlaydi. Rol o'zgarganda foydalanuvchining sessiyalari yopiladi." />
      <UserTable
        me={me!.id}
        rows={users.map((u) => ({ id: u.id, email: u.email, role: u.role, name: u.profile?.displayName ?? null, createdAt: u.createdAt.toISOString(), lastSeenAt: u.lastSeenAt.toISOString(), results: u._count.examResults }))}
        total={total}
        page={page}
        pages={Math.max(1, Math.ceil(total / PER))}
        filters={{ role: role ?? "", q }}
      />
    </div>
  );
}
