import { z } from "zod";
import { route, json, parseBody, rateLimit } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { startPracticalSession } from "@/lib/practical/service";
import { isObjectId } from "@/lib/ids";
import { DEFAULT_VEHICLE, VEHICLE_IDS } from "@/features/simulator/vehicles";

const schema = z.object({
  mode: z.enum(["TRAINING", "EXERCISE", "EXAM", "FULL"]),
  exerciseCode: z.string().regex(/^[A-Z0-9_]{2,20}$/).optional(),
  transmission: z.enum(["AT", "MT"]).default("AT"),
  vehicle: z.enum(VEHICLE_IDS).default(DEFAULT_VEHICLE),
  fullExamId: z.string().refine(isObjectId).optional(),
});

export const POST = route(async (req) => {
  rateLimit(req, "practical-start", 20, 60_000);
  const body = await parseBody(req, schema);
  const user = await getOrCreateUser();
  return json(await startPracticalSession(user.id, body), { status: 201 });
});
