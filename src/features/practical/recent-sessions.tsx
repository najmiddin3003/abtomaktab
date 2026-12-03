import Link from "next/link";
import { Badge, EmptyState } from "@/components/ui/misc";
import { formatDate, formatMs } from "@/lib/utils";
import { EXERCISE_TITLES, type ExerciseCode } from "@/features/simulator/track/types";

export interface RecentPractical {
  id: string;
  mode: string;
  status: string;
  exerciseCode: string | null;
  startedAt: Date;
  durationMs: number | null;
  penaltyTotal: number;
  passed: boolean | null;
}

const MODE: Record<string, string> = { TRAINING: "Erkin mashg'ulot", EXERCISE: "Mashq", EXAM: "Amaliy imtihon", FULL: "To'liq imtihon" };

export function RecentPracticalList({ items, empty }: { items: RecentPractical[]; empty: string }) {
  if (!items.length) return <EmptyState title="Hali urinishlar yo'q" description={empty} />;
  return (
    <ul className="divide-y divide-border">
      {items.map((s) => (
        <li key={s.id}>
          <Link href={s.status === "IN_PROGRESS" ? "#" : `/results/practical/${s.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:opacity-80" aria-disabled={s.status === "IN_PROGRESS"}>
            <div className="min-w-0">
              <div className="truncate font-medium">
                {MODE[s.mode] ?? s.mode}
                {s.exerciseCode && s.exerciseCode in EXERCISE_TITLES ? `: ${EXERCISE_TITLES[s.exerciseCode as ExerciseCode]}` : ""}
              </div>
              <div className="text-xs text-muted">
                {formatDate(s.startedAt)}
                {s.durationMs ? ` · ${formatMs(s.durationMs)}` : ""} · {s.penaltyTotal} ball
              </div>
            </div>
            {s.status === "IN_PROGRESS" ? (
              <Badge>Yakunlanmagan</Badge>
            ) : s.status === "ABORTED" ? (
              <Badge tone="danger">To&apos;xtatilgan</Badge>
            ) : s.passed === null ? (
              <Badge tone="primary">Yakunlangan</Badge>
            ) : s.passed ? (
              <Badge tone="success">O&apos;tdi</Badge>
            ) : (
              <Badge tone="danger">O&apos;tmadi</Badge>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
