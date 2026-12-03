"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, Input } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/overlay";
import { formatDate } from "@/lib/utils";
import { STATUS_LABEL } from "./question-table";
import { useMutation } from "./use-mutation";

type Row = { id: string; message: string; adminNote: string; createdAt: string; resolvedAt: string | null; resolvedBy: string | null; author: string; question: { id: string; code: string; text: string; status: string } };

export function ReportList({ status, rows }: { status: string; rows: Row[] }) {
  const router = useRouter();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { busy, run } = useMutation();
  return (
    <div>
      <Tabs value={status} onValueChange={(v) => router.push(`/admin/reports?status=${v}`)} items={[{ value: "OPEN", label: "Ochiq" }, { value: "RESOLVED", label: "Hal qilingan" }, { value: "REJECTED", label: "Rad etilgan" }]} className="mb-5" />
      {rows.length === 0 ? (
        <EmptyState title="Xabarlar yo'q" description={status === "OPEN" ? "Yangi xabarlar shu yerda paydo bo'ladi." : undefined} />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id} className="p-5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>{r.author} · {formatDate(r.createdAt)}</span>
                <Link href={`/admin/questions/${r.question.id}`} className="inline-flex items-center gap-2 font-mono text-primary hover:underline">{r.question.code} <Badge tone={STATUS_LABEL[r.question.status].tone}>{STATUS_LABEL[r.question.status].label}</Badge></Link>
              </div>
              <p className="mb-2 line-clamp-2 text-sm text-muted">{r.question.text}</p>
              <p className="whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-3 text-sm">{r.message}</p>
              {status === "OPEN" ? (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <Input value={notes[r.id] ?? ""} onChange={(e) => setNotes({ ...notes, [r.id]: e.target.value })} placeholder="Izoh (ixtiyoriy)" maxLength={1000} className="h-9" />
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="success" disabled={busy} onClick={() => run(`/api/admin/reports/${r.id}`, { method: "PUT", json: { status: "RESOLVED", adminNote: notes[r.id] || null } }, "Hal qilindi deb belgilandi")}><Check className="h-4 w-4" /> Hal qilindi</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(`/api/admin/reports/${r.id}`, { method: "PUT", json: { status: "REJECTED", adminNote: notes[r.id] || null } }, "Rad etildi")}><X className="h-4 w-4" /> Rad etish</Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span>{r.adminNote ? `Izoh: ${r.adminNote}` : "Izohsiz"} · {r.resolvedBy ?? "—"} · {r.resolvedAt ? formatDate(r.resolvedAt) : ""}</span>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => run(`/api/admin/reports/${r.id}`, { method: "PUT", json: { status: "OPEN", adminNote: r.adminNote || null } }, "Qayta ochildi")}>Qayta ochish</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
