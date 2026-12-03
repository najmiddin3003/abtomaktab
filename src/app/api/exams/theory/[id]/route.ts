import { route, json, type RouteCtx } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { Errors } from "@/lib/errors";
import { isObjectId } from "@/lib/ids";
import { getTheorySessionView } from "@/lib/theory/service";

export const GET = route<RouteCtx<{ id: string }>>(async (_req, { params }) => {
  const { id } = await params;
  if (!isObjectId(id)) throw Errors.notFound("Imtihon");
  const user = await requireUser();
  return json(await getTheorySessionView(id, user.id));
});
