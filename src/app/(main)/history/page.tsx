import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, PageHeader } from "@/components/ui/misc";
import { getCurrentUser } from "@/lib/auth/session";
import { getHistory } from "@/lib/stats/service";
import { cn, formatDate } from "@/lib/utils";
import { NoActivity } from "@/features/stats/no-activity";

export const metadata: Metadata = { title: "Imtihonlar tarixi" };

const FILTERS = [
  { v: "", label: "Hammasi" },
  { v: "THEORY", label: "Nazariy" },
  { v: "PRACTICAL", label: "Amaliy" },
  { v: "FULL", label: "To'liq" },
] as const;

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await getCurrentUser();
  if (!user) return <NoActivity title="Imtihonlar tarixi" />;
  const sp = await searchParams;
  const kind = sp.kind === "THEORY" || sp.kind === "PRACTICAL" || sp.kind === "FULL" ? sp.kind : undefined;
  const page = Math.max(1, Math.min(1000, Number(sp.page) || 1));
  const h = await getHistory(user.id, { kind, page, perPage: 20 });
  const q = (p: number) => `/history?${new URLSearchParams({ ...(kind ? { kind } : {}), page: String(p) })}`;
  return (
    <div>
      <PageHeader eyebrow="Natijalar" title="Imtihonlar tarixi" description={`Jami ${h.total} ta natija. Mashq rejimlari (mavzular, marafon) statistikada hisobga olinadi.`} />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f.v} href={f.v ? `/history?kind=${f.v}` : "/history"} className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium", (kind ?? "") === f.v ? "border-primary bg-primary-soft" : "border-border hover:bg-surface-2")}>
            {f.label}
          </Link>
        ))}
      </div>
      {h.items.length === 0 ? (
        <EmptyState title="Natijalar yo'q" description="Imtihon topshirganingizdan so'ng natijalar shu yerda paydo bo'ladi." />
      ) : (
        <Card className="divide-y divide-border">
          {h.items.map((it) => (
            <div key={it.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <div className="font-medium">{it.href ? <Link href={it.href} className="hover:text-primary">{it.title}</Link> : it.title}</div>
                <div className="text-xs text-muted">
                  {formatDate(it.createdAt)} · {it.detail}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold tabular-nums">{Math.round(it.scorePercent)}%</span>
                <Badge tone={it.passed ? "success" : "danger"}>{it.passed ? "O'tdi" : "O'tmadi"}</Badge>
                <Button asChild size="icon-sm" variant="ghost" aria-label="PDF yuklab olish" title="PDF">
                  <a href={`/api/results/${it.id}/pdf`}>
                    <Download />
                  </a>
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      {h.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <Button asChild variant="secondary" size="sm" className={cn(page <= 1 && "pointer-events-none opacity-50")}>
            <Link href={q(page - 1)}>
              <ChevronLeft /> Oldingi
            </Link>
          </Button>
          <span className="text-muted">
            {page} / {h.pages}
          </span>
          <Button asChild variant="secondary" size="sm" className={cn(page >= h.pages && "pointer-events-none opacity-50")}>
            <Link href={q(page + 1)}>
              Keyingi <ChevronRight />
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
