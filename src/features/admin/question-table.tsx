"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, Check, ChevronLeft, ChevronRight, Flag, RotateCcw, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, Input, Select } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { formatDate } from "@/lib/utils";
import { useMutation } from "./use-mutation";

export const STATUS_LABEL: Record<string, { label: string; tone: "success" | "warning" | "neutral" | "danger" | "primary" }> = {
  APPROVED: { label: "Tasdiqlangan", tone: "success" },
  REVIEW: { label: "Tekshiruvda", tone: "warning" },
  DRAFT: { label: "Qoralama", tone: "neutral" },
  REJECTED: { label: "Rad etilgan", tone: "danger" },
  ARCHIVED: { label: "Arxiv", tone: "neutral" },
};

interface Row { id: string; code: string; text: string; status: string; difficulty: number; ticketNo: number | null; category: string; updatedAt: string; reports: number }

export function QuestionTable({ rows, total, page, pages, filters, statuses, categories }: { rows: Row[]; total: number; page: number; pages: number; filters: { status: string; cat: string; q: string }; statuses: string[]; categories: { id: string; nameUz: string }[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState(filters.q);
  const [confirm, setConfirm] = useState<null | "APPROVED" | "REJECTED" | "REVIEW" | "ARCHIVED">(null);
  const [note, setNote] = useState("");
  const { busy, run } = useMutation();

  const go = (p: Partial<typeof filters & { page: number }>) => {
    const next = { ...filters, page: 1, ...p };
    const usp = new URLSearchParams();
    if (next.status && next.status !== "ALL") usp.set("status", next.status);
    if (next.cat) usp.set("cat", next.cat);
    if (next.q) usp.set("q", next.q);
    if (next.page > 1) usp.set("page", String(next.page));
    setSel(new Set());
    router.push(`/admin/questions${usp.size ? `?${usp}` : ""}`);
  };
  const allOn = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggle = (id: string) => setSel((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const apply = async () => {
    if (!confirm) return;
    const r = await run<{ updated: number }>("/api/admin/questions/bulk", { method: "POST", json: { ids: [...sel], status: confirm, note: note || undefined } });
    if (r) {
      setSel(new Set());
      setConfirm(null);
      setNote("");
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <form onSubmit={(e) => { e.preventDefault(); go({ q }); }} className="relative lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kod yoki matn bo'yicha qidirish" className="h-10 pl-9" aria-label="Qidirish" />
        </form>
        <Select value={filters.status} onChange={(e) => go({ status: e.target.value })} className="lg:w-48" aria-label="Holat">
          {statuses.map((s) => <option key={s} value={s}>{s === "ALL" ? "Barcha holatlar" : STATUS_LABEL[s].label}</option>)}
        </Select>
        <Select value={filters.cat} onChange={(e) => go({ cat: e.target.value })} className="lg:w-64" aria-label="Mavzu">
          <option value="">Barcha mavzular</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.nameUz}</option>)}
        </Select>
        <span className="text-sm text-muted lg:ml-auto">Jami: {total}</span>
      </div>

      {sel.size > 0 && (
        <div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-surface p-3 shadow-card">
          <span className="mr-2 text-sm font-semibold">{sel.size} ta tanlandi</span>
          <Button size="sm" variant="success" onClick={() => setConfirm("APPROVED")}><Check className="h-4 w-4" /> Tasdiqlash</Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirm("REVIEW")}><RotateCcw className="h-4 w-4" /> Tekshiruvga</Button>
          <Button size="sm" variant="danger" onClick={() => setConfirm("REJECTED")}><X className="h-4 w-4" /> Rad etish</Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirm("ARCHIVED")}><Archive className="h-4 w-4" /> Arxivlash</Button>
          <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Bekor qilish</Button>
        </div>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th className="w-10 p-3"><input type="checkbox" aria-label="Hammasini tanlash" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(rows.map((r) => r.id)))} className="accent-[var(--primary)]" /></th>
              <th className="p-3">Kod</th>
              <th className="p-3">Savol</th>
              <th className="p-3">Mavzu</th>
              <th className="p-3">Holat</th>
              <th className="p-3">Yangilangan</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-muted">Savollar topilmadi.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface-2/60">
                <td className="p-3"><input type="checkbox" aria-label={`${r.code} ni tanlash`} checked={sel.has(r.id)} onChange={() => toggle(r.id)} className="accent-[var(--primary)]" /></td>
                <td className="whitespace-nowrap p-3 font-mono text-xs">{r.code}</td>
                <td className="max-w-md p-3">
                  <Link href={`/admin/questions/${r.id}`} className="line-clamp-2 hover:text-primary">{r.text}</Link>
                  {r.reports > 0 && <span className="mt-1 inline-flex items-center gap-1 text-xs text-danger"><Flag className="h-3 w-3" /> {r.reports} ta xabar</span>}
                </td>
                <td className="p-3 text-xs text-muted">{r.category}{r.ticketNo ? ` · bilet ${r.ticketNo}` : ""}</td>
                <td className="p-3"><Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge></td>
                <td className="whitespace-nowrap p-3 text-xs text-muted">{formatDate(r.updatedAt)}</td>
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

      <Dialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === "APPROVED" ? "Savollarni tasdiqlash" : confirm === "REJECTED" ? "Savollarni rad etish" : confirm === "ARCHIVED" ? "Arxivlash" : "Tekshiruvga qaytarish"}
        description={
          confirm === "APPROVED"
            ? `${sel.size} ta savol asosiy imtihon bazasiga qo'shiladi. Har bir savolning matni, to'g'ri javobi va YHQ havolasi amaldagi rasmiy matn bilan solishtirilganiga ishonch hosil qiling.`
            : `${sel.size} ta savol asosiy imtihonga kirmaydi.`
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>Bekor qilish</Button>
            <Button variant={confirm === "REJECTED" ? "danger" : "primary"} onClick={apply} disabled={busy}>Tasdiqlayman</Button>
          </>
        }
      >
        <label className="flex flex-col gap-1.5 text-sm">
          Izoh (ixtiyoriy, audit jurnaliga yoziladi)
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="h-10" />
        </label>
      </Dialog>
    </div>
  );
}
