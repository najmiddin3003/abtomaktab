import { route, json, type RouteCtx } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { getPracticalResultView } from "@/lib/practical/service";

export const GET = route<RouteCtx<{ id: string }>>(async (_req, ctx) => {
  const { id } = await ctx.params;
  if (!isObjectId(id)) throw Errors.notFound("Amaliy sessiya");
  const user = await requireUser();
  const v = await getPracticalResultView(id, user);
  if (!v) throw Errors.notFound("Amaliy sessiya");
  return json(v);
});
