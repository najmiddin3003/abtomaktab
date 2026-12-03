/**
 * Yo'l belgilari katalogi — original SVG chizmalari (viewBox 0 0 100 100).
 * Raqamlanish va nomlar O'zbekiston YHQ 1-ilovasidagi guruhlash asosida tuzilgan.
 * Eslatma: amaldagi tahrir bilan (lex.uz/docs/-5953883) solishtirish tavsiya etiladi.
 * Barcha chizmalar loyiha uchun noldan yaratilgan; satr quruvchilari faqat ichki ma'lumotdan foydalanadi.
 */

export type SignGroup = "warning" | "priority" | "prohibitory" | "mandatory" | "special" | "info" | "service" | "plates";

export interface SignDef {
  code: string;
  name: string;
  group: SignGroup;
  meaning: string;
  value?: number;
  svg: (value?: number) => string;
}

export const SIGN_GROUPS: { id: SignGroup; no: number; name: string; description: string }[] = [
  { id: "warning", no: 1, name: "Ogohlantiruvchi belgilar", description: "Haydovchini yo'lning xavfli qismiga yaqinlashayotgani haqida oldindan xabardor qiladi." },
  { id: "priority", no: 2, name: "Imtiyoz belgilari", description: "Chorrahalar, yo'llarning kesishgan joylari va torayishlarda o'tish navbatini belgilaydi." },
  { id: "prohibitory", no: 3, name: "Taqiqlovchi belgilar", description: "Harakatlanishning muayyan cheklovlarini joriy qiladi yoki bekor qiladi." },
  { id: "mandatory", no: 4, name: "Buyuruvchi belgilar", description: "Harakatlanishning majburiy yo'nalishlari yoki ruxsat etilgan harakatlarni belgilaydi." },
  { id: "special", no: 5, name: "Alohida ko'rsatma belgilari", description: "Harakatlanishning alohida rejimlarini joriy qiladi yoki bekor qiladi." },
  { id: "info", no: 6, name: "Axborot-ishora belgilari", description: "Aholi punktlari va boshqa obyektlar joylashuvi, rejimlar haqida axborot beradi." },
  { id: "service", no: 7, name: "Servis belgilari", description: "Tegishli xizmat ko'rsatish obyektlari joylashuvi haqida xabar beradi." },
  { id: "plates", no: 8, name: "Qo'shimcha axborot belgilari (tablichkalar)", description: "Boshqa belgilarning amal qilishini aniqlashtiradi yoki cheklaydi." },
];

const RED = "#D7262E";
const BLUE = "#1F5FBF";
const YEL = "#F5C400";
const BLK = "#111111";
const WHT = "#FFFFFF";
const GRY = "#8A8F98";

// ---------- shakllar ----------
const tri = (inner: string) =>
  `<path d="M50 7 L95 86 L5 86 Z" fill="${WHT}" stroke="${RED}" stroke-width="9" stroke-linejoin="round"/>${inner}`;
const triInv = (inner = "") =>
  `<path d="M50 92 L95 13 L5 13 Z" fill="${WHT}" stroke="${RED}" stroke-width="9" stroke-linejoin="round"/>${inner}`;
const ring = (inner: string, bg = WHT) => `<circle cx="50" cy="50" r="44" fill="${bg}" stroke="${RED}" stroke-width="9"/>${inner}`;
const blueCircle = (inner: string) => `<circle cx="50" cy="50" r="46" fill="${BLUE}" stroke="${WHT}" stroke-width="2.5"/>${inner}`;
const blueSquare = (inner: string) => `<rect x="5" y="5" width="90" height="90" rx="7" fill="${BLUE}" stroke="${WHT}" stroke-width="2.5"/>${inner}`;
const endZone = (inner: string) =>
  `<circle cx="50" cy="50" r="45" fill="${WHT}" stroke="${GRY}" stroke-width="2.5"/>${inner}<g stroke="${BLK}" stroke-width="2"><line x1="22" y1="83" x2="83" y2="22"/><line x1="17" y1="78" x2="78" y2="17"/><line x1="27" y1="88" x2="88" y2="27"/></g>`;
const slash = (color = RED) => `<line x1="20" y1="20" x2="80" y2="80" stroke="${color}" stroke-width="8" stroke-linecap="butt"/>`;
const service = (inner: string) =>
  `<rect x="10" y="4" width="80" height="92" rx="6" fill="${BLUE}" stroke="${WHT}" stroke-width="2.5"/><rect x="18" y="12" width="64" height="64" rx="3" fill="${WHT}"/>${inner}`;
const plate = (inner: string) => `<rect x="4" y="22" width="92" height="56" rx="6" fill="${WHT}" stroke="${BLK}" stroke-width="3"/>${inner}`;
const txt = (t: string, x: number, y: number, size: number, color = BLK, weight = 800) =>
  `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="middle" dominant-baseline="central">${t}</text>`;

// ---------- piktogrammalar (koordinatalar markazga nisbatan) ----------
const g = (x: number, y: number, s: number, inner: string, extra = "") => `<g transform="translate(${x} ${y}) scale(${s})" ${extra}>${inner}</g>`;

const carSide = (c = BLK) =>
  `<path d="M-23 5 V-1 Q-22 -3.5 -17 -4 L-10 -4.5 L-4.5 -11 Q-3.5 -12 -1.5 -12 H9 Q11 -12 12.5 -10.5 L17 -4.5 L21 -3.7 Q23 -3.2 23 0 V5 Z" fill="${c}"/><circle cx="-13" cy="5" r="4.6" fill="${c}" stroke="${WHT}" stroke-width="1.6"/><circle cx="13" cy="5" r="4.6" fill="${c}" stroke="${WHT}" stroke-width="1.6"/>`;
const carRear = (c = BLK) =>
  `<path d="M-10 8 V0 L-7.5 -7 Q-6.5 -9 -4.5 -9 H4.5 Q6.5 -9 7.5 -7 L10 0 V8 Z" fill="${c}"/><rect x="-10" y="7" width="4" height="5" rx="1" fill="${c}"/><rect x="6" y="7" width="4" height="5" rx="1" fill="${c}"/><rect x="-6" y="-6.5" width="12" height="5" rx="1" fill="${WHT}" opacity="0.9"/>`;
