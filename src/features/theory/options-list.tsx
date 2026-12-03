"use client";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type OptionState = "idle" | "selected" | "locked" | "correct" | "wrong" | "missed";

/**
 * Javob variantlari. Klaviatura: 1–5 raqamlari (ota komponent boshqaradi).
 * Holatlar: tanlangan, tasdiqlangan (qulflangan), to'g'ri / noto'g'ri (faqat natijada yoki mashq rejimida).
 */
export function OptionsList({
  options,
  stateOf,
  onSelect,
  disabled,
}: {
  options: { id: string; text: string }[];
  stateOf: (id: string) => OptionState;
  onSelect?: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-2.5" role="radiogroup" aria-label="Javob variantlari">
      {options.map((o, i) => {
        const st = stateOf(o.id);
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={st === "selected" || st === "locked"}
            disabled={disabled}
            onClick={() => onSelect?.(o.id)}
            className={cn(
              "group flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-[15px] leading-snug transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
              st === "idle" && "border-border bg-surface hover:border-primary/60 hover:bg-surface-2",
              st === "selected" && "border-primary bg-primary-soft",
              st === "locked" && "border-primary bg-primary-soft",
              st === "correct" && "border-success bg-success-soft",
              st === "wrong" && "border-danger bg-danger-soft",
              st === "missed" && "border-success/60 border-dashed bg-surface",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md border text-xs font-bold",
                st === "idle" && "border-border bg-surface-2 text-muted",
                (st === "selected" || st === "locked") && "border-primary bg-primary text-white",
                st === "correct" && "border-success bg-success text-white",
                st === "wrong" && "border-danger bg-danger text-white",
                st === "missed" && "border-success text-success",
              )}
            >
              {st === "correct" ? <Check className="h-3.5 w-3.5" /> : st === "wrong" ? <X className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className="text-fg">{o.text}</span>
          </button>
        );
      })}
    </div>
  );
}
