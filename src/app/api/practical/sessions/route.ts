import { z } from "zod";
import { route, json, parseBody, rateLimit } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { startPracticalSession } from "@/lib/practical/service";
import { isObjectId } from "@/lib/ids";

const schema = z.object({
  mode: z.enum(["TRAINING", "EXERCISE", "EXAM", "FULL"]),
  exerciseCode: z.string().regex(/^[A-Z0-9_]{2,20}$/).optional(),
  transmission: z.enum(["AT", "MT"]).default("AT"),
  fullExamId: z.string().refine(isObjectId).optional(),
});

export const POST = route(async (req) => {
  rateLimit(req, "practical-start", 20, 60_000);
  const body = await parseBody(req, schema);
  const user = await getOrCreateUser();
  return json(await startPracticalSession(user.id, body), { status: 201 });
});
