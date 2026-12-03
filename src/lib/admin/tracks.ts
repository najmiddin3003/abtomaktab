import "server-only";
import { Errors } from "@/lib/errors";
import { trackConfigSchema } from "@/features/simulator/track/schema";
import { buildTrack, exerciseList } from "@/features/simulator/track/builder";
import type { TrackConfig } from "@/features/simulator/track/types";

/** Avtodrom konfiguratsiyasini sxema va haqiqiy qurish orqali tekshirish */
export function validateTrackConfig(raw: unknown): TrackConfig {
  const parsed = trackConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw Errors.badRequest(
      "Avtodrom konfiguratsiyasi noto'g'ri: " + parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".") || "ildiz"} — ${i.message}`).join("; "),
    );
  }
  try {
    const t = buildTrack(parsed.data);
    if (!exerciseList(t).length) throw new Error("mashqlar yo'q");
  } catch (e) {
    throw Errors.badRequest(`Avtodromni qurib bo'lmadi: ${e instanceof Error ? e.message : "noma'lum xato"}`);
  }
  return parsed.data;
}
