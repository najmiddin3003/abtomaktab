import { json, parseBody, rateLimit, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { saveQuestion } from "@/lib/admin/questions";
import { questionInputSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const admin = await requireAdmin();
  rateLimit(req, "admin-write", 120, 60_000);
  const body = await parseBody(req, questionInputSchema, 200_000);
  const { after } = await saveQuestion(body, { adminId: admin.id });
  await audit(req, admin.id, "create", "question", after.id, null, after);
  return json({ id: after.id }, { status: 201 });
});
