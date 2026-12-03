"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/overlay";
import type { PublicQuestion } from "@/lib/theory/types";
import { cn } from "@/lib/utils";
import { OptionsList } from "./options-list";
import { QuestionMedia } from "./question-media";

interface Item {
  position: number;
  selectedOptionId: string | null;
  isCorrect: boolean;
  question: PublicQuestion;
}

/** Imtihondan keyingi tahlil: har bir savol, tanlangan va to'g'ri javob, izoh va YHQ havolasi. */
export function TheoryReview({ items }: { items: Item[] }) {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<number | null>(items.find((i) => !i.isCorrect)?.position ?? null);
  const list = items.filter((i) => (filter === "wrong" ? !i.isCorrect : filter === "right" ? i.isCorrect : true));
  return (
    <div className="space-y-3">
      <Tabs
        value={filter}
        onValueChange={setFilter}
        items={[
          { value: "all", label: `Hammasi (${items.length})` },
          { value: "wrong", label: `Xatolar (${items.filter((i) => !i.isCorrect).length})` },
          { value: "right", label: `To'g'ri (${items.filter((i) => i.isCorrect).length})` },
        ]}
      />
      {list.map((it) => {
        const isOpen = open === it.position;
        const q = it.question;
        return (
          <Card key={it.position} className="overflow-hidden">
            <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : it.position)} aria-expanded={isOpen}>
              <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-white", it.isCorrect ? "bg-success" : it.selectedOptionId ? "bg-danger" : "bg-warning")}>{it.position}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{q.text}</span>
              {!it.selectedOptionId && <Badge tone="warning">javobsiz</Badge>}
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted transition-transform", isOpen && "rotate-180")} />
            </button>
            {isOpen && (
              <div className="space-y-4 border-t border-border p-4 sm:p-6">
                <div className="flex flex-wrap gap-2 text-xs"><Badge tone="primary">{q.category.nameUz}</Badge><span className="font-mono text-muted">{q.code}</span></div>
                <p className="font-semibold">{q.text}</p>
                <QuestionMedia q={q} className="max-w-3xl" />
                <OptionsList
                  options={q.options}
                  disabled
                  stateOf={(id) => (id === q.correctOptionId ? (id === it.selectedOptionId ? "correct" : "missed") : id === it.selectedOptionId ? "wrong" : "idle")}
                />
                <div className="rounded-xl border border-border bg-surface-2 p-4 text-sm">
                  <div className="mb-1 font-semibold">Izoh</div>
                  <p className="leading-relaxed text-fg/90">{q.explanation}</p>
                  {q.ruleRef && <p className="mt-2 text-xs text-muted">YHQ havolasi: {q.ruleRef}</p>}
                  {q.source && <p className="text-xs text-muted">Manba: {q.source}</p>}
                </div>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
