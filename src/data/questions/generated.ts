/**
 * Yo'l belgilari katalogidan avtomatik hosil qilinadigan o'quv savollari.
 * Belgilarning nomi va ma'nosi loyiha ichidagi katalogdan olinadi (src/data/signs.ts),
 * shuning uchun matn, rasm va to'g'ri javob doimo bir-biriga mos keladi.
 * Seed paytida "REVIEW" holatida yaratiladi.
 */
import { SIGNS, SIGN_GROUPS, type SignDef } from "@/data/signs";
import { mulberry32, shuffle } from "@/lib/utils";
import type { SeedQuestion } from "./types";

function seedOf(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function groupName(g: SignDef["group"]) {
  return SIGN_GROUPS.find((x) => x.id === g)!.name;
}

function ref(s: SignDef) {
  const g = SIGN_GROUPS.find((x) => x.id === s.group)!;
  return `YHQ ilovasi «Yo'l belgilari», ${g.no}-guruh: ${g.name} (${s.code})`;
}

/** Bir xil guruhdan, ma'nosi farq qiladigan chalg'ituvchi variantlar. */
function distractors(sign: SignDef, count: number, pick: (s: SignDef) => string): string[] {
  const rnd = mulberry32(seedOf(sign.code + pick.name));
  const correct = pick(sign);
  const same = shuffle(SIGNS.filter((s) => s.group === sign.group && s.code !== sign.code), rnd);
  const other = shuffle(SIGNS.filter((s) => s.group !== sign.group && s.group !== "plates"), rnd);
  const out: string[] = [];
  for (const s of [...same, ...other]) {
    const t = pick(s);
    if (s.name === sign.name) continue;
    if (t === correct || out.includes(t)) continue;
    out.push(t);
    if (out.length >= count) break;
  }
  return out;
}

function build(code: string, sign: SignDef, text: string, correct: string, wrong: string[], expl: string, d: 1 | 2 | 3, value?: number): SeedQuestion {
  const rnd = mulberry32(seedOf(code));
  const options = shuffle([correct, ...wrong], rnd);
  return {
    code,
    cat: "yol-belgilari",
    d,
    text,
    options,
    correct: options.indexOf(correct),
    expl,
    ref: ref(sign),
    sign: sign.code,
    signValue: value,
  };
}

export function generateSignQuestions(): SeedQuestion[] {
  const out: SeedQuestion[] = [];

  // 1) Belgining nomi
  for (const s of SIGNS) {
    out.push(
      build(
        `SGN-${s.code}`,
        s,
        "Rasmda ko'rsatilgan yo'l belgisi qanday nomlanadi?",
        s.name,
        distractors(s, 3, function name(x) { return x.name; }),
        `Bu ${s.code} «${s.name}» belgisi. ${s.meaning}`,
        s.group === "warning" || s.group === "prohibitory" ? 1 : 2,
        s.value,
      ),
    );
  }

  // 2) Belgining talabi (ma'nosi) — imtiyoz, taqiqlovchi, buyuruvchi va alohida ko'rsatma belgilari uchun
  for (const s of SIGNS.filter((x) => ["priority", "prohibitory", "mandatory", "special"].includes(x.group))) {
    out.push(
      build(
        `SGM-${s.code}`,
        s,
        "Ushbu belgi haydovchidan nimani talab qiladi yoki nimani bildiradi?",
        s.meaning,
        distractors(s, 3, function meaning(x) { return x.meaning; }),
        `${s.code} «${s.name}»: ${s.meaning}`,
        2,
        s.value,
      ),
    );
  }

  // 3) Belgi qaysi guruhga kiradi — har guruhdan bir nechtasi
  const groupPicks = ["1.8", "1.22", "2.4", "2.5", "3.24", "3.27", "4.1.1", "4.3", "5.19.1", "5.21", "6.4", "7.3", "8.13", "3.1", "5.5"];
  const groupNames = SIGN_GROUPS.map((g) => g.name);
  for (const code of groupPicks) {
    const s = SIGNS.find((x) => x.code === code);
    if (!s) continue;
    const correct = groupName(s.group);
    const rnd = mulberry32(seedOf("grp" + code));
    const wrong = shuffle(groupNames.filter((n) => n !== correct), rnd).slice(0, 3);
    out.push(
      build(
        `SGG-${s.code}`,
        s,
        "Ushbu belgi qaysi guruhga kiradi?",
        correct,
        wrong,
        `${s.code} «${s.name}» belgisi — ${correct.toLowerCase()} guruhiga kiradi. ${SIGN_GROUPS.find((g) => g.id === s.group)!.description}`,
        2,
        s.value,
      ),
    );
  }

  // 4) Tezlik cheklovi qiymatlari
  for (const v of [20, 40, 50, 70]) {
    const s = SIGNS.find((x) => x.code === "3.24")!;
    out.push(
      build(
        `SGV-3.24-${v}`,
        s,
        "Ushbu belgi o'rnatilgan yo'l qismida qanday tezlikda harakatlanish mumkin?",
        `${v} km/soatdan oshmagan tezlikda`,
        [`Kamida ${v} km/soat tezlikda`, `${v + 20} km/soatdan oshmagan tezlikda`, `Tavsiya etilgan tezlik ${v} km/soat, cheklov yo'q`],
        `3.24 «Maksimal tezlik cheklangan» belgisi belgida ko'rsatilgan ${v} km/soatdan oshirib harakatlanishni taqiqlaydi. Belgi ta'siri o'rnatilgan joydan eng yaqin chorrahagacha yoki 3.25/3.31 belgilarigacha davom etadi.`,
        1,
        v,
      ),
    );
  }
  {
    const s = SIGNS.find((x) => x.code === "4.6")!;
    out.push(
      build(
        "SGV-4.6-40",
        s,
        "Ushbu belgi qanday talabni bildiradi?",
        "Kamida 40 km/soat tezlikda harakatlanish kerak",
        ["40 km/soatdan oshmagan tezlikda harakatlanish kerak", "Tavsiya etilgan tezlik 40 km/soat", "40 m dan kam masofa saqlash taqiqlanadi"],
        "4.6 «Eng kam tezlik cheklovi» buyuruvchi belgisi ko'rsatilgan yoki undan yuqori tezlikda harakatlanishga ruxsat beradi.",
        2,
        40,
      ),
    );
  }
  return out;
}