const truckSide = (c = BLK) =>
  `<rect x="-24" y="-12" width="30" height="15" fill="${c}"/><path d="M8 -7 H16 L22 -1 V3 H8 Z" fill="${c}"/><circle cx="-16" cy="5" r="4.2" fill="${c}" stroke="${WHT}" stroke-width="1.5"/><circle cx="-6" cy="5" r="4.2" fill="${c}" stroke="${WHT}" stroke-width="1.5"/><circle cx="15" cy="5" r="4.2" fill="${c}" stroke="${WHT}" stroke-width="1.5"/>`;
const truckRear = (c = BLK) => `<rect x="-11" y="-11" width="22" height="19" rx="1.5" fill="${c}"/><rect x="-11" y="7" width="5" height="5" fill="${c}"/><rect x="6" y="7" width="5" height="5" fill="${c}"/>`;
const moto = (c = BLK) =>
  `<circle cx="-13" cy="5" r="6" fill="none" stroke="${c}" stroke-width="3"/><circle cx="13" cy="5" r="6" fill="none" stroke="${c}" stroke-width="3"/><path d="M-13 5 L-4 -4 H6 L13 5 M6 -4 L9 -11 H14 M-6 -4 Q-1 -9 4 -6" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const bike = (c = BLK) =>
  `<circle cx="-12" cy="5" r="7" fill="none" stroke="${c}" stroke-width="2.6"/><circle cx="12" cy="5" r="7" fill="none" stroke="${c}" stroke-width="2.6"/><path d="M-12 5 L-3 -6 H8 L12 5 M-3 -6 L1 5 L8 -6 M-5 -10 H0 M8 -6 L6 -12 H10" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
const walker = (c = BLK) =>
  `<circle cx="2" cy="-15" r="3.6" fill="${c}"/><path d="M1.5 -10 L-0.5 2 M0.5 -8 L-6.5 -2 M0.5 -8 L6.5 -3.5 M-0.5 2 L-6 14 M-0.5 2 L5 8 L6.5 15" fill="none" stroke="${c}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`;
const kids = (c = BLK) =>
  `<g transform="translate(-7 1) scale(0.95)">${walker(c)}</g><g transform="translate(9 5) scale(0.7)"><circle cx="2" cy="-15" r="3.6" fill="${c}"/><path d="M1.5 -10 L-0.5 2 M0.5 -8 L-6 -2 M0.5 -8 L-8 -12 M-0.5 2 L-6 14 M-0.5 2 L5 8 L6.5 15" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/></g>`;
const loco = (c = BLK) =>
  `<rect x="-22" y="-4" width="30" height="10" rx="2" fill="${c}"/><rect x="6" y="-13" width="14" height="19" fill="${c}"/><rect x="-16" y="-13" width="6" height="9" fill="${c}"/><rect x="9" y="-10" width="8" height="5" fill="${WHT}"/><circle cx="-15" cy="8" r="4" fill="${c}" stroke="${WHT}" stroke-width="1.4"/><circle cx="-4" cy="8" r="4" fill="${c}" stroke="${WHT}" stroke-width="1.4"/><circle cx="12" cy="8" r="4" fill="${c}" stroke="${WHT}" stroke-width="1.4"/>`;
const tram = (c = BLK) =>
  `<rect x="-18" y="-8" width="36" height="16" rx="3" fill="${c}"/><path d="M-4 -8 L2 -16 M2 -16 L8 -8 M-6 -16 H10" stroke="${c}" stroke-width="2" fill="none"/><rect x="-14" y="-5" width="8" height="6" fill="${WHT}"/><rect x="-3" y="-5" width="8" height="6" fill="${WHT}"/><rect x="8" y="-5" width="7" height="6" fill="${WHT}"/><circle cx="-10" cy="10" r="3" fill="${c}"/><circle cx="10" cy="10" r="3" fill="${c}"/>`;
const cow = (c = BLK) =>
  `<path d="M-20 -6 Q-18 -10 -10 -10 H10 Q14 -10 16 -13 L19 -14 L22 -10 Q21 -6 18 -5 L16 -3 V10 H12 V2 H-8 V10 H-12 V0 Q-18 -1 -20 -6 Z" fill="${c}"/><path d="M-20 -6 L-23 4" stroke="${c}" stroke-width="2"/>`;
const deer = (c = BLK) =>
  `<path d="M-18 -2 Q-16 -6 -8 -6 H8 L12 -12 L14 -13 L17 -9 L14 -6 L12 -2 L11 12 H8 L7 2 H-8 L-10 12 H-13 L-13 2 Q-18 1 -18 -2 Z" fill="${c}"/><path d="M13 -13 L10 -21 M11.5 -17 L7 -19 M15 -13 L18 -21 M16.5 -17 L21 -19" stroke="${c}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
const worker = (c = BLK) =>
  `<circle cx="-4" cy="-15" r="3.4" fill="${c}"/><path d="M-4 -11 L-2 1 L-8 12 M-2 1 L4 12 M-3 -8 L6 -4 L12 6" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 6 L16 9 L13 12 Z" fill="${c}"/><path d="M-18 12 Q-12 2 -6 12 Z" fill="${c}"/>`;
const arrowUp = (c = WHT, w = 7) => `<path d="M0 22 V-6" stroke="${c}" stroke-width="${w}"/><path d="M-11 -4 L0 -22 L11 -4 Z" fill="${c}"/>`;
const arrowRightTurn = (c = WHT, w = 7) => `<path d="M-8 22 V2 Q-8 -6 0 -6 H6" fill="none" stroke="${c}" stroke-width="${w}"/><path d="M4 -17 L22 -6 L4 5 Z" fill="${c}"/>`;
const arrowLeftTurn = (c = WHT, w = 7) => `<g transform="scale(-1 1)">${arrowRightTurn(c, w)}</g>`;
const uturn = (c = BLK, w = 6) => `<path d="M8 22 V-4 Q8 -16 -2 -16 Q-12 -16 -12 -4 V6" fill="none" stroke="${c}" stroke-width="${w}"/><path d="M-21 2 L-12 16 L-3 2 Z" fill="${c}"/>`;
const curveRight = (c = BLK) => `<path d="M-8 22 V2 Q-8 -12 8 -18" fill="none" stroke="${c}" stroke-width="7"/><path d="M2 -26 L16 -21 L6 -10 Z" fill="${c}"/>`;
const doubleCurve = (c = BLK) => `<path d="M-6 22 V10 Q-6 2 4 -2 Q12 -6 4 -12 Q-2 -16 2 -22" fill="none" stroke="${c}" stroke-width="6"/><path d="M-5 -24 L6 -30 L8 -18 Z" fill="${c}"/>`;
const horn = (c = BLK) => `<path d="M-18 -4 H-8 L12 -14 V14 L-8 4 H-18 Z" fill="${c}"/><rect x="12" y="-10" width="5" height="20" fill="${c}"/>`;

