import "server-only";
import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { Errors } from "@/lib/errors";
import { getPracticalSettings } from "@/lib/settings";
import { refreshFullExamExpiry } from "@/lib/theory/service";
import { PENALTY_SOURCE_NOTE } from "@/config/penalties";
import { DEFAULT_TRACK } from "@/features/simulator/track/default-track";
import { buildTrack, exerciseList } from "@/features/simulator/track/builder";
import { trackConfigSchema } from "@/features/simulator/track/schema";
import type { TrackConfig } from "@/features/simulator/track/types";
import type { PracticalConfig, PracticalFinishInput, PracticalModeT, PracticalResultView, PracticalSessionStart } from "./types";
import { getVehicleSpec, type VehicleId } from "@/features/simulator/vehicles";
import { verifyPracticalRun, type ServerEvent } from "./verify";

interface StoredReplay {
  seed: number;
  trackConfig: TrackConfig;
  frames?: PracticalFinishInput["replay"];
  issues?: string[];
  serverDetected?: number;
  finishReason?: string;
  health?: PracticalFinishInput["health"];
  autopilot?: boolean;
}

/** Faol trassa (standart), jarima qoidalari va sozlamalar */
export async function getPracticalConfig(): Promise<PracticalConfig> {
  const [trackRow, rules, settings] = await Promise.all([
    prisma.drivingTrack.findFirst({ where: { active: true }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] }),
    prisma.penaltyRule.findMany({ where: { active: true }, orderBy: { points: "desc" } }),
    getPracticalSettings(),
  ]);
  let config: TrackConfig = DEFAULT_TRACK;
  if (trackRow) {
    const parsed = trackConfigSchema.safeParse(trackRow.config);
    if (parsed.success) config = parsed.data;
  }
  return {
    track: trackRow
      ? { id: trackRow.id, slug: trackRow.slug, name: trackRow.name, version: trackRow.version, config }
      : { id: "", slug: DEFAULT_TRACK.slug, name: DEFAULT_TRACK.name, version: DEFAULT_TRACK.version, config },
    penalties: rules.map((r) => ({ code: r.code, titleUz: r.titleUz, points: r.points, severity: r.severity, isOfficial: r.isOfficial, description: r.description })),
    settings,
    penaltySourceNote: PENALTY_SOURCE_NOTE,
  };
}

export async function startPracticalSession(
  userId: string,
  input: { mode: PracticalModeT; exerciseCode?: string; transmission: "AT" | "MT"; vehicle: VehicleId; fullExamId?: string },
): Promise<PracticalSessionStart> {
  const cfg = await getPracticalConfig();
  if (!cfg.track.id) throw Errors.conflict("Avtodrom trassasi ma'lumotlar bazasida topilmadi. Administrator seed skriptini ishga tushirishi kerak.");
  const built = buildTrack(cfg.track.config);
  let exerciseCode: string | null = null;
  if (input.mode === "EXERCISE") {
    const ex = exerciseList(built).find((e) => e.code === input.exerciseCode);
    if (!ex) throw Errors.badRequest("Bunday mashq trassada mavjud emas.");
    exerciseCode = ex.code;
  }
  let fullExamId: string | null = null;
  if (input.mode === "FULL") {
    if (!input.fullExamId) throw Errors.badRequest("To'liq imtihon identifikatori ko'rsatilmagan.");
    const fe = await prisma.fullExam.findFirst({ where: { id: input.fullExamId, userId } });
    if (!fe) throw Errors.notFound("To'liq imtihon");
    const active = await refreshFullExamExpiry(fe.id);
    if (!active || fe.status !== "PRACTICAL") throw Errors.conflict("Amaliy qism faqat nazariy imtihon muvaffaqiyatli topshirilgandan keyin va belgilangan muddat ichida ochiq.");
    if (fe.practicalSessionId) {
      const prev = await prisma.practicalSession.findUnique({ where: { id: fe.practicalSessionId } });
      if (prev && prev.status !== "IN_PROGRESS") throw Errors.conflict("Bu to'liq imtihonning amaliy qismi allaqachon topshirilgan.");
      // Bir daqiqadan ko'proq davom etgan urinishni tark etish — urinish bekor qilinadi
      if (prev && Date.now() - prev.startedAt.getTime() > 60_000) {
        await abandonFullExamAttempt(prev.id, fe.id, userId);
        throw Errors.conflict("Oldingi amaliy urinish yakunlanmasdan tark etilgan — to'liq imtihon o'tilmagan deb hisoblandi.");
      }
      if (prev) await prisma.practicalSession.update({ where: { id: prev.id }, data: { status: "ABORTED", finishedAt: new Date() } });
    }
    fullExamId = fe.id;
  }
  const seed = randomInt(1, 2 ** 31 - 1);
  const replay: StoredReplay = { seed, trackConfig: cfg.track.config };
  const s = await prisma.practicalSession.create({
    data: {
      userId,
      trackId: cfg.track.id,
      trackVersion: cfg.track.version,
      mode: input.mode,
      exerciseCode,
      transmission: input.transmission,
      vehicle: input.vehicle,
      replay: replay as unknown as Prisma.InputJsonValue,
    },
  });
  if (fullExamId) await prisma.fullExam.update({ where: { id: fullExamId }, data: { practicalSessionId: s.id } });
  return {
    ...cfg,
    id: s.id,
    mode: input.mode,
    exerciseCode,
    transmission: input.transmission,
    vehicle: input.vehicle,
    seed,
    startedAt: s.startedAt.toISOString(),
    serverNow: new Date().toISOString(),
    fullExamId,
  };
}

