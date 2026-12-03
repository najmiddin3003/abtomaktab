import { RULE_REFS } from "./questions/authored";

/**
 * YHQ kutubxonasi: bo'limlar bo'yicha qisqa o'quv konspektlari.
 * Matnlar normativ hujjatdan ko'chirilmagan — loyiha tomonidan o'z so'zlari bilan yozilgan umumiy tushuntirishlar.
 * Aniq raqamlar (tezlik chegaralari, masofalar, jarimalar) ataylab keltirilmagan: ularni har doim
 * amaldagi rasmiy matndan (lex.uz) tekshiring.
 */
export interface RuleSection {
  id: string;
  title: string;
  ref: string;
  category: string;
  summary: string;
  points: string[];
}

export const LEGAL_SOURCES = [
  { url: "https://lex.uz/docs/-5953883", title: "Yo'l harakati qoidalari", note: "Asosiy normativ matn: bo'limlar, ilovalar (yo'l belgilari va chiziqlari)." },
  { url: "https://lex.uz/uz/docs/-3765833", title: "Topshiriqda ko'rsatilgan normativ hujjat (lex.uz, -3765833)", note: "Nomi va amaldagi tahriri administrator tomonidan manbalar bo'limida tasdiqlanadi." },
  { url: "https://lex.uz/docs/-6787886", title: "Topshiriqda ko'rsatilgan normativ hujjat (lex.uz, -6787886)", note: "Nomi va amaldagi tahriri administrator tomonidan manbalar bo'limida tasdiqlanadi." },
] as const;

