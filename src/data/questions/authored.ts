/**
 * Mustaqil tuzilgan o'quv savollari. Bular RASMIY IMTIHON SAVOLLARI EMAS.
 * Har bir savol YHQ bo'limiga havola bilan beriladi; band raqamlari amaldagi tahrir
 * (lex.uz/docs/-5953883) bilan administrator tomonidan tekshirilib, so'ng tasdiqlanadi.
 * Seed paytida barchasi "REVIEW" (tekshiruvda) holatida yaratiladi.
 */
import type { SeedQuestion } from "./types";

export const RULE_REFS = {
  intersect: "YHQ: «Chorrahalardan o'tish» bo'limi",
  lights: "YHQ: «Svetofor va tartibga soluvchining ishoralari» bo'limi",
  regulator: "YHQ: «Svetofor va tartibga soluvchining ishoralari» bo'limi (tartibga soluvchi)",
  maneuver: "YHQ: «Harakatlanishni boshlash va manevr qilish» bo'limi",
  signals: "YHQ: «Ogohlantiruvchi ishoralar» bo'limi",
  speed: "YHQ: «Harakatlanish tezligi» bo'limi",
  overtaking: "YHQ: «Quvib o'tish va qarama-qarshi harakatlanish» bo'limi",
  stopping: "YHQ: «To'xtash va to'xtab turish» bo'limi",
  peds: "YHQ: «Piyodalar o'tish joylari va bekatlar» bo'limi",
  rail: "YHQ: «Temir yo'l kesishmalari orqali harakatlanish» bo'limi",
  motorway: "YHQ: «Avtomagistrallarda harakatlanish» bo'limi",
  residential: "YHQ: «Turar joy dahalarida harakatlanish» bo'limi",
  priority: "YHQ: «Maxsus signalli transport vositalarining imtiyozi» bo'limi",
  lightsUse: "YHQ: «Tashqi yoritish asboblaridan foydalanish» bo'limi",
  duties: "YHQ: «Haydovchilarning umumiy majburiyatlari» bo'limi",
  tech: "YHQ ilovasi: «Transport vositalaridan foydalanish taqiqlanadigan nosozliklar»",
  markings: "YHQ ilovasi: «Yo'l chiziqlari»",
  signsApp: "YHQ ilovasi: «Yo'l belgilari»",
  towing: "YHQ: «Mexanik transport vositalarini shatakka olish» bo'limi",
  people: "YHQ: «Odamlarni tashish» bo'limi",
  firstAid: "Birinchi yordam ko'rsatish bo'yicha umumiy tavsiyalar (o'quv materiali)",
  safe: "Xavfsiz haydash bo'yicha o'quv materiali",
};
const R = RULE_REFS;

