import { route, json, parseBody, rateLimit, type RouteCtx } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { finishPracticalSession } from "@/lib/practical/service";
import { practicalFinishSchema } from "@/lib/practical/types";

/** Natija serverda qayta tekshiriladi: replay yaxlitligi, mashqlar bajarilishi, ballar DB qoidalaridan. */
export const POST = route<RouteCtx<{ id: string }>>(async (req, ctx) => {
  rateLimit(req, "practical-finish", 30, 60_000);
  const { id } = await ctx.params;
  if (!isObjectId(id)) throw Errors.notFound("Amaliy sessiya");
  const user = await requireUser();
  const body = await parseBody(req, practicalFinishSchema, 3_000_000);
  return json(await finishPracticalSession(id, user.id, body));
});