// ---------- belgilar ----------
const S: SignDef[] = [];
const add = (code: string, group: SignGroup, name: string, meaning: string, svg: (v?: number) => string, value?: number) =>
  S.push({ code, group, name, meaning, svg, value });

// 1. Ogohlantiruvchi
const W = (inner: string) => tri(g(50, 60, 0.8, inner));
add("1.1", "warning", "Shlagbaumli temir yo'l kesishmasi", "Oldinda shlagbaum bilan jihozlangan temir yo'l kesishmasi.", () =>
  tri(`<g fill="${BLK}"><rect x="27" y="54" width="46" height="5"/><rect x="27" y="66" width="46" height="5"/><rect x="31" y="50" width="4" height="26"/><rect x="48" y="50" width="4" height="26"/><rect x="65" y="50" width="4" height="26"/></g>`));
add("1.2", "warning", "Shlagbaumsiz temir yo'l kesishmasi", "Oldinda shlagbaumsiz temir yo'l kesishmasi.", () => W(loco()));
add("1.3.1", "warning", "Bir izli temir yo'l", "Shlagbaumsiz bir izli temir yo'l kesishmasi oldidan o'rnatiladi.", () =>
  `<g transform="rotate(32 50 50)"><rect x="14" y="43" width="72" height="14" fill="${WHT}" stroke="${RED}" stroke-width="3"/><path d="M20 43 v14 M34 43 v14 M48 43 v14 M62 43 v14 M76 43 v14" stroke="${RED}" stroke-width="5.5"/></g><g transform="rotate(-32 50 50)"><rect x="14" y="43" width="72" height="14" fill="${WHT}" stroke="${RED}" stroke-width="3"/><path d="M20 43 v14 M34 43 v14 M48 43 v14 M62 43 v14 M76 43 v14" stroke="${RED}" stroke-width="5.5"/></g>`);
add("1.5", "warning", "Tramvay yo'li bilan kesishish", "Oldinda tramvay yo'li bilan kesishma.", () => W(tram()));
add("1.6", "warning", "Teng ahamiyatli yo'llar kesishmasi", "Oldinda teng ahamiyatli yo'llar kesishmasi — o'ngdan yaqinlashayotganga yo'l beriladi.", () =>
  tri(`<path d="M36 46 L64 76 M64 46 L36 76" stroke="${BLK}" stroke-width="8" stroke-linecap="square"/>`));
add("1.7", "warning", "Aylanma harakatlanish bilan kesishma", "Oldinda aylanma harakatlanish tashkil etilgan kesishma.", () =>
  tri(`<g fill="none" stroke="${BLK}" stroke-width="4.5"><path d="M50 49 A13 13 0 0 1 62 67"/><path d="M58 72 A13 13 0 0 1 38 67"/><path d="M38 64 A13 13 0 0 1 46 49"/></g><g fill="${BLK}"><path d="M57 66 l10 -2 l-2 9 z"/><path d="M42 75 l-9 -5 l9 -4 z"/><path d="M43 44 l9 3 l-7 6 z"/></g>`));
add("1.8", "warning", "Svetofor bilan tartibga solish", "Oldinda svetofor bilan tartibga solinadigan chorraha yoki piyodalar o'tish joyi.", () =>
  tri(`<rect x="40" y="38" width="20" height="44" rx="6" fill="${BLK}"/><circle cx="50" cy="47" r="5.5" fill="#E53935"/><circle cx="50" cy="60" r="5.5" fill="#FBC02D"/><circle cx="50" cy="73" r="5.5" fill="#43A047"/>`));
add("1.11.1", "warning", "Xavfli burilish (o'ngga)", "Kichik radiusli yoki ko'rinishi cheklangan o'ngga burilish.", () => W(curveRight()));
add("1.11.2", "warning", "Xavfli burilish (chapga)", "Kichik radiusli yoki ko'rinishi cheklangan chapga burilish.", () => W(`<g transform="scale(-1 1)">${curveRight()}</g>`));
add("1.12.1", "warning", "Xavfli burilishlar (birinchisi o'ngga)", "Ketma-ket xavfli burilishlar bo'lgan yo'l qismi.", () => W(doubleCurve()));
add("1.12.2", "warning", "Xavfli burilishlar (birinchisi chapga)", "Ketma-ket xavfli burilishlar bo'lgan yo'l qismi.", () => W(`<g transform="scale(-1 1)">${doubleCurve()}</g>`));
add("1.13", "warning", "Tik nishablik", "Oldinda tik nishablik (pastga tushish).", () =>
  tri(`<path d="M24 80 L76 80 L24 50 Z" fill="${BLK}"/>${txt("10%", 58, 56, 14)}`));
add("1.14", "warning", "Tik ko'tarilish", "Oldinda tik ko'tarilish.", () => tri(`<path d="M24 80 L76 80 L76 50 Z" fill="${BLK}"/>${txt("10%", 42, 56, 14)}`));
add("1.15", "warning", "Sirpanchiq yo'l", "Qatnov qismining sirpanchiqligi oshgan yo'l qismi.", () =>
  W(`<g transform="translate(0 -6) scale(0.8)">${carSide()}</g><path d="M-18 8 Q-12 2 -8 8 T2 8 M2 14 Q8 8 12 14 T22 14" fill="none" stroke="${BLK}" stroke-width="2.6"/>`));
add("1.16", "warning", "Notekis yo'l", "Qatnov qismida notekisliklar (to'lqinsimon, chuqurchalar) bor.", () =>
  tri(`<path d="M22 76 H34 Q40 62 46 76 H54 Q60 62 66 76 H78" fill="none" stroke="${BLK}" stroke-width="7"/>`));
