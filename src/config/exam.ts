import { z } from "zod";

/**
 * Nazariy imtihon parametrlari. Standart qiymatlar loyiha topshirig'ida berilgan formatga mos:
 * 20 savol, 25 daqiqa, ko'pi bilan 2 xato (kamida 18 to'g'ri javob).
 * Administrator panelidan o'zgartiriladi (app_settings jadvali, "theory_exam" kaliti).
 */
export const theoryExamSettingsSchema = z.object({
  questionCount: z.number().int().min(5).max(50),
  durationMinutes: z.number().int().min(1).max(120),
  maxMistakes: z.number().int().min(0).max(20),
  /** Asosiy imtihon faqat tasdiqlangan savollardan tuziladi. */
  requireApproved: z.boolean(),
  /** Tasdiqlangan savollar yetarli bo'lmasa, o'quv savollari bilan "sinov imtihoni" taklif qilinsinmi. */
  allowEducationalFallback: z.boolean(),
  /** Savollarni mavzular bo'yicha muvozanatlash. */
  balanceByCategory: z.boolean(),
});
export type TheoryExamSettings = z.infer<typeof theoryExamSettingsSchema>;

export const DEFAULT_THEORY_EXAM: TheoryExamSettings = {
  questionCount: 20,
  durationMinutes: 25,
  maxMistakes: 2,
  requireApproved: true,
  allowEducationalFallback: true,
  balanceByCategory: true,
};

/** Amaliy (virtual) imtihon parametrlari — simulyator o'quv shkalasi. */
export const practicalExamSettingsSchema = z.object({
  durationMinutes: z.number().int().min(5).max(90),
  /** Shu ballga yetganda imtihon "o'tmadi" deb baholanadi. */
  failThreshold: z.number().int().min(1).max(100),
  /** Qo'pol xato darhol imtihonni yakunlaydimi. */
  grossErrorEndsExam: z.boolean(),
  /** To'liq imtihonda nazariy qismdan keyin amaliy qism uchun berilgan muddat (soat). */
  fullExamWindowHours: z.number().int().min(1).max(168),
  /** Imtihon rejimida ruxsat etilgan kameralar. */
  examCameras: z.array(z.enum(["first", "third", "top", "free", "mirrorLeft", "mirrorRight", "rear"])).min(1),
  /** Avtodromda umumiy tezlik chegarasi (km/soat). */
  speedLimitKmh: z.number().int().min(5).max(90),
});
export type PracticalExamSettings = z.infer<typeof practicalExamSettingsSchema>;

export const DEFAULT_PRACTICAL_EXAM: PracticalExamSettings = {
  durationMinutes: 25,
  failThreshold: 5,
  grossErrorEndsExam: false,
  fullExamWindowHours: 24,
  examCameras: ["first", "third", "mirrorLeft", "mirrorRight", "rear"],
  speedLimitKmh: 40,
};

export const SETTINGS_KEYS = {
  theory: "theory_exam",
  practical: "practical_exam",
} as const;
