/**
 * Boshlang'ich ma'lumotlar: mavzular, manbalar, o'quv savollari (REVIEW holatida),
 * jarima qoidalari (rasmiy emas), standart avtodrom, imtihon sozlamalari va administrator.
 *
 * Qayta ishga tushirish xavfsiz: mavjud yozuvlar ustidan yozilmaydi
 * (administrator tasdiqlagan savollar holati saqlanadi).
 *   npm run db:seed            — yetishmayotganlarni qo'shadi
 *   npm run db:seed -- --update-questions — REVIEW holatidagi savollar matnini yangilaydi
 */
import { PrismaClient, type Prisma } from "@prisma/client";
import { CATEGORIES } from "../src/data/categories";
import { allSeedQuestions, validateSeedQuestions, SOURCE_EDU } from "../src/data/questions";
import { DEFAULT_PENALTIES, LEGACY_PENALTY_SOURCE_NOTE, LEGACY_SEVERITY_POINTS, PENALTY_SOURCE_NOTE, SEVERITY_POINTS } from "../src/config/penalties";
import { DEFAULT_TRACK } from "../src/features/simulator/track/default-track";
import { DEFAULT_THEORY_EXAM, DEFAULT_PRACTICAL_EXAM, SETTINGS_KEYS } from "../src/config/exam";
import { hashPassword } from "../src/lib/auth/password";
import { newObjectId } from "../src/lib/ids";
import { mulberry32, shuffle } from "../src/lib/utils";

const prisma = new PrismaClient();
const updateQuestions = process.argv.includes("--update-questions");
const TICKET_SIZE = 20;

async function seedCategories() {
  const ids = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, nameUz: c.nameUz, nameRu: c.nameRu, nameEn: c.nameEn, icon: c.icon, description: c.description, order: i },
      update: {},
    });
    ids.set(c.slug, row.id);
  }
  return ids;
}

async function seedSources() {
  const edu = await prisma.questionSource.upsert({
    where: { name: SOURCE_EDU },
    create: {
      name: SOURCE_EDU,
      type: "EDUCATIONAL",
      description:
        "Loyiha jamoasi tomonidan YHQ asosida mustaqil tuzilgan o'quv savollari. Rasmiy imtihon savollari emas; administrator tekshiruvidan so'ng tasdiqlanadi.",
    },
    update: {},
  });
  await prisma.questionSource.upsert({
    where: { name: "Yo'l harakati qoidalari (lex.uz)" },
    create: {
      name: "Yo'l harakati qoidalari (lex.uz)",
      type: "OFFICIAL",
      url: "https://lex.uz/docs/-5953883",
      description: "Rasmiy normativ hujjat. Savollar va izohlardagi band havolalari shu hujjat bilan solishtiriladi.",
    },
    update: {},
  });
  return edu.id;
}

/** Biletlar: har bir biletda mavzular aralash bo'lishi uchun savollar mavzular bo'yicha navbatma-navbat taqsimlanadi. */
function assignTickets(codesByCat: Map<string, string[]>) {
  const rnd = mulberry32(20260101);
  const queues = [...codesByCat.values()].map((arr) => shuffle(arr, rnd));
  const ordered: string[] = [];
  while (queues.some((q) => q.length)) {
    for (const q of queues) {
      const c = q.shift();
      if (c) ordered.push(c);
    }
  }
  const full = Math.floor(ordered.length / TICKET_SIZE);
  const map = new Map<string, { ticketNo: number; ticketPos: number }>();
  for (let t = 0; t < full; t++) {
    for (let p = 0; p < TICKET_SIZE; p++) {
      map.set(ordered[t * TICKET_SIZE + p], { ticketNo: t + 1, ticketPos: p + 1 });
    }
  }
  return map;
}

async function seedQuestions(catIds: Map<string, string>, sourceId: string) {
  const list = allSeedQuestions();
  const errors = validateSeedQuestions(list);
  if (errors.length) throw new Error("Savollar bankida xatolar:\n" + errors.join("\n"));

  const byCat = new Map<string, string[]>();
  for (const q of list) byCat.set(q.cat, [...(byCat.get(q.cat) ?? []), q.code]);
  const tickets = assignTickets(byCat);

  let created = 0;
  let updated = 0;
  for (const q of list) {
    const existing = await prisma.question.findUnique({ where: { code: q.code }, select: { id: true, status: true } });
    const t = tickets.get(q.code);
    const data = {
      text: q.text,
      explanation: q.expl,
      scene: (q.scene ?? undefined) as Prisma.InputJsonValue | undefined,
      signCode: q.sign ?? null,
      signValue: q.signValue ?? null,
      animated: Boolean(q.animated),
      categoryId: catIds.get(q.cat)!,
      difficulty: q.d,
      ruleRef: q.ref,
      sourceId,
      options: q.options.map((text, i) => ({ id: newObjectId(), position: i + 1, text, isCorrect: i === q.correct })),
    };
    if (!existing) {
      await prisma.question.create({
        data: { code: q.code, status: "REVIEW", ticketNo: t?.ticketNo ?? null, ticketPos: t?.ticketPos ?? null, ...data },
      });
      created++;
    } else if (updateQuestions && existing.status === "REVIEW") {
      await prisma.question.update({ where: { id: existing.id }, data });
      updated++;
    }
  }
  return { total: list.length, created, updated, tickets: Math.max(0, ...[...tickets.values()].map((t) => t.ticketNo)) };
}

