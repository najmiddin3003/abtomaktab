import { CATEGORIES } from "@/data/categories";
import { AUTHORED } from "./authored";
import { generateSignQuestions } from "./generated";
import type { SeedQuestion } from "./types";
import { mulberry32, shuffle } from "@/lib/utils";

export { SOURCE_EDU } from "./types";
export type { SeedQuestion } from "./types";

/** Barcha boshlang'ich o'quv savollari (tekshiruv holatida yaratiladi). */
export function allSeedQuestions(): SeedQuestion[] {
  return [...AUTHORED.map(shuffleOptions), ...generateSignQuestions()];
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** To'g'ri javob doim bir joyda turmasligi uchun variantlar savol kodi asosida barqaror aralashtiriladi. */
function shuffleOptions(q: SeedQuestion): SeedQuestion {
  const order = shuffle(q.options.map((_, i) => i), mulberry32(hash("opt:" + q.code)));
  return { ...q, options: order.map((i) => q.options[i]), correct: order.indexOf(q.correct) };
}

/** Savollar bankining yaxlitligini tekshirish (testlar va seed tomonidan chaqiriladi). */
export function validateSeedQuestions(list: SeedQuestion[]): string[] {
  const errors: string[] = [];
  const codes = new Set<string>();
  const cats = new Set(CATEGORIES.map((c) => c.slug));
  for (const q of list) {
    if (codes.has(q.code)) errors.push(`${q.code}: kod takrorlangan`);
    codes.add(q.code);
    if (!cats.has(q.cat)) errors.push(`${q.code}: noma'lum mavzu ${q.cat}`);
    if (q.options.length < 2 || q.options.length > 5) errors.push(`${q.code}: variantlar soni 2–5 bo'lishi kerak`);
    if (new Set(q.options).size !== q.options.length) errors.push(`${q.code}: takroriy variant`);
    if (q.correct < 0 || q.correct >= q.options.length) errors.push(`${q.code}: to'g'ri javob indeksi noto'g'ri`);
    if (!q.text.trim() || !q.expl.trim()) errors.push(`${q.code}: matn yoki izoh bo'sh`);
  }
  return errors;
}