add("1.17", "warning", "Shag'al otilishi", "Transport vositalari g'ildiraklari ostidan shag'al otilishi mumkin.", () =>
  W(`<g transform="translate(-4 -6) scale(0.75)">${carSide()}</g><g fill="${BLK}"><circle cx="16" cy="2" r="2.5"/><circle cx="20" cy="-5" r="2"/><circle cx="22" cy="6" r="2.2"/><circle cx="12" cy="10" r="2"/></g>`));
add("1.20.1", "warning", "Yo'lning torayishi", "Yo'l ikkala tomondan torayadi.", () =>
  tri(`<path d="M34 80 V68 L42 54 V42 M66 80 V68 L58 54 V42" fill="none" stroke="${BLK}" stroke-width="6"/>`));
add("1.20.2", "warning", "Yo'lning o'ngdan torayishi", "Yo'l o'ng tomondan torayadi.", () => tri(`<path d="M36 80 V40 M66 80 V68 L52 54 V40" fill="none" stroke="${BLK}" stroke-width="6"/>`));
add("1.20.3", "warning", "Yo'lning chapdan torayishi", "Yo'l chap tomondan torayadi.", () => tri(`<path d="M64 80 V40 M34 80 V68 L48 54 V40" fill="none" stroke="${BLK}" stroke-width="6"/>`));
add("1.21", "warning", "Ikki tomonlama harakatlanish", "Bir tomonlama harakatlanadigan yo'ldan ikki tomonlama harakatlanadigan qismga o'tish.", () =>
  tri(`<path d="M40 80 V50" stroke="${BLK}" stroke-width="5"/><path d="M33 52 L40 40 L47 52 Z" fill="${BLK}"/><path d="M60 42 V72" stroke="${BLK}" stroke-width="5"/><path d="M53 70 L60 82 L67 70 Z" fill="${BLK}"/>`));
add("1.22", "warning", "Piyodalar o'tish joyi", "Oldinda tartibga solinmagan piyodalar o'tish joyi.", () =>
  tri(`<g fill="${BLK}"><rect x="26" y="77" width="7" height="6"/><rect x="38" y="77" width="7" height="6"/><rect x="50" y="77" width="7" height="6"/><rect x="62" y="77" width="7" height="6"/></g>${g(50, 56, 0.95, walker())}`));
add("1.23", "warning", "Bolalar", "Bolalar muassasalari hududiga yaqin yo'l qismi — bolalar yo'lga chiqishi mumkin.", () => W(kids()));
add("1.24", "warning", "Velosiped yo'lkasi bilan kesishish", "Oldinda velosiped yo'lkasi bilan kesishma.", () => W(bike()));
add("1.25", "warning", "Yo'l ishlari", "Yo'lda ta'mirlash ishlari olib borilmoqda.", () => W(worker()));
add("1.26", "warning", "Mollar haydalishi", "Yo'lga mollar chiqishi mumkin.", () => W(cow()));
add("1.27", "warning", "Yovvoyi hayvonlar", "Yo'lga yovvoyi hayvonlar chiqishi mumkin.", () => W(deer()));
add("1.32", "warning", "Tirbandlik", "Oldinda transport tirbandligi hosil bo'lgan.", () =>
  tri(`<g transform="translate(50 50) scale(0.55)">${carRear()}</g><g transform="translate(38 70) scale(0.55)">${carRear()}</g><g transform="translate(62 70) scale(0.55)">${carRear()}</g>`));
add("1.33", "warning", "Boshqa xavflar", "Boshqa belgilar bilan ko'rsatilmagan xavfli yo'l qismi.", () =>
  tri(`<rect x="45.5" y="40" width="9" height="28" rx="3" fill="${BLK}"/><circle cx="50" cy="76" r="5" fill="${BLK}"/>`));

// 2. Imtiyoz
const diamond = (inner = "") =>
  `<g transform="rotate(45 50 50)"><rect x="18" y="18" width="64" height="64" fill="${WHT}" stroke="${BLK}" stroke-width="1.5"/><rect x="27" y="27" width="46" height="46" fill="${YEL}"/></g>${inner}`;
add("2.1", "priority", "Asosiy yo'l", "Tartibga solinmagan chorrahalardan o'tishda imtiyoz beriladi.", () => diamond());
add("2.2", "priority", "Asosiy yo'lning oxiri", "Asosiy yo'l tugaydi — imtiyoz bekor bo'ladi.", () =>
  diamond(`<g stroke="${BLK}" stroke-width="2.2"><line x1="22" y1="78" x2="78" y2="22"/><line x1="26" y1="82" x2="82" y2="26"/><line x1="18" y1="74" x2="74" y2="18"/></g>`));
add("2.3.1", "priority", "Ikkinchi darajali yo'l bilan kesishish", "Ikkinchi darajali yo'l bilan kesishma — siz asosiy yo'ldasiz.", () =>
  tri(`<rect x="44" y="38" width="12" height="44" fill="${BLK}"/><rect x="30" y="58" width="40" height="5.5" fill="${BLK}"/>`));
add("2.3.2", "priority", "Ikkinchi darajali yo'lning o'ngdan tutashishi", "O'ng tomondan ikkinchi darajali yo'l tutashadi.", () =>
  tri(`<rect x="42" y="38" width="12" height="44" fill="${BLK}"/><rect x="50" y="62" width="20" height="5.5" fill="${BLK}"/>`));
add("2.3.3", "priority", "Ikkinchi darajali yo'lning chapdan tutashishi", "Chap tomondan ikkinchi darajali yo'l tutashadi.", () =>
  tri(`<rect x="46" y="38" width="12" height="44" fill="${BLK}"/><rect x="30" y="62" width="20" height="5.5" fill="${BLK}"/>`));
add("2.4", "priority", "Yo'l bering", "Kesishayotgan yo'ldagi transport vositalariga yo'l berish shart.", () => triInv());
add("2.5", "priority", "To'xtamasdan harakatlanish taqiqlangan", "To'xtash chizig'i oldida (u bo'lmasa — kesishma chegarasida) to'xtash va yo'l berish shart.", () =>
  `<path d="M31 5 H69 L95 31 V69 L69 95 H31 L5 69 V31 Z" fill="${RED}" stroke="${WHT}" stroke-width="3"/>${txt("STOP", 50, 51, 26, WHT, 900)}`);