async function seedPenalties() {
  for (const p of DEFAULT_PENALTIES) {
    await prisma.penaltyRule.upsert({
      where: { code: p.code },
      create: { ...p, isOfficial: false, sourceNote: PENALTY_SOURCE_NOTE, active: true },
      update: {},
    });
  }
  await migratePenaltyScale();
}

/**
 * Bir martalik ko'chirish: 1 / 3 / 5 ball shkalasidan 5 / 20 / 100 ga.
 * Faqat eski standart qiymatda qolgan (admin o'zgartirmagan, rasmiy deb belgilanmagan)
 * qoidalar va o'tmaslik chegarasi yangilanadi.
 */
async function migratePenaltyScale() {
  const MARK = "migration:penalty-scale-5-20-100";
  if (await prisma.appSetting.findUnique({ where: { key: MARK } })) return;
  let rules = 0;
  for (const p of DEFAULT_PENALTIES) {
    const r = await prisma.penaltyRule.findUnique({ where: { code: p.code } });
    if (!r || r.isOfficial || r.severity !== p.severity) continue;
    if (r.points !== LEGACY_SEVERITY_POINTS[p.severity]) continue;
    await prisma.penaltyRule.update({
      where: { id: r.id },
      data: {
        points: SEVERITY_POINTS[p.severity],
        ...(r.sourceNote === LEGACY_PENALTY_SOURCE_NOTE ? { sourceNote: PENALTY_SOURCE_NOTE } : {}),
      },
    });
    rules++;
  }
  const setting = await prisma.appSetting.findUnique({ where: { key: SETTINGS_KEYS.practical } });
  const value = setting?.value as Record<string, unknown> | null | undefined;
  let threshold = false;
  if (setting && value && value.failThreshold === 5) {
    await prisma.appSetting.update({
      where: { key: SETTINGS_KEYS.practical },
      data: { value: { ...value, failThreshold: DEFAULT_PRACTICAL_EXAM.failThreshold } as Prisma.InputJsonValue },
    });
    threshold = true;
  }
  await prisma.appSetting.create({ data: { key: MARK, value: { at: new Date().toISOString(), rules, threshold } } });
  console.log(`Jarima shkalasi 5/20/100 ga ko'chirildi: ${rules} ta qoida${threshold ? ", o'tmaslik chegarasi 100" : ""}.`);
}

async function seedTrack() {
  const existingDefault = await prisma.drivingTrack.findFirst({ where: { isDefault: true } });
  await prisma.drivingTrack.upsert({
    where: { slug: DEFAULT_TRACK.slug },
    create: {
      slug: DEFAULT_TRACK.slug,
      name: DEFAULT_TRACK.name,
      city: null,
      description: "Standart o'quv avtodromi: 12 ta mashq. Real imtihon markazi xaritasi emas.",
      config: DEFAULT_TRACK as unknown as Prisma.InputJsonValue,
      version: DEFAULT_TRACK.version,
      isDefault: !existingDefault,
    },
    update: {},
  });
}

async function seedSettings() {
  for (const [key, value] of [
    [SETTINGS_KEYS.theory, DEFAULT_THEORY_EXAM],
    [SETTINGS_KEYS.practical, DEFAULT_PRACTICAL_EXAM],
  ] as const) {
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: value as unknown as Prisma.InputJsonValue },
      update: {},
    });
  }
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD berilmagan — administrator yaratilmadi.");
    return;
  }
  const existing = await prisma.user.findFirst({ where: { email } });
  if (existing) {
    if (existing.role !== "ADMIN") await prisma.user.update({ where: { id: existing.id }, data: { role: "ADMIN" } });
    console.log(`Administrator mavjud: ${email}`);
    return;
  }
  await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(password),
      role: "ADMIN",
      profile: { create: { displayName: "Administrator" } },
      settings: { create: {} },
    },
  });
  console.log(`Administrator yaratildi: ${email} (parolni birinchi kirishdan so'ng o'zgartiring)`);
}

async function main() {
  const catIds = await seedCategories();
  const sourceId = await seedSources();
  const q = await seedQuestions(catIds, sourceId);
  await seedPenalties();
  await seedTrack();
  await seedSettings();
  await seedAdmin();
  console.log(
    `Tayyor: ${CATEGORIES.length} mavzu, ${q.total} savol (${q.created} yangi, ${q.updated} yangilandi, holati: tekshiruvda), ${q.tickets} bilet, ${DEFAULT_PENALTIES.length} jarima qoidasi.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
