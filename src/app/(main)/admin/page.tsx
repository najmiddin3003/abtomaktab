import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ClipboardCheck, FileQuestion, Flag, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Notice, PageHeader, StatCard } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { getTheorySettings } from "@/lib/settings";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Administrator paneli" };

export default async function AdminHome() {
  const day = new Date(Date.now() - 86400_000);
  const [byStatus, users, guests, openReports, results24, audits, theory] = await Promise.all([
    prisma.question.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.user.count({ where: { role: { in: ["USER", "ADMIN"] } } }),
    prisma.user.count({ where: { role: "GUEST" } }),
    prisma.questionReport.count({ where: { status: "OPEN" } }),
    prisma.examResult.count({ where: { createdAt: { gte: day } } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { email: true } } } }),
    getTheorySettings(),
  ]);
  const st = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])) as Record<string, number>;
  const approved = st.APPROVED ?? 0;
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Umumiy holat" description="Savollar banki, foydalanuvchilar va so'nggi o'zgarishlar." />
      {approved < theory.questionCount && (
        <Notice tone="warning" title="Asosiy imtihon uchun tasdiqlangan savollar yetarli emas" className="mb-5">
          Tasdiqlangan: {approved} / {theory.questionCount}. Savollarni rasmiy manba (lex.uz) bilan solishtirib, <Link className="font-semibold underline" href="/admin/questions?status=REVIEW">tekshiruv navbati</Link>da tasdiqlang.
        </Notice>
      )}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tasdiqlangan savollar" value={approved} hint={`Tekshiruvda: ${st.REVIEW ?? 0} · qoralama: ${st.DRAFT ?? 0}`} icon={<ClipboardCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Rad etilgan / arxiv" value={(st.REJECTED ?? 0) + (st.ARCHIVED ?? 0)} hint="Imtihonlarga kirmaydi" icon={<FileQuestion className="h-5 w-5" />} tone="warning" />
        <StatCard label="Foydalanuvchilar" value={users} hint={`Mehmon profillari: ${guests} · 24 soatdagi natijalar: ${results24}`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Ochiq xabarlar" value={openReports} hint="Savollardagi xatolar haqida" icon={<Flag className="h-5 w-5" />} tone={openReports ? "danger" : "primary"} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="mb-3 font-semibold">Tezkor amallar</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="text-primary hover:underline" href="/admin/questions?status=REVIEW">Tekshiruv navbatidagi savollar ({st.REVIEW ?? 0})</Link></li>
            <li><Link className="text-primary hover:underline" href="/admin/questions/new">Yangi savol qo&apos;shish</Link></li>
            <li><Link className="text-primary hover:underline" href="/admin/import">JSON/CSV import va eksport</Link></li>
            <li><Link className="text-primary hover:underline" href="/admin/reports">Foydalanuvchi xabarlari ({openReports})</Link></li>
            <li><Link className="text-primary hover:underline" href="/admin/settings">Imtihon va jarima sozlamalari</Link></li>
          </ul>
        </Card>
        <Card className="p-6">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">So&apos;nggi o&apos;zgarishlar</h2><Link className="text-sm text-primary hover:underline" href="/admin/audit">Hammasi</Link></div>
          {audits.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted"><AlertTriangle className="h-4 w-4" /> Hali o&apos;zgarishlar yo&apos;q.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {audits.map((a) => (
                <li key={a.id} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 truncate"><b>{a.action}</b> · {a.entity}{a.entityId ? ` · ${a.entityId.length === 24 ? a.entityId.slice(-6) : a.entityId}` : ""}</span>
                  <span className="shrink-0 text-xs text-muted">{a.actor?.email ?? "—"} · {formatDate(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
