import { z } from "zod";

const opt = (max: number) => z.string().trim().max(max).nullable().optional().transform((v) => (v ? v : null));

export const categorySchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, "Slug faqat kichik lotin harflari, raqam va chiziqchadan iborat bo'lsin."),
  nameUz: z.string().trim().min(2).max(120),
  nameRu: opt(120),
  nameEn: opt(120),
  nameKaa: opt(120),
  description: opt(500),
  icon: opt(40),
  order: z.number().int().min(0).max(1000).default(0),
});

export const sourceSchema = z.object({
  name: z.string().trim().min(2).max(200),
  type: z.enum(["OFFICIAL", "EDUCATIONAL", "IMPORTED"]),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || /^https:\/\//.test(v), "Havola https:// bilan boshlanishi kerak.")
    .nullable()
    .optional()
    .transform((v) => (v ? v : null)),
  license: opt(200),
  description: opt(1000),
});

export const penaltySchema = z.object({
  titleUz: z.string().trim().min(3).max(200),
  description: opt(1000),
  points: z.number().int().min(0).max(100),
  severity: z.enum(["MINOR", "MEDIUM", "GROSS"]),
  isOfficial: z.boolean(),
  sourceNote: opt(500),
  active: z.boolean(),
});

export const trackMetaSchema = z.object({
  name: z.string().trim().min(2).max(120),
  city: opt(80),
  description: opt(1000),
  active: z.boolean(),
  isDefault: z.boolean(),
});
