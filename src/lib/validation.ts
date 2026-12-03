import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .email("Elektron pochta manzili noto'g'ri.");

export const passwordSchema = z
  .string()
  .min(8, "Parol kamida 8 belgidan iborat bo'lsin.")
  .max(128)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Parolda kamida bitta harf va bitta raqam bo'lsin.");

export const registerSchema = z.object({
  displayName: z.string().trim().min(2, "Ism kamida 2 belgi.").max(60),
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const profileSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  avatarPreset: z.string().max(32).nullable().optional(),
  city: z.string().trim().max(60).nullable().optional(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const userSettingsSchema = z.object({
  locale: z.enum(["uz", "ru", "en", "kaa"]),
  theme: z.enum(["dark", "light"]),
  volume: z.number().int().min(0).max(100),
  muted: z.boolean(),
  voiceEnabled: z.boolean(),
  graphicsQuality: z.enum(["low", "medium", "high", "ultra"]),
  transmission: z.enum(["AT", "MT"]),
  showHints: z.boolean(),
});
export type UserSettingsInput = z.infer<typeof userSettingsSchema>;

/** Savol import/eksport formati (JSON). CSV ham shu sxemaga keltiriladi. */
export const questionInputSchema = z
  .object({
    code: z.string().trim().min(2).max(32).regex(/^[A-Za-z0-9._-]+$/, "Kod faqat lotin harflari, raqamlar va - _ . belgilaridan iborat bo'lsin."),
    text: z.string().trim().min(5).max(2000),
    options: z.array(z.string().trim().min(1).max(500)).min(2).max(5),
    correctIndex: z.number().int().min(0).max(4),
    explanation: z.string().trim().min(3).max(4000),
    category: z.string().trim().min(2).max(60),
    difficulty: z.number().int().min(1).max(3).default(2),
    ruleRef: z.string().trim().max(200).nullable().optional(),
    source: z.string().trim().max(200).nullable().optional(),
    signCode: z.string().trim().max(16).nullable().optional(),
    imageUrl: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v.startsWith("/") || /^https:\/\//.test(v), "Rasm manzili / yoki https:// bilan boshlanishi kerak.")
      .nullable()
      .optional(),
    scene: z.record(z.string(), z.unknown()).nullable().optional(),
    animated: z.boolean().optional(),
    status: z.enum(["DRAFT", "REVIEW", "APPROVED", "REJECTED", "ARCHIVED"]).optional(),
    verifiedAt: z.string().datetime().nullable().optional(),
    ticketNo: z.number().int().positive().nullable().optional(),
    ticketPos: z.number().int().min(1).max(50).nullable().optional(),
  })
  .refine((q) => q.correctIndex < q.options.length, { message: "To'g'ri javob indeksi variantlar sonidan katta.", path: ["correctIndex"] })
  .refine((q) => new Set(q.options.map((o) => o.toLowerCase())).size === q.options.length, { message: "Javob variantlari takrorlanmasligi kerak.", path: ["options"] });
export type QuestionInput = z.infer<typeof questionInputSchema>;
