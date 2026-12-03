"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Input, Select } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { formatDate } from "@/lib/utils";
import { useMutation } from "./use-mutation";

type Row = { id: string; email: string | null; role: string; name: string | null; createdAt: string; lastSeenAt: string; results: number };

export function UserTable({ me, rows, total, page, pages, filters }: { me: string; rows: Row[]; total: number; page: number; pages: number; filters: { role: string; q: string } }) {
  const router = useRouter();
  const [q, setQ] = useState(filters.q);
  const [del, setDel] = useState<Row | null>(null);
  const { busy, run } = useMutation();
  const go = (p: Partial<{ role: string; q: string; page: number }>) => {
    const n = { ...filters, page: 1, ...p };
    const usp = new URLSearchParams();
    if (n.role) usp.set("role", n.role);
    if (n.q) usp.set("q", n.q);
    if (n.page > 1) usp.set("page", String(n.page));
    router.push(`/admin/users${usp.size ? `?${usp}` : ""}`);
  };
  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <form onSubmit={(e) => { e.preventDefault(); go({ q }); }} className="relative sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ism yoki pochta" className="h-10 pl-9" aria-label="Qidirish" />
        </form>
        <Select value={filters.role} onChange={(e) => go({ role: e.target.value })} className="sm:w-56" aria-label="Rol">
          <option value="">Ro&apos;yxatdan o&apos;tganlar</option><option value="USER">Foydalanuvchilar</option><option value="ADMIN">Administratorlar</option><option value="GUEST">Mehmon profillari</option>
        </Select>
        <span className="text-sm text-muted sm:ml-auto">Jami: {total}</span>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="border-b border-border text-left text-xs text-muted"><th className="p-3">Foydalanuvchi</th><th className="p-3">Rol</th><th className="p-3">Natijalar</th><th className="p-3">Ro&apos;yxatdan o&apos;tgan</th><th className="p-3">Oxirgi faollik</th><th className="p-3" /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">Topilmadi.</td></tr>}
            {rows.map((u) => (
              <tr key={u.id} className="border-b border-border last:border-0">
                <td className="p-3"><div className="font-medium">{u.name ?? (u.role === "GUEST" ? "Mehmon" : "—")}</div><div className="text-xs text-muted">{u.email ?? u.id}</div></td>
                <td className="p-3">
                  {u.role === "GUEST" || u.id === me ? (
                    <Badge tone={u.role === "ADMIN" ? "primary" : "neutral"}>{u.role === "ADMIN" ? "Administrator" : u.role === "USER" ? "Foydalanuvchi" : "Mehmon"}</Badge>
                  ) : (
                    <Select value={u.role} disabled={busy} onChange={(e) => run(`/api/admin/users/${u.id}`, { method: "PUT", json: { role: e.target.value } }, "Rol o'zgartirildi")} className="h-8 w-40 text-xs" aria-label="Rol">
                      <option value="USER">Foydalanuvchi</option><option value="ADMIN">Administrator</option>
                    </Select>
                  )}
                </td>
                <td className="p-3 tabular-nums">{u.results}</td>
                <td className="p-3 text-xs text-muted">{formatDate(u.createdAt)}</td>
                <td className="p-3 text-xs text-muted">{formatDate(u.lastSeenAt)}</td>
                <td className="p-3 text-right">{u.id !== me && u.role !== "ADMIN" && <Button size="icon-sm" variant="ghost" aria-label="O'chirish" onClick={() => setDel(u)}><Trash2 className="h-4 w-4" /></Button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button size="icon-sm" variant="secondary" disabled={page <= 1} onClick={() => go({ page: page - 1 })} aria-label="Oldingi"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-sm text-muted">{page} / {pages}</span>
          <Button size="icon-sm" variant="secondary" disabled={page >= pages} onClick={() => go({ page: page + 1 })} aria-label="Keyingi"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
      <Dialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Foydalanuvchini o'chirish" description={del ? `${del.email ?? "Mehmon profili"} va uning barcha natijalari butunlay o'chiriladi.` : ""} footer={<><Button variant="ghost" onClick={() => setDel(null)}>Bekor qilish</Button><Button variant="danger" disabled={busy} onClick={async () => { if (del && (await run(`/api/admin/users/${del.id}`, { method: "DELETE" }, "Foydalanuvchi o'chirildi"))) setDel(null); }}>O&apos;chirish</Button></>} />
    </div>
  );
}