add("2.6", "priority", "Qarama-qarshi harakatlanishning imtiyozi", "Yo'lning tor qismiga qarama-qarshi yo'nalishdagilarga to'sqinlik qiladigan bo'lsa kirish taqiqlanadi.", () =>
  ring(`${g(35, 50, 0.8, `<g transform="rotate(180)">${arrowUp(BLK, 6)}</g>`)}${g(65, 50, 0.8, arrowUp(RED, 6))}`));
add("2.7", "priority", "Qarama-qarshi harakatlanishga nisbatan imtiyoz", "Yo'lning tor qismidan birinchi bo'lib o'tish huquqi sizda.", () =>
  blueSquare(`${g(35, 50, 0.8, `<g transform="rotate(180)">${arrowUp(RED, 6)}</g>`)}${g(65, 50, 0.8, arrowUp(WHT, 6))}`));

// 3. Taqiqlovchi
const P = (inner: string) => ring(inner);
add("3.1", "prohibitory", "Kirish taqiqlangan", "Barcha transport vositalarining shu yo'nalishda kirishi taqiqlanadi.", () =>
  `<circle cx="50" cy="50" r="46" fill="${RED}" stroke="${WHT}" stroke-width="2"/><rect x="18" y="42" width="64" height="16" fill="${WHT}"/>`);
add("3.2", "prohibitory", "Harakatlanish taqiqlangan", "Barcha transport vositalarining harakatlanishi taqiqlanadi.", () => P(""));
add("3.3", "prohibitory", "Mexanik transport vositalarining harakatlanishi taqiqlangan", "Mexanik transport vositalarining harakatlanishi taqiqlanadi.", () => P(g(50, 52, 1, carSide())));
add("3.4", "prohibitory", "Yuk avtomobillarining harakatlanishi taqiqlangan", "Yuk avtomobillari va transport vositalari tarkiblarining harakatlanishi taqiqlanadi.", () => P(g(50, 52, 1, truckSide())));
add("3.5", "prohibitory", "Mototsikllarning harakatlanishi taqiqlangan", "Mototsikllarning harakatlanishi taqiqlanadi.", () => P(g(50, 52, 1, moto())));
add("3.9", "prohibitory", "Velosipedlarning harakatlanishi taqiqlangan", "Velosiped va mopedlarning harakatlanishi taqiqlanadi.", () => P(g(50, 52, 1.05, bike())));
add("3.10", "prohibitory", "Piyodalarning harakatlanishi taqiqlangan", "Piyodalarning harakatlanishi taqiqlanadi.", () => P(g(50, 52, 1.2, walker())));
add("3.11", "prohibitory", "Massa cheklangan", "Haqiqiy massasi belgida ko'rsatilganidan ortiq transport vositalarining harakatlanishi taqiqlanadi.", (v = 10) => P(txt(`${v}t`, 50, 52, 30)), 10);
add("3.13", "prohibitory", "Balandlik cheklangan", "Yuk bilan yoki yuksiz umumiy balandligi ko'rsatilganidan ortiq transport vositalarining harakatlanishi taqiqlanadi.", () =>
  P(`${txt("3.5m", 50, 52, 22)}<path d="M44 20 L50 28 L56 20 Z M44 80 L50 72 L56 80 Z" fill="${BLK}"/>`));
add("3.14", "prohibitory", "Kenglik cheklangan", "Umumiy kengligi ko'rsatilganidan ortiq transport vositalarining harakatlanishi taqiqlanadi.", () =>
  P(`${txt("2.5m", 50, 52, 18)}<path d="M20 44 L28 50 L20 56 Z M80 44 L72 50 L80 56 Z" fill="${BLK}"/>`));
add("3.16", "prohibitory", "Eng kam masofa cheklangan", "Transport vositalari o'rtasidagi masofa ko'rsatilganidan kam bo'lmasligi kerak.", () =>
  P(`${g(50, 34, 0.7, truckRear())}${txt("70m", 50, 64, 20)}`));
add("3.18.1", "prohibitory", "O'ngga burilish taqiqlangan", "O'ngga burilish taqiqlanadi.", () => P(`${g(48, 52, 1, arrowRightTurn(BLK, 6))}${slash()}`));
add("3.18.2", "prohibitory", "Chapga burilish taqiqlangan", "Chapga burilish taqiqlanadi (qayrilib olish ruxsat etiladi).", () => P(`${g(52, 52, 1, arrowLeftTurn(BLK, 6))}${slash()}`));
add("3.19", "prohibitory", "Qayrilib olish taqiqlangan", "Qayrilib olish taqiqlanadi.", () => P(`${g(52, 50, 1, uturn())}${slash()}`));
add("3.20", "prohibitory", "Quvib o'tish taqiqlangan", "Sekin harakatlanayotgan, ot-arava, velosiped, moped va kolyaskasiz mototsikllardan tashqari barcha transport vositalarini quvib o'tish taqiqlanadi.", () =>
  P(`${g(36, 50, 1.25, carRear(RED))}${g(64, 50, 1.25, carRear(BLK))}`));
add("3.21", "prohibitory", "Quvib o'tish taqiqlangan zonaning oxiri", "3.20 belgisi ta'siri tugaydi.", () =>
  endZone(`${g(36, 50, 1.2, carRear(GRY))}${g(64, 50, 1.2, carRear(GRY))}`));
add("3.22", "prohibitory", "Yuk avtomobillariga quvib o'tish taqiqlangan", "Ruxsat etilgan maksimal massasi 3,5 t dan ortiq yuk avtomobillariga quvib o'tish taqiqlanadi.", () =>
  P(`${g(36, 50, 1.15, truckRear(RED))}${g(64, 50, 1.25, carRear(BLK))}`));
