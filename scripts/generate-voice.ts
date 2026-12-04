/**
 * O'zbekcha ovozli xabarlarni espeak-ng (ochiq manbali nutq sintezatori) yordamida yaratadi:
 * umumiy xabarlar, har bir jarima qoidasining nomi (rule-*.mp3) va ball miqdorlari (ball-*.mp3).
 *
 * Talab: espeak-ng va ffmpeg (Debian/Ubuntu: apt-get install -y espeak-ng ffmpeg).
 * Ishga tushirish: npm run voice:generate
 * Fayllar public/audio/uz/ ga yoziladi. Professional diktor yozuvlari bilan almashtirish mumkin
 * (fayl nomlarini saqlagan holda).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DEFAULT_PENALTIES } from "../src/config/penalties";
import { POINT_CLIPS, VOICE_TEXT, pointsClip, pointsText, ruleClip } from "../src/features/simulator/audio";

const OUT = path.join(__dirname, "..", "public", "audio", "uz");
mkdirSync(OUT, { recursive: true });

/** espeak-ng uchun: tutuq belgisini oddiy apostrofga keltirish */
const plain = (t: string) => t.replace(/[‘’ʻʼ`]/g, "'");

const clips: [string, string][] = [
  ...Object.entries(VOICE_TEXT),
  ...DEFAULT_PENALTIES.map((p) => [ruleClip(p.code), p.titleUz] as [string, string]),
  ...POINT_CLIPS.map((p) => [pointsClip(p), pointsText(p)] as [string, string]),
];

for (const [name, text] of clips) {
  const wav = path.join(tmpdir(), `ae-${name}.wav`);
  execFileSync("espeak-ng", ["-v", "uz", "-s", "150", "-p", "45", "-w", wav, plain(text)]);
  execFileSync("ffmpeg", [
    "-loglevel", "error", "-y", "-i", wav,
    "-af", "highpass=f=80,lowpass=f=7000,loudnorm",
    "-ar", "22050", "-ac", "1", "-b:a", "64k",
    path.join(OUT, `${name}.mp3`),
  ]);
  rmSync(wav, { force: true });
  console.log(`✓ ${name}.mp3 — ${text}`);
}
