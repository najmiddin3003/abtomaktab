import { z } from "zod";
import { route, json, parseBody, type RouteCtx } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { answerTheoryQuestion } from "@/lib/theory/service";

const schema = z.object({ position: z.number().int().min(1).max(100), optionId: z.string().refine(isObjectId) });

export const POST = route<RouteCtx<{ id: string }>>(async (req, { params }) => {
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Imtihon");
  const user = await requireUser();
  const body = await parseBody(req, schema, 2000);
  return json(await answerTheoryQuestion(id, user.id, body.position, body.optionId));
});
