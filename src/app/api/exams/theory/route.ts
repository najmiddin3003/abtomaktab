import { z } from "zod";
import { route, json, parseBody, rateLimit } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { getPoolInfo, startTheoryExam } from "@/lib/theory/service";
import { isObjectId } from "@/lib/ids";

const schema = z.object({
  mode: z.enum(["EXAM", "TICKET", "FULL"]),
  pool: z.enum(["VERIFIED", "EDUCATIONAL"]).default("VERIFIED"),
  ticketNo: z.number().int().min(1).max(500).optional(),
  fullExamId: z.string().refine(isObjectId).optional(),
});

export const GET = route(async () => json(await getPoolInfo()));

export const POST = route(async (req) => {
  rateLimit(req, "theory-start", 30, 60_000);
  const body = await parseBody(req, schema);
  const user = await getOrCreateUser();
  const s = await startTheoryExam(user.id, body);
  return json({ id: s.id }, { status: 201 });
});
