import { describe, expect, it } from "vitest";
import { AUTHORED } from "@/data/questions/authored";
import { CATEGORIES } from "@/data/categories";
import { SIGNS, SIGN_GROUPS, signSvg } from "@/data/signs";
import { RULE_SECTIONS } from "@/data/rules";
import { questionInputSchema } from "@/lib/validation";
import { DEFAULT_PENALTIES } from "@/config/penalties";

describe("ma'lumotlar yaxlitligi", () => {
  it("16 ta mavzu, slug takrorlanmaydi", () => {
    expect(CATEGORIES).toHaveLength(16);
    expect(new Set(CATEGORIES.map((c) => c.slug)).size).toBe(16);
  });
  it("mualliflik savollari import sxemasiga mos va kodlari takrorlanmaydi", () => {
    const codes = new Set<string>();
    for (const q of AUTHORED) {
      expect(codes.has(q.code)).toBe(false);
      codes.add(q.code);
      const r = questionInputSchema.safeParse({ code: q.code, text: q.text, options: q.options, correctIndex: q.correct, explanation: q.expl, category: q.cat, difficulty: q.d, ruleRef: q.ref });
      expect(r.success, `${q.code}: ${r.success ? "" : r.error.issues[0].message}`).toBe(true);
      expect(CATEGORIES.some((c) => c.slug === q.cat)).toBe(true);
      if (q.sign) expect(signSvg(q.sign), q.sign).toBeTruthy();
    }
  });
  it("har bir belgi SVG chizmasiga ega, guruhi mavjud va skript yo'q", () => {
    for (const s of SIGNS) {
      const svg = signSvg(s.code, s.value);
      expect(svg).toMatch(/^<svg/);
      expect(svg).not.toMatch(/<script|on\w+=/i);
      expect(SIGN_GROUPS.some((g) => g.id === s.group)).toBe(true);
    }
  });
  it("YHQ konspektlari mavjud mavzularga bog'langan", () => {
    for (const r of RULE_SECTIONS) expect(CATEGORIES.some((c) => c.slug === r.category), r.id).toBe(true);
  });
  it("jarima qoidalari rasmiy deb belgilanmagan (manbasiz)", () => {
    for (const p of DEFAULT_PENALTIES) expect((p as { isOfficial?: boolean }).isOfficial ?? false).toBe(false);
  });
});