async function abandonFullExamAttempt(sessionId: string, fullExamId: string, userId: string) {
  const now = new Date();
  const lock = await prisma.practicalSession.updateMany({ where: { id: sessionId, status: "IN_PROGRESS" }, data: { status: "ABORTED", finishedAt: now, passed: false } });
  if (lock.count === 0) return;
  await prisma.fullExam.update({ where: { id: fullExamId }, data: { status: "FAILED", finishedAt: now } });
  await prisma.examResult.create({ data: { userId, kind: "PRACTICAL", practicalSessionId: sessionId, fullExamId, scorePercent: 0, passed: false, timeSpentSec: Math.round((now.getTime() - (await prisma.practicalSession.findUniqueOrThrow({ where: { id: sessionId } })).startedAt.getTime()) / 1000) } });
  await prisma.examResult.create({ data: { userId, kind: "FULL", fullExamId, scorePercent: 0, passed: false, timeSpentSec: 0 } });
}

export async function finishPracticalSession(sessionId: string, userId: string, input: PracticalFinishInput) {
  const s = await prisma.practicalSession.findFirst({ where: { id: sessionId, userId } });
  if (!s) throw Errors.notFound("Amaliy sessiya");
  if (s.status !== "IN_PROGRESS") {
    const r = await prisma.examResult.findFirst({ where: { practicalSessionId: s.id, kind: "PRACTICAL" }, select: { id: true } });
    return { id: s.id, resultId: r?.id ?? null, already: true };
  }
  const stored = (s.replay ?? {}) as unknown as StoredReplay;
  const parsedCfg = trackConfigSchema.safeParse(stored.trackConfig);
  if (!parsedCfg.success) throw Errors.conflict("Sessiya trassasi konfiguratsiyasi buzilgan.");
  const track = buildTrack(parsedCfg.data);
  const settings = await getPracticalSettings();
  const mode = s.mode as PracticalModeT;
  const exerciseModule = s.exerciseCode ? track.modules.find((m) => m.code === s.exerciseCode)?.index : undefined;

  const finishedAt = new Date();
  const v = verifyPracticalRun(track, input, { mode, exerciseModule, wallElapsedMs: finishedAt.getTime() - s.startedAt.getTime(), speedLimitKmh: settings.speedLimitKmh, vehicle: getVehicleSpec(s.vehicle) });

  // Qulf: bir vaqtda ikki marta yakunlashning oldini olish
  const lock = await prisma.practicalSession.updateMany({ where: { id: s.id, status: "IN_PROGRESS" }, data: { status: v.fatal || input.aborted ? "ABORTED" : "FINISHED", finishedAt } });
  if (lock.count === 0) {
    const r = await prisma.examResult.findFirst({ where: { practicalSessionId: s.id, kind: "PRACTICAL" }, select: { id: true } });
    return { id: s.id, resultId: r?.id ?? null, already: true };
  }

  const rules = new Map((await prisma.penaltyRule.findMany({ where: { active: true } })).map((r) => [r.code, r]));
  const issues = [...v.issues];
  const all: (ServerEvent & { server: boolean })[] = [...v.events.map((e) => ({ ...e, server: false })), ...v.extraEvents.map((e) => ({ ...e, server: true }))];
  const events = all.filter((e) => {
    if (rules.has(e.code)) return true;
    issues.push(`Noma'lum yoki o'chirilgan qoida kodi e'tiborsiz qoldirildi: ${e.code}`);
    return false;
  });
  if (v.fatal) issues.unshift(v.fatal);

  const exMods = track.modules.filter((m) => m.code && (mode !== "EXERCISE" || m.index === exerciseModule));
  const clientEx = new Map(input.exercises.map((e) => [e.module, e]));
  const exRows = exMods.map((m, i) => {
    const penalty = events.filter((e) => e.module === m.index).reduce((sum, e) => sum + (rules.get(e.code)?.points ?? 0), 0);
    const ce = clientEx.get(m.index);
    const done = !v.fatal && v.completed.has(m.index);
    const status = done ? (penalty > 0 ? "FAILED" : "PASSED") : v.skipped.has(m.index) || ce?.status === "ACTIVE" ? "FAILED" : "SKIPPED";
    return { sessionId: s.id, code: m.code as string, order: i + 1, status: status as "PASSED" | "FAILED" | "SKIPPED", startedAtMs: ce?.startedAtMs ?? null, finishedAtMs: done ? (ce?.finishedAtMs ?? null) : null, penalty, module: m.index };
  });
  const penaltyTotal = events.reduce((sum, e) => sum + (rules.get(e.code)?.points ?? 0), 0);
  const allCompleted = exRows.every((r) => v.completed.has(r.module));
  let passed: boolean | null = null;
  if (mode === "EXAM" || mode === "FULL") passed = !v.fatal && !input.aborted && allCompleted && penaltyTotal < settings.failThreshold;
  else if (mode === "EXERCISE") passed = !v.fatal && !input.aborted && allCompleted && penaltyTotal === 0;
  // Avtopilot bilan bajarilgan urinish "o'tdi" hisoblanmaydi (imtihonda umuman taqiqlangan)
  if (input.autopilot === true && passed !== null) {
    passed = false;
    issues.push(mode === "EXAM" || mode === "FULL" ? "Imtihonda avtopilot ishlatilgan — natija hisoblanmaydi." : "Mashq avtopilot yordamida bajarilgan — o'quv namoyishi sifatida saqlandi.");
  }

  if (events.length) {
    await prisma.practicalEvent.createMany({
      data: events.map((e) => {
        const r = rules.get(e.code)!;
        return { sessionId: s.id, exerciseCode: e.exerciseCode, ruleCode: e.code, points: r.points, severity: r.severity, tMs: Math.max(0, Math.round(e.tMs)), x: e.x, z: e.z, message: e.server ? (e.message ?? "Server tekshiruvi") : (e.message ?? null) };
      }),
    });
  }
  if (exRows.length) await prisma.practicalExercise.createMany({ data: exRows.map(({ module: _m, ...r }) => r) });

  const replay: StoredReplay = { ...stored, frames: input.replay, issues, serverDetected: v.extraEvents.length, finishReason: input.reason, health: input.health, autopilot: input.autopilot === true };
  await prisma.practicalSession.update({
    where: { id: s.id },
    data: { durationMs: input.durationMs, penaltyTotal, passed, replay: replay as unknown as Prisma.InputJsonValue },
  });

  let resultId: string | null = null;
  const timeSpentSec = Math.round(input.durationMs / 1000);
  const scorePercent = exRows.length ? Math.round((exRows.filter((r) => r.status === "PASSED").length / exRows.length) * 100) : 0;
  if (mode === "EXAM" || mode === "FULL") {
    const fe = mode === "FULL" ? await prisma.fullExam.findFirst({ where: { practicalSessionId: s.id, userId } }) : null;
    const r = await prisma.examResult.create({ data: { userId, kind: "PRACTICAL", practicalSessionId: s.id, fullExamId: fe?.id ?? null, penaltyPoints: penaltyTotal, scorePercent, passed: passed === true, timeSpentSec } });
    resultId = r.id;
    if (fe && fe.status === "PRACTICAL") {
      await prisma.fullExam.update({ where: { id: fe.id }, data: { status: passed ? "PASSED" : "FAILED", finishedAt } });
      const theory = fe.theorySessionId ? await prisma.examResult.findFirst({ where: { theorySessionId: fe.theorySessionId, kind: "THEORY" } }) : null;
      await prisma.examResult.create({
        data: {
          userId,
          kind: "FULL",
          fullExamId: fe.id,
          scorePercent: Math.round(((theory?.scorePercent ?? 0) + scorePercent) / 2),
          passed: passed === true && (theory?.passed ?? false),
          timeSpentSec: (theory?.timeSpentSec ?? 0) + timeSpentSec,
          total: theory?.total,
          correct: theory?.correct,
          wrong: theory?.wrong,
          unanswered: theory?.unanswered,
          penaltyPoints: penaltyTotal,
        },
      });
    }
  }
  return { id: s.id, resultId, already: false, passed, penaltyTotal, issues };
}

