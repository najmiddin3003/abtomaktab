import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseQuery, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { exportQuestions, toCsv } from "@/lib/admin/questions";

const schema = z.object({ format: z.enum(["json", "csv"]).default("json"), status: z.enum(["ALL", "DRAFT", "REVIEW", "APPROVED", "REJECTED", "ARCHIVED"]).default("ALL") });

export const GET = route(async (req: NextRequest) => {
  const admin = await requireAdmin();
  const q = parseQuery(req, schema);
  const items = await exportQuestions(q.status === "ALL" ? {} : { status: q.status });
  await audit(req, admin.id, "export", "question", null, null, { format: q.format, status: q.status, count: items.length });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `avtoexam-savollar-${q.status.toLowerCase()}-${stamp}.${q.format}`;
  const body = q.format === "csv" ? toCsv(items) : JSON.stringify({ format: "avtoexam-questions/v1", exportedAt: new Date().toISOString(), questions: items }, null, 2);
  return new NextResponse(body, {
    headers: { "content-type": q.format === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
  });
});
