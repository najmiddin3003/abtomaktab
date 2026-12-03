"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCheck, Clock, Expand, Lock, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, Kbd, Skeleton } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";
import type { TheorySessionView } from "@/lib/theory/types";
import { cn, formatDuration, shortId } from "@/lib/utils";
import { QuestionMedia } from "./question-media";
import { OptionsList, type OptionState } from "./options-list";

/**
 * Nazariy imtihon oynasi. Barcha holat serverda saqlanadi: sahifa yangilansa ham imtihon davom etadi,
 * vaqt server soati bo'yicha hisoblanadi, javoblarning to'g'riligi faqat yakunda ko'rsatiladi.
 */
export function TheoryExamRunner({ id }: { id: string }) {
  const router = useRouter();
  const [view, setView] = useState<TheorySessionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState(1);
  const [pending, setPending] = useState<Record<number, string>>({});
  const [confirmed, setConfirmed] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const offsetRef = useRef(0);
  const finishedRef = useRef(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const v = await api<TheorySessionView>(`/api/exams/theory/${id}`);
      offsetRef.current = new Date(v.serverNow).getTime() - Date.now();
      if (v.status !== "IN_PROGRESS") {
        finishedRef.current = true;
        router.replace(v.resultId ? `/results/theory/${v.resultId}` : "/history");
        return;
      }
      setView(v);
      const c: Record<number, string> = {};
      v.items.forEach((it) => it.selectedOptionId && (c[it.position] = it.selectedOptionId));
      setConfirmed(c);
      const firstOpen = v.items.find((it) => !it.selectedOptionId);
      setPos(firstOpen?.position ?? 1);
    } catch (e) {
      setError(e instanceof FetchError ? e.message : "Imtihonni yuklab bo'lmadi.");
    }
  }, [id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const remaining = view ? Math.max(0, Math.ceil((new Date(view.expiresAt).getTime() - (now + offsetRef.current)) / 1000)) : 0;

  const finish = useCallback(async () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinishing(true);
    try {
      const r = await api<{ resultId: string | null }>(`/api/exams/theory/${id}/finish`, { method: "POST" });
      router.replace(r.resultId ? `/results/theory/${r.resultId}` : "/history");
    } catch (e) {
      finishedRef.current = false;
      setFinishing(false);
      toast.error("Imtihonni yakunlab bo'lmadi", e instanceof FetchError ? e.message : "Internet aloqasini tekshirib, qayta urinib ko'ring.");
    }
  }, [id, router]);

  // Vaqt tugaganda avtomatik yakunlash
  useEffect(() => {
    if (view && remaining <= 0 && !finishedRef.current) {
      toast.warning("Imtihon vaqti tugadi", "Natijalar hisoblanmoqda.");
      void finish();
    }
  }, [remaining, view, finish]);

  // Sahifadan tasodifan chiqib ketishdan ogohlantirish
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (!finishedRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const item = view?.items.find((i) => i.position === pos);
  const answeredCount = Object.keys(confirmed).length;
  const total = view?.questionCount ?? 0;

  const confirm = useCallback(async () => {
    if (!item || confirmed[pos] || !pending[pos] || saving) return;
    setSaving(true);
    try {
      await api(`/api/exams/theory/${id}/answer`, { method: "POST", json: { position: pos, optionId: pending[pos] } });
      setConfirmed((c) => ({ ...c, [pos]: pending[pos] }));
      // Keyingi javobsiz savolga o'tish
      const next = view!.items.find((i) => i.position > pos && !confirmed[i.position]) ?? view!.items.find((i) => !confirmed[i.position] && i.position !== pos);
      if (next) setPos(next.position);
    } catch (e) {
      if (e instanceof FetchError && e.status === 409) {
        await load();
        return;
      }
      toast.error("Javob saqlanmadi", e instanceof FetchError ? e.message : "Internet aloqasini tekshiring — javob hali yuborilmagan.");
    } finally {
      setSaving(false);
    }
  }, [item, confirmed, pending, pos, saving, id, view, load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || finishOpen) return;
      const n = Number(e.key);
      if (n >= 1 && n <= item.question.options.length && !confirmed[pos]) {
        e.preventDefault();
        setPending((p) => ({ ...p, [pos]: item.question.options[n - 1].id }));
      } else if (e.key === "Enter") {
        e.preventDefault();
        void confirm();
      } else if (e.key === "ArrowRight") setPos((p) => Math.min(total, p + 1));
      else if (e.key === "ArrowLeft") setPos((p) => Math.max(1, p - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, pos, confirmed, confirm, total, finishOpen]);

  const stateOf = useMemo(
    () =>
      (oid: string): OptionState => {
        if (confirmed[pos]) return confirmed[pos] === oid ? "locked" : "idle";
        return pending[pos] === oid ? "selected" : "idle";
      },
    [confirmed, pending, pos],
  );

  if (error)
    return (
      <div className="mx-auto max-w-lg p-6">
        <EmptyState icon={<AlertTriangle className="h-6 w-6 text-warning" />} title="Imtihonni ochib bo'lmadi" description={error} action={<Button onClick={() => void load()}><RotateCcw className="h-4 w-4" /> Qayta urinish</Button>} />
      </div>
    );
  if (!view || !item)
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="aspect-video w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );

  const low = remaining <= 60;
  const title = view.mode === "TICKET" ? `Bilet №${view.ticketNo}` : view.mode === "FULL" ? "To'liq imtihon · nazariy qism" : "Nazariy imtihon";

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 p-3 sm:p-5">
      <header className="sticky top-0 z-20 -mx-3 flex flex-wrap items-center gap-3 border-b border-border bg-bg/90 px-3 py-3 backdrop-blur sm:-mx-5 sm:px-5">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-lg font-extrabold text-white" title="B toifa">B</span>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          <div className="text-xs text-muted">
            № {shortId(view.id)} · {view.pool === "EDUCATIONAL" ? "o'quv sinovi (tekshiruvdagi savollar)" : "tasdiqlangan savollar"}
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className={cn("flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono text-lg font-bold tabular-nums", low ? "border-danger bg-danger-soft text-danger" : "border-border bg-surface")} role="timer" aria-live={low ? "assertive" : "off"}>
            <Clock className="h-4 w-4" /> {formatDuration(remaining)}
          </div>
          <Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="To'liq ekran" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)}>
            <Expand className="h-4 w-4" />
          </Button>
          <Button variant="danger" onClick={() => setFinishOpen(true)} disabled={finishing}>
            <CheckCheck className="h-4 w-4" /> <span className="hidden sm:inline">Yakunlash</span>
          </Button>
        </div>
      </header>

      <div className="grid flex-1 gap-4 lg:grid-cols-[1fr_280px]">
        <AnimatePresence mode="wait">
          <motion.div key={pos} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.16 }} className="min-w-0">
            <Card className="space-y-4 p-4 sm:p-6">
              <div className="flex items-center gap-2">
                <Badge tone="primary">Savol {pos} / {total}</Badge>
                {confirmed[pos] && <Badge tone="neutral"><Lock className="h-3 w-3" /> Javob qabul qilindi</Badge>}
              </div>
              <h1 className="text-lg font-semibold leading-snug sm:text-xl">{item.question.text}</h1>
              <QuestionMedia q={item.question} />
              <OptionsList options={item.question.options} stateOf={stateOf} onSelect={(oid) => !confirmed[pos] && setPending((p) => ({ ...p, [pos]: oid }))} disabled={Boolean(confirmed[pos]) || saving} />
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button variant="outline" onClick={() => setPos((p) => Math.max(1, p - 1))} disabled={pos === 1}>
                  <ArrowLeft className="h-4 w-4" /> Oldingi
                </Button>
                {!confirmed[pos] ? (
                  <Button onClick={() => void confirm()} disabled={!pending[pos] || saving}>
                    <Lock className="h-4 w-4" /> Javobni tasdiqlash
                  </Button>
                ) : null}
                <Button variant={confirmed[pos] ? "primary" : "ghost"} onClick={() => setPos((p) => Math.min(total, p + 1))} disabled={pos === total}>
                  Keyingi <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
              <p className="hidden text-xs text-muted sm:block">
                <Kbd>1</Kbd>–<Kbd>{item.question.options.length}</Kbd> variantni tanlash, <Kbd>Enter</Kbd> tasdiqlash, <Kbd>←</Kbd> <Kbd>→</Kbd> savollar orasida. Tasdiqlangan javob o&apos;zgartirilmaydi.
              </p>
            </Card>
          </motion.div>
        </AnimatePresence>

        <aside className="space-y-3">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="font-semibold">Savollar</span>
              <span className="text-muted">{answeredCount} / {total} javob</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {view.items.map((it) => (
                <button
                  key={it.position}
                  onClick={() => setPos(it.position)}
                  aria-label={`${it.position}-savol${confirmed[it.position] ? ", javob berilgan" : ""}`}
                  aria-current={it.position === pos}
                  className={cn(
                    "h-10 rounded-lg text-sm font-semibold transition-colors",
                    it.position === pos && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
                    confirmed[it.position] ? "bg-primary text-white" : pending[it.position] ? "bg-primary-soft text-primary" : "bg-surface-2 text-muted hover:bg-surface-3",
                  )}
                >
                  {it.position}
                </button>
              ))}
            </div>
          </Card>
          <Card className="space-y-1 p-4 text-xs text-muted">
            <p>O&apos;tish sharti: kamida {total - view.maxMistakes} ta to&apos;g&apos;ri javob (ko&apos;pi bilan {view.maxMistakes} ta xato).</p>
            <p>Javoblarning to&apos;g&apos;riligi imtihon yakunida ko&apos;rsatiladi.</p>
            <p>Bu mustaqil o&apos;quv simulyatori — rasmiy imtihon o&apos;rnini bosmaydi.</p>
          </Card>
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link href="/theory/exam"><X className="h-4 w-4" /> Imtihondan chiqish (davom ettirish mumkin)</Link>
          </Button>
        </aside>
      </div>

      <Dialog
        open={finishOpen}
        onOpenChange={setFinishOpen}
        title="Imtihonni yakunlaysizmi?"
        description={
          total - answeredCount > 0
            ? `${total - answeredCount} ta savolga javob berilmagan. Javobsiz savollar xato hisoblanadi.`
            : "Barcha savollarga javob berildi."
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setFinishOpen(false)}>Davom etish</Button>
            <Button variant="danger" onClick={() => void finish()} disabled={finishing}>Yakunlash</Button>
          </>
        }
      />
    </div>
  );
}
