# AVTOEXAM 3D

B toifali haydovchilik guvohnomasi imtihoniga tayyorlanish uchun **mustaqil o'quv simulyatori**: nazariy imtihon formatidagi testlar va salon ichidan boshqariladigan 3D virtual avtodrom.

> **Muhim.** AVTOEXAM 3D davlat organlari bilan bog'liq emas, rasmiy imtihon o'rnini bosmaydi va haydovchilik guvohnomasi berish uchun asos bo'lmaydi. Rasmiy davlat tashkilotlari logotiplari ishlatilmaydi. Simulyatordagi jarima ballari (5 / 20 / 100) avtomaktab amaliyotiga moslangan, lekin rasmiy matn bilan tekshirilmagan.

## Imkoniyatlar

**Nazariy tayyorgarlik**
- Imtihon formati: 20 savol, 25 daqiqa, ko'pi bilan 2 xato (kamida 18 to'g'ri). Parametrlar admin paneldan o'zgartiriladi.
- Savollar takrorlanmaydi, mavzular bo'yicha muvozanatlanadi, yaqinda tushganlari imkon qadar qaytarilmaydi.
- Klaviatura bilan boshqarish (1–5, Enter, ← →). Sahifa yangilansa, imtihon serverdagi holatidan davom etadi.
- Vaqt va natija **serverda** hisoblanadi. Mijoz yuborgan "to'g'ri/noto'g'ri" belgisiga ishonilmaydi.
- Mashq rejimlari:
  - 16 mavzu
  - biletlar
  - marafon
  - xatolar ustida ishlash (2 marta ketma-ket to'g'ri javobdan keyin ro'yxatdan chiqadi)
  - saqlanganlar
- Yo'l belgilari katalogi: 103 belgi, 8 guruh. Chizmalar loyiha uchun noldan SVG qilib tayyorlangan.
- YHQ kutubxonasi: bo'limlar bo'yicha o'z so'zlarimiz bilan yozilgan konspektlar va lex.uz ga havolalar.

**3D amaliyot** (three.js / React Three Fiber / Rapier)
- Realistik 3D avtomobil: logotipsiz umumiy sedan modeli ([mualliflik](#3d-model-mualliflik-va-litsenziya), CC BY 4.0). U har bir o'quv sedanining o'lchamlariga moslashtiriladi:
  - g'ildiraklar fizikadagi nuqtalarda, har biri alohida aylanadi; old g'ildiraklar Akkerman burchagi bilan buriladi
  - salon (torpedo, rul, o'rindiqlar, eshik panellari) modelning o'zidan; pedallar, qo'l tormozi, uzatmalar dastagi va jonli priborlar qo'shilgan
  - jonli oynalar (chap, o'ng, salon) va haydovchi kamerasi model kabinasiga mos joylashadi
  - rul, eshik, dvorniklar, faralar, stop, orqaga yurish va burilish chiroqlari ishlaydi
  - model yuklanmasa (tarmoq, eski brauzer), kod bilan chiziladigan protsedural avtomobilga avtomatik qaytiladi
- Silliq boshqaruv: klaviatura ruli tezlikka bog'liq (joyida tez, yo'lda ehtiyotkor) va keskin sakramaydi; fizika 120 Hz da hisoblanadi, ekranda kadrlar orasi interpolyatsiya qilinadi; burilishda kuzov engashadi, tormozda oldinga cho'kadi.
- Haydovchi o'rnida sichqoncha bilan atrofga qarash (bosib surish) va g'ildirak bilan yaqinlashtirish/uzoqlashtirish (ikki marta bosish — qayta tiklash).
- **Mashina holati (%)** — o'quv ko'rsatkichi (jarima ballariga ta'sir qilmaydi). Noto'g'ri boshqaruv uzellarni "yeyadi" va darhol ogohlantiradi:
  - mufta/quti: muftani yarim bosib uzoq ushlash (sirpanish), to'xtab turganda uzatmada muftani 10 s dan ortiq bosib turish, tezlikka mos bo'lmagan past uzatma, avtomatda tormoz va gazni birga bosish
  - dvigatel: o'chib qolish, qizil zona, past aylanishda katta gaz, joyida gazni oxirigacha bosish
  - tormozlar: qo'l tormozi bilan yurish, katta tezlikda keskin tormoz
  - kuzov: to'siqqa urilish (tezlikka bog'liq), konusga tegish

  Umumiy foiz va uzellar HUD'da, sabablar va maslahatlar natija sahifasida ko'rsatiladi (`src/features/simulator/car-health.ts`).
- **O'quv avtopiloti (bot)** — `M` tugmasi yoki HUD'dagi tugma bilan yoqiladi (faqat erkin mashg'ulot va alohida mashqda; imtihonda yo'q). Bot butun marshrutni o'zi haydaydi va har bir harakatini izohlaydi: ekranda rul burchagi, gaz/tormoz/mufta pedallari, uzatma va ishoralar ko'rinadi.
  - ishga tushirish tartibi (eshik, kamar, tormoz/mufta + dvigatel, uzatma, chap ishora, qo'l tormozi)
  - piyodaga yo'l berish, estakadada to'xtash va orqaga ketmasdan qo'zg'alish (mexanikada qo'l tormozi usuli), tor yo'lakda 90° burilish, svetofor, ilon izi, parallel to'xtash (orqaga kirish va chiqish), temir yo'l, tezlanish, favqulodda tormoz, qayrilib olish, finish
  - mexanikada: mufta bilan qo'zg'alish, sekin yurishda muftani sirpantirish, aylanishlar bo'yicha uzatma almashtirish; kutishda (piyoda, svetofor, poyezd) N ga o'tib, muftani qo'yib, oyoq tormozida turadi
  - pedal yoki rul tugmasini bossangiz, boshqaruv darhol sizga o'tadi; avtopilot ishlatilgan urinish natijada belgilanadi va "o'tdi" hisoblanmaydi

  Unit testlar botni 3 avtomobil × 2 uzatma qutisida butun marshrutdan o'tkazadi: 12/12 mashq, 0 jarima ball, chiziq bosilmaydi, konuslargacha ≥ 20 sm (`tests/unit/autopilot.test.ts`).
- **Uzatmalar qutisi trenajori** (`/practical/gearbox`) — haqiqiy mexanikadagidek H-sxemali dastak (sichqoncha/barmoq yoki strelkalar), mufta, tormoz va gaz pedallari, priborlar:
  - mashqlar: dastak sxemasini yodlash (chaqirilgan uzatmani topish), yuqoriga 1→5, pastga 5→1 va to'xtash, erkin mashq
  - har bir qadamda yordam (qaysi pedal, dastakni qaysi tomonga, qaysi aylanish/tezlikda), xatolar tushuntiriladi: mufta bosilmagan ("xirillash"), uzatma o'tkazib yuborildi, tezlikka mos bo'lmagan past uzatma, qizil zona, dvigatel bo'g'ildi yoki o'chdi
  - qaysi tezlikda qaysi uzatma jadvali (tanlangan avtomobil bo'yicha); fizika simulyator bilan bir xil
  - 3D simulyatorda ham (mexanikada) ekrandagi dastak bilan uzatma almashtirish mumkin
- 7 kamera rejimi: haydovchi o'rni, orqadan, yuqoridan, erkin, chap oyna, o'ng oyna, salon oynasi.
- Avtomat (AT) va mexanik (MT) uzatmalar qutisi.
- Avtodromda 12 ta mashq: estakada, parallel to'xtash, garaj, svetofor, temir yo'l kesishmasi va boshqalar. Avtodrom konfiguratsiyasi alohida faylda (`src/features/simulator/track/default-track.ts`) va admin paneldan tahrirlanadi.
- Hodisalarga asoslangan baholash, HUD, minikarta, maslahatlar, ovoz.
- O'zbekcha ovozli xabarlar:
  - «Imtihon boshlandi»
  - «Mashq yakunlandi»
  - har bir xato aniq nomi va bali bilan, masalan: «Xavfsizlik kamari taqilmagan. Yuz jarima bali», «Konusga tegildi. Yigirma jarima bali»
  - «Imtihon yakunlandi»
  - «Tabriklaymiz, imtihondan muvaffaqiyatli o'tdingiz» / «Imtihondan o'ta olmadingiz»

  Ovoz fayllari `npm run voice:generate` bilan qayta yaratiladi (espeak-ng + ffmpeg kerak).
- Jarima ballari: kichik xato — 5, o'rtacha — 20, qo'pol — 100. Yig'indi 100 ga yetsa, imtihondan o'tilmaydi va imtihon to'xtaydi. Chegara va ballar admin paneldan o'zgartiriladi.
- Rejimlar: erkin mashg'ulot, alohida mashq, amaliy imtihon va to'liq imtihon. To'liq imtihonda amaliy qism nazariy qismdan o'tilgandan keyingina ochiladi.
- Serverdagi tekshiruv. Harakat yozuvi (10 Hz) qayta tahlil qilinadi:
  - real vaqtdan tez "o'tish"
  - teleport va maydon chegarasidan chiqish
  - mashq bajarilmagan holda "bajarildi" deb yuborish
  - yashirilgan xatolar: kamar, eshik, tezlik

  Shulardan biri aniqlansa, natija rad etiladi yoki tuzatiladi. Jarima ballari ma'lumotlar bazasidagi qoidalar bo'yicha qayta hisoblanadi.
- Harakatni qayta ko'rish (replay): trayektoriya va xato joylari.

**Natijalar**
- Kabinet, statistika (grafiklar), imtihonlar tarixi.
- PDF natija. Har bir sahifada uning o'quv simulyatori natijasi ekani yoziladi.
- Mehmon rejimi: ro'yxatdan o'tmasdan ishlash mumkin. Ro'yxatdan o'tilganda mehmon natijalari akkauntga ko'chiriladi.
- Profil:
  - faqat ism, ixtiyoriy shahar va imtihon sanasi saqlanadi
  - sozlamalar
  - parolni almashtirish
  - ma'lumotlarni JSON ga yuklab olish va o'chirish

**Administrator paneli** (`/admin`)
- Savollar: CRUD, tekshiruv navbati, ommaviy tasdiqlash/rad etish/arxivlash, foydalanuvchi xabarlari, o'zgarishlar tarixi.
- JSON/CSV import:
  - avval tekshirish (dry-run), keyin import
  - import qilinganlar standart bo'yicha «Tekshiruvda» holatida bo'ladi
- JSON/CSV eksport. CSV formula injection'dan himoyalangan.
- Rasmlar: PNG/JPEG/WEBP/GIF. Tur fayl tarkibi bo'yicha aniqlanadi; SVG qabul qilinmaydi.
- Mavzular, manbalar, nazariy va amaliy imtihon sozlamalari, jarima ballari. "Rasmiy" belgisi faqat manba ko'rsatilganda qo'yiladi.
- Avtodromlar: JSON konfiguratsiya sxema va haqiqiy qurish orqali tekshiriladi. O'zgarganda versiya oshadi.
- Foydalanuvchilar va rollar, xabarlar, audit jurnali (kim, qachon, nima — oldin/keyin).

## Skrinshotlar

Simulyatorda uchta o'quv sedani bor. Ular O'zbekiston avtomaktablarida keng tarqalgan B/C-sinf sedanlarga o'lchamlari bo'yicha yaqin, lekin hech qaysi real avtomobil yoki brendning nusxasi emas: nomlari original, logotip va brend belgilari yo'q. Uchalasi ham bitta umumiy sedan 3D modelidan foydalanadi (`public/models/sedan.glb`); u har bir turning bazasi, koleyasi, kengligi va g'ildirak radiusiga moslab masshtablanadi (`src/features/simulator/scene/car-fit.ts`), rangi `src/features/simulator/vehicles.ts` dan olinadi.

| | Ixcham sedan | Klassik sedan | Zamonaviy sedan |
|---|---|---|---|
| Oldidan | ![Ixcham sedan oldidan](docs/screenshots/vehicle-compact-front.jpg) | ![Klassik sedan oldidan](docs/screenshots/vehicle-classic-front.jpg) | ![Zamonaviy sedan oldidan](docs/screenshots/vehicle-modern-front.jpg) |
| Yon tomondan | ![Ixcham sedan](docs/screenshots/vehicle-compact-side.jpg) | ![Klassik sedan](docs/screenshots/vehicle-classic-side.jpg) | ![Zamonaviy sedan](docs/screenshots/vehicle-modern-side.jpg) |
| Orqadan | ![Ixcham sedan orqadan](docs/screenshots/vehicle-compact-rear.jpg) | ![Klassik sedan orqadan](docs/screenshots/vehicle-classic-rear.jpg) | ![Zamonaviy sedan orqadan](docs/screenshots/vehicle-modern-rear.jpg) |
| Uzunlik / baza | 4,31 m / 2,48 m | 4,48 m / 2,62 m | 4,47 m / 2,60 m |
| Massa | 1150 kg | 1190 kg | 1130 kg |

Haydovchi o'rnidan ko'rinish: ![Haydovchi o'rni](docs/screenshots/driver-view.jpg)

Avtomobil brifing ekranida tanlanadi. Tanlov sessiya bilan birga serverda saqlanadi. Server natijani tekshirganda (masalan, FINISH maydonida to'xtashni) shu avtomobilning o'lchamlaridan foydalanadi. Natija sahifasi va PDF'da ham avtomobil nomi ko'rsatiladi.

## 3D model: mualliflik va litsenziya

Avtomobilning 3D modeli — **«[Generic Sedan Car](https://sketchfab.com/3d-models/generic-sedan-car-58c33766470d46e7b2aed542650494e5)»**, muallifi **[MMC Works (Márcio Meireles)](https://sketchfab.com/mmcworks)**, litsenziya: **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**. Model Sketchfab'dan olingan.

**O'zgartirilgan:** o'lchamlari uchta o'quv sedaniga moslashtirildi, rangi almashtirildi, dvigatel va osma qismlari olib tashlandi, shina yon devoridagi yozuvlar va salondagi ekran rasmi tozalandi, chiroqlar va g'ildiraklar animatsiya uchun ajratildi, teksturalar siqildi. Modelda logotip va brend belgilari yo'q.

Xuddi shu ma'lumot saytda ham ko'rsatiladi: `/practical` sahifasidagi «Avtomobil 3D modeli» kartasida va simulyator brifingida (manba: `src/features/simulator/credits.ts`). Mualliflik va litsenziya GLB faylining o'zida ham yozilgan (`asset.extras`).

**Modelni qayta tayyorlash.** `public/models/sedan.glb` quyidagi skript bilan olingan:

```bash
# 1) Asl GLB'ni Sketchfab'dan yuklab oling (kalit faqat muhit o'zgaruvchisida — kodga va gitga yozilmaydi):
#    GET https://api.sketchfab.com/v3/models/58c33766470d46e7b2aed542650494e5/download
#    sarlavha: Authorization: Token $SKETCHFAB_API_TOKEN  →  javobdagi glb.url dan faylni yuklang
# 2) Qayta ishlash:
npx tsx scripts/prepare-car-model.mts <asl-model.glb> public/models/sedan.glb
```

Skript: kerakmas qismlarni olib tashlaydi, g'ildiraklar, rul, eshik va dvorniklar uchun aylanish nuqtalarini (pivot) yaratadi, chiroq materiallarini ajratadi, shina yozuvlarini va salon ekranini tozalaydi, kabina o'lchamlarini (`scene.extras.car`) yozadi, so'ng gltf-transform bilan siqadi (meshopt + WebP). Natija ~1,5 MB.

## Texnologiyalar

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Framer Motion, Lucide, Recharts, Radix UI.
- **3D:** three.js, @react-three/fiber, @react-three/drei, @react-three/rapier.
- **Backend va ma'lumotlar:** Prisma 6 + MongoDB, Zod, Zustand, pdf-lib.
- **Testlar:** Vitest (unit), Playwright (e2e).

## Ishga tushirish

Talablar: Node.js 20+ (22 tavsiya etiladi), MongoDB **replica set** rejimida (Prisma tranzaksiyalari uchun majburiy).

```bash
npm install
cp .env.example .env            # AUTH_SECRET va ADMIN_PASSWORD ni albatta o'zgartiring
```

**MongoDB — variant A, lokal Docker:**
```bash
npm run db:mongo                # mongo:7.0 konteyneri + rs.initiate
```

**MongoDB — variant B, Atlas:** `.env` dagi `DATABASE_URL` ni Atlas ulanish satriga almashtiring. Atlas klasterlari replica set bo'ladi.

**Sxema, indekslar va boshlang'ich ma'lumotlar:**
```bash
npm run db:setup                # prisma db push + qisman unikal indekslar + seed
```

MongoDB'da SQL migratsiyalari yo'q. Sxema `prisma/schema.prisma` da, `prisma db push` uni kolleksiya va indekslarga qo'llaydi. `prisma/indexes.ts` Prisma ifoda eta olmaydigan qisman unikal indeksni (`users.email`) yaratadi.

Seed qayta ishga tushirilsa, mavjud ma'lumotlar o'chmaydi: savollar kod bo'yicha yangilanadi, admin tasdiqlagan holatlar saqlanadi. Seed quyidagilarni yaratadi:
- 16 mavzu va manbalar
- savollar banki (**barchasi «Tekshiruvda» holatida**)
- biletlar
- jarima qoidalari
- standart avtodrom
- `.env` dagi administrator

```bash
npm run dev                     # http://localhost:3000
npm run build && npm start      # production
```

Ovozli xabarlarni qayta yaratish (ixtiyoriy, `espeak-ng` va `ffmpeg` kerak): `npm run voice:generate`.

## Vercel'ga joylash

1. **MongoDB Atlas** (bepul M0 klaster): Database Access — foydalanuvchi yarating; Network Access — `0.0.0.0/0` (Vercel funksiyalarining IP manzillari o'zgaruvchan). Ulanish satriga baza nomini qo'shing:
   `mongodb+srv://USER:PAROL@cluster0.xxxxx.mongodb.net/avtoexam?retryWrites=true&w=majority`
2. **vercel.com/new** → GitHub repozitoriyasini import qiling (framework: Next.js, sozlamalar avtomatik).
3. Deploy'dan oldin **Environment Variables** bo'limiga qo'shing:
   - `DATABASE_URL` — Atlas ulanish satri
   - `AUTH_SECRET` — kamida 32 belgili tasodifiy satr (`openssl rand -base64 48`)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` — birinchi administrator (faqat mavjud bo'lmasa yaratiladi)
   - `APP_URL` — sayt manzili, masalan `https://avtoexam.vercel.app`
4. Deploy. Build vaqtida `vercel-build` skripti sxemani bazaga qo'llaydi, indekslarni yaratadi va boshlang'ich ma'lumotlarni yozadi (idempotent: mavjud savollar, tasdiqlash holati va admin paroli o'zgarmaydi), so'ng `next build` ishlaydi. `DATABASE_URL` yoki `AUTH_SECRET` bo'lmasa build tushunarli xabar bilan to'xtaydi.

Vercel cheklovlari: so'rov tanasi ko'pi bilan 4,5 MB (katta importni bo'lib yuklang); so'rovlar chegarasi (rate limit) har bir funksiya nusxasi xotirasida saqlanadi.

## Muhit o'zgaruvchilari

| O'zgaruvchi | Vazifasi |
|---|---|
| `DATABASE_URL` | MongoDB ulanish satri (replica set). |
| `AUTH_SECRET` | Sessiya tokenlarini HMAC bilan imzolash kaliti, kamida 32 belgi. Production'da majburiy. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Seed yaratadigan birinchi administrator. Kirgandan keyin parolni profil sahifasida almashtiring. |
| `APP_URL` | Ilova manzili. `https://` bo'lsa, cookie `Secure` bilan o'rnatiladi. |

Maxfiy kalitlarning hech biri `NEXT_PUBLIC_` emas va brauzerga yuborilmaydi.

## Savollar bazasi haqida (halollik bilan)

Savollar loyiha tomonidan YHQ asosida **mustaqil tuzilgan o'quv savollari**. Ular rasmiy imtihon savollari emas. Ishlab chiqish muhitidan lex.uz saytiga ulanib bo'lmagani uchun band raqamlari amaldagi tahrir bilan avtomatik solishtirilmagan. Shu sababli:

1. Seed barcha savollarni **«Tekshiruvda» (REVIEW)** holatida yaratadi.
2. **Asosiy imtihon va to'liq imtihon faqat tasdiqlangan (APPROVED) savollardan tuziladi.** Tasdiqlangan savollar yetarli bo'lmaguncha foydalanuvchiga «o'quv sinovi» taklif qilinadi va bu aniq yozib qo'yiladi.
3. Administrator har bir savolni rasmiy manbalar bilan solishtirib, `/admin/questions?status=REVIEW` da tasdiqlaydi. Har bir tasdiqlash audit jurnaliga yoziladi. Manbalar:
   - https://lex.uz/docs/-5953883
   - https://lex.uz/uz/docs/-3765833
   - https://lex.uz/docs/-6787886

Amaliy imtihondagi jarima ballari (5 / 20 / 100) ham «rasmiy» deb belgilanmagan: har bir xatoning toifasi rasmiy matn bilan solishtirilgach, admin uni tasdiqlashi kerak. Eski (1 / 3 / 5) bazalar `prisma/seed.ts` ishga tushganda bir marta yangilanadi; admin o'zgartirgan qiymatlarga tegilmaydi.

## Ma'lumotlar bazasi sxemasi (qisqacha)

To'liq sxema: `prisma/schema.prisma`.

| Guruh | Kolleksiyalar |
|---|---|
| Foydalanuvchilar | `users` (rol: GUEST/USER/ADMIN), `auth_sessions` (faqat token xeshi saqlanadi), `profiles`, `user_settings` |
| Savollar | `categories`, `question_sources`, `questions` (javob variantlari hujjat ichida), `question_reports`, `media_assets` |
| Nazariy | `exam_sessions`, `exam_answers`, `exam_results`, `answer_logs`, `user_progress`, `saved_questions` |
| Amaliy | `driving_tracks` (versiyalangan konfiguratsiya), `practical_sessions` (replay va server tekshiruvi), `practical_exercises`, `practical_events`, `penalty_rules` |
| To'liq imtihon | `full_exams` (THEORY → PRACTICAL → PASSED/FAILED/EXPIRED) |
| Tizim | `app_settings`, `audit_logs` |

## Xavfsizlik

- **Admin himoyasi.** Admin sahifalari server layout'ida, har bir admin API alohida `requireAdmin` bilan tekshiriladi.
- **Sessiyalar.**
  - Cookie `HttpOnly`, `SameSite=Lax` va `Secure` (https'da).
  - Bazada token emas, uning HMAC xeshi saqlanadi.
  - Rol yoki parol o'zgarganda sessiyalar yopiladi.
- **CSRF.** O'zgartiruvchi so'rovlarda `Origin` va `Sec-Fetch-Site` tekshiriladi.
- **Kiruvchi ma'lumotlar.**
  - Barcha so'rovlar Zod bilan tekshiriladi.
  - So'rov hajmi cheklangan; muhim endpoint'larda rate limiting bor.
- **Injection va XSS.**
  - MongoDB so'rovlari faqat Prisma orqali, operator in'ektsiyasi imkonsiz (kirish tiplari qat'iy).
  - React matnni avtomatik ekranlaydi. Foydalanuvchi HTML'i render qilinmaydi.
  - `dangerouslySetInnerHTML` faqat ichki SVG katalogi uchun ishlatiladi.
  - Rasm manzillari faqat `/` yoki `https://` bilan boshlanadi.
- **Fayllar.** Yuklanganda tur baytlar bo'yicha aniqlanadi. Berilganda `nosniff` va `sandbox` CSP qo'yiladi.
- **Natijalar serverda hisoblanadi.** Nazariy imtihon: vaqt, to'g'ri javoblar, o'tish sharti. Amaliy imtihon: replay tekshiruvi, jarimalar qayta hisoblanadi.
- **Ma'lumot yo'qolishining oldini olish.**
  - Imtihon javoblari darhol serverga yoziladi.
  - Amaliy natija yuborilmasa, brauzerda saqlanib qayta yuboriladi.
  - Imtihonda ishlatilgan savol o'chirilmaydi, arxivlanadi.
  - Admin eksporti — zaxira nusxa.
- **Xato xabarlari.** Server va tarmoq xatolari foydalanuvchiga o'zbek tilida tushunarli ko'rsatiladi.

## Testlar

```bash
npm run typecheck
npm test                 # Vitest: 96 ta test
npm run build
npm run test:e2e         # Playwright: 36 ta test (production server 3100-portda avtomatik ishga tushadi)
```

**Unit testlar** quyidagilarni qamraydi:
- Nazariy dvigatel: tanlash, baholash, muddat.
- CSV o'quvchi va formula injection himoyasi, Zod sxemalari.
- Savollar va belgilar yaxlitligi.
- Avtomobil fizikasi va avtodrom qurilishi.
- 3D model: hajmi (≤ 5 MB), siqish formatlari, kerakli tugunlar, logotip yo'qligi, CC BY ma'lumoti va har bir avtomobil o'lchamlariga moslash (g'ildirak — arka, kamera, oynalar).
- Simulyatsiya: avtopilot butun marshrutni o'tadi va server tekshiruvi buni tasdiqlaydi.
- Soxtalashtirish urinishlarini rad etish: vaqt, teleport, yolg'on "bajarildi", yashirilgan kamar xatosi.

**E2E testlar** quyidagilarni qamraydi:
- Barcha ochiq sahifalar.
- Nazariy imtihon: klaviatura bilan javob berish, sahifani yangilagandan keyin davom etish, natija va PDF.
- Yakunlangan imtihonga javob yuborishni rad etish.
- Administrator kirishi va barcha bo'limlar.
- Mehmon uchun admin himoyasi.
- 3D simulyatorni ishga tushirish va mobil ko'rinish.
- Avtomobil GLB modelining yuklanishi va u yuklanmasa protsedural modelga qaytish; brifing va `/practical` dagi mualliflik havolalari.

GPU bo'lmagan muhitda Chromium WebGL'ni dasturiy renderer bilan ishlatadi (`playwright.config.ts`).

## Ma'lum cheklovlar

- **Konuslar.** Konusga tegish brauzerdagi fizika (Rapier) orqali aniqlanadi. Server konus to'qnashuvini mustaqil qayta hisoblamaydi. Qolgan mashqlar (chiziqlarni kesib o'tish, to'xtash zonalari, finish) serverda replay bo'yicha tasdiqlanadi.
- **Ovozli xabarlar.** Ular `espeak-ng` sintezatorida yaratilgan va professional diktor yozuvi emas. Fayl nomlarini saqlagan holda `public/audio/uz/` dagi fayllarni almashtirish mumkin.
- **Tarjimalar.** Interfeysning asosiy tili o'zbekcha. Rus, qoraqalpoq va ingliz tillarida navigatsiya va asosiy elementlar tarjima qilingan; savollar matni o'zbekcha.
- **`npm audit`.** U `prisma` CLI'ning `@prisma/config` bog'liqliklarida (`deepmerge-ts`, `effect`) 4 ta "high" topadi. Ular faqat CLI/build vaqtida ishlatiladi, ilova runtime'iga kirmaydi. To'liq tuzatish Prisma 7 ga o'tishni talab qiladi (buzuvchi o'zgarish).
- **Rate limiting.** U jarayon xotirasida saqlanadi. Bir nechta server instansiyasida umumiy store (masalan, Redis) kerak bo'ladi.

## Loyiha tuzilmasi

```
prisma/                schema.prisma, seed.ts, indexes.ts
src/app/(main)/        sahifalar (kabinet, nazariy, belgilar, YHQ, amaliy, natijalar, profil, admin)
src/app/(focus)/       imtihon va simulyator (to'liq ekran)
src/app/api/           REST API (auth, exams, practice, practical, full-exam, results, profile, admin, media)
src/features/          UI modullari (theory, simulator, practical, stats, admin, profile, signs)
src/features/simulator/ fizika, imtihon dvigateli, avtodrom quruvchisi, 3D sahna, HUD
public/models/         avtomobil 3D modeli (sedan.glb, CC BY 4.0)
scripts/               ovoz fayllari va 3D modelni tayyorlash skriptlari
src/lib/               server servislari (auth, theory, practical/verify, stats, pdf, admin, audit)
src/data/              savollar, belgilar, mavzular, YHQ konspektlari
tests/unit, tests/e2e  Vitest va Playwright
```