export async function getPracticalResultView(id: string, viewer: { id: string; role: string }): Promise<PracticalResultView | null> {
  const s = await prisma.practicalSession.findUnique({
    where: { id },
    include: { exercises: { orderBy: { order: "asc" } }, events: { orderBy: { tMs: "asc" }, include: { rule: { select: { titleUz: true } } } }, track: { select: { name: true } }, results: { where: { kind: "PRACTICAL" }, select: { id: true } }, fullExams: { select: { id: true } } },
  });
  if (!s) return null;
  if (s.userId !== viewer.id && viewer.role !== "ADMIN") return null;
  const stored = (s.replay ?? {}) as unknown as StoredReplay;
  const cfg = trackConfigSchema.safeParse(stored.trackConfig);
  const settings = await getPracticalSettings();
  return {
    id: s.id,
    mode: s.mode as PracticalModeT,
    status: s.status,
    exerciseCode: s.exerciseCode,
    transmission: s.transmission,
    vehicle: getVehicleSpec(s.vehicle).id,
    startedAt: s.startedAt.toISOString(),
    finishedAt: s.finishedAt?.toISOString() ?? null,
    durationMs: s.durationMs,
    penaltyTotal: s.penaltyTotal,
    passed: s.passed,
    failThreshold: settings.failThreshold,
    resultId: s.results[0]?.id ?? null,
    fullExamId: s.fullExams[0]?.id ?? null,
    track: { name: s.track.name, version: s.trackVersion, config: cfg.success ? cfg.data : DEFAULT_TRACK },
    exercises: s.exercises.map((e) => ({ code: e.code, order: e.order, status: e.status, startedAtMs: e.startedAtMs, finishedAtMs: e.finishedAtMs, penalty: e.penalty })),
    events: s.events.map((e) => ({ ruleCode: e.ruleCode, title: e.rule.titleUz, points: e.points, severity: e.severity, tMs: e.tMs, x: e.x, z: e.z, exerciseCode: e.exerciseCode, message: e.message })),
    replay: stored.frames ?? [],
    verification: { issues: stored.issues ?? [], serverDetected: stored.serverDetected ?? 0 },
    health: stored.health ?? null,
    autopilotUsed: stored.autopilot === true,
    penaltySourceNote: PENALTY_SOURCE_NOTE,
  };
}
