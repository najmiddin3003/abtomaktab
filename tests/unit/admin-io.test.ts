import { describe, expect, it } from "vitest";
import { csvCell, csvToInputs, parseCsv } from "@/lib/admin/questions";
import { questionInputSchema, registerSchema, userSettingsSchema } from "@/lib/validation";
import { categorySchema, sourceSchema } from "@/lib/admin/schemas";
import { pdfSafe } from "@/lib/pdf/result-pdf";

describe("CSV", () => {
  it("qo'shtirnoq, vergul va yangi qatorni to'g'ri o'qiydi", () => {
    const rows = parseCsv('a,b,c\r\n"x, y","say ""hi""","multi\nline"\r\n');
    expect(rows).toEqual([["a", "b", "c"], ["x, y", 'say "hi"', "multi\nline"]]);
  });
  it("nuqtali vergul ajratuvchisini aniqlaydi va BOM ni olib tashlaydi", () => {
    expect(parseCsv("﻿a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("formulaga o'xshash kataklarni zararsizlantiradi", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell('a"b')).toBe('"a""b"');
  });
  it("CSV qatorlarini import sxemasiga keltiradi (correct 1 dan)", () => {
    const rows = csvToInputs("code,category,text,option1,option2,option3,correct,explanation\nT-1,svetoforlar,Savol matni?,A,B,C,2,Izoh matni");
    const q = questionInputSchema.parse(rows[0]);
    expect(q.options).toEqual(["A", "B", "C"]);
    expect(q.correctIndex).toBe(1);
  });
  it("majburiy ustun bo'lmasa tushunarli xato beradi", () => {
    expect(() => csvToInputs("code,text\nA,B")).toThrow(/category/);
  });
});

describe("validatsiya", () => {
  const base = { code: "A-1", text: "Savol matni", options: ["Ha", "Yo'q"], correctIndex: 0, explanation: "Izoh", category: "svetoforlar" };
  it("to'g'ri savolni qabul qiladi", () => expect(questionInputSchema.safeParse(base).success).toBe(true));
  it("takroriy variantlarni rad etadi", () => expect(questionInputSchema.safeParse({ ...base, options: ["Ha", "ha"] }).success).toBe(false));
  it("indeks variantlardan katta bo'lsa rad etadi", () => expect(questionInputSchema.safeParse({ ...base, correctIndex: 2 }).success).toBe(false));
  it("xavfli rasm manzilini rad etadi", () => {
    expect(questionInputSchema.safeParse({ ...base, imageUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...base, imageUrl: "http://x.uz/a.png" }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...base, imageUrl: "/api/media/abc" }).success).toBe(true);
  });
  it("kodda maxsus belgilar bo'lmasligi kerak", () => expect(questionInputSchema.safeParse({ ...base, code: "a b<script>" }).success).toBe(false));
  it("zaif parolni rad etadi", () => {
    expect(registerSchema.safeParse({ displayName: "Ali", email: "a@b.uz", password: "12345678" }).success).toBe(false);
    expect(registerSchema.safeParse({ displayName: "Ali", email: "a@b.uz", password: "parol2026" }).success).toBe(true);
  });
  it("sozlamalarda faqat ruxsat etilgan qiymatlar", () => {
    expect(userSettingsSchema.safeParse({ locale: "fr", theme: "dark", volume: 50, muted: false, voiceEnabled: true, graphicsQuality: "low", transmission: "AT", showHints: true }).success).toBe(false);
  });
  it("mavzu slugi va manba havolasi tekshiriladi", () => {
    expect(categorySchema.safeParse({ slug: "Yo'l belgilari", nameUz: "Belgilar" }).success).toBe(false);
    expect(sourceSchema.safeParse({ name: "Manba", type: "OFFICIAL", url: "http://lex.uz" }).success).toBe(false);
    expect(sourceSchema.parse({ name: "Manba", type: "OFFICIAL", url: "https://lex.uz/docs/-5953883" }).url).toBe("https://lex.uz/docs/-5953883");
  });
});

describe("PDF matni", () => {
  it("o'zbekcha tutuq belgilarini standart shriftga moslaydi", () => {
    expect(pdfSafe("Oʻzbekiston — toʼgʻri «javob»")).toBe("O'zbekiston - to'g'ri \"javob\"");
  });
});
