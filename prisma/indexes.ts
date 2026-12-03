/**
 * Prisma sxemasida ifodalab bo'lmaydigan MongoDB indekslari:
 *  - users.email — qisman unikal indeks (mehmon foydalanuvchilarda email yo'q).
 *  - driving_tracks.is_default — faqat bitta standart avtodrom.
 *  - questions.text — admin paneldagi matn qidiruvi uchun.
 * `npm run db:push` tarkibida avtomatik ishga tushadi; takroriy ishga tushirish xavfsiz.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // Prisma yaratgan oddiy email indeksini qisman unikal indeks bilan almashtiramiz
  await prisma.$runCommandRaw({ dropIndexes: "users", index: "users_email_idx" }).catch(() => undefined);
  await prisma.$runCommandRaw({
    createIndexes: "users",
    indexes: [
      { key: { email: 1 }, name: "users_email_unique", unique: true, partialFilterExpression: { email: { $type: "string" } } },
    ],
  });
  await prisma.$runCommandRaw({
    createIndexes: "driving_tracks",
    indexes: [
      { key: { is_default: 1 }, name: "driving_tracks_single_default", unique: true, partialFilterExpression: { is_default: true } },
    ],
  });
  await prisma.$runCommandRaw({
    createIndexes: "questions",
    indexes: [{ key: { text: "text", code: "text" }, name: "questions_text_search", default_language: "none" }],
  });
  console.log("MongoDB indekslari tayyor.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
