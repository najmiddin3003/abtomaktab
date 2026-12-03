import { describe, expect, it } from "vitest";
import { gradeExam, isExpired, selectQuestions, type Candidate } from "@/lib/theory/engine";

function mulberry(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pool: Candidate[] = Array.from({ length: 160 }, (_, i) => ({ id: `q${i}`, categoryId: `c${i % 16}` }));

describe("savollarni tanlash", () => {
  it("takrorlanmaydigan 20 ta savol tanlaydi", () => {
    const ids = selectQuestions(pool, 20, { rnd: mulberry(1) });
    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });
  it("muvozanat rejimida 16 mavzuning barchasi qatnashadi", () => {
    const ids = selectQuestions(pool, 20, { balance: true, rnd: mulberry(2) });
    const cats = new Set(ids.map((id) => pool.find((p) => p.id === id)!.categoryId));
    expect(cats.size).toBe(16);
  });
  it("yaqinda tushgan savollar imkon qadar takrorlanmaydi", () => {
    const avoid = new Set(pool.slice(0, 140).map((p) => p.id));
    const ids = selectQuestions(pool, 20, { avoid, rnd: mulberry(3) });
    expect(ids.every((id) => !avoid.has(id))).toBe(true);
  });
  it("savollar yetarli bo'lmasa xato beradi", () => {
    expect(() => selectQuestions(pool.slice(0, 10), 20)).toThrow();
  });
  it("tasodifiylik: turli urug'lar turli to'plam beradi", () => {
    expect(selectQuestions(pool, 20, { rnd: mulberry(4) }).join()).not.toBe(selectQuestions(pool, 20, { rnd: mulberry(5) }).join());
  });
});

describe("baholash (20 savol, ko'pi bilan 2 xato)", () => {
  const mk = (correct: number, wrong: number, empty: number) => [
    ...Array.from({ length: correct }, () => ({ selectedOptionId: "a", correctOptionId: "a" })),
    ...Array.from({ length: wrong }, () => ({ selectedOptionId: "b", correctOptionId: "a" })),
    ...Array.from({ length: empty }, () => ({ selectedOptionId: null, correctOptionId: "a" })),
  ];
  it("18 to'g'ri — o'tdi", () => expect(gradeExam({ questionCount: 20, maxMistakes: 2, answers: mk(18, 2, 0) }).passed).toBe(true));
  it("17 to'g'ri — o'tmadi", () => expect(gradeExam({ questionCount: 20, maxMistakes: 2, answers: mk(17, 3, 0) }).passed).toBe(false));
  it("javobsiz savol xato hisoblanadi", () => {
    const r = gradeExam({ questionCount: 20, maxMistakes: 2, answers: mk(17, 0, 3) });
    expect(r.unanswered).toBe(3);
    expect(r.passed).toBe(false);
  });
  it("yetishmayotgan javoblar ham javobsiz deb hisoblanadi", () => {
    const r = gradeExam({ questionCount: 20, maxMistakes: 2, answers: mk(10, 0, 0) });
    expect(r.unanswered).toBe(10);
    expect(r.scorePercent).toBe(50);
  });
  it("muddat tekshiruvi 2 s zaxira bilan", () => {
    const t = new Date("2026-01-01T00:00:00Z");
    expect(isExpired(t, new Date(t.getTime() + 1500))).toBe(false);
    expect(isExpired(t, new Date(t.getTime() + 2500))).toBe(true);
  });
});