export const RULE_SECTIONS: RuleSection[] = [
  {
    id: "majburiyatlar",
    title: "Haydovchilarning umumiy majburiyatlari",
    ref: RULE_REFS.duties,
    category: "huquq-majburiyat",
    summary: "Haydovchi yo'lga chiqishdan oldin hujjatlar, transport vositasining sozligi va o'zining haydashga yaroqliligi uchun javob beradi.",
    points: [
      "Haydovchilik guvohnomasi va transport vositasi hujjatlarini o'zi bilan olib yurish.",
      "Harakatlanishdan oldin transport vositasining texnik holatini tekshirish.",
      "Xavfsizlik kamarini taqish va yo'lovchilarning ham taqishini ta'minlash.",
      "Mast, charchagan yoki dori ta'sirida bo'lgan holatda haydamaslik.",
      "Yo'l-transport hodisasi sodir bo'lganda to'xtash, avariya ishorasini yoqish va jabrlanganlarga yordam berish.",
    ],
  },
  {
    id: "ishoralar",
    title: "Svetofor va tartibga soluvchining ishoralari",
    ref: RULE_REFS.lights,
    category: "svetoforlar",
    summary: "Tartibga soluvchining ishoralari svetofor va yo'l belgilaridan ustun turadi; svetoforning har bir signali aniq ma'noga ega.",
    points: [
      "Qizil signal — harakat taqiqlanadi; sariq signal — harakat taqiqlanadi va signal almashishi haqida ogohlantiradi.",
      "Yashil signal ham chorrahada qolgan transport va piyodalarga yo'l berish majburiyatini bekor qilmaydi.",
      "Qo'shimcha seksiyadagi strelka faqat ko'rsatilgan yo'nalishda harakatlanishga ruxsat beradi.",
      "Tartibga soluvchi ishoralari svetofor ishorasiga zid bo'lsa, tartibga soluvchiga amal qilinadi.",
    ],
  },
  {
    id: "manevr",
    title: "Harakatlanishni boshlash va manevr qilish",
    ref: RULE_REFS.maneuver,
    category: "xavfsiz-haydash",
    summary: "Har qanday manevrdan oldin u xavfsiz ekaniga ishonch hosil qilish va boshqa ishtirokchilarga xalaqit bermaslik kerak.",
    points: [
      "Harakatni boshlash, qatorni almashtirish, burilish va to'xtashdan oldin burilish ko'rsatkichini oldindan yoqish.",
      "Ishora berish ustunlik bermaydi va ehtiyot choralaridan ozod qilmaydi.",
      "Qatorni almashtirishda yo'nalishni o'zgartirmasdan harakatlanayotganlarga yo'l berish.",
      "Orqaga harakatlanishda xavfsizlikka ishonch hosil qilish, zarur bo'lsa boshqa odamlar yordamidan foydalanish.",
    ],
  },
  {
    id: "chorrahalar",
    title: "Chorrahalardan o'tish",
    ref: RULE_REFS.intersect,
    category: "chorrahalar",
    summary: "Chorrahada navbat svetofor, tartibga soluvchi, imtiyoz belgilari yoki \"o'ng qo'l\" qoidasi bilan aniqlanadi.",
    points: [
      "Tartibga solingan chorrahada svetofor yoki tartibga soluvchi ishorasiga amal qilinadi.",
      "Teng ahamiyatli yo'llar kesishmasida o'ng tomondan yaqinlashayotgan transportga yo'l beriladi.",
      "Chapga burilishda qarama-qarshi yo'nalishdan to'g'riga yoki o'ngga harakatlanayotganlarga yo'l beriladi.",
      "Chorrahada tirbandlik bo'lsa, ko'ndalang harakatga to'sqinlik qiladigan bo'lsangiz, chorrahaga chiqmang.",
    ],
  },
  {
    id: "piyodalar",
    title: "Piyodalar o'tish joylari va bekatlar",
    ref: RULE_REFS.peds,
    category: "piyodalar",
    summary: "Tartibga solinmagan piyodalar o'tish joyida piyodalarga yo'l berish haydovchining majburiyatidir.",
    points: [
      "O'tish joyiga yaqinlashganda tezlikni pasaytirish va yo'lni kesib o'tayotgan piyodalarga yo'l berish.",
      "O'tish joyi oldida to'xtagan transport vositasini aylanib o'tishda alohida ehtiyot bo'lish.",
      "Bekatda turgan yo'nalishli transport yoniga yaqinlashganda piyodalar chiqib qolishi mumkinligini hisobga olish.",
    ],
  },
  {
    id: "tezlik",
    title: "Harakatlanish tezligi",
    ref: RULE_REFS.speed,
    category: "tezlik",
    summary: "Tezlik belgilangan chegaradan oshmasligi va yo'l, ob-havo, ko'rinish sharoitlariga mos bo'lishi kerak.",
    points: [
      "Ruxsat etilgan eng yuqori tezlik aholi punkti, undan tashqari va avtomagistral uchun alohida belgilanadi — aniq qiymatlarni rasmiy matndan tekshiring.",
      "Belgi bilan belgilangan cheklov umumiy chegaradan ustun turadi.",
      "Xavf paydo bo'lganda to'xtagunga qadar tezlikni kamaytirish choralarini ko'rish.",
      "Oldindagi transport vositasidan xavfsiz masofa va yon interval saqlash.",
    ],
  },
  {
    id: "quvib-otish",
    title: "Quvib o'tish va qarama-qarshi harakatlanish",
    ref: RULE_REFS.overtaking,
    category: "quvib-otish",
    summary: "Quvib o'tishdan oldin qarama-qarshi qator bo'shligiga va sizni hech kim quvib o'tmayotganiga ishonch hosil qilinadi.",
    points: [
      "Chorrahalarda, piyodalar o'tish joylarida, temir yo'l kesishmalarida va ko'rinish cheklangan joylarda quvib o'tish taqiqlanadi.",
      "Quvib o'tilayotgan haydovchi tezlikni oshirib yoki boshqa harakatlar bilan to'sqinlik qilmasligi kerak.",
      "Qarama-qarshi harakatlanishda to'siq o'z tomonida bo'lgan haydovchi yo'l beradi.",
    ],
  },
  {
    id: "toxtash",
    title: "To'xtash va to'xtab turish",
    ref: RULE_REFS.stopping,
    category: "toxtash",
    summary: "To'xtash va to'xtab turish xavfsizlikka va boshqa ishtirokchilarga xalaqit bermaydigan joylardagina ruxsat etiladi.",
    points: [
      "To'xtash odatda yo'lning o'ng chetida, yo'l yoqasida yoki maxsus joylarda amalga oshiriladi.",
      "Piyodalar o'tish joyi, chorraha, temir yo'l kesishmasi va ko'rinish cheklangan joylar yaqinida to'xtash taqiqlanadi.",
      "Transport vositasidan chiqib ketishda uning o'zicha harakatlanib ketmasligi choralarini ko'rish (qo'l tormozi, uzatma).",
    ],
  },
  {
    id: "temir-yol",
    title: "Temir yo'l kesishmalari orqali harakatlanish",
    ref: RULE_REFS.rail,
    category: "temir-yol",
    summary: "Kesishmaga faqat poyezd yaqinlashmayotganiga ishonch hosil qilingandan keyin chiqiladi.",
    points: [
      "Shlagbaum yopiq yoki yopila boshlagan bo'lsa yoki taqiqlovchi signal yonsa — to'xtash chizig'i oldida to'xtash.",
      "Kesishmada quvib o'tish, to'xtash va orqaga harakatlanish taqiqlanadi.",
      "Oldinda tirbandlik bo'lsa, kesishmaga chiqmaslik.",
      "Kesishmada majburan to'xtab qolinganda yo'lovchilarni tushirish va poyezdni to'xtatish choralarini ko'rish.",
    ],
  },
  {
    id: "magistral",
    title: "Avtomagistrallarda harakatlanish",
    ref: RULE_REFS.motorway,
    category: "avtomagistral",
    summary: "Avtomagistralda yuqori tezlik sababli ayrim harakatlar to'liq taqiqlanadi.",
    points: [
      "Burilish, orqaga harakatlanish va ajratuvchi bo'lakdagi uzilishlarga kirish taqiqlanadi.",
      "Maxsus joylardan tashqarida to'xtash taqiqlanadi; majburiy to'xtashda avariya ishorasi va belgi qo'yiladi.",
      "Ayrim transport turlari (piyodalar, velosipedlar va boshqalar) avtomagistralga chiqishi taqiqlanadi.",
    ],
  },
  {
    id: "yoritish",
    title: "Tashqi yoritish asboblaridan foydalanish",
    ref: RULE_REFS.lightsUse,
    category: "xavfsiz-haydash",
    summary: "Qorong'ida va yetarli ko'rinmaydigan sharoitda chiroqlar boshqa ishtirokchilarni ko'zni qamashtirmagan holda ishlatiladi.",
    points: [
      "Uzoqni yorituvchi chiroq qarama-qarshi transport yaqinlashganda yaqinni yorituvchiga almashtiriladi.",
      "Tuman, yomg'ir yoki qorda ko'rinish yomonlashganda yoritish asboblari yoqiladi.",
      "Majburiy to'xtash va shatakka olishda avariya ishorasi yoqiladi.",
    ],
  },
  {
    id: "texnik",
    title: "Transport vositalaridan foydalanish taqiqlanadigan nosozliklar",
    ref: RULE_REFS.tech,
    category: "texnik-holat",
    summary: "Tormoz, rul boshqaruvi, yoritish asboblari, shinalar va boshqa tizimlardagi ayrim nosozliklarda harakatlanish taqiqlanadi.",
    points: [
      "Ishchi tormoz tizimi yoki rul boshqaruvi nosoz bo'lsa, harakatlanish taqiqlanadi.",
      "Qorong'ida yoki yomon ko'rinishda chiroqlar ishlamasa, harakatlanish taqiqlanadi.",
      "Shinalar protektorining qoldiq chuqurligi va shikastlanishiga oid talablar rasmiy matnda belgilangan.",
    ],
  },
  {
    id: "belgilar",
    title: "Yo'l belgilari (ilova)",
    ref: RULE_REFS.signsApp,
    category: "yol-belgilari",
    summary: "Belgilar sakkiz guruhga bo'linadi; har bir guruhning shakli va rangi uning vazifasini ko'rsatadi.",
    points: [
      "Ogohlantiruvchi belgilar — xavfli joy haqida oldindan xabar beradi.",
      "Imtiyoz belgilari — o'tish navbatini belgilaydi.",
      "Taqiqlovchi va buyuruvchi belgilar — cheklov yoki majburiy yo'nalishni joriy qiladi.",
      "Vaqtinchalik belgilar doimiy belgilardan ustun turadi.",
    ],
  },
  {
    id: "chiziqlar",
    title: "Yo'l chiziqlari (ilova)",
    ref: RULE_REFS.markings,
    category: "yol-chiziqlari",
    summary: "Gorizontal chiziqlar qatnov qismini bo'laklarga ajratadi va harakat tartibini belgilaydi.",
    points: [
      "Yaxlit chiziqni kesib o'tish taqiqlanadi; uzuq chiziqni kesib o'tishga ruxsat etiladi.",
      "To'xtash chizig'i svetofor yoki belgi taqiqlaganda to'xtash joyini ko'rsatadi.",
      "Vaqtinchalik (sariq) chiziqlar doimiy chiziqlardan ustun turadi.",
    ],
  },
  {
    id: "birinchi-yordam",
    title: "Birinchi yordam asoslari",
    ref: RULE_REFS.firstAid,
    category: "birinchi-yordam",
    summary: "Hodisa joyida avval o'z xavfsizligingizni ta'minlang, tez yordam chaqiring va mutaxassislar yetib kelguncha asosiy yordamni ko'rsating.",
    points: [
      "Hodisa joyini avariya ishorasi va avariya to'xtash belgisi bilan belgilash.",
      "Tez yordam xizmatiga murojaat qilish va hodisa haqida aniq ma'lumot berish.",
      "Kuchli qon ketishini to'xtatish, nafas olish yo'llarini ochiq tutish.",
      "Zarurat bo'lmasa jabrlanuvchini joyidan siljitmaslik (masalan, umurtqa jarohati xavfi).",
    ],
  },
];
