import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEFAULT_PENALTIES, SEVERITY_POINTS } from "@/config/penalties";
import { DEFAULT_PRACTICAL_EXAM } from "@/config/exam";
import { POINT_CLIPS, VOICE_TEXT, pointsClip, pointsText, ruleClip } from "@/features/simulator/audio";

const AUDIO = path.join(__dirname, "..", "..", "public", "audio", "uz");

describe("jarima shkalasi 5 / 20 / 100", () => {
  it("har bir qoida toifasiga mos ball oladi", () => {
    for (const p of DEFAULT_PENALTIES) expect(p.points, p.code).toBe(SEVERITY_POINTS[p.severity]);
    expect(SEVERITY_POINTS).toEqual({ MINOR: 5, MEDIUM: 20, GROSS: 100 });
  });

  it("o'tmaslik chegarasi — 100 ball", () => {
    expect(DEFAULT_PRACTICAL_EXAM.failThreshold).toBe(100);
  });
});

describe("ovozli xabarlar", () => {
  it("har bir qoida, ball va umumiy xabar uchun mp3 bor", () => {
    const names = [
      ...Object.keys(VOICE_TEXT),
      ...DEFAULT_PENALTIES.map((p) => ruleClip(p.code)),
      ...POINT_CLIPS.map(pointsClip),
    ];
    for (const n of names) expect(existsSync(path.join(AUDIO, `${n}.mp3`)), n).toBe(true);
  });

  it("ball so'z bilan aytiladi", () => {
    expect(pointsText(100)).toBe("yuz jarima bali");
    expect(pointsText(20)).toBe("yigirma jarima bali");
    expect(pointsText(7)).toBe("7 jarima bali");
  });
});