export const AUTHORED: SeedQuestion[] = [
  // ========================= CHORRAHALAR =========================
  {
    code: "CHR-001", cat: "chorrahalar", d: 1, ref: R.intersect, animated: true,
    text: "Teng ahamiyatli yo'llar kesishmasida siz (A) to'g'riga harakatlanmoqchisiz. B avtomobili ham to'g'riga harakatlanmoqda. Qaysi biri birinchi o'tadi?",
    options: ["Siz (A)", "B avtomobili", "Haydovchilar kelishib oladi"], correct: 1,
    expl: "Teng ahamiyatli yo'llar kesishmasida trolleybus izsiz transport vositasi haydovchisi o'ng tomondan yaqinlashayotgan transport vositalariga yo'l berishi shart. B avtomobili sizga nisbatan o'ng tomonda.",
    scene: { layout: "cross", vehicles: [{ id: "a", arm: "S", dist: 30, label: "A", you: true, maneuver: "straight", showPath: true, move: true }, { id: "b", arm: "E", dist: 40, label: "B", color: "#E5E7EB", maneuver: "straight", showPath: true, move: true }] },
  },
  {
    code: "CHR-002", cat: "chorrahalar", d: 2, ref: R.intersect, animated: true,
    text: "Teng ahamiyatli yo'llar kesishmasida chapga burilmoqchisiz. Qarama-qarshi yo'nalishdan B avtomobili to'g'riga harakatlanmoqda. Siz qanday harakat qilasiz?",
    options: ["Birinchi bo'lib chapga burilaman", "B avtomobiliga yo'l beraman", "Tovush signali berib o'taman"], correct: 1,
    expl: "Chapga burilish yoki qayrilib olishda haydovchi qarama-qarshi yo'nalishdan to'g'riga yoki o'ngga harakatlanayotgan transport vositalariga yo'l berishi shart.",
    scene: { layout: "cross", vehicles: [{ id: "a", arm: "S", dist: 20, label: "A", you: true, maneuver: "left", showPath: true, signal: "left", move: true }, { id: "b", arm: "N", dist: 30, label: "B", color: "#F59E0B", maneuver: "straight", showPath: true, move: true }] },
  },
  {
    code: "CHR-003", cat: "chorrahalar", d: 1, ref: R.intersect,
    text: "Siz «Asosiy yo'l» belgisi o'rnatilgan yo'ldasiz, o'ng tomondan ikkinchi darajali yo'ldan B avtomobili yaqinlashmoqda. Kim birinchi o'tadi?",
    options: ["Siz (A)", "B avtomobili, chunki u o'ng tomonda", "Kim tezroq bo'lsa"], correct: 0,
    expl: "Tartibga solinmagan chorrahada ikkinchi darajali yo'ldagi haydovchi asosiy yo'l bo'ylab harakatlanayotgan transport vositalariga, ularning harakatlanish yo'nalishidan qat'i nazar, yo'l berishi shart. «O'ng qo'l» qoidasi faqat teng ahamiyatli yo'llarda qo'llanadi.",
    scene: { layout: "cross", mainRoad: "V", signs: [{ arm: "S", code: "2.1" }, { arm: "E", code: "2.4" }], vehicles: [{ id: "a", arm: "S", dist: 30, label: "A", you: true, maneuver: "straight", showPath: true }, { id: "b", arm: "E", dist: 40, label: "B", color: "#E5E7EB", maneuver: "straight" }] },
  },
  {
    code: "CHR-004", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Siz «Yo'l bering» belgisi o'rnatilgan yo'ldan o'ngga burilmoqchisiz. Asosiy yo'lda chap tomondan B avtomobili yaqinlashmoqda. To'g'ri harakat qaysi?",
    options: ["O'ngga burilish B ga xalaqit bermaydi, shuning uchun o'taman", "B avtomobiliga yo'l beraman", "Tovush signali berib o'taman"], correct: 1,
    expl: "2.4 «Yo'l bering» belgisi kesishayotgan yo'ldagi barcha transport vositalariga yo'l berishni talab qiladi. B avtomobili siz buriladigan bo'lakka kirib keladi.",
    scene: { layout: "cross", mainRoad: "H", signs: [{ arm: "S", code: "2.4" }, { arm: "W", code: "2.1" }], vehicles: [{ id: "a", arm: "S", dist: 25, label: "A", you: true, maneuver: "right", signal: "right", showPath: true }, { id: "b", arm: "W", dist: 60, label: "B", color: "#E5E7EB", maneuver: "straight", showPath: true }] },
  },
  {
    code: "CHR-005", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Teng ahamiyatli yo'llar kesishmasida tramvay chap tomondan yaqinlashmoqda. Siz to'g'riga harakatlanmoqchisiz. Kim birinchi o'tadi?",
    options: ["Siz — tramvay chap tomonda", "Tramvay", "Kim birinchi chorrahaga kirsa"], correct: 1,
    expl: "Teng ahamiyatli yo'llar kesishmasida tramvay harakatlanish yo'nalishidan qat'i nazar izsiz transport vositalariga nisbatan imtiyozga ega.",
    scene: { layout: "cross", tramTracks: "H", vehicles: [{ id: "a", arm: "S", dist: 40, label: "A", you: true, maneuver: "straight", showPath: true }, { id: "t", x: 190, y: 225, rot: 0, kind: "tram", color: "#DC2626", label: "T" }] },
  },
  {
    code: "CHR-006", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "T-simon teng ahamiyatli chorrahada siz (A) chapga burilmoqchisiz. B avtomobili o'ng tomondan, C avtomobili chap tomondan to'g'riga harakatlanmoqda. Siz kimga yo'l berasiz?",
    options: ["Faqat B ga", "Faqat C ga", "B va C ga", "Hech kimga"], correct: 0,
    expl: "Teng ahamiyatli yo'llarda o'ng tomondan yaqinlashayotgan B ga yo'l berasiz. C avtomobili uchun siz o'ng tomondasiz, shuning uchun C sizga yo'l beradi.",
    scene: { layout: "t", stem: "S", vehicles: [{ id: "a", arm: "S", dist: 20, label: "A", you: true, maneuver: "left", signal: "left", showPath: true }, { id: "b", arm: "E", dist: 50, label: "B", color: "#E5E7EB", maneuver: "straight" }, { id: "c", arm: "W", dist: 50, label: "C", color: "#F59E0B", maneuver: "straight" }] },
  },
  {
    code: "CHR-007", cat: "chorrahalar", d: 3, ref: R.intersect,
    text: "Teng ahamiyatli chorrahaga bir vaqtda to'rt tomondan avtomobillar yaqinlashdi va hammasi to'g'riga harakatlanmoqchi. Bunday holatda nima qilinadi?",
    options: ["Har kim o'ngdagiga yo'l beradi — harakat to'xtaydi, shuning uchun haydovchilar navbatni kelishib oladi", "Eng katta avtomobil birinchi o'tadi", "Shimoldan kelgan avtomobil birinchi o'tadi"], correct: 0,
    expl: "Ustunlik qoidalari navbatni aniqlab bera olmaydigan holatda haydovchilar o'zaro kelishib, ehtiyotkorlik bilan harakatlanadi. Bunday vaziyatlarning oldini olish uchun yo'llar belgilar bilan tartibga solinadi.",
    scene: { layout: "cross", vehicles: [{ id: "a", arm: "S", dist: 30, label: "A", you: true }, { id: "b", arm: "E", dist: 30, label: "B", color: "#E5E7EB" }, { id: "c", arm: "N", dist: 30, label: "C", color: "#F59E0B" }, { id: "d", arm: "W", dist: 30, label: "D", color: "#16A34A" }] },
  },
  {
    code: "CHR-008", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Aylanma harakatlanish tashkil etilgan chorraha oldida «Yo'l bering» belgisi o'rnatilgan. Aylanmada B avtomobili harakatlanmoqda. Siz nima qilasiz?",
    options: ["Aylanmaga birinchi kiraman", "Aylanmada harakatlanayotgan B ga yo'l beraman", "Faqat B o'ng tomonda bo'lsa yo'l beraman"], correct: 1,
    expl: "Aylanma oldida 2.4 «Yo'l bering» belgisi o'rnatilgan bo'lsa, aylanmaga kirayotgan haydovchi aylanma bo'ylab harakatlanayotgan transport vositalariga yo'l berishi shart.",
    scene: { layout: "roundabout", signs: [{ arm: "S", code: "2.4" }, { arm: "S", code: "4.3", side: "left" }], vehicles: [{ id: "a", arm: "S", dist: 10, label: "A", you: true, maneuver: "straight", showPath: true }, { id: "b", x: 470, y: 270, rot: 300, label: "B", color: "#E5E7EB" }] },
  },
  {
    code: "CHR-009", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Chorrahaga kirishda oldinda tirbandlik hosil bo'lib, chorrahadan chiqib ketish imkoni bo'lmasa, svetoforning yashil ishorasi yonganda ham nima qilish kerak?",
    options: ["Chorrahaga kirib, ko'ndalang yo'nalishda turib qolish mumkin", "Chorrahaga kirmaslik kerak", "Avariya ishorasini yoqib kirish mumkin"], correct: 1,
    expl: "Transport vositasini ko'ndalang yo'nalishdagi harakatlanishga to'sqinlik qilib to'xtashga majbur qiladigan tirbandlik hosil bo'lgan chorrahaga kirish taqiqlanadi.",
  },
  {
    code: "CHR-010", cat: "chorrahalar", d: 1, ref: R.intersect,
    text: "Chorrahada o'ngga burilishda qaysi bo'lakdan harakatni boshlash kerak?",
    options: ["Istalgan bo'lakdan", "Qatnov qismining eng chetki o'ng holatidan", "Chap bo'lakdan"], correct: 1,
    expl: "O'ngga burilishdan oldin haydovchi qatnov qismining tegishli eng chetki holatini oldindan egallashi kerak (belgilar yoki chiziqlar boshqacha tartib belgilamagan bo'lsa).",
  },
  {
    code: "CHR-011", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Tartibga solinmagan chorrahada asosiy yo'l yo'nalishini o'zgartiradi (8.13 tablichka). Asosiy yo'l bo'ylab harakatlanayotgan haydovchilar o'zaro qanday tartibda o'tadi?",
    options: ["Teng ahamiyatli yo'llar qoidasiga ko'ra (o'ngdagiga yo'l beriladi)", "Har doim to'g'riga harakatlanayotgan birinchi o'tadi", "Chapga burilayotgan birinchi o'tadi"], correct: 0,
    expl: "Agar asosiy yo'l chorrahada yo'nalishini o'zgartirsa, asosiy yo'l bo'ylab harakatlanayotgan haydovchilar o'zaro teng ahamiyatli yo'llar kesishmasidan o'tish qoidalariga amal qiladi.",
    sign: "8.13",
  },
  {
    code: "CHR-012", cat: "chorrahalar", d: 2, ref: R.intersect,
    text: "Svetofor bilan tartibga solingan chorrahada yashil ishorada chapga burilayotganingizda qarama-qarshi yo'nalishdan B o'ngga burilmoqda. Kim birinchi o'tadi?",
    options: ["Siz (A)", "B avtomobili", "Kim birinchi chorrahaga kirgan bo'lsa"], correct: 1,
    expl: "Yashil ishorada chapga burilayotgan haydovchi qarama-qarshi yo'nalishdan to'g'riga va o'ngga harakatlanayotgan transport vositalariga yo'l berishi shart.",
    scene: { layout: "cross", lanesH: 1, lanesV: 1, lights: [{ arm: "S", state: "green" }, { arm: "N", state: "green" }], vehicles: [{ id: "a", arm: "S", dist: 10, label: "A", you: true, maneuver: "left", signal: "left", showPath: true }, { id: "b", arm: "N", dist: 20, label: "B", color: "#E5E7EB", maneuver: "right", signal: "right", showPath: true }] },
  },

  // ========================= USTUNLIK =========================
  {
    code: "UST-001", cat: "ustunlik", d: 1, ref: R.priority, animated: true,
    text: "Ko'k rangli yalt-yalt etuvchi mayoqcha va maxsus tovush signali yoqilgan avtomobil chap tomondan yaqinlashmoqda. Siz qanday harakat qilasiz?",
    options: ["O'zimga imtiyoz bo'lgani uchun harakatni davom ettiraman", "Unga yo'l beraman va to'siqsiz o'tishini ta'minlayman", "Faqat u o'ng tomonda bo'lsa yo'l beraman"], correct: 1,
    expl: "Ko'k rangli yalt-yalt etuvchi mayoqcha va maxsus tovush signali birga yoqilgan transport vositasi yaqinlashganda haydovchilar unga yo'l berishi va uning to'siqsiz o'tishini ta'minlashi shart.",
    scene: { layout: "cross", vehicles: [{ id: "a", arm: "S", dist: 30, label: "A", you: true }, { id: "p", arm: "W", dist: 60, kind: "ambulance", beacon: true, label: "B", maneuver: "straight", showPath: true, move: true }] },
  },
  {
    code: "UST-002", cat: "ustunlik", d: 2, ref: R.maneuver,
    text: "Qatnov qismida bir yo'nalishda harakatlanayotgan ikki avtomobil bir vaqtda qayta tizilmoqda: chapdagi o'ngga, o'ngdagi chapga. Kim yo'l berishi kerak?",
    options: ["O'ng tomondagi", "Chap tomondagi", "Tezroq harakatlanayotgan"], correct: 1,
    expl: "Bir yo'nalishda harakatlanayotgan transport vositalari bir vaqtda qayta tizilganda chap tomondagi haydovchi o'ng tomondagiga yo'l berishi kerak.",
    scene: { layout: "straight", lanesH: 2, centerLine: "solid", vehicles: [{ id: "a", x: 380, y: 243, rot: 0, label: "A", you: true, signal: "right" }, { id: "b", x: 380, y: 279, rot: 0, label: "B", color: "#E5E7EB", signal: "left" }] },
  },
  {
    code: "UST-003", cat: "ustunlik", d: 1, ref: R.maneuver,
    text: "Qayta tizilishda haydovchi kimga yo'l berishi shart?",
    options: ["Faqat orqadan kelayotganlarga", "Yo'nalishini o'zgartirmasdan bir yo'nalishda harakatlanayotgan transport vositalariga", "Hech kimga, agar burilish chirog'i yoqilgan bo'lsa"], correct: 1,
    expl: "Qayta tizilishda haydovchi yo'nalishni o'zgartirmasdan yo'lovchi yo'nalishda harakatlanayotgan transport vositalariga yo'l berishi shart. Burilish ishorasi berish imtiyoz bermaydi.",
  },
  {
    code: "UST-004", cat: "ustunlik", d: 2, ref: R.maneuver,
    text: "Hovli hududidan yoki yondosh hududdan yo'lga chiqishda haydovchi kimga yo'l berishi kerak?",
    options: ["Faqat piyodalarga", "Yo'l bo'ylab harakatlanayotgan transport vositalari va piyodalarga", "Hech kimga — u o'ng tomondan chiqmoqda"], correct: 1,
    expl: "Yondosh hududdan yo'lga chiqishda haydovchi yo'l bo'ylab harakatlanayotgan transport vositalari va piyodalarga yo'l berishi shart.",
  },
  {
    code: "UST-005", cat: "ustunlik", d: 1, ref: R.signals,
    text: "Burilish ko'rsatkichi yoqilgan bo'lsa, haydovchi imtiyozga ega bo'ladimi?",
    options: ["Ha, har doim", "Yo'q, ishora berish imtiyoz bermaydi va ehtiyot choralaridan ozod qilmaydi", "Faqat chorrahada"], correct: 1,
    expl: "Ogohlantiruvchi ishora berish haydovchiga imtiyoz bermaydi va uni ehtiyot choralarini ko'rishdan ozod qilmaydi.",
  },
  {
    code: "UST-006", cat: "ustunlik", d: 2, ref: R.signsApp,
    text: "Yo'lning tor qismida qarshingizda 2.6 «Qarama-qarshi harakatlanishning imtiyozi» belgisi o'rnatilgan. Qarshidan avtomobil kelmoqda. Siz nima qilasiz?",
    options: ["Birinchi bo'lib o'taman", "Qarama-qarshi avtomobilga yo'l beraman", "Tovush signali beraman"], correct: 1,
    expl: "2.6 belgisi qarama-qarshi yo'nalishdagi transport vositalariga to'sqinlik qilsa, yo'lning tor qismiga kirishni taqiqlaydi.",
    sign: "2.6",
  },

  // ========================= SVETOFORLAR =========================
  {
    code: "SVT-001", cat: "svetoforlar", d: 1, ref: R.lights,
    text: "Svetoforning yashil ishorasi yalt-yalt etib (miltillab) yonmoqda. Bu nimani anglatadi?",
    options: ["Harakatlanish taqiqlanadi", "Harakatlanishga ruxsat beradi va uning vaqti tugayotganini, tez orada taqiqlovchi ishora yonishini bildiradi", "Tartibga solinmagan chorraha"], correct: 1,
    expl: "Yalt-yalt etuvchi yashil ishora harakatlanishga ruxsat beradi va uning amal qilish vaqti tugayotganini, tez orada taqiqlovchi ishora yonishini bildiradi.",
    scene: { layout: "cross", lights: [{ arm: "S", state: "flash-green" }], vehicles: [{ id: "a", arm: "S", dist: 60, label: "A", you: true }] }, animated: true,
  },
  {
    code: "SVT-002", cat: "svetoforlar", d: 1, ref: R.lights,
    text: "Svetoforning sariq ishorasi yondi. Siz to'xtash chizig'iga yaqinlashib qoldingiz, lekin favqulodda tormozlanmasdan to'xtay olmaysiz. Qanday harakat qilasiz?",
    options: ["Favqulodda tormozlanaman", "Harakatni davom ettirishga ruxsat etiladi", "Orqaga yuraman"], correct: 1,
    expl: "Sariq ishora harakatlanishni taqiqlaydi. Biroq favqulodda tormozlanmasdan to'xtay olmaydigan haydovchiga harakatni davom ettirishga ruxsat etiladi.",
    scene: { layout: "cross", stopLines: ["S"], lights: [{ arm: "S", state: "yellow" }], vehicles: [{ id: "a", arm: "S", dist: 14, label: "A", you: true, maneuver: "straight", showPath: true }] },
  },
  {
    code: "SVT-003", cat: "svetoforlar", d: 1, ref: R.lights,
    text: "Svetoforning qizil va sariq ishoralari birga yongan. Bu nimani bildiradi?",
    options: ["Harakatlanishga ruxsat", "Harakatlanish taqiqlanadi, tez orada yashil ishora yonadi", "Faqat o'ngga burilishga ruxsat"], correct: 1,
    expl: "Qizil va sariq ishoralarning birgalikda yonishi harakatlanishni taqiqlaydi va tez orada yashil ishora yonishi haqida xabar beradi.",
    scene: { layout: "cross", stopLines: ["S"], lights: [{ arm: "S", state: "red-yellow" }], vehicles: [{ id: "a", arm: "S", dist: 26, label: "A", you: true }] },
  },
  {
    code: "SVT-004", cat: "svetoforlar", d: 2, ref: R.lights, animated: true,
    text: "Svetoforning sariq ishorasi yalt-yalt etib yonmoqda. Chorrahadan qanday o'tiladi?",
    options: ["Chorraha tartibga solinmagan hisoblanadi — imtiyoz belgilari va qoidalariga amal qilinadi", "Harakatlanish taqiqlanadi", "Faqat to'g'riga harakatlanish mumkin"], correct: 0,
    expl: "Yalt-yalt etuvchi sariq ishora harakatlanishga ruxsat beradi va tartibga solinmagan chorraha yoki piyodalar o'tish joyi borligini bildiradi. Bunda tartibga solinmagan chorrahalardan o'tish qoidalari qo'llanadi.",
    scene: { layout: "cross", lights: [{ arm: "S", state: "flash-yellow" }, { arm: "E", state: "flash-yellow" }], signs: [{ arm: "S", code: "2.4" }], vehicles: [{ id: "a", arm: "S", dist: 30, label: "A", you: true }, { id: "b", arm: "W", dist: 60, label: "B", color: "#E5E7EB", maneuver: "straight", move: true }] },
  },
  {
    code: "SVT-005", cat: "svetoforlar", d: 2, ref: R.lights,
    text: "Asosiy ishora qizil, qo'shimcha seksiyada o'ngga yo'naltirilgan yashil strelka yonmoqda. O'ngga burilish mumkinmi?",
    options: ["Mumkin emas", "Mumkin, boshqa yo'nalishlardan harakatlanayotgan transport vositalariga yo'l bergan holda", "Mumkin, men imtiyozga egaman"], correct: 1,
    expl: "Qo'shimcha seksiyaning yoqilgan strelkasi ko'rsatilgan yo'nalishda harakatlanishga ruxsat beradi. Bunda haydovchi boshqa yo'nalishlardan harakatlanayotgan transport vositalariga yo'l berishi shart.",
    scene: { layout: "cross", stopLines: ["S"], lights: [{ arm: "S", state: "red", extra: "right", extraOn: true }], vehicles: [{ id: "a", arm: "S", dist: 26, label: "A", you: true, maneuver: "right", signal: "right", showPath: true }, { id: "b", arm: "W", dist: 60, label: "B", color: "#E5E7EB", maneuver: "straight" }] },
  },
  {
    code: "SVT-006", cat: "svetoforlar", d: 1, ref: R.lights,
    text: "Qizil ishorada to'xtash chizig'i bo'lmasa, haydovchi qayerda to'xtashi kerak?",
    options: ["Kesishayotgan qatnov qismi oldida, piyodalarga xalaqit bermasdan", "Chorraha o'rtasida", "Svetofordan keyin"], correct: 0,
    expl: "To'xtash chizig'i bo'lmasa, haydovchi kesishayotgan qatnov qismi oldida, piyodalarga xalaqit bermasdan to'xtashi kerak.",
  },
  {
    code: "SVT-007", cat: "svetoforlar", d: 2, ref: R.lights,
    text: "Svetofor va tartibga soluvchining ishoralari bir-biriga zid bo'lsa, haydovchi nimaga amal qiladi?",
    options: ["Svetofor ishorasiga", "Tartibga soluvchining ishorasiga", "Yo'l belgilariga"], correct: 1,
    expl: "Tartibga soluvchining ishoralari svetofor ishoralari, yo'l belgilari va chiziqlari talablaridan ustun turadi.",
  },
  {
    code: "SVT-008", cat: "svetoforlar", d: 1, ref: R.lights,
    text: "Yashil ishorada chorrahaga kirdingiz, chiqishda esa qizil ishora yondi. Qanday harakat qilasiz?",
    options: ["Chorrahada to'xtab, yashilni kutaman", "Mo'ljallangan yo'nalishda chorrahadan chiqib ketaman", "Orqaga qaytaman"], correct: 1,
    expl: "Ruxsat beruvchi ishorada chorrahaga kirgan haydovchi chorrahadan chiqishdagi svetofor ishorasidan qat'i nazar mo'ljallangan yo'nalishda chiqib ketishi kerak.",
  },

  // ========================= TARTIBGA SOLUVCHI =========================
  {
    code: "TRS-001", cat: "tartibga-soluvchi", d: 2, ref: R.regulator,
    text: "Tartibga soluvchi qo'llarini yon tomonga uzatgan. Siz uning ko'krak tomonidan yaqinlashyapsiz. Nima qilasiz?",
    options: ["To'g'riga va o'ngga harakatlanaman", "To'xtayman — harakatlanish taqiqlanadi", "Faqat o'ngga buriliman"], correct: 1,
    expl: "Qo'llar yon tomonga uzatilgan yoki tushirilgan bo'lsa, chap va o'ng yon tomonlardan tramvayga to'g'riga, izsiz transportga to'g'riga va o'ngga harakatlanishga ruxsat etiladi. Ko'krak va orqa tomonidan barcha transport vositalarining harakatlanishi taqiqlanadi.",
    scene: { layout: "regulator", regulator: { pose: "arms-side", facing: "front", you: "front" } },
  },
  {
    code: "TRS-002", cat: "tartibga-soluvchi", d: 2, ref: R.regulator,
    text: "Tartibga soluvchi qo'llarini yon tomonga uzatgan. Siz uning chap yon tomonidan yaqinlashyapsiz. Qaysi yo'nalishlarda harakatlanishga ruxsat etiladi?",
    options: ["Faqat to'g'riga", "To'g'riga va o'ngga", "Barcha yo'nalishlarda", "Harakatlanish taqiqlanadi"], correct: 1,
    expl: "Qo'llar yon tomonga uzatilganda yon tomonlardan izsiz transport vositalari to'g'riga va o'ngga harakatlanishi mumkin.",
    scene: { layout: "regulator", regulator: { pose: "arms-side", facing: "front", you: "left" } },
  },
  {
    code: "TRS-003", cat: "tartibga-soluvchi", d: 3, ref: R.regulator,
    text: "Tartibga soluvchining o'ng qo'li oldinga uzatilgan. Siz uning chap yon tomonidan yaqinlashyapsiz. Qaysi yo'nalishlarda harakatlanish mumkin?",
    options: ["Barcha yo'nalishlarda", "Faqat o'ngga", "Faqat to'g'riga", "Harakatlanish taqiqlanadi"], correct: 0,
    expl: "O'ng qo'l oldinga uzatilganda chap yon tomonidan barcha yo'nalishlarda harakatlanishga ruxsat etiladi.",
    scene: { layout: "regulator", regulator: { pose: "right-forward", facing: "front", you: "left" } },
  },
  {
    code: "TRS-004", cat: "tartibga-soluvchi", d: 3, ref: R.regulator,
    text: "Tartibga soluvchining o'ng qo'li oldinga uzatilgan. Siz uning ko'krak tomonidan yaqinlashyapsiz. Qaysi yo'nalishda harakatlanish mumkin?",
    options: ["Faqat o'ngga", "To'g'riga va o'ngga", "Barcha yo'nalishlarda", "Harakatlanish taqiqlanadi"], correct: 0,
    expl: "O'ng qo'l oldinga uzatilganda ko'krak tomonidan izsiz transport vositalariga faqat o'ngga harakatlanishga ruxsat etiladi.",
    scene: { layout: "regulator", regulator: { pose: "right-forward", facing: "front", you: "front" } },
  },
  {
    code: "TRS-005", cat: "tartibga-soluvchi", d: 1, ref: R.regulator,
    text: "Tartibga soluvchi qo'lini yuqoriga ko'targan. Bu ishora nimani bildiradi?",
    options: ["Barcha transport vositalari va piyodalarning harakatlanishi taqiqlanadi", "Faqat piyodalarning harakatlanishi taqiqlanadi", "Faqat o'ngga burilishga ruxsat"], correct: 0,
    expl: "Qo'lning yuqoriga ko'tarilishi barcha yo'nalishlarda harakatlanishni taqiqlaydi (favqulodda tormozlanmasdan to'xtay olmaydigan haydovchilardan tashqari).",
    scene: { layout: "regulator", regulator: { pose: "arm-up", facing: "front", you: "front" } },
  },
  {
    code: "TRS-006", cat: "tartibga-soluvchi", d: 2, ref: R.regulator,
    text: "Tartibga soluvchi qo'llarini yon tomonga uzatgan. Siz uning orqa tomonidan yaqinlashyapsiz. Nima qilasiz?",
    options: ["To'xtayman", "To'g'riga harakatlanaman", "O'ngga buriliman"], correct: 0,
    expl: "Qo'llar yon tomonga uzatilganda ko'krak va orqa tomonidan harakatlanish taqiqlanadi.",
    scene: { layout: "regulator", regulator: { pose: "arms-side", facing: "front", you: "back" } },
  },

  // ========================= PIYODALAR =========================
  {
    code: "PYD-001", cat: "piyodalar", d: 1, ref: R.peds, animated: true,
    text: "Tartibga solinmagan piyodalar o'tish joyiga yaqinlashyapsiz, piyoda qatnov qismini kesib o'tmoqda. Nima qilasiz?",
    options: ["Tezlikni oshirib, piyodadan oldin o'tib ketaman", "Sekinlashaman va kerak bo'lsa to'xtab, piyodaga yo'l beraman", "Tovush signali beraman"], correct: 1,
    expl: "Tartibga solinmagan piyodalar o'tish joyiga yaqinlashayotgan haydovchi qatnov qismini kesib o'tayotgan yoki o'tish uchun chiqqan piyodalarga yo'l berishi shart.",
    scene: { layout: "straight", crosswalkX: 500, lanesH: 1, signs: [{ x: 470, y: 300, code: "5.19.1" }], pedestrians: [{ x: 500, y: 205, rot: 90 }], vehicles: [{ id: "a", x: 300, y: 243, rot: 0, label: "A", you: true, maneuver: "straight", showPath: true }] },
  },
  {
    code: "PYD-002", cat: "piyodalar", d: 2, ref: R.peds,
    text: "Qo'shni bo'lakda piyodalar o'tish joyi oldida avtomobil to'xtagan. Siz nima qilishingiz kerak?",
    options: ["Tezlikni kamaytirmasdan o'tib ketaman", "To'xtab, piyodalar yo'qligiga ishonch hosil qilgach harakatni davom ettiraman", "Uni quvib o'taman"], correct: 1,
    expl: "Tartibga solinmagan piyodalar o'tish joyi oldida sekinlashgan yoki to'xtagan transport vositasi bo'lsa, qo'shni bo'lakdagi haydovchilar ham to'xtashi va o'tish joyida piyodalar yo'qligiga ishonch hosil qilgandan keyingina harakatni davom ettirishi mumkin.",
  },
  {
    code: "PYD-003", cat: "piyodalar", d: 1, ref: R.peds,
    text: "O'ngga burilayotganingizda siz kirib borayotgan qatnov qismini piyodalar kesib o'tmoqda. Nima qilasiz?",
    options: ["Piyodalarga yo'l beraman", "Piyodalar menga yo'l berishi kerak", "Tovush signali berib burilaman"], correct: 0,
    expl: "Burilishda haydovchi o'zi burilayotgan qatnov qismini kesib o'tayotgan piyodalarga yo'l berishi shart.",
    scene: { layout: "cross", crosswalks: ["E"], pedestrians: [{ arm: "E", t: 0.35 }, { arm: "E", t: 0.75 }], vehicles: [{ id: "a", arm: "S", dist: 20, label: "A", you: true, maneuver: "right", signal: "right", showPath: true }] },
  },
  {
    code: "PYD-004", cat: "piyodalar", d: 2, ref: R.peds,
    text: "Avariya ishorasi yoqilgan va «Bolalarni tashish» belgisi o'rnatilgan avtobus to'xtab turibdi. Unga yaqinlashganda haydovchi nima qilishi kerak?",
    options: ["Tezlikni kamaytirishi, kerak bo'lsa to'xtab, bolalarga yo'l berishi", "Tovush signali berib o'tib ketishi", "Hech narsa — avtobus to'xtagan"], correct: 0,
    expl: "Avariya ishorasi yoqilgan va bolalarni tashish belgisi o'rnatilgan transport vositasiga yaqinlashayotgan haydovchi tezlikni kamaytirishi, zarur bo'lsa to'xtab, bolalarni o'tkazib yuborishi kerak.",
  },
  {
    code: "PYD-005", cat: "piyodalar", d: 1, ref: R.peds,
    text: "Ko'zi ojiz piyoda oq hassani ko'tarib, yo'lni kesib o'tmoqda. Haydovchi nima qilishi kerak?",
    options: ["Tovush signali berib ogohlantirishi", "Sekinlashishi, zarur bo'lsa to'xtab, unga o'tishga imkon berishi", "Uni aylanib o'tib ketishi"], correct: 1,
    expl: "Haydovchi oq hassa bilan ishora berayotgan ko'zi ojiz piyodalarga yo'l berishi shart.",
  },
  {
    code: "PYD-006", cat: "piyodalar", d: 2, ref: R.residential,
    text: "Turar joy dahasida (5.21 belgisi) kim imtiyozga ega?",
    options: ["Transport vositalari", "Piyodalar — ular yo'lning yo'lkasida ham, qatnov qismida ham harakatlanishi mumkin", "Faqat velosipedchilar"], correct: 1,
    expl: "Turar joy dahalarida piyodalarga yo'lkada ham, qatnov qismida ham harakatlanishga ruxsat etiladi va ular imtiyozga ega, lekin transport vositalarining harakatlanishiga asossiz to'sqinlik qilmasligi kerak.",
    sign: "5.21",
  },
  {
    code: "PYD-007", cat: "piyodalar", d: 2, ref: R.peds,
    text: "Bekatda to'xtab turgan tramvay oldidagi o'tish joyidan yo'lovchilar tushmoqda. Siz nima qilasiz?",
    options: ["Tramvayni o'ng tomondan aylanib o'tib ketaman", "Tramvayga chiqayotgan va undan tushayotgan piyodalarga yo'l beraman", "Tovush signali beraman"], correct: 1,
    expl: "Haydovchi to'xtash joyida turgan yo'nalishli transport vositasiga chiqayotgan yoki undan tushayotgan piyodalarga, agar chiqish-tushish qatnov qismi tomonidan amalga oshirilsa, yo'l berishi shart.",
  },
  {
    code: "PYD-008", cat: "piyodalar", d: 1, ref: R.overtaking,
    text: "Tartibga solinmagan piyodalar o'tish joyida transport vositasini quvib o'tish mumkinmi?",
    options: ["Mumkin, agar piyoda bo'lmasa", "Mumkin emas", "Faqat kunduzi mumkin"], correct: 1,
    expl: "Piyodalar o'tish joylarida quvib o'tish taqiqlanadi.",
    scene: { layout: "straight", lanesH: 1, centerLine: "dashed", crosswalkX: 500, signs: [{ x: 470, y: 300, code: "5.19.1" }], vehicles: [{ id: "a", x: 220, y: 243, rot: 0, label: "A", you: true, signal: "left" }, { id: "b", x: 330, y: 243, rot: 0, label: "B", kind: "truck", color: "#94A3B8" }] },
  },

  // ========================= QUVIB O'TISH =========================
  {
    code: "QVB-001", cat: "quvib-otish", d: 1, ref: R.overtaking,
    text: "Quvib o'tishni boshlashdan oldin haydovchi nimalarga ishonch hosil qilishi kerak?",
    options: ["Faqat oldindagi avtomobil sekin harakatlanayotganiga", "Bo'lak yetarli masofada bo'shligi, orqadagi transport quvib o'tishni boshlamaganligi va o'z bo'lagiga xavfsiz qaytish mumkinligiga", "Faqat tovush signali berilganiga"], correct: 1,
    expl: "Quvib o'tishdan oldin haydovchi chiqmoqchi bo'lgan bo'lak quvib o'tish uchun yetarli masofada bo'shligiga, orqada kelayotgan transport vositasi quvib o'tishni boshlamaganiga va manevrdan keyin xavf tug'dirmasdan o'z bo'lagiga qayta olishiga ishonch hosil qilishi kerak.",
  },
  {
    code: "QVB-002", cat: "quvib-otish", d: 1, ref: R.overtaking,
    text: "Oldingizdagi avtomobil chapga burilish ishorasini bergan. Uni quvib o'tish mumkinmi?",
    options: ["Mumkin", "Mumkin emas", "Faqat o'ng tomondan mumkin"], correct: 1,
    expl: "Oldinda harakatlanayotgan transport vositasi quvib o'tayotgan yoki aylanib o'tayotgan, yoxud chapga burilish ishorasini bergan bo'lsa, quvib o'tish taqiqlanadi. Bunday transport vositasini o'ng tomondan aylanib o'tish ruxsat etilgan holatlar alohida belgilanadi.",
    scene: { layout: "straight", lanesH: 1, vehicles: [{ id: "b", x: 420, y: 243, rot: 0, label: "B", color: "#E5E7EB", signal: "left" }, { id: "a", x: 300, y: 243, rot: 0, label: "A", you: true }] },
  },
  {
    code: "QVB-003", cat: "quvib-otish", d: 2, ref: R.overtaking,
    text: "Sizni boshqa avtomobil quvib o'tmoqda. Qanday harakat qilishingiz taqiqlanadi?",
    options: ["Tezlikni oshirish yoki boshqa harakatlar bilan quvib o'tishga to'sqinlik qilish", "O'z bo'lagida harakatni davom ettirish", "Tezlikni biroz kamaytirish"], correct: 0,
    expl: "Quvib o'tilayotgan transport vositasining haydovchisiga tezlikni oshirish yoki boshqa harakatlar bilan quvib o'tishga to'sqinlik qilish taqiqlanadi.",
  },
  {
    code: "QVB-004", cat: "quvib-otish", d: 1, ref: R.overtaking,
    text: "Qaysi joyda quvib o'tish taqiqlanadi?",
    options: ["Ko'rinish cheklangan ko'tarilishning oxirida va xavfli burilishlarda", "To'g'ri yo'lning ko'rinish yaxshi qismida", "Ikki bo'lakli yo'lda"], correct: 0,
    expl: "Ko'tarilishning oxirida, xavfli burilishlarda va ko'rinish cheklangan boshqa joylarda quvib o'tish taqiqlanadi.",
  },
  {
    code: "QVB-005", cat: "quvib-otish", d: 2, ref: R.overtaking,
    text: "Temir yo'l kesishmasi oldida quvib o'tish qachon taqiqlanadi?",
    options: ["Kesishmaning o'zida va undan oldingi 100 m masofada", "Faqat kesishmaning o'zida", "Taqiqlanmaydi"], correct: 0,
    expl: "Temir yo'l kesishmalarida va ularga 100 m dan yaqin masofada quvib o'tish taqiqlanadi.",
  },
  {
    code: "QVB-006", cat: "quvib-otish", d: 1, ref: R.markings,
    text: "Yo'l o'rtasidagi yaxlit 1.1 chizig'ini kesib quvib o'tish mumkinmi?",
    options: ["Mumkin, agar qarshidan transport bo'lmasa", "Mumkin emas — 1.1 chizig'ini kesib o'tish taqiqlanadi", "Faqat kechasi mumkin"], correct: 1,
    expl: "1.1 chizig'i qarama-qarshi yo'nalishdagi transport oqimlarini ajratadi va uni kesib o'tish taqiqlanadi.",
    scene: { layout: "straight", lanesH: 1, centerLine: "solid", vehicles: [{ id: "b", x: 430, y: 243, rot: 0, label: "B", kind: "truck", color: "#94A3B8" }, { id: "a", x: 300, y: 243, rot: 0, label: "A", you: true, signal: "left" }] },
  },
  {
    code: "QVB-007", cat: "quvib-otish", d: 2, ref: R.overtaking,
    text: "Qarama-qarshi harakatlanish qiyin bo'lgan yo'l qismida, to'siq sizning tomoningizda bo'lsa, kim yo'l berishi kerak?",
    options: ["Qarama-qarshi yo'nalishdagi haydovchi", "Siz — to'siq sizning harakat bo'lagingizda", "Kim kattaroq avtomobilda bo'lsa"], correct: 1,
    expl: "Qarama-qarshi harakatlanish qiyin bo'lgan joyda to'siq bor tomondagi haydovchi yo'l berishi kerak.",
  },
  {
    code: "QVB-008", cat: "quvib-otish", d: 2, ref: R.signsApp,
    text: "3.20 «Quvib o'tish taqiqlangan» belgisi qaysi transport vositalarini quvib o'tishni taqiqlamaydi?",
    options: ["Sekin harakatlanuvchi transport vositalari, ot-arava, velosiped, moped va kolyaskasiz mototsikllarni", "Yengil avtomobillarni", "Avtobuslarni"], correct: 0,
    expl: "3.20 belgisi sekin harakatlanuvchi transport vositalari, ot-aravalar, velosipedlar, mopedlar va kolyaskasiz ikki g'ildirakli mototsikllardan tashqari barcha transport vositalarini quvib o'tishni taqiqlaydi.",
    sign: "3.20",
  },

  // ========================= TEZLIK =========================
  {
    code: "TZL-001", cat: "tezlik", d: 1, ref: R.speed,
    text: "Haydovchi tezlikni tanlashda nimalarni hisobga olishi kerak?",
    options: ["Faqat belgilangan cheklovni", "Harakat jadalligi, transport vositasi va yuk xususiyatlari, yo'l va ob-havo sharoitlari, ko'rinishni", "Faqat yo'lovchilarning istagini"], correct: 1,
    expl: "Haydovchi transport vositasini belgilangan cheklovdan oshmagan tezlikda, harakat jadalligi, transport vositasi va yukning xususiyatlari, yo'l va meteorologik sharoitlarni, xususan harakatlanish yo'nalishidagi ko'rinishni hisobga olgan holda boshqarishi kerak.",
  },
  {
    code: "TZL-002", cat: "tezlik", d: 1, ref: R.speed,
    text: "Harakatlanish uchun xavf paydo bo'lsa, haydovchi nima qilishi kerak?",
    options: ["Tezlikni transport vositasi to'xtaguncha kamaytirish choralarini ko'rishi", "Faqat tovush signali berishi", "Darhol yo'l chetiga burilishi"], correct: 0,
    expl: "Haydovchi aniqlay oladigan xavf paydo bo'lganda u tezlikni transport vositasi to'xtaguncha kamaytirish choralarini ko'rishi kerak.",
  },
  {
    code: "TZL-003", cat: "tezlik", d: 2, ref: R.speed,
    text: "Haydovchiga qaysi harakat taqiqlanadi?",
    options: ["Sababsiz juda past tezlikda harakatlanib, boshqa transport vositalariga xalaqit berish", "Bo'sh yo'lda belgilangan tezlik chegarasida harakatlanish", "Yomg'irda tezlikni kamaytirish"], correct: 0,
    expl: "Zarurat bo'lmasa, juda past tezlikda harakatlanib, boshqa transport vositalarining harakatlanishiga to'sqinlik qilish taqiqlanadi.",
  },
  {
    code: "TZL-004", cat: "tezlik", d: 2, ref: R.speed,
    text: "Agar tezlik ikki baravar oshirilsa, tormozlanish yo'li taxminan qanday o'zgaradi?",
    options: ["Ikki baravar oshadi", "To'rt baravar oshadi", "O'zgarmaydi"], correct: 1,
    expl: "Tormozlanish yo'li tezlikning kvadratiga proporsional: tezlik 2 marta oshsa, tormozlanish yo'li taxminan 4 marta uzayadi.",
  },
  {
    code: "TZL-005", cat: "tezlik", d: 1, ref: R.residential,
    text: "Turar joy dahasida (5.21 belgisi) haydovchiga nima taqiqlanadi?",
    options: ["Tranzit harakatlanish, dvigatelni o'chirmasdan to'xtab turish va o'quv haydash", "Piyodalarga yo'l berish", "Sekin harakatlanish"], correct: 0,
    expl: "Turar joy dahalarida tranzit harakatlanish, o'quv haydash, dvigatel ishlab turgan holda to'xtab turish taqiqlanadi.",
    sign: "5.21",
  },
  {
    code: "TZL-006", cat: "tezlik", d: 2, ref: R.speed,
    text: "Oldindagi transport vositasigacha masofa qanday tanlanishi kerak?",
    options: ["Oldindagi transport vositasi to'satdan tormozlansa, to'qnashuvning oldini olish imkonini beradigan masofa", "Kamida 1 metr", "Faqat yo'l chiziqlariga qarab"], correct: 0,
    expl: "Haydovchi oldindagi transport vositasi to'satdan tormozlanganda to'qnashuvning oldini olishga imkon beradigan masofani saqlashi kerak. Amaliyotda kamida 2 soniyalik interval tavsiya etiladi.",
  },
  {
    code: "TZL-007", cat: "tezlik", d: 2, ref: R.signsApp,
    text: "6.2 «Tavsiya etilgan tezlik» belgisi qanday talabni bildiradi?",
    options: ["Majburiy tezlik", "Yo'lning shu qismida tavsiya etiladigan tezlik — majburiy cheklov emas", "Eng kam tezlik"], correct: 1,
    expl: "6.2 belgisi axborot-ishora belgisi bo'lib, yo'lning shu qismida harakatlanish tavsiya etiladigan tezlikni ko'rsatadi.",
    sign: "6.2", signValue: 50,
  },

  // ========================= TO'XTASH =========================
  {
    code: "TXT-001", cat: "toxtash", d: 1, ref: R.stopping,
    text: "Piyodalar o'tish joyi oldida qancha masofada to'xtash taqiqlanadi?",
    options: ["Piyodalar o'tish joyida va undan oldin 5 m dan yaqin masofada", "Faqat o'tish joyining o'zida", "15 m dan yaqin masofada"], correct: 0,
    expl: "Piyodalar o'tish joylarida va ularning oldida 5 m dan yaqin masofada to'xtash taqiqlanadi.",
  },
  {
    code: "TXT-002", cat: "toxtash", d: 1, ref: R.stopping,
    text: "Chorrahalarda to'xtash qayerda taqiqlanadi?",
    options: ["Chorrahalarda va kesishayotgan qatnov qismi chetidan 5 m dan yaqin masofada", "Faqat chorraha o'rtasida", "Taqiqlanmaydi"], correct: 0,
    expl: "Chorrahalarda va kesishayotgan qatnov qismining chetidan 5 m dan yaqin masofada to'xtash taqiqlanadi (yon tomondan tutashgan uch tomonlama chorrahaning qarama-qarshi tomonidagi yaxlit chiziq bo'lgan holatlar bundan mustasno).",
  },
  {
    code: "TXT-003", cat: "toxtash", d: 2, ref: R.stopping,
    text: "Yo'nalishli transport vositalarining to'xtash joyi belgisidan qancha masofada to'xtash taqiqlanadi?",
    options: ["15 m dan yaqin masofada", "5 m dan yaqin masofada", "50 m dan yaqin masofada"], correct: 0,
    expl: "Yo'nalishli transport vositalarining to'xtash joyini belgilovchi chiziqdan, u bo'lmasa — belgidan 15 m dan yaqin masofada to'xtash taqiqlanadi (yo'lovchi tushirish-chiqarish uchun to'xtash bundan mustasno, agar bu yo'nalishli transportga xalaqit bermasa).",
    sign: "5.16",
  },
  {
    code: "TXT-004", cat: "toxtash", d: 1, ref: R.signsApp,
    text: "3.27 «To'xtash taqiqlangan» belgisi o'rnatilgan joyda yo'lovchini tushirish uchun to'xtash mumkinmi?",
    options: ["Mumkin, 5 daqiqagacha", "Mumkin emas", "Faqat taksiga mumkin"], correct: 1,
    expl: "3.27 belgisi transport vositalarining to'xtashi va to'xtab turishini taqiqlaydi (belgining amal qilish doirasidagi ayrim yo'nalishli transport istisnolaridan tashqari).",
    sign: "3.27",
  },
  {
    code: "TXT-005", cat: "toxtash", d: 2, ref: R.signsApp,
    text: "3.28 «To'xtab turish taqiqlangan» belgisi ostida yo'lovchini tushirish uchun qisqa muddat to'xtash mumkinmi?",
    options: ["Mumkin — belgi faqat to'xtab turishni taqiqlaydi", "Mumkin emas", "Faqat kechasi mumkin"], correct: 0,
    expl: "3.28 belgisi faqat to'xtab turishni taqiqlaydi. Yo'lovchilarni chiqarish-tushirish yoki yuk ortish-tushirish uchun to'xtashga ruxsat etiladi.",
    sign: "3.28",
  },
  {
    code: "TXT-006", cat: "toxtash", d: 2, ref: R.stopping,
    text: "Qachon transport vositasini to'xtash taqiqlanadi?",
    options: ["Yaxlit chiziq bilan to'xtagan transport vositasi orasidagi masofa 3 m dan kam bo'lsa", "Yo'l chetida, boshqa transportga xalaqit bermasa", "Maxsus ajratilgan to'xtab turish joyida"], correct: 0,
    expl: "Yaxlit chiziq (qatnov qismi chetini ko'rsatuvchidan tashqari) bilan to'xtagan transport vositasi orasidagi masofa 3 m dan kam bo'lgan joylarda to'xtash taqiqlanadi.",
  },
  {
    code: "TXT-007", cat: "toxtash", d: 1, ref: R.stopping,
    text: "Transport vositasidan ketishdan oldin haydovchi nima qilishi kerak?",
    options: ["Transport vositasining o'z-o'zidan harakatlanishi va ruxsatsiz foydalanilishining oldini oluvchi choralarni ko'rishi", "Faqat eshiklarni yopishi", "Avariya ishorasini yoqishi"], correct: 0,
    expl: "Haydovchi o'z joyini tark etishdan oldin transport vositasining o'z-o'zidan harakatlanishi va uning haydovchisiz foydalanilishining oldini oluvchi choralarni ko'rishi shart.",
  },
  {
    code: "TXT-008", cat: "toxtash", d: 2, ref: R.stopping,
    text: "Ko'priklar, estakadalar va tunnellarda to'xtash mumkinmi?",
    options: ["Mumkin", "Mumkin emas (majburiy to'xtash holatlaridan tashqari)", "Faqat kunduzi mumkin"], correct: 1,
    expl: "Ko'priklarda, estakadalarda, yo'l o'tkazgichlarda va ularning ostida, shuningdek tunnellarda to'xtash taqiqlanadi.",
  },

  // ========================= TEMIR YO'L =========================
  {
    code: "TMR-001", cat: "temir-yol", d: 1, ref: R.rail, animated: true,
    text: "Temir yo'l kesishmasida shlagbaum ko'tarilgan, lekin svetoforning qizil ishoralari navbatma-navbat yalt-yalt etmoqda. Kesishmadan o'tish mumkinmi?",
    options: ["Mumkin, shlagbaum ko'tarilgan", "Mumkin emas — to'xtash kerak", "Faqat tez o'tish kerak"], correct: 1,
    expl: "Shlagbaumning holatidan qat'i nazar, svetoforning taqiqlovchi (yalt-yalt etuvchi qizil) ishorasida kesishmaga chiqish taqiqlanadi.",
    scene: { layout: "railway", railway: { barrier: "up", lights: "flash" }, signs: [{ x: 300, y: 330, code: "1.3.1" }], vehicles: [{ id: "a", arm: "S", x: 418, y: 330, rot: 270, label: "A", you: true }] },
  },
  {
    code: "TMR-002", cat: "temir-yol", d: 2, ref: R.rail,
    text: "Shlagbaum va to'xtash chizig'i bo'lmagan temir yo'l kesishmasida taqiqlovchi ishorada qayerda to'xtash kerak?",
    options: ["Eng yaqin relsdan kamida 10 m masofada", "Eng yaqin relsdan 2 m masofada", "Relslar ustida"], correct: 0,
    expl: "To'xtash chizig'i yoki 2.5 belgisi bo'lmasa — shlagbaumdan kamida 5 m, shlagbaum bo'lmasa — eng yaqin relsdan kamida 10 m masofada to'xtash kerak.",
  },
  {
    code: "TMR-003", cat: "temir-yol", d: 2, ref: R.rail,
    text: "Transport vositasi temir yo'l kesishmasida majburan to'xtab qoldi. Haydovchi birinchi navbatda nima qilishi kerak?",
    options: ["Darhol odamlarni tushirib, kesishmani bo'shatish choralarini ko'rishi", "Yordam kelishini avtomobilda kutishi", "Dvigatelni qayta-qayta yurgizishga urinib, yo'lovchilarni tushirmasligi"], correct: 0,
    expl: "Kesishmada majburan to'xtaganda haydovchi zudlik bilan odamlarni tushirishi va kesishmani bo'shatish choralarini ko'rishi, buning imkoni bo'lmasa — poyezd mashinistini to'xtash ishorasi bilan ogohlantirish choralarini ko'rishi kerak.",
  },
  {
    code: "TMR-004", cat: "temir-yol", d: 1, ref: R.rail,
    text: "Temir yo'l kesishmasidan o'tishda qaysi harakat taqiqlanadi?",
    options: ["Kesishmada to'xtash, orqaga yurish va qayrilib olish", "Kesishmaga yaqinlashishda tezlikni kamaytirish", "Kesishmadan oldin poyezd yo'qligiga ishonch hosil qilish"], correct: 0,
    expl: "Kesishmada to'xtash, orqaga harakatlanish, qayrilib olish, shuningdek quvib o'tish va aylanib o'tish taqiqlanadi.",
  },
  {
    code: "TMR-005", cat: "temir-yol", d: 1, ref: R.rail,
    text: "Kesishma oldidagi shlagbaum tushirilmoqda. Siz nima qilasiz?",
    options: ["Tezroq o'tib olaman", "To'xtayman — shlagbaum tushirilayotganda kesishmaga chiqish taqiqlanadi", "Shlagbaumni aylanib o'taman"], correct: 1,
    expl: "Shlagbaum yopiq yoki tushirila boshlagan bo'lsa, kesishmaga chiqish taqiqlanadi.",
    scene: { layout: "railway", railway: { barrier: "down", lights: "flash", train: true }, vehicles: [{ id: "a", x: 418, y: 330, rot: 270, label: "A", you: true }] },
  },
  {
    code: "TMR-006", cat: "temir-yol", d: 2, ref: R.signsApp,
    text: "1.2 «Shlagbaumsiz temir yo'l kesishmasi» belgisi aholi punktidan tashqarida kesishmadan qancha masofada o'rnatiladi?",
    options: ["150–300 m", "50–100 m", "10–20 m"], correct: 0,
    expl: "Ogohlantiruvchi belgilar aholi punktlaridan tashqarida xavfli joydan 150–300 m, aholi punktlarida 50–100 m masofada o'rnatiladi (boshqa masofa 8.1.1 tablichkasida ko'rsatiladi).",
    sign: "1.2",
  },

  // ========================= AVTOMAGISTRAL =========================
  {
    code: "AVM-001", cat: "avtomagistral", d: 1, ref: R.motorway,
    text: "Avtomagistralda qaysi harakat taqiqlanadi?",
    options: ["Qayrilib olish va ajratuvchi bo'lakdagi texnologik uzilishlarga kirish", "Eng chetki o'ng bo'lakda harakatlanish", "Belgilangan tezlikda harakatlanish"], correct: 0,
    expl: "Avtomagistrallarda qayrilib olish va ajratuvchi bo'lakning texnologik uzilishlariga kirish, orqaga harakatlanish, o'quv haydash va piyodalarning harakatlanishi taqiqlanadi.",
    sign: "5.1",
  },
  {
    code: "AVM-002", cat: "avtomagistral", d: 2, ref: R.motorway,
    text: "Avtomagistralda to'xtashga qayerda ruxsat etiladi?",
    options: ["Faqat maxsus to'xtab turish joylarida (6.4 yoki 7.11 belgilari bilan belgilangan)", "Qatnov qismining chetida istalgan joyda", "Ajratuvchi bo'lakda"], correct: 0,
    expl: "Avtomagistrallarda 6.4 yoki 7.11 belgilari bilan belgilangan maxsus to'xtab turish joylaridan tashqarida to'xtash taqiqlanadi.",
  },
  {
    code: "AVM-003", cat: "avtomagistral", d: 2, ref: R.motorway,
    text: "Konstruktiv tezligi 40 km/soatdan kam bo'lgan transport vositalariga avtomagistralda harakatlanish mumkinmi?",
    options: ["Mumkin", "Mumkin emas", "Faqat o'ng bo'lakda mumkin"], correct: 1,
    expl: "Avtomagistrallarda texnik tavsifiga ko'ra yoki holatiga ko'ra tezligi 40 km/soatdan kam bo'lgan transport vositalarining harakatlanishi taqiqlanadi.",
  },
  {
    code: "AVM-004", cat: "avtomagistral", d: 1, ref: R.motorway,
    text: "Avtomagistralda majburan to'xtaganda haydovchi nima qilishi kerak?",
    options: ["Avariya ishorasini yoqib, avariya to'xtash belgisini o'rnatishi va transport vositasini qatnov qismidan olib chiqish choralarini ko'rishi", "Faqat kapotni ochishi", "Yo'lning o'rtasida yordam kutishi"], correct: 0,
    expl: "Majburiy to'xtashda haydovchi avariya ishorasini yoqishi, avariya to'xtash belgisini o'rnatishi va transport vositasini belgilangan bo'lakdan (qatnov qismining chetiga) olib chiqish choralarini ko'rishi kerak.",
  },

  // ========================= YO'L CHIZIQLARI =========================
  {
    code: "CHZ-001", cat: "yol-chiziqlari", d: 1, ref: R.markings,
    text: "Uzuq-uzuq 1.5 chizig'i nimani bildiradi va uni kesib o'tish mumkinmi?",
    options: ["Qarama-qarshi oqimlarni ajratadi; kesib o'tish mumkin", "Qatnov qismi chetini bildiradi; kesib o'tish mumkin emas", "To'xtash joyini bildiradi"], correct: 0,
    expl: "1.5 chizig'i ikki yoki uch bo'lakli yo'llarda qarama-qarshi yo'nalishdagi transport oqimlarini ajratadi va uni istalgan tomondan kesib o'tishga ruxsat etiladi.",
    scene: { layout: "straight", lanesH: 1, centerLine: "dashed", vehicles: [{ id: "a", x: 320, y: 243, rot: 0, label: "A", you: true }] },
  },
  {
    code: "CHZ-002", cat: "yol-chiziqlari", d: 2, ref: R.markings,
    text: "Qo'sh yaxlit 1.3 chizig'ini kesib chapga burilish mumkinmi?",
    options: ["Mumkin", "Mumkin emas", "Faqat qarshidan transport bo'lmasa mumkin"], correct: 1,
    expl: "1.3 chizig'i to'rt va undan ortiq bo'lakli yo'llarda qarama-qarshi oqimlarni ajratadi; uni kesib o'tish taqiqlanadi.",
    scene: { layout: "straight", lanesH: 2, centerLine: "double", vehicles: [{ id: "a", x: 320, y: 243, rot: 0, label: "A", you: true, signal: "left" }] },
  },
  {
    code: "CHZ-003", cat: "yol-chiziqlari", d: 2, ref: R.markings,
    text: "1.11 chizig'i (yaxlit va uzuq-uzuq chiziq yonma-yon) bo'lsa, qaysi tomondan kesib o'tish mumkin?",
    options: ["Faqat uzuq-uzuq chiziq tomonidan", "Faqat yaxlit chiziq tomonidan", "Ikkala tomondan"], correct: 0,
    expl: "1.11 chizig'ini uzuq-uzuq chiziq tomonidan kesib o'tishga ruxsat etiladi, yaxlit chiziq tomonidan esa faqat quvib o'tish yoki aylanib o'tishni tugatishda ruxsat etiladi.",
  },
  {
    code: "CHZ-004", cat: "yol-chiziqlari", d: 1, ref: R.markings,
    text: "1.12 to'xtash chizig'i nimani ko'rsatadi?",
    options: ["Taqiqlovchi ishorada haydovchi to'xtashi kerak bo'lgan joyni", "Piyodalar o'tish joyini", "To'xtab turish joyi chegarasini"], correct: 0,
    expl: "1.12 to'xtash chizig'i taqiqlovchi svetofor yoki tartibga soluvchi ishorasida, shuningdek 2.5 belgisi bo'lganda haydovchi to'xtashi kerak bo'lgan joyni ko'rsatadi.",
  },
  {
    code: "CHZ-005", cat: "yol-chiziqlari", d: 2, ref: R.markings,
    text: "Yo'l chiziqlari va yo'l belgilari talablari bir-biriga zid bo'lsa, nimaga amal qilinadi?",
    options: ["Yo'l chiziqlariga", "Yo'l belgilariga", "O'z xohishiga ko'ra"], correct: 1,
    expl: "Vaqtinchalik va doimiy belgilar hamda yo'l chiziqlari o'rtasida ziddiyat bo'lsa, yo'l belgilariga amal qilinadi.",
  },
  {
    code: "CHZ-006", cat: "yol-chiziqlari", d: 1, ref: R.markings,
    text: "1.14.1 chizig'i («zebra») nimani bildiradi?",
    options: ["Piyodalar o'tish joyini", "Velosiped yo'lkasini", "To'xtab turish joyini"], correct: 0,
    expl: "1.14.1 va 1.14.2 chiziqlari piyodalar o'tish joyini bildiradi.",
    scene: { layout: "cross", crosswalks: ["S", "N", "E", "W"], vehicles: [{ id: "a", arm: "S", dist: 70, label: "A", you: true }] },
  },

  // ========================= TEXNIK HOLAT =========================
  {
    code: "TXN-001", cat: "texnik-holat", d: 1, ref: R.tech,
    text: "Qaysi nosozlikda transport vositasini boshqarish taqiqlanadi?",
    options: ["Ishchi tormoz tizimi yoki rul boshqaruvi nosoz bo'lsa", "Radio ishlamasa", "Salon chirog'i yonmasa"], correct: 0,
    expl: "Ishchi tormoz tizimi, rul boshqaruvi, shatak qurilmasi nosoz bo'lsa, shuningdek yomg'ir va qorda haydovchi tomonidagi oyna tozalagich ishlamasa harakatlanish taqiqlanadi.",
  },
  {
    code: "TXN-002", cat: "texnik-holat", d: 2, ref: R.tech,
    text: "Yengil avtomobil shinasi protektori naqshining qoldiq balandligi qanchadan kam bo'lsa, foydalanish taqiqlanadi?",
    options: ["1,6 mm", "0,8 mm", "3 mm"], correct: 0,
    expl: "Yengil avtomobillar shinalari protektorining qoldiq balandligi 1,6 mm dan kam bo'lsa, ulardan foydalanish taqiqlanadi.",
  },
  {
    code: "TXN-003", cat: "texnik-holat", d: 2, ref: R.tech,
    text: "Yo'lda harakatlanayotganda ishchi tormoz tizimi ishdan chiqdi. Haydovchi nima qilishi kerak?",
    options: ["Harakatni davom ettirishi mumkin", "To'xtash va harakatni davom ettirmaslik kerak", "Avariya ishorasini yoqib davom etish mumkin"], correct: 1,
    expl: "Ishchi tormoz tizimi nosoz bo'lsa, harakatni davom ettirish taqiqlanadi; transport vositasi shatakka olib yoki evakuator yordamida olib ketiladi.",
  },
  {
    code: "TXN-004", cat: "texnik-holat", d: 1, ref: R.tech,
    text: "Qorong'i vaqtda faralar ishlamay qoldi. Harakatni davom ettirish mumkinmi?",
    options: ["Mumkin, sekin harakatlansa", "Mumkin emas — to'xtash joyiga qadar ham harakatlanish taqiqlanadi", "Avariya ishorasi bilan mumkin"], correct: 1,
    expl: "Sutkaning qorong'i vaqtida yoki yetarli ko'rinmaydigan sharoitda faralar yoki orqa gabarit chiroqlar yonmasa, harakatlanish taqiqlanadi.",
  },
  {
    code: "TXN-005", cat: "texnik-holat", d: 1, ref: R.duties,
    text: "Yengil avtomobilda bo'lishi shart bo'lgan jihozlar qaysi?",
    options: ["Dori qutichasi (aptechka), o't o'chirgich va avariya to'xtash belgisi", "Faqat zaxira g'ildirak", "Faqat o't o'chirgich"], correct: 0,
    expl: "Haydovchi transport vositasini dori qutichasi, o't o'chirgich va avariya to'xtash belgisi bilan jihozlangan holda boshqarishi kerak.",
  },
  {
    code: "TXN-006", cat: "texnik-holat", d: 2, ref: R.tech,
    text: "Yomg'ir yog'ayotganda haydovchi tomonidagi oyna tozalagich ishlamay qoldi. Nima qilish kerak?",
    options: ["Harakatni davom ettirish taqiqlanadi", "Sekin harakatlanish mumkin", "Faqat kunduzi harakatlanish mumkin"], correct: 0,
    expl: "Yomg'ir yoki qor yoqqanda haydovchi tomonidagi oyna tozalagich ishlamasa, harakatlanish taqiqlanadi.",
  },

  // ========================= BIRINCHI YORDAM =========================
  {
    code: "BYR-001", cat: "birinchi-yordam", d: 1, ref: R.firstAid,
    text: "Yo'l-transport hodisasi joyida birinchi navbatda nima qilinadi?",
    options: ["O'z xavfsizligini ta'minlash, avariya ishorasini yoqish va belgini o'rnatish, so'ng jabrlanuvchilarga yordam ko'rsatish va tez yordamni chaqirish", "Darhol jabrlanuvchini avtomobildan sudrab chiqarish", "Hodisa joyidan uzoqlashish"], correct: 0,
    expl: "Avval hodisa joyini xavfsiz qilish (avariya ishorasi, avariya to'xtash belgisi), so'ng jabrlanuvchilar holatini baholash, tez tibbiy yordamni (103) chaqirish va birinchi yordam ko'rsatish kerak.",
  },
  {
    code: "BYR-002", cat: "birinchi-yordam", d: 1, ref: R.firstAid,
    text: "O'zbekistonda tez tibbiy yordam xizmatining telefon raqami qaysi?",
    options: ["103", "101", "102"], correct: 0,
    expl: "Tez tibbiy yordam — 103, yong'in xavfsizligi xizmati — 101, ichki ishlar organlari — 102.",
  },
  {
    code: "BYR-003", cat: "birinchi-yordam", d: 2, ref: R.firstAid,
    text: "Arterial qon ketishini (qon och qizil, otilib chiqmoqda) qanday to'xtatish kerak?",
    options: ["Jarohatdan yuqoriroqdan arteriyani bosish va jgut (burama bog'ich) qo'yish, qo'yilgan vaqtni yozib qo'yish", "Faqat jarohatni suv bilan yuvish", "Jarohatdan pastroqqa jgut qo'yish"], correct: 0,
    expl: "Arterial qon ketishida jarohatdan yuqoriroqda arteriya barmoq bilan bosiladi va jgut qo'yiladi; jgut qo'yilgan vaqt yozib qo'yiladi va jabrlanuvchi zudlik bilan shifokorga yetkaziladi.",
  },
  {
    code: "BYR-004", cat: "birinchi-yordam", d: 2, ref: R.firstAid,
    text: "Kattalarda yurak-o'pka reanimatsiyasida ko'krak qafasiga bosish chastotasi qanday bo'lishi kerak?",
    options: ["Daqiqasiga 100–120 marta", "Daqiqasiga 30–40 marta", "Daqiqasiga 200 marta"], correct: 0,
    expl: "Zamonaviy tavsiyalarga ko'ra kattalarda ko'krak qafasiga daqiqasiga 100–120 marta, 5–6 sm chuqurlikda bosiladi; 30 bosishdan keyin 2 marta sun'iy nafas beriladi.",
  },
  {
    code: "BYR-005", cat: "birinchi-yordam", d: 2, ref: R.firstAid,
    text: "Hushsiz, lekin nafas olayotgan jabrlanuvchini qanday holatda yotqizish kerak?",
    options: ["Barqaror yon holatda (tiklanish holati)", "Chalqancha, boshini ko'tarib", "O'tirgan holatda"], correct: 0,
    expl: "Hushsiz, ammo mustaqil nafas olayotgan jabrlanuvchi nafas yo'llari ochiq qolishi va qusuq nafas yo'liga tushmasligi uchun barqaror yon holatga yotqiziladi.",
  },
  {
    code: "BYR-006", cat: "birinchi-yordam", d: 1, ref: R.firstAid,
    text: "Termik kuyishda birinchi yordam qanday ko'rsatiladi?",
    options: ["Kuygan joyni 10–20 daqiqa davomida salqin oqar suv bilan sovitish va steril bog'lam qo'yish", "Yog' yoki krem surtish", "Pufakchalarni yorib qo'yish"], correct: 0,
    expl: "Kuygan joy salqin (muzdek emas) oqar suv bilan 10–20 daqiqa sovitiladi, so'ng toza, steril bog'lam qo'yiladi. Yog' surtish va pufakchalarni yorish mumkin emas.",
  },
  {
    code: "BYR-007", cat: "birinchi-yordam", d: 2, ref: R.firstAid,
    text: "Oyoq suyagi singanida birinchi yordam qanday ko'rsatiladi?",
    options: ["Singan oyoqni ikki qo'shni bo'g'im bilan birga qimirlamaydigan qilib mahkamlash (shina qo'yish)", "Suyakni o'z joyiga qaytarishga urinish", "Jabrlanuvchini yurishga majburlash"], correct: 0,
    expl: "Sinishda shikastlangan a'zo singan joydan yuqori va pastdagi bo'g'imlarni qamrab olgan holda shina yoki qo'l ostidagi vositalar bilan harakatsizlantiriladi.",
  },

  // ========================= XAVFSIZ HAYDASH =========================
  {
    code: "XHD-001", cat: "xavfsiz-haydash", d: 1, ref: R.duties,
    text: "Xavfsizlik kamarini kim taqishi shart?",
    options: ["Faqat haydovchi", "Haydovchi va barcha yo'lovchilar (kamar bilan jihozlangan bo'lsa)", "Faqat oldingi o'rindiqdagilar"], correct: 1,
    expl: "Xavfsizlik kamarlari bilan jihozlangan transport vositasida harakatlanishda haydovchi kamar taqishi va yo'lovchilarni kamar taqmasdan tashimasligi shart.",
  },
  {
    code: "XHD-002", cat: "xavfsiz-haydash", d: 1, ref: R.duties,
    text: "Harakatlanish vaqtida qo'lda ushlab turiladigan telefondan foydalanish mumkinmi?",
    options: ["Mumkin", "Mumkin emas — faqat qo'l ishtirokisiz so'zlashish imkonini beruvchi qurilma bilan", "Faqat svetoforda mumkin"], correct: 1,
    expl: "Haydovchiga harakatlanish vaqtida qo'l ishtirokisiz so'zlashish imkonini beruvchi texnik qurilma bilan jihozlanmagan telefondan foydalanish taqiqlanadi.",
  },
  {
    code: "XHD-003", cat: "xavfsiz-haydash", d: 2, ref: R.safe,
    text: "Avtomobil sirpanchiq yo'lda orqa o'q bilan o'ngga sirpanib ketdi (skid). To'g'ri harakat qaysi?",
    options: ["Rulni sirpanish tomoniga (o'ngga) burab, gazni silliq kamaytirish", "Keskin tormozlanish", "Rulni sirpanishga qarama-qarshi tomonga keskin burash"], correct: 0,
    expl: "Orqa o'q sirpanganda rul sirpanish tomoniga burilib, avtomobil yo'nalishi to'g'rilanadi; keskin tormozlanish va keskin harakatlar vaziyatni og'irlashtiradi.",
  },
  {
    code: "XHD-004", cat: "xavfsiz-haydash", d: 1, ref: R.duties,
    text: "Mastlik holatida (alkogol, giyohvandlik va boshqa) transport vositasini boshqarish mumkinmi?",
    options: ["Mumkin emas", "Oz miqdorda mumkin", "Faqat qisqa masofaga mumkin"], correct: 0,
    expl: "Haydovchiga mastlik holatida, reaksiya va diqqatni susaytiruvchi dori-darmonlar ta'sirida, kasal yoki charchagan holda transport vositasini boshqarish taqiqlanadi.",
  },
  {
    code: "XHD-005", cat: "xavfsiz-haydash", d: 2, ref: R.lightsUse,
    text: "Qarama-qarshi kelayotgan transport vositasiga qancha masofa qolganda uzoqni yorituvchi faradan yaqinni yorituvchiga o'tish kerak?",
    options: ["Kamida 150 m qolganda", "10 m qolganda", "Umuman o'tish shart emas"], correct: 0,
    expl: "Uzoqni yorituvchi faralar qarama-qarshi kelayotgan transport vositasigacha kamida 150 m masofada, shuningdek u ko'zni qamashtirsa — undan ham uzoqroqda yaqinni yorituvchiga almashtiriladi.",
    scene: { layout: "straight", lanesH: 1, night: true, vehicles: [{ id: "a", x: 220, y: 243, rot: 0, label: "A", you: true }, { id: "b", x: 600, y: 207, rot: 180, label: "B", color: "#E5E7EB" }] },
  },
  {
    code: "XHD-006", cat: "xavfsiz-haydash", d: 2, ref: R.safe,
    text: "Ho'l yo'lda tormozlanish yo'li quruq asfaltga nisbatan qanday o'zgaradi?",
    options: ["Uzayadi", "Qisqaradi", "O'zgarmaydi"], correct: 0,
    expl: "Ho'l qoplamada g'ildiraklarning yo'l bilan ilashishi kamayadi, shuning uchun tormozlanish yo'li sezilarli uzayadi. Tezlik va masofani shunga mos tanlash kerak.",
    scene: { layout: "straight", lanesH: 1, wet: true, vehicles: [{ id: "a", x: 300, y: 243, rot: 0, label: "A", you: true, braking: true }, { id: "b", x: 470, y: 243, rot: 0, color: "#E5E7EB", braking: true }] },
  },
  {
    code: "XHD-007", cat: "xavfsiz-haydash", d: 1, ref: R.safe,
    text: "Uzoq safarda charchoq sezilsa, haydovchi nima qilishi kerak?",
    options: ["Xavfsiz joyda to'xtab dam olishi", "Musiqani balandroq qo'yishi", "Tezlikni oshirib, tezroq yetib olishi"], correct: 0,
    expl: "Charchoq reaksiyani susaytiradi. Xavfsiz joyda to'xtab, dam olish kerak; uzoq safarda har 2 soatda tanaffus qilish tavsiya etiladi.",
  },
  {
    code: "XHD-008", cat: "xavfsiz-haydash", d: 2, ref: R.people,
    text: "Bolalarni yengil avtomobilda tashishda qanday talablar qo'yiladi?",
    options: ["Bolaning yoshi va bo'yiga mos bolalar ushlab turuvchi qurilmasidan foydalanish", "Bolani oldingi o'rindiqda kattalar quchog'ida o'tkazish", "Hech qanday talab yo'q"], correct: 0,
    expl: "Bolalarni tashishda ularning vazni va bo'yiga mos bolalar ushlab turuvchi qurilmalardan foydalanish talab etiladi; aniq yosh chegaralari YHQning odamlarni tashish bo'limida belgilangan.",
  },

  // ========================= HUQUQ VA MAJBURIYATLAR =========================
  {
    code: "HQM-001", cat: "huquq-majburiyat", d: 1, ref: R.duties,
    text: "Haydovchi o'zi bilan qaysi hujjatlarni olib yurishi shart?",
    options: ["Haydovchilik guvohnomasi, transport vositasini ro'yxatdan o'tkazish hujjati va majburiy sug'urta polisi", "Faqat pasport", "Faqat haydovchilik guvohnomasi"], correct: 0,
    expl: "Haydovchi tegishli toifadagi haydovchilik guvohnomasi, transport vositasining qayd etish hujjati va qonunchilikda belgilangan boshqa hujjatlarni (jumladan majburiy sug'urta polisini) olib yurishi va talab qilinganda tekshirish uchun berishi shart.",
  },
  {
    code: "HQM-002", cat: "huquq-majburiyat", d: 1, ref: R.duties,
    text: "Yo'l-transport hodisasiga aloqador haydovchiga nima taqiqlanadi?",
    options: ["Hodisa joyini tark etish va hodisaga aloqador narsalarni joyidan siljitish (zarur holatlardan tashqari)", "Avariya ishorasini yoqish", "Tez yordamni chaqirish"], correct: 0,
    expl: "Hodisaga aloqador haydovchi transport vositasini darhol to'xtatishi, avariya ishorasini yoqishi, belgini o'rnatishi va hodisaga aloqador transport vositasi hamda narsalarni joyidan siljitmasligi shart (qonunda nazarda tutilgan holatlar bundan mustasno).",
  },
  {
    code: "HQM-003", cat: "huquq-majburiyat", d: 2, ref: R.signals,
    text: "Avariya to'xtash belgisi aholi punktida transport vositasidan qancha masofada o'rnatiladi?",
    options: ["Kamida 15 m", "Kamida 30 m", "Kamida 5 m"], correct: 0,
    expl: "Avariya to'xtash belgisi aholi punktlarida transport vositasidan kamida 15 m, aholi punktlaridan tashqarida kamida 30 m masofada o'rnatiladi.",
  },
  {
    code: "HQM-004", cat: "huquq-majburiyat", d: 2, ref: R.signals,
    text: "Avariya to'xtash belgisi aholi punktidan tashqarida qancha masofada o'rnatiladi?",
    options: ["Kamida 30 m", "Kamida 15 m", "Kamida 100 m"], correct: 0,
    expl: "Aholi punktlaridan tashqarida avariya to'xtash belgisi transport vositasidan kamida 30 m masofada o'rnatiladi.",
  },
  {
    code: "HQM-005", cat: "huquq-majburiyat", d: 1, ref: R.signals,
    text: "Avariya yorug'lik ishorasi qachon yoqilishi kerak?",
    options: ["Yo'l-transport hodisasida va to'xtash taqiqlangan joyda majburiy to'xtashda", "Har bir to'xtashda", "Noto'g'ri joyda to'xtab turishni oqlash uchun"], correct: 0,
    expl: "Avariya yorug'lik ishorasi yo'l-transport hodisasida, to'xtash taqiqlangan joyda majburan to'xtaganda, faralar ko'zni qamashtirganda majburan to'xtaganda va boshqa belgilangan holatlarda yoqiladi.",
  },
  {
    code: "HQM-006", cat: "huquq-majburiyat", d: 2, ref: R.towing,
    text: "Shatakka olishda bikr yoki egiluvchan bog'lovchi bilan transport vositalari orasidagi masofa qancha bo'lishi kerak?",
    options: ["4–6 m (egiluvchan bog'lovchi uchun)", "1 m", "10–15 m"], correct: 0,
    expl: "Egiluvchan bog'lovchi bilan shatakka olishda transport vositalari orasidagi masofa 4–6 m, bikr bog'lovchi bilan — 4 m dan oshmasligi kerak.",
  },
  {
    code: "HQM-007", cat: "huquq-majburiyat", d: 1, ref: R.maneuver,
    text: "Burilish ko'rsatkichlari qachon yoqiladi va o'chiriladi?",
    options: ["Manevr boshlanishidan oldin yoqiladi va manevr tugashi bilan darhol o'chiriladi", "Manevr paytida yoqiladi", "Faqat chorrahada yoqiladi"], correct: 0,
    expl: "Ishora manevr boshlanishidan oldin beriladi va manevr tugashi bilan darhol to'xtatiladi; ishora boshqa harakat qatnashchilarini chalg'itmasligi kerak.",
  },
  {
    code: "HQM-008", cat: "huquq-majburiyat", d: 2, ref: R.maneuver,
    text: "Orqaga harakatlanish qayerda taqiqlanadi?",
    options: ["Chorrahalarda, piyodalar o'tish joylarida, temir yo'l kesishmalarida, ko'priklar va tunnellarda", "To'xtab turish joyida", "Hovli hududida"], correct: 0,
    expl: "Chorrahalarda, piyodalar o'tish joylarida, temir yo'l kesishmalarida, ko'priklarda, estakadalarda, tunnellarda va qayrilib olish taqiqlangan boshqa joylarda orqaga harakatlanish taqiqlanadi.",
  },
];
