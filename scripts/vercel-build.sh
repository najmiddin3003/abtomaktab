#!/usr/bin/env bash
# Vercel build: sxemani bazaga qo'llash, indekslar, boshlang'ich ma'lumotlar (idempotent), so'ng Next.js build.
# Seed qayta ishga tushganda admin tasdiqlagan savollar holati va administrator paroli o'zgarmaydi.
set -eo pipefail
if [ -z "${DATABASE_URL:-}" ]; then
  echo "XATO: DATABASE_URL o'rnatilmagan. Vercel → Project → Settings → Environment Variables ga MongoDB Atlas ulanish satrini qo'shing." >&2
  exit 1
fi
if [ "${#AUTH_SECRET}" -lt 32 ]; then
  echo "XATO: AUTH_SECRET o'rnatilmagan yoki 32 belgidan qisqa." >&2
  exit 1
fi
npx prisma db push --skip-generate
npx tsx prisma/indexes.ts
npx tsx prisma/seed.ts
npx next build
