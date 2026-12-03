import { route, json, rateLimit } from "@/lib/api";
import { getOrCreateUser } from "@/lib/auth/session";
import { startFullExam } from "@/lib/theory/service";

/** To'liq imtihonni boshlash yoki faolini davom ettirish */
export const POST = route(async (req) => {
  rateLimit(req, "full-exam", 10, 60_000);
  const user = await getOrCreateUser();
  const fe = await startFullExam(user.id);
  return json({ id: fe.id, status: fe.status, theorySessionId: fe.theorySessionId }, { status: 201 });
});
