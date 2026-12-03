import { z } from "zod";
import { json, parseBody, rateLimit, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { Errors } from "@/lib/errors";
import { csvToInputs, importQuestions } from "@/lib/admin/questions";

const schema = z.object({
  format: z.enum(["json", "csv"]),
  content: z.string().min(2).max(5_000_000),
  mode: z.enum(["create", "upsert"]).default("create"),
  keepStatus: z.boolean().default(false),
  dryRun: z.boolean().default(true),
});

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  rateLimit(req, "admin-import", 20, 60_000);
  const body = await parseBody(req, schema, 6_000_000);
  let rows: unknown[];
  if (body.format === "csv") rows = csvToInputs(body.content);
  else {
    let data: unknown;
    try {
      data = JSON.parse(body.content.replace(/^﻿/, ""));
    } catch {
      throw Errors.badRequest("JSON fayl noto'g'ri formatda.");
    }
    const arr = Array.isArray(data) ? data : data && typeof data === "object" && Array.isArray((data as { questions?: unknown }).questions) ? (data as { questions: unknown[] }).questions : null;
    if (!arr) throw Errors.badRequest("JSON massiv yoki { \"questions\": [...] } ko'rinishida bo'lishi kerak.");
    rows = arr;
  }
  const r = await importQuestions(rows, { dryRun: body.dryRun, mode: body.mode, keepStatus: body.keepStatus, adminId: admin.id });
  if (!body.dryRun) await audit(req, admin.id, "import", "question", null, null, { format: body.format, mode: body.mode, keepStatus: body.keepStatus, ...r.summary });
  return json(r);
});
