"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, CheckCircle2, Flag, RotateCcw, Shuffle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, Kbd, Progress, Skeleton, Textarea } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { api, FetchError } from "@/lib/fetcher";
import type { AnswerFeedback, PublicQuestion } from "@/lib/theory/types";
import { cn } from "@/lib/utils";
import { QuestionMedia } from "./question-media";
import { OptionsList, type OptionState } from "./options-list";

export type PracticeMode = "LEARN" | "TOPIC" | "TICKET" | "MARATHON" | "MISTAKES" | "SAVED";

interface Answered extends AnswerFeedback {
  optionId: string;
}

export function StatusBadge({ status }: { status: PublicQuestion["status"] }) {
  if (status === "APPROVED") return <Badge tone="success">Tasdiqlangan</Badge>;
  return (
    <Badge tone="warning" title="Mustaqil tuzilgan o'quv savoli — administrator tekshiruvida. Rasmiy imtihon savoli emas.">
      O&apos;quv savoli · tekshiruvda
    </Badge>
  );
}

export function PracticeRunner({ mode, category, ticket, emptyTitle, emptyText }: { mode: PracticeMode; category?: string; ticket?: number; emptyTitle?: string; emptyText?: string }) {
  const [ids, setIds] = useState<string[] | null>(null);
  const [cache, setCache] = useState<Record<string, PublicQuestion>>({});
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answered>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState("");
  const [shuffleOn, setShuffleOn] = useState(false);
  const loadingRef = useRef(new Set<string>());

  const load = useCallback(async () => {
    setError(null);
    setIds(null);
    setAnswers({});
    setIdx(0);
    const qs = new URLSearchParams({ mode });
    if (category) qs.set("category", category);
    if (ticket) qs.set("ticket", String(ticket));
    if (shuffleOn) qs.set("shuffle", "1");
    try {
      const r = await api<{ ids: string[]; questions: PublicQuestion[]; saved: string[] }>(`/api/practice/questions?${qs}`);
      setCache((c) => ({ ...c, ...Object.fromEntries(r.questions.map((q) => [q.id, q])) }));
      setSaved(new Set(r.saved));
      setIds(r.ids);
    } catch (e) {
      setError(e instanceof FetchError ? e.message : "Savollarni yuklab bo'lmadi.");
    }
  }, [mode, category, ticket, shuffleOn]);

  useEffect(() => {
    void load();
  }, [load]);

  // Joriy savoldan keyingi 20 tasini oldindan yuklash
  useEffect(() => {
    if (!ids) return;
    const need = ids.slice(idx, idx + 20).filter((id) => !cache[id] && !loadingRef.current.has(id));
    if (!need.length) return;
    need.forEach((id) => loadingRef.current.add(id));
    api<{ questions: PublicQuestion[] }>(`/api/practice/questions?ids=${need.join(",")}`)
      .then((r) => setCache((c) => ({ ...c, ...Object.fromEntries(r.questions.map((q) => [q.id, q])) })))
      .catch(() => toast.error("Savollarni yuklashda xatolik", "Internet aloqasini tekshiring."))
      .finally(() => need.forEach((id) => loadingRef.current.delete(id)));
  }, [ids, idx, cache]);

  const qid = ids?.[idx];
  const q = qid ? cache[qid] : undefined;
  const ans = qid ? answers[qid] : undefined;

  const stats = useMemo(() => {
    const vals = Object.values(answers);
    return { done: vals.length, correct: vals.filter((a) => a.correct).length, wrong: vals.filter((a) => !a.correct).length };
  }, [answers]);

  const choose = useCallback(
    async (optionId: string) => {
      if (!q || answers[q.id] || busy) return;
      setBusy(true);
      try {
        const r = await api<AnswerFeedback>("/api/practice/answer", { method: "POST", json: { questionId: q.id, optionId, mode } });
        setAnswers((a) => ({ ...a, [q.id]: { ...r, optionId } }));
      } catch (e) {
        toast.error("Javob saqlanmadi", e instanceof FetchError ? e.message : undefined);
      } finally {
        setBusy(false);
      }
    },
    [q, answers, busy, mode],
  );

  const go = useCallback((d: number) => setIdx((i) => Math.max(0, Math.min((ids?.length ?? 1) - 1, i + d))), [ids]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (reportOpen || (e.target as HTMLElement)?.closest("input,textarea,select")) return;
      const n = Number(e.key);
      if (q && n >= 1 && n <= q.options.length) {
        e.preventDefault();
        void choose(q.options[n - 1].id);
      } else if (e.key === "ArrowRight" || (e.key === "Enter" && ans)) {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [q, ans, choose, go, reportOpen]);

  async function toggleSave() {
    if (!q) return;
    try {
      const r = await api<{ saved: boolean }>("/api/saved", { method: "POST", json: { questionId: q.id } });
      setSaved((s) => {
        const n = new Set(s);
        if (r.saved) n.add(q.id);
        else n.delete(q.id);
        return n;
      });
      toast.success(r.saved ? "Savol saqlandi" : "Saqlanganlardan olib tashlandi");
    } catch (e) {
      toast.error("Amal bajarilmadi", e instanceof FetchError ? e.message : undefined);
    }
  }

  async function sendReport() {
    if (!q) return;
    try {
      await api("/api/reports", { method: "POST", json: { questionId: q.id, message: reportText } });
      toast.success("Xabaringiz yuborildi", "Administrator savolni tekshiradi.");
      setReportOpen(false);
      setReportText("");
    } catch (e) {
      toast.error("Xabar yuborilmadi", e instanceof FetchError ? e.message : undefined);
    }
  }

  if (error)
    return (
      <EmptyState
        icon={<AlertTriangle className="h-6 w-6 text-warning" />}
        title="Yuklashda xatolik"
        description={error}
        action={<Button onClick={() => void load()}><RotateCcw className="h-4 w-4" /> Qayta urinish</Button>}
      />
    );
  if (!ids) return <PracticeSkeleton />;
  if (ids.length === 0)
    return <EmptyState title={emptyTitle ?? "Savollar topilmadi"} description={emptyText} action={<Button asChild variant="outline"><Link href="/theory/topics">Mavzular bo&apos;yicha mashq</Link></Button>} />;

  const stateOf = (id: string): OptionState => {
    if (!ans) return "idle";
    if (id === ans.correctOptionId) return id === ans.optionId ? "correct" : "missed";
    if (id === ans.optionId) return "wrong";
    return "idle";
  };
  const finishedAll = stats.done === ids.length;

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-semibold text-muted">
            Savol <span className="text-fg">{idx + 1}</span> / {ids.length}
          </span>
          <Progress value={((idx + 1) / ids.length) * 100} className="h-1.5 max-w-xs flex-1" />
          {mode !== "MARATHON" && mode !== "TICKET" && (
            <Button size="sm" variant={shuffleOn ? "secondary" : "ghost"} onClick={() => setShuffleOn((s) => !s)} aria-pressed={shuffleOn}>
              <Shuffle className="h-4 w-4" /> Aralashtirish
            </Button>
          )}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={qid} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
            {!q ? (
              <PracticeSkeleton />
            ) : (
              <Card className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="primary">{q.category.nameUz}</Badge>
                  <StatusBadge status={q.status} />
                  <span className="ml-auto font-mono text-xs text-muted">{q.code}</span>
                </div>
                <h2 className="text-lg font-semibold leading-snug sm:text-xl">{q.text}</h2>
                <QuestionMedia q={q} />
                <OptionsList options={q.options} stateOf={stateOf} onSelect={(id) => void choose(id)} disabled={Boolean(ans) || busy} />
                {ans && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className={cn("rounded-xl border p-4", ans.correct ? "border-success/40 bg-success-soft" : "border-danger/40 bg-danger-soft")}>
                    <div className="mb-1 flex items-center gap-2 font-semibold">
                      {ans.correct ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-danger" />}
                      {ans.correct ? "To'g'ri javob" : "Noto'g'ri javob"}
                    </div>
                    <p className="text-sm leading-relaxed text-fg/90">{ans.explanation}</p>
                    {ans.ruleRef && <p className="mt-2 text-xs text-muted">Manba: {ans.ruleRef}</p>}
                  </motion.div>
                )}
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Button variant="outline" onClick={() => go(-1)} disabled={idx === 0}>
                    <ArrowLeft className="h-4 w-4" /> Oldingi
                  </Button>
                  <Button onClick={() => go(1)} disabled={idx >= ids.length - 1}>
                    Keyingi <ArrowRight className="h-4 w-4" />
                  </Button>
                  <div className="ml-auto flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => void toggleSave()} aria-label="Savolni saqlash">
                      {saved.has(q.id) ? <BookmarkCheck className="h-4 w-4 text-primary" /> : <Bookmark className="h-4 w-4" />}
                      <span className="hidden sm:inline">{saved.has(q.id) ? "Saqlangan" : "Saqlash"}</span>
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
                      <Flag className="h-4 w-4" /> <span className="hidden sm:inline">Xatolik haqida xabar</span>
                    </Button>
                  </div>
                </div>
                <p className="hidden text-xs text-muted sm:block">
                  Klaviatura: <Kbd>1</Kbd>–<Kbd>{q.options.length}</Kbd> javob, <Kbd>←</Kbd> <Kbd>→</Kbd> savollar orasida, <Kbd>Enter</Kbd> keyingisi.
                </p>
              </Card>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <aside className="space-y-4">
        <Card className="p-4">
          <div className="mb-3 text-sm font-semibold">Joriy mashg&apos;ulot</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-surface-2 p-2"><div className="text-lg font-bold">{stats.done}</div><div className="text-[11px] text-muted">javob</div></div>
            <div className="rounded-lg bg-success-soft p-2"><div className="text-lg font-bold text-success">{stats.correct}</div><div className="text-[11px] text-muted">to&apos;g&apos;ri</div></div>
            <div className="rounded-lg bg-danger-soft p-2"><div className="text-lg font-bold text-danger">{stats.wrong}</div><div className="text-[11px] text-muted">xato</div></div>
          </div>
          {finishedAll && (
            <div className="mt-3 rounded-lg border border-primary/30 bg-primary-soft p-3 text-sm">
              Barcha savollar yakunlandi: {stats.correct} / {ids.length} to&apos;g&apos;ri.
              <Button size="sm" className="mt-2 w-full" onClick={() => void load()}><RotateCcw className="h-4 w-4" /> Qaytadan boshlash</Button>
            </div>
          )}
        </Card>
        <Card className="p-4">
          <div className="mb-3 text-sm font-semibold">Savollar</div>
          <div className="grid max-h-72 grid-cols-8 gap-1.5 overflow-y-auto pr-1 xl:grid-cols-6">
            {ids.map((id, i) => {
              const a = answers[id];
              return (
                <button
                  key={id}
                  onClick={() => setIdx(i)}
                  aria-label={`${i + 1}-savol`}
                  className={cn(
                    "h-8 rounded-md text-xs font-semibold transition-colors",
                    i === idx && "ring-2 ring-primary",
                    !a && "bg-surface-2 text-muted hover:bg-surface-3",
                    a?.correct && "bg-success text-white",
                    a && !a.correct && "bg-danger text-white",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </Card>
      </aside>

      <Dialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        title="Savoldagi xatolik haqida xabar"
        description="Matn, rasm yoki javobdagi noaniqlikni qisqacha yozing. Xabar administratorga yuboriladi."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReportOpen(false)}>Bekor qilish</Button>
            <Button onClick={() => void sendReport()} disabled={reportText.trim().length < 5}>Yuborish</Button>
          </>
        }
      >
        <Textarea value={reportText} onChange={(e) => setReportText(e.target.value)} maxLength={1000} placeholder="Masalan: rasmda B avtomobili boshqa yo'nalishda ko'rsatilgan..." />
      </Dialog>
    </div>
  );
}

export function PracticeSkeleton() {
  return (
    <Card className="space-y-4 p-6">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-7 w-3/4" />
      <Skeleton className="aspect-video w-full" />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </Card>
  );
}
