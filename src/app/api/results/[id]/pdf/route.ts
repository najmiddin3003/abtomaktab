import { NextResponse } from "next/server";
import { getVehicleSpec } from "@/features/simulator/vehicles";
import { route, rateLimit, type RouteCtx } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { prisma } from "@/lib/db";
import { renderResultPdf, type PdfInput } from "@/lib/pdf/result-pdf";
import { EXERCISE_TITLES, type ExerciseCode } from "@/features/simulator/track/types";
import { formatDate, formatMs } from "@/lib/utils";

const ST: Record<string, string> = { PASSED: "xatosiz", FAILED: "xato bilan", SKIPPED: "bajarilmadi", PENDING: "boshlanmadi", ACTIVE: "yakunlanmadi" };

/** Natijani PDF ko'rinishida yuklab olish (faqat natija egasi yoki administrator). */
export const GET = route<RouteCtx<{ id: string }>>(async (req, ctx) => {
  rateLimit(req, "pdf", 30, 60_000);
  const { id } = await ctx.params;
  if (!isObjectId(id)) throw Errors.notFound("Natija");
  const user = await requireUser();
  const r = await prisma.examResult.findUnique({ where: { id }, include: { user: { include: { profile: true } } } });
  if (!r || (r.userId !== user.id && user.role !== "ADMIN")) throw Errors.notFound("Natija");
  const name = r.user.profile?.displayName ?? (r.user.role === "GUEST" ? "Mehmon" : "Foydalanuvchi");
  const base: PdfInput = { heading: "", subtitle: "", passed: r.passed, verdict: r.passed ? "O'TDI" : "O'TMADI", meta: [["Foydalanuvchi", name], ["Sana", formatDate(r.createdAt)], ["Sarflangan vaqt", formatMs(r.timeSpentSec * 1000)]], sections: [], resultId: r.id };

  if (r.kind === "THEORY" && r.theorySessionId) {
    const s = await prisma.examSession.findUnique({ where: { id: r.theorySessionId }, include: { answers: { orderBy: { position: "asc" }, include: { question: { select: { code: true, text: true, options: true, ruleRef: true } } } } } });
    base.heading = s?.mode === "TICKET" ? `Nazariy test: bilet No ${s.ticketNo}` : s?.mode === "FULL" ? "To'liq imtihon: nazariy qism" : "Nazariy imtihon";
    base.subtitle = r.pool === "EDUCATIONAL" ? "O'quv sinovi - tekshiruvdagi (tasdiqlanmagan) savollar bilan" : "Tasdiqlangan savollar bilan";
    base.meta.push(["To'g'ri javoblar", `${r.correct}/${r.total}`], ["Xatolar", String((r.wrong ?? 0) + (r.unanswered ?? 0))], ["Natija", `${Math.round(r.scorePercent)}%`]);
    base.sections.push({
      title: "Savollar bo'yicha",
      lines: (s?.answers ?? []).map((a) => {
        const correct = a.question.options.find((o) => o.isCorrect);
        const chosen = a.question.options.find((o) => o.id === a.selectedOptionId);
        const ok = !!a.isCorrect;
        return { text: `${a.position}. [${ok ? "+" : a.selectedOptionId ? "x" : "-"}] ${a.question.text}${ok ? "" : ` | Javobingiz: ${chosen?.text ?? "javob berilmagan"} | To'g'ri: ${correct?.text ?? ""}`}`, tone: ok ? ("ok" as const) : ("bad" as const) };
      }),
    });
  } else if (r.kind === "PRACTICAL" && r.practicalSessionId) {
    const s = await prisma.practicalSession.findUnique({ where: { id: r.practicalSessionId }, include: { exercises: { orderBy: { order: "asc" } }, events: { orderBy: { tMs: "asc" }, include: { rule: { select: { titleUz: true } } } }, track: { select: { name: true } } } });
    base.heading = s?.mode === "FULL" ? "To'liq imtihon: amaliy qism (3D)" : "Amaliy imtihon (3D virtual avtodrom)";
    base.subtitle = `${s?.track.name ?? ""} - ${getVehicleSpec(s?.vehicle).name}, ${s?.transmission === "MT" ? "mexanik" : "avtomat"} uzatmalar qutisi`;
    base.meta.push(["Jarima ballari", String(r.penaltyPoints ?? 0)], ["Xatosiz mashqlar", `${Math.round(r.scorePercent)}%`]);
    base.sections.push({ title: "Mashqlar", rows: (s?.exercises ?? []).map((e) => [`${e.order}. ${EXERCISE_TITLES[e.code as ExerciseCode] ?? e.code}`, `${ST[e.status] ?? e.status}${e.penalty ? `, ${e.penalty} ball` : ""}`] as [string, string]) });
    base.sections.push({ title: "Qayd etilgan xatolar", lines: s?.events.length ? s.events.map((e) => ({ text: `${formatMs(e.tMs)} - ${e.rule.titleUz}${e.message ? ` (${e.message})` : ""}: +${e.points}`, tone: "bad" as const })) : [{ text: "Xatolar qayd etilmagan.", tone: "ok" as const }] });
  } else {
    base.heading = "To'liq imtihon (nazariy + amaliy)";
    base.subtitle = "Yakuniy natija";
    if (r.total) base.meta.push(["Nazariy qism", `${r.correct}/${r.total}`]);
    base.meta.push(["Amaliy qism jarima ballari", r.penaltyPoints !== null ? String(r.penaltyPoints) : "topshirilmagan"]);
  }
  const bytes = await renderResultPdf(base);
  return new NextResponse(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="avtoexam-natija-${r.id.slice(-8)}.pdf"`, "cache-control": "private, no-store" },
  });
});