add("3.24", "prohibitory", "Maksimal tezlik cheklangan", "Belgida ko'rsatilgan tezlikdan (km/soat) oshirib harakatlanish taqiqlanadi.", (v = 40) => P(txt(String(v), 50, 52, v >= 100 ? 34 : 40)), 40);
add("3.25", "prohibitory", "Maksimal tezlik cheklangan zonaning oxiri", "3.24 belgisi ta'siri tugaydi.", (v = 40) => endZone(txt(String(v), 50, 52, 40, GRY)), 40);
add("3.26", "prohibitory", "Tovush signali berish taqiqlangan", "Yo'l-transport hodisasining oldini olish holatlaridan tashqari tovush signalidan foydalanish taqiqlanadi.", () =>
  P(`${g(50, 50, 1.1, horn())}${slash()}`));
add("3.27", "prohibitory", "To'xtash taqiqlangan", "Transport vositalarining to'xtashi va to'xtab turishi taqiqlanadi.", () =>
  `<circle cx="50" cy="50" r="44" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="21" y1="21" x2="79" y2="79" stroke="${RED}" stroke-width="8"/><line x1="79" y1="21" x2="21" y2="79" stroke="${RED}" stroke-width="8"/>`);
add("3.28", "prohibitory", "To'xtab turish taqiqlangan", "Transport vositalarining to'xtab turishi taqiqlanadi (to'xtash ruxsat).", () =>
  `<circle cx="50" cy="50" r="44" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="21" y1="21" x2="79" y2="79" stroke="${RED}" stroke-width="8"/>`);
add("3.29", "prohibitory", "Oyning toq kunlarida to'xtab turish taqiqlangan", "Oyning toq kunlarida to'xtab turish taqiqlanadi.", () =>
  `<circle cx="50" cy="50" r="44" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="21" y1="21" x2="79" y2="79" stroke="${RED}" stroke-width="8"/><rect x="46" y="32" width="8" height="36" fill="${WHT}"/>`);
add("3.30", "prohibitory", "Oyning juft kunlarida to'xtab turish taqiqlangan", "Oyning juft kunlarida to'xtab turish taqiqlanadi.", () =>
  `<circle cx="50" cy="50" r="44" fill="${BLUE}" stroke="${RED}" stroke-width="9"/><line x1="21" y1="21" x2="79" y2="79" stroke="${RED}" stroke-width="8"/><rect x="38" y="32" width="8" height="36" fill="${WHT}"/><rect x="54" y="32" width="8" height="36" fill="${WHT}"/>`);
add("3.31", "prohibitory", "Barcha cheklovlar zonasining oxiri", "Bir vaqtning o'zida bir nechta taqiqlovchi belgilar ta'siri tugaydi.", () => endZone(""));

// 4. Buyuruvchi
const M = (inner: string) => blueCircle(inner);
add("4.1.1", "mandatory", "To'g'riga harakatlanish", "Faqat to'g'riga harakatlanishga ruxsat etiladi.", () => M(g(50, 52, 1.2, arrowUp())));
add("4.1.2", "mandatory", "O'ngga harakatlanish", "Faqat o'ngga harakatlanishga ruxsat etiladi.", () => M(g(48, 52, 1.2, arrowRightTurn())));
add("4.1.3", "mandatory", "Chapga harakatlanish", "Faqat chapga harakatlanishga ruxsat etiladi (qayrilib olish ham mumkin).", () => M(g(52, 52, 1.2, arrowLeftTurn())));
add("4.1.4", "mandatory", "To'g'riga yoki o'ngga harakatlanish", "Faqat to'g'riga yoki o'ngga harakatlanishga ruxsat etiladi.", () =>
  M(`${g(42, 52, 1.1, arrowUp())}<path d="M42 62 Q42 50 54 48 H60" fill="none" stroke="${WHT}" stroke-width="7"/><path d="M58 38 L74 48 L58 58 Z" fill="${WHT}"/>`));
add("4.1.5", "mandatory", "To'g'riga yoki chapga harakatlanish", "Faqat to'g'riga yoki chapga harakatlanishga ruxsat etiladi.", () =>
  M(`${g(58, 52, 1.1, arrowUp())}<path d="M58 62 Q58 50 46 48 H40" fill="none" stroke="${WHT}" stroke-width="7"/><path d="M42 38 L26 48 L42 58 Z" fill="${WHT}"/>`));
add("4.1.6", "mandatory", "O'ngga yoki chapga harakatlanish", "Faqat o'ngga yoki chapga harakatlanishga ruxsat etiladi.", () =>
  M(`<path d="M50 80 V52 Q50 44 42 44 H36 M50 52 Q50 44 58 44 H64" fill="none" stroke="${WHT}" stroke-width="7"/><path d="M38 34 L22 44 L38 54 Z M62 34 L78 44 L62 54 Z" fill="${WHT}"/>`));
add("4.2.1", "mandatory", "To'siqni o'ng tomondan aylanib o'tish", "To'siqni faqat o'ng tomondan aylanib o'tishga ruxsat etiladi.", () =>
  M(`<path d="M34 34 L62 62" stroke="${WHT}" stroke-width="8"/><path d="M48 66 L70 70 L66 48 Z" fill="${WHT}"/>`));
add("4.2.2", "mandatory", "To'siqni chap tomondan aylanib o'tish", "To'siqni faqat chap tomondan aylanib o'tishga ruxsat etiladi.", () =>
  M(`<path d="M66 34 L38 62" stroke="${WHT}" stroke-width="8"/><path d="M52 66 L30 70 L34 48 Z" fill="${WHT}"/>`));
add("4.3", "mandatory", "Aylanma harakatlanish", "Strelkalar ko'rsatgan yo'nalishda aylanma harakatlanishga ruxsat etiladi.", () =>
  M(`<g fill="none" stroke="${WHT}" stroke-width="6"><path d="M50 26 A24 24 0 0 1 72 58"/><path d="M66 70 A24 24 0 0 1 30 66"/><path d="M27 56 A24 24 0 0 1 40 28"/></g><g fill="${WHT}"><path d="M64 56 l14 -2 l-4 12 z"/><path d="M34 74 l-12 -8 l12 -4 z"/><path d="M35 20 l13 3 l-9 9 z"/></g>`));
