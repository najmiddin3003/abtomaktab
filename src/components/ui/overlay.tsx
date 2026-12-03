"use client";

import type { ReactNode } from "react";
import { Dialog as D, Switch as S, Slider as Sl, Tabs as T } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Dialog({ open, onOpenChange, title, description, children, footer, className }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; children?: ReactNode; footer?: ReactNode; className?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] data-[state=open]:animate-in" />
        <D.Content className={cn("fixed left-1/2 top-1/2 z-[90] w-[calc(100vw-2rem)] max-h-[90dvh] max-w-lg -translate-x-1/2 overflow-y-auto -translate-y-1/2 rounded-2xl border border-border bg-surface p-6 shadow-card focus:outline-none", className)}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {description ? <D.Description className="mt-1 text-sm text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close className="rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Yopish">
              <X className="size-5" />
            </D.Close>
          </div>
          {children ? <div className="mt-4">{children}</div> : null}
          {footer ? <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div> : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Switch({ checked, onCheckedChange, id, disabled, label }: { checked: boolean; onCheckedChange: (v: boolean) => void; id?: string; disabled?: boolean; label?: string }) {
  return (
    <S.Root id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} aria-label={label} className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border bg-surface-3 transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-50">
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[21px]" />
    </S.Root>
  );
}

export function Slider({ value, onValueChange, min = 0, max = 100, step = 1, label }: { value: number; onValueChange: (v: number) => void; min?: number; max?: number; step?: number; label?: string }) {
  return (
    <Sl.Root value={[value]} onValueChange={(v) => onValueChange(v[0])} min={min} max={max} step={step} aria-label={label} className="relative flex h-5 w-full touch-none select-none items-center">
      <Sl.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-surface-3">
        <Sl.Range className="absolute h-full bg-primary" />
      </Sl.Track>
      <Sl.Thumb className="block size-4 rounded-full border-2 border-primary bg-white shadow focus:outline-none focus:ring-2 focus:ring-ring" />
    </Sl.Root>
  );
}

export function Tabs({ value, onValueChange, items, className }: { value: string; onValueChange: (v: string) => void; items: { value: string; label: ReactNode }[]; className?: string }) {
  return (
    <T.Root value={value} onValueChange={onValueChange}>
      <T.List className={cn("inline-flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface-2 p-1 scrollbar-thin", className)}>
        {items.map((i) => (
          <T.Trigger key={i.value} value={i.value} className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-fg data-[state=active]:bg-surface data-[state=active]:text-fg data-[state=active]:shadow-card">
            {i.label}
          </T.Trigger>
        ))}
      </T.List>
    </T.Root>
  );
}
