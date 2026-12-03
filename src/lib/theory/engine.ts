/**
 * Nazariy imtihonning sof (DB'siz) mantiqi — unit testlar bilan qoplangan.
 */
export interface Candidate {
  id: string;
  categoryId: string;
}

/** Kriptografik tasodifiy son [0,1) — server va brauzerda ishlaydi. */
export function secureRandom(): number {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0] / 2 ** 32;
}

function shuffleInPlace<T>(arr: T[], rnd: () => number) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Takrorlanmaydigan tasodifiy savollar tanlash.
 * balance=true bo'lsa, mavzular navbatma-navbat olinadi — har bir imtihonda turli mavzular bo'ladi.
 * `avoid` — foydalanuvchiga yaqinda tushgan savollar (imkon qadar takrorlanmaydi).
 */
export function selectQuestions(
  candidates: Candidate[],
  count: number,
  opts: { balance?: boolean; avoid?: Set<string>; rnd?: () => number } = {},
): string[] {
  const rnd = opts.rnd ?? secureRandom;
  const unique = [...new Map(candidates.map((c) => [c.id, c])).values()];
  if (unique.length < count) throw new Error(`Savollar yetarli emas: ${unique.length} < ${count}`);
  const avoid = opts.avoid ?? new Set<string>();
  const fresh = unique.filter((c) => !avoid.has(c.id));
  const stale = unique.filter((c) => avoid.has(c.id));

  const pickFrom = (list: Candidate[], n: number): string[] => {
    if (n <= 0) return [];
    if (!opts.balance) return shuffleInPlace([...list], rnd).slice(0, n).map((c) => c.id);
    const groups = new Map<string, Candidate[]>();
    for (const c of list) groups.set(c.categoryId, [...(groups.get(c.categoryId) ?? []), c]);
    const queues = shuffleInPlace([...groups.values()].map((g) => shuffleInPlace([...g], rnd)), rnd);
    const out: string[] = [];
    while (out.length < n && queues.some((q) => q.length)) {
      for (const q of queues) {
        const c = q.shift();
        if (c) out.push(c.id);
        if (out.length >= n) break;
      }
    }
    return out;
  };

  const first = pickFrom(fresh, Math.min(count, fresh.length));
  const rest = pickFrom(stale, count - first.length);
  // Yakuniy tartib ham tasodifiy bo'lsin (mavzular ketma-ketligi bashorat qilinmasin).
  return shuffleInPlace([...first, ...rest], rnd);
}

export interface GradeInput {
  questionCount: number;
  maxMistakes: number;
  answers: { selectedOptionId: string | null; correctOptionId: string }[];
}

export interface GradeResult {
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  scorePercent: number;
  passed: boolean;
}

/** Baholash: javob berilmagan savol ham xato hisoblanadi. O'tish sharti — xatolar soni ≤ maxMistakes. */
export function gradeExam({ questionCount, maxMistakes, answers }: GradeInput): GradeResult {
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  for (const a of answers) {
    if (!a.selectedOptionId) unanswered++;
    else if (a.selectedOptionId === a.correctOptionId) correct++;
    else wrong++;
  }
  unanswered += Math.max(0, questionCount - answers.length);
  const total = questionCount;
  const mistakes = wrong + unanswered;
  return {
    total,
    correct,
    wrong,
    unanswered,
    scorePercent: total ? Math.round((correct / total) * 1000) / 10 : 0,
    passed: mistakes <= maxMistakes,
  };
}

/** Sessiya muddati tugaganmi (server vaqti bo'yicha, 2 soniya tarmoq kechikishi uchun zaxira). */
export function isExpired(expiresAt: Date, now = new Date(), graceMs = 2000) {
  return now.getTime() > expiresAt.getTime() + graceMs;
}