add("4.4", "mandatory", "Velosiped yo'lkasi", "Faqat velosiped va mopedlarning harakatlanishiga ruxsat etiladi.", () => M(g(50, 52, 1.2, bike(WHT))));
add("4.5", "mandatory", "Piyodalar yo'lkasi", "Faqat piyodalarning harakatlanishiga ruxsat etiladi.", () => M(g(50, 52, 1.4, walker(WHT))));
add("4.6", "mandatory", "Eng kam tezlik cheklovi", "Faqat ko'rsatilgan yoki undan yuqori tezlikda harakatlanishga ruxsat etiladi.", (v = 30) => M(txt(String(v), 50, 52, 40, WHT)), 30);
add("4.7", "mandatory", "Eng kam tezlik cheklovi zonasining oxiri", "4.6 belgisi ta'siri tugaydi.", (v = 30) => M(`${txt(String(v), 50, 52, 40, WHT)}<line x1="22" y1="78" x2="78" y2="22" stroke="${RED}" stroke-width="6"/>`), 30);

// 5. Alohida ko'rsatma
add("5.1", "special", "Avtomagistral", "Avtomagistral uchun belgilangan harakatlanish tartibi amal qiladigan yo'l.", () =>
  blueSquare(`<path d="M20 82 L38 30 H62 L80 82 Z" fill="${WHT}"/><path d="M50 36 V48 M50 56 V68" stroke="${BLUE}" stroke-width="4"/><rect x="14" y="22" width="72" height="10" fill="${WHT}"/><rect x="20" y="32" width="8" height="10" fill="${WHT}"/><rect x="72" y="32" width="8" height="10" fill="${WHT}"/>`));
add("5.2", "special", "Avtomagistralning oxiri", "Avtomagistral tugaydi.", () =>
  blueSquare(`<path d="M20 82 L38 30 H62 L80 82 Z" fill="${WHT}"/><rect x="14" y="22" width="72" height="10" fill="${WHT}"/><line x1="16" y1="84" x2="84" y2="16" stroke="${RED}" stroke-width="7"/>`));
add("5.5", "special", "Bir tomonlama harakatlanadigan yo'l", "Butun kengligi bo'yicha transport vositalari bir yo'nalishda harakatlanadigan yo'l.", () => blueSquare(g(50, 52, 1.5, arrowUp())));
add("5.6", "special", "Bir tomonlama harakatlanadigan yo'lning oxiri", "Bir tomonlama harakatlanish tugaydi.", () => blueSquare(`${g(50, 52, 1.5, arrowUp())}<line x1="16" y1="84" x2="84" y2="16" stroke="${RED}" stroke-width="7"/>`));
add("5.16", "special", "Avtobus va (yoki) trolleybus to'xtash joyi", "Yo'nalishli transport vositalarining to'xtash joyi.", () =>
  blueSquare(`<rect x="22" y="22" width="56" height="56" rx="4" fill="${WHT}"/><rect x="30" y="32" width="40" height="30" rx="4" fill="${BLK}"/><rect x="34" y="36" width="32" height="12" fill="${WHT}"/><circle cx="38" cy="66" r="4" fill="${BLK}"/><circle cx="62" cy="66" r="4" fill="${BLK}"/>`));
add("5.17", "special", "Tramvay to'xtash joyi", "Tramvay to'xtash joyi.", () => blueSquare(`<rect x="18" y="18" width="64" height="64" rx="4" fill="${WHT}"/>${g(50, 54, 1.1, tram())}`));
add("5.19.1", "special", "Piyodalar o'tish joyi", "Piyodalar o'tish joyi (belgi o'tish joyining yaqin chegarasida o'rnatiladi).", () =>
  blueSquare(`<path d="M50 14 L88 82 H12 Z" fill="${WHT}"/><g fill="${BLK}"><rect x="22" y="72" width="8" height="5"/><rect x="36" y="72" width="8" height="5"/><rect x="50" y="72" width="8" height="5"/><rect x="64" y="72" width="8" height="5"/></g>${g(50, 52, 0.95, walker())}`));
add("5.19.2", "special", "Piyodalar o'tish joyi", "Piyodalar o'tish joyi (belgi o'tish joyining uzoq chegarasida o'rnatiladi).", () =>
  blueSquare(`<path d="M50 14 L88 82 H12 Z" fill="${WHT}"/><g fill="${BLK}"><rect x="28" y="72" width="8" height="5"/><rect x="42" y="72" width="8" height="5"/><rect x="56" y="72" width="8" height="5"/><rect x="70" y="72" width="8" height="5"/></g><g transform="translate(50 52) scale(-0.95 0.95)">${walker()}</g>`));
add("5.20", "special", "Sun'iy notekislik", "Tezlikni majburiy pasaytirish uchun sun'iy notekislik chegaralari.", () =>
  blueSquare(`<path d="M50 14 L88 82 H12 Z" fill="${WHT}"/><path d="M24 76 H38 Q50 54 62 76 H76" fill="${BLK}"/>`));
add("5.21", "special", "Turar joy dahasi", "Piyodalar va transport vositalari uchun maxsus harakatlanish tartibi amal qiladigan hudud.", () =>
  blueSquare(`<rect x="12" y="12" width="76" height="76" rx="3" fill="${WHT}"/><path d="M18 50 L34 36 L50 50 V72 H18 Z" fill="${BLK}"/><rect x="28" y="56" width="10" height="16" fill="${WHT}"/>${g(64, 56, 0.75, walker())}<circle cx="78" cy="70" r="4" fill="${BLK}"/>`));
add("5.22", "special", "Turar joy dahasining oxiri", "Turar joy dahasi tugaydi.", () =>
  blueSquare(`<rect x="12" y="12" width="76" height="76" rx="3" fill="${WHT}"/><path d="M18 50 L34 36 L50 50 V72 H18 Z" fill="${BLK}"/>${g(64, 56, 0.75, walker())}<line x1="14" y1="86" x2="86" y2="14" stroke="${RED}" stroke-width="6"/>`));
add("5.23.1", "special", "Aholi punktining boshlanishi", "Aholi punkti boshlanadi — aholi punktlaridagi harakatlanish tartibi amal qiladi.", () =>
  `<rect x="4" y="24" width="92" height="52" rx="5" fill="${WHT}" stroke="${BLK}" stroke-width="3"/>${txt("CHIRCHIQ", 50, 51, 15)}`);
