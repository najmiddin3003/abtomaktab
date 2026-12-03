"use client";
import { RoadScene } from "@/components/scenes/road-scene";
import { RoadSign } from "@/components/signs/road-sign";
import type { PublicQuestion } from "@/lib/theory/types";
import { cn } from "@/lib/utils";

/** Savol grafikasi: sahna (SVG animatsiya), yo'l belgisi yoki yuklangan rasm. Grafika bo'lmasa — hech narsa ko'rsatilmaydi. */
export function QuestionMedia({ q, className }: { q: PublicQuestion; className?: string }) {
  if (q.scene) {
    return (
      <div className={cn("overflow-hidden rounded-2xl border border-border bg-surface-2", className)}>
        <RoadScene spec={q.scene} animate={q.animated} className="block h-auto w-full" />
      </div>
    );
  }
  if (q.imageUrl) {
    return (
      <div className={cn("overflow-hidden rounded-2xl border border-border bg-surface-2", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={q.imageUrl} alt="Savol rasmi" className="mx-auto block max-h-[420px] w-full object-contain" />
      </div>
    );
  }
  if (q.signCode) {
    return (
      <div className={cn("grid place-items-center rounded-2xl border border-border bg-[radial-gradient(circle_at_50%_40%,var(--surface-3),var(--surface-2))] py-8", className)}>
        <RoadSign code={q.signCode} value={q.signValue ?? undefined} size={180} />
      </div>
    );
  }
  return null;
}
