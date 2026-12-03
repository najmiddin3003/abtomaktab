import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Audit jurnali — admin" };
const PER = 50;
const ENTITIES = ["question", "category", "source", "media", "setting", "penalty", "track", "user", "report"] as const;

function short(v: unknown) {
  if (v === null || v === undefined) return "—";
  const s = JSON.stringify(v);
  return s.length > 600 ? s.slice(0, 600) + "…" : s;
}

export default async function AdminAudit({ searchParams }: { searchParams: Promise<{ entity?: string; page?: string }> }) {
  const sp = await searchParams;
  const entity = ENTITIES.find((e) => e === sp.entity);
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const where = entity ? { entity } : {};
  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER, include: { actor: { select: { email: true } } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (p: number, e = entity) => `/admin/audit?${new URLSearchParams({ ...(e ? { entity: e } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`;
  return (
    <div>
      <PageHeader eyebrow="Administrator" title="Audit jurnali" description={`Administrator panelidagi barcha o'zgarishlar: kim, qachon, nima o'zgartirdi. Jami: ${total}.`} />
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Link href="/admin/audit" className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${!entity ? "border-primary bg-primary-soft text-primary" : "border-border text-muted"}`}>Hammasi</Link>
        {ENTITIES.map((e) => <Link key={e} href={href(1, e)} className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${entity === e ? "border-primary bg-primary-soft text-primary" : "border-border text-muted"}`}>{e}</Link>)}
      </div>
      <Card className="divide-y divide-border">
        {rows.length === 0 && <p className="p-8 text-center text-sm text-muted">Yozuvlar yo&apos;q.</p>}
        {rows.map((a) => (
          <details key={a.id} className="group p-4 text-sm">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2">
              <span><b>{a.action}</b> · {a.entity}{a.entityId ? <span className="font-mono text-xs text-muted"> · {a.entityId}</span> : null}</span>
              <span className="text-xs text-muted">{a.actor?.email ?? "—"} · {a.ip ?? ""} · {formatDate(a.createdAt)}</span>
            </summary>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div><div className="mb-1 text-xs font-semibold text-muted">Oldin</div><pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 p-3 text-xs">{short(a.before)}</pre></div>
              <div><div className="mb-1 text-xs font-semibold text-muted">Keyin</div><pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-surface-2 p-3 text-xs">{short(a.after)}</pre></div>
            </div>
          </details>
        ))}
      </Card>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-2">
          <Button asChild size="icon-sm" variant="secondary" aria-label="Oldingi"><Link href={href(Math.max(1, page - 1))} aria-disabled={page <= 1}><ChevronLeft className="h-4 w-4" /></Link></Button>
          <span className="text-sm text-muted">{page} / {pages}</span>
          <Button asChild size="icon-sm" variant="secondary" aria-label="Keyingi"><Link href={href(Math.min(pages, page + 1))} aria-disabled={page >= pages}><ChevronRight className="h-4 w-4" /></Link></Button>
        </div>
      )}
    </div>
  );
}
