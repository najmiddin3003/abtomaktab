import "server-only";
import { Prisma, type QuestionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { newObjectId } from "@/lib/ids";
import { Errors } from "@/lib/errors";
import { questionInputSchema, type QuestionInput } from "@/lib/validation";

// ---------------- CSV ----------------

/** RFC 4180 CSV o'quvchi (qo'shtirnoq, qator ichidagi yangi qator, "" qochirish). Ajratuvchi: , yoki ; (avtomatik). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.slice(0, src.indexOf("\n") === -1 ? src.length : src.indexOf("\n"));
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === "") q = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

/** CSV katak: qochirish va jadval dasturlarida formula sifatida bajarilishining oldini olish */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_COLUMNS = ["code", "category", "difficulty", "text", "option1", "option2", "option3", "option4", "option5", "correct", "explanation", "ruleRef", "source", "signCode", "imageUrl", "status", "ticketNo", "ticketPos"] as const;

/** CSV qatorlarini import sxemasiga keltirish (correct — 1 dan boshlanadigan raqam) */
export function csvToInputs(text: string): unknown[] {
  const rows = parseCsv(text);
  if (rows.length < 2) throw Errors.badRequest("CSV faylda sarlavha va kamida bitta qator bo'lishi kerak.");
  const head = rows[0].map((h) => h.trim());
  for (const req of ["code", "category", "text", "option1", "option2", "correct", "explanation"]) {
    if (!head.includes(req)) throw Errors.badRequest(`CSV sarlavhasida «${req}» ustuni yo'q.`);
  }
  const unq = (s: string) => (s.startsWith("'") && /^'[=+\-@]/.test(s) ? s.slice(1) : s);
  return rows.slice(1).map((r) => {
    const get = (k: string) => {
      const i = head.indexOf(k);
      return i === -1 ? "" : unq((r[i] ?? "").trim());
    };
    const options = ["option1", "option2", "option3", "option4", "option5"].map(get).filter(Boolean);
    const num = (k: string) => (get(k) ? Number(get(k)) : null);
    return {
      code: get("code"),
      category: get("category"),
      difficulty: num("difficulty") ?? 2,
      text: get("text"),
      options,
      correctIndex: (num("correct") ?? 0) - 1,
      explanation: get("explanation"),
      ruleRef: get("ruleRef") || null,
      source: get("source") || null,
      signCode: get("signCode") || null,
      imageUrl: get("imageUrl") || null,
      status: get("status") || undefined,
      ticketNo: num("ticketNo"),
      ticketPos: num("ticketPos"),
    };
  });
}

// ---------------- Saqlash ----------------

export interface ImportRowResult {
  row: number;
  code: string;
  action: "create" | "update" | "skip" | "error";
  message?: string;
}

async function lookupMaps() {
  const [cats, sources] = await Promise.all([
    prisma.category.findMany({ select: { id: true, slug: true, nameUz: true } }),
    prisma.questionSource.findMany({ select: { id: true, name: true } }),
  ]);
  const cat = new Map<string, string>();
  for (const c of cats) {
    cat.set(c.slug.toLowerCase(), c.id);
    cat.set(c.nameUz.toLowerCase(), c.id);
  }
  return { cat, src: new Map(sources.map((s) => [s.name.toLowerCase(), s.id])) };
}

type Maps = Awaited<ReturnType<typeof lookupMaps>>;

function buildData(input: QuestionInput, maps: Maps, existingOptionIds: string[], status: QuestionStatus, adminId: string) {
  const categoryId = maps.cat.get(input.category.toLowerCase());
  if (!categoryId) throw Errors.badRequest(`«${input.category}» mavzusi topilmadi.`);
  const sourceId = input.source ? maps.src.get(input.source.toLowerCase()) ?? null : null;
  return {
    text: input.text,
    explanation: input.explanation,
    categoryId,
    difficulty: input.difficulty,
    ruleRef: input.ruleRef ?? null,
    sourceId,
    signCode: input.signCode ?? null,
    imageUrl: input.imageUrl ?? null,
    ...(input.scene !== undefined ? { scene: (input.scene ?? Prisma.DbNull) as Prisma.InputJsonValue } : {}),
    animated: input.animated ?? false,
    status,
    ...(status === "APPROVED" ? { verifiedAt: new Date(), verifiedById: adminId } : { verifiedAt: null, verifiedById: null }),
    ticketNo: input.ticketNo ?? null,
    ticketPos: input.ticketPos ?? null,
    // Variant identifikatorlari pozitsiya bo'yicha saqlanadi — avvalgi javoblar tarixi buzilmaydi.
    options: input.options.map((text, i) => ({ id: existingOptionIds[i] ?? newObjectId(), position: i + 1, text, isCorrect: i === input.correctIndex })),
  };
}

export async function saveQuestion(input: QuestionInput, opts: { id?: string; adminId: string }) {
  const maps = await lookupMaps();
  const status = input.status ?? "REVIEW";
  if (opts.id) {
    const before = await prisma.question.findUnique({ where: { id: opts.id } });
    if (!before) throw Errors.notFound("Savol");
    if (before.code !== input.code && (await prisma.question.findUnique({ where: { code: input.code } }))) throw Errors.conflict("Bu kod bilan savol mavjud.");
    const data = buildData(input, maps, before.options.map((o) => o.id), status, opts.adminId);
    // Holat o'zgarmagan bo'lsa, avvalgi tasdiqlash ma'lumoti saqlanadi
    if (before.status === "APPROVED" && status === "APPROVED") Object.assign(data, { verifiedAt: before.verifiedAt, verifiedById: before.verifiedById });
    const after = await prisma.question.update({ where: { id: opts.id }, data: { ...data, code: input.code } });
    return { before, after };
  }
  if (await prisma.question.findUnique({ where: { code: input.code } })) throw Errors.conflict("Bu kod bilan savol mavjud.");
  const after = await prisma.question.create({ data: { ...buildData(input, maps, [], status, opts.adminId), code: input.code, createdById: opts.adminId } });
  return { before: null, after };
}

/**
 * Import: har bir qator alohida tekshiriladi. dryRun=true — faqat natija ko'rsatiladi.
 * keepStatus=false bo'lsa, barcha import qilingan savollar REVIEW holatiga tushadi (tasdiqlash — alohida qadam).
 */
export async function importQuestions(rows: unknown[], opts: { dryRun: boolean; mode: "create" | "upsert"; keepStatus: boolean; adminId: string }) {
  if (rows.length > 2000) throw Errors.badRequest("Bir martada ko'pi bilan 2000 ta savol import qilinadi.");
  const maps = await lookupMaps();
  const codes = rows.map((r) => (r && typeof r === "object" && "code" in r ? String((r as { code: unknown }).code) : ""));
  const existing = await prisma.question.findMany({ where: { code: { in: codes.filter(Boolean) } }, select: { id: true, code: true, options: true } });
  const byCode = new Map(existing.map((e) => [e.code, e]));
  const seen = new Set<string>();
  const results: ImportRowResult[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = questionInputSchema.safeParse(rows[i]);
    const code = codes[i] || `#${i + 1}`;
    if (!parsed.success) {
      results.push({ row: i + 1, code, action: "error", message: parsed.error.issues.map((x) => `${x.path.join(".") || "qator"}: ${x.message}`).join("; ") });
      continue;
    }
    const q = parsed.data;
    if (seen.has(q.code)) {
      results.push({ row: i + 1, code, action: "error", message: "Faylda kod takrorlangan." });
      continue;
    }
    seen.add(q.code);
    if (!maps.cat.has(q.category.toLowerCase())) {
      results.push({ row: i + 1, code, action: "error", message: `«${q.category}» mavzusi topilmadi.` });
      continue;
    }
    const ex = byCode.get(q.code);
    if (ex && opts.mode === "create") {
      results.push({ row: i + 1, code, action: "skip", message: "Bunday kodli savol mavjud." });
      continue;
    }
    const status: QuestionStatus = opts.keepStatus && q.status ? q.status : "REVIEW";
    if (!opts.dryRun) {
      if (q.source && !maps.src.has(q.source.toLowerCase())) {
        const s = await prisma.questionSource.create({ data: { name: q.source, type: "IMPORTED", description: "Import paytida avtomatik yaratilgan manba" } });
        maps.src.set(q.source.toLowerCase(), s.id);
      }
      const data = buildData(q, maps, ex?.options.map((o) => o.id) ?? [], status, opts.adminId);
      if (ex) await prisma.question.update({ where: { id: ex.id }, data });
      else await prisma.question.create({ data: { ...data, code: q.code, createdById: opts.adminId } });
    }
    results.push({ row: i + 1, code, action: ex ? "update" : "create" });
  }
  return {
    results,
    summary: {
      create: results.filter((r) => r.action === "create").length,
      update: results.filter((r) => r.action === "update").length,
      skip: results.filter((r) => r.action === "skip").length,
      error: results.filter((r) => r.action === "error").length,
    },
  };
}

export async function exportQuestions(where: Prisma.QuestionWhereInput) {
  const qs = await prisma.question.findMany({ where, orderBy: { code: "asc" }, include: { category: { select: { slug: true } }, source: { select: { name: true } } } });
  return qs.map((q) => {
    const opts = [...q.options].sort((a, b) => a.position - b.position);
    return {
      code: q.code,
      category: q.category.slug,
      difficulty: q.difficulty,
      text: q.text,
      options: opts.map((o) => o.text),
      correctIndex: Math.max(0, opts.findIndex((o) => o.isCorrect)),
      explanation: q.explanation,
      ruleRef: q.ruleRef,
      source: q.source?.name ?? null,
      signCode: q.signCode,
      imageUrl: q.imageUrl,
      scene: (q.scene as Record<string, unknown> | null) ?? null,
      animated: q.animated,
      status: q.status,
      verifiedAt: q.verifiedAt?.toISOString() ?? null,
      ticketNo: q.ticketNo,
      ticketPos: q.ticketPos,
    } satisfies QuestionInput & { scene: unknown };
  });
}

export function toCsv(items: Awaited<ReturnType<typeof exportQuestions>>) {
  const lines = [CSV_COLUMNS.join(",")];
  for (const q of items) {
    const o = [...q.options, "", "", "", "", ""].slice(0, 5);
    lines.push(
      [q.code, q.category, q.difficulty, q.text, ...o, q.correctIndex + 1, q.explanation, q.ruleRef, q.source, q.signCode, q.imageUrl, q.status, q.ticketNo, q.ticketPos].map(csvCell).join(","),
    );
  }
  return "﻿" + lines.join("\r\n") + "\r\n";
}
