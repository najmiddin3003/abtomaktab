"use client";
import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Dialog } from "@/components/ui/overlay";
import { RoadSign } from "@/components/signs/road-sign";
import { cn } from "@/lib/utils";
import type { SignGroup } from "@/data/signs";

interface SignItem { code: string; name: string; group: SignGroup; meaning: string; value?: number }

function norm(s: string) {
  return s.toLowerCase().replace(/[ʻʼ’‘`']/g, "'");
}

export function SignsCatalog({ signs, groups, counts }: { signs: SignItem[]; groups: { id: SignGroup; no: number; name: string; description: string }[]; counts: Record<string, number> }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<SignGroup | "all">("all");
  const [open, setOpen] = useState<SignItem | null>(null);
  const dq = useDeferredValue(q);
  const filtered = useMemo(() => {
    const n = norm(dq.trim());
    return signs.filter((s) => (group === "all" || s.group === group) && (!n || norm(`${s.code} ${s.name} ${s.meaning}`).includes(n)));
  }, [signs, group, dq]);
  const shownGroups = groups.filter((g) => filtered.some((s) => s.group === g.id));

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block lg:w-80">
          <span className="sr-only">Qidirish</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Raqam yoki nom bo'yicha qidirish"
            className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Guruhlar">
          <Chip active={group === "all"} onClick={() => setGroup("all")}>Hammasi</Chip>
          {groups.map((g) => (
            <Chip key={g.id} active={group === g.id} onClick={() => setGroup(g.id)}>{g.no}. {g.name.split(" ")[0]}</Chip>
          ))}
        </div>
      </div>

      {filtered.length === 0 && <p className="py-10 text-center text-sm text-muted">Hech narsa topilmadi.</p>}
      {shownGroups.map((g) => (
        <section key={g.id} className="mb-8">
          <h2 className="text-lg font-semibold">{g.no}. {g.name}</h2>
          <p className="mb-3 text-sm text-muted">{g.description}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {filtered.filter((s) => s.group === g.id).map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => setOpen(s)}
                className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface p-3 text-center transition-colors hover:border-primary focus-visible:border-primary"
              >
                <RoadSign code={s.code} value={s.value} size={72} />
                <span className="font-mono text-xs text-muted">{s.code}</span>
                <span className="line-clamp-2 text-xs font-medium leading-snug">{s.name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}

      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={open ? `${open.code} — ${open.name}` : ""}>
        {open && (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            <RoadSign code={open.code} value={open.value} size={140} />
            <div className="space-y-3 text-sm">
              <p>{open.meaning}</p>
              <p className="text-xs text-muted">Guruh: {groups.find((g) => g.id === open.group)?.name}</p>
              {counts[open.code] ? (
                <Link href="/theory/topics/yol-belgilari" className="inline-block font-semibold text-primary hover:underline">
                  Shu belgi bo&apos;yicha savollar: {counts[open.code]} ta — mashq qilish
                </Link>
              ) : (
                <p className="text-xs text-muted">Bu belgi bo&apos;yicha savollar hozircha yo&apos;q.</p>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected={active} onClick={onClick} className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", active ? "border-primary bg-primary-soft text-primary" : "border-border bg-surface text-muted hover:text-fg")}>
      {children}
    </button>
  );
}