add("5.24.1", "special", "Aholi punktining oxiri", "Aholi punkti tugaydi.", () =>
  `<rect x="4" y="24" width="92" height="52" rx="5" fill="${WHT}" stroke="${BLK}" stroke-width="3"/>${txt("CHIRCHIQ", 50, 51, 15)}<line x1="10" y1="72" x2="90" y2="28" stroke="${RED}" stroke-width="5"/>`);

// 6. Axborot-ishora
add("6.2", "info", "Tavsiya etilgan tezlik", "Shu yo'l qismida harakatlanish tavsiya etiladigan tezlik.", (v = 50) => blueSquare(txt(String(v), 50, 52, 42, WHT)), 50);
add("6.3.1", "info", "Qayrilib olish joyi", "Qayrilib olish uchun mo'ljallangan joy.", () => blueSquare(g(52, 52, 1.2, uturn(WHT, 7))));
add("6.4", "info", "To'xtab turish joyi", "To'xtab turish uchun ajratilgan joy.", () => blueSquare(txt("P", 50, 53, 62, WHT, 900)));
add("6.6", "info", "Yer osti piyodalar o'tish joyi", "Yer osti piyodalar o'tish joyi.", () =>
  blueSquare(`<rect x="14" y="14" width="72" height="72" fill="${WHT}"/><path d="M18 30 H34 V44 H50 V58 H66 V72 H82" fill="none" stroke="${BLK}" stroke-width="4"/>${g(46, 42, 0.8, walker())}`));
add("6.8.1", "info", "Berk ko'cha", "Oldinda o'tib bo'lmaydigan yo'l (berk ko'cha).", () =>
  blueSquare(`<rect x="44" y="34" width="12" height="50" fill="${WHT}"/><rect x="24" y="20" width="52" height="14" fill="${RED}"/>`));

// 7. Servis
add("7.1", "service", "Tibbiy yordam ko'rsatish punkti", "Yaqin atrofda tibbiy yordam ko'rsatish punkti.", () =>
  service(`<rect x="44" y="22" width="12" height="44" fill="${RED}"/><rect x="28" y="38" width="44" height="12" fill="${RED}"/>`));
add("7.3", "service", "Yonilg'i quyish shoxobchasi", "Yaqin atrofda yonilg'i quyish shoxobchasi.", () =>
  service(`<rect x="32" y="24" width="24" height="44" rx="2" fill="${BLK}"/><rect x="36" y="28" width="16" height="10" fill="${WHT}"/><path d="M56 34 H62 V58 Q62 62 66 62 Q70 62 70 58 V36 L64 30" fill="none" stroke="${BLK}" stroke-width="3"/>`));
add("7.4", "service", "Texnik xizmat ko'rsatish", "Yaqin atrofda avtomobillarga texnik xizmat ko'rsatish shoxobchasi.", () =>
  service(`<g transform="rotate(-40 50 44)"><rect x="46" y="28" width="8" height="34" fill="${BLK}"/><path d="M40 22 a10 10 0 1 0 20 0 h-6 v6 h-8 v-6 z" fill="${BLK}"/></g>`));
add("7.6", "service", "Telefon", "Yaqin atrofda telefon.", () =>
  service(`<path d="M34 30 Q30 30 30 36 Q34 56 54 66 Q60 68 62 62 L64 56 L54 50 L50 54 Q42 50 38 42 L42 38 L36 28 Z" fill="${BLK}"/>`));
add("7.7", "service", "Ovqatlanish punkti", "Yaqin atrofda ovqatlanish punkti.", () =>
  service(`<path d="M38 22 V66 M32 22 V34 Q32 40 38 40 Q44 40 44 34 V22" fill="none" stroke="${BLK}" stroke-width="3.5"/><path d="M60 22 Q68 30 64 46 H60 V66" fill="none" stroke="${BLK}" stroke-width="3.5"/>`));
add("7.9", "service", "Mehmonxona yoki motel", "Yaqin atrofda mehmonxona yoki motel.", () =>
  service(`<rect x="24" y="50" width="52" height="8" fill="${BLK}"/><rect x="24" y="36" width="6" height="30" fill="${BLK}"/><rect x="70" y="50" width="6" height="16" fill="${BLK}"/><circle cx="38" cy="44" r="5" fill="${BLK}"/><rect x="46" y="40" width="26" height="10" rx="3" fill="${BLK}"/>`));

// 8. Tablichkalar
add("8.1.1", "plates", "Obyektgacha masofa", "Belgidan xavfli joy yoki obyektgacha bo'lgan masofani ko'rsatadi.", (v = 150) => plate(txt(`${v} m`, 50, 51, 26)), 150);
add("8.2.1", "plates", "Amal qilish oralig'i", "Belgining amal qilish oralig'ini ko'rsatadi.", (v = 200) =>
  plate(`<path d="M18 34 V66" stroke="${BLK}" stroke-width="3"/><path d="M12 38 L18 28 L24 38 Z M12 62 L18 72 L24 62 Z" fill="${BLK}"/>${txt(`${v} m`, 58, 51, 24)}`), 200);
add("8.5.4", "plates", "Amal qilish vaqti", "Belgi amal qiladigan sutka vaqtini ko'rsatadi.", () => plate(txt("8.00–20.00", 50, 51, 14.5)));
add("8.13", "plates", "Asosiy yo'lning yo'nalishi", "Chorrahada asosiy yo'lning yo'nalishini ko'rsatadi.", () =>
  plate(`<path d="M50 74 V50 H76" fill="none" stroke="${BLK}" stroke-width="7"/><path d="M50 50 V28 M24 50 H50" fill="none" stroke="${BLK}" stroke-width="2.5"/>`));

export const SIGNS: SignDef[] = S;
export const SIGN_MAP: Record<string, SignDef> = Object.fromEntries(S.map((s) => [s.code, s]));

export function signSvg(code: string, value?: number, size?: number): string {
  const def = SIGN_MAP[code];
  if (!def) return "";
  const v = value === undefined ? def.value : Math.max(0, Math.min(999, Math.round(value)));
  const sz = size ? ` width="${size}" height="${size}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${sz} role="img" aria-label="${def.code} ${def.name.replace(/"/g, "")}">${def.svg(v)}</svg>`;
}
