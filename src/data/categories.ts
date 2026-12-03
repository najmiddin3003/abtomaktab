export interface CategoryDef {
  slug: string;
  nameUz: string;
  nameRu: string;
  nameEn: string;
  icon: string;
  description: string;
}

/** 16 ta o'quv mavzusi (loyiha topshirig'idagi ro'yxat bo'yicha). */
export const CATEGORIES: CategoryDef[] = [
  { slug: "yol-belgilari", nameUz: "Yo'l belgilari", nameRu: "Дорожные знаки", nameEn: "Road signs", icon: "Signpost", description: "Belgilar guruhlari, ma'nosi va amal qilish doirasi." },
  { slug: "yol-chiziqlari", nameUz: "Yo'l chiziqlari", nameRu: "Дорожная разметка", nameEn: "Road markings", icon: "Minus", description: "Gorizontal va vertikal chiziqlar, ularni kesib o'tish qoidalari." },
  { slug: "svetoforlar", nameUz: "Svetofor ishoralari", nameRu: "Сигналы светофора", nameEn: "Traffic lights", icon: "TrafficCone", description: "Svetofor signallari va qo'shimcha seksiyalar." },
  { slug: "tartibga-soluvchi", nameUz: "Tartibga soluvchining ishoralari", nameRu: "Сигналы регулировщика", nameEn: "Traffic controller signals", icon: "Hand", description: "Tartibga soluvchi qo'llari holati va ularning ma'nosi." },
  { slug: "chorrahalar", nameUz: "Chorrahalardan o'tish", nameRu: "Проезд перекрёстков", nameEn: "Intersections", icon: "Crosshair", description: "Tartibga solingan va tartibga solinmagan chorrahalar." },
  { slug: "ustunlik", nameUz: "Harakatlanish ustunligi", nameRu: "Приоритет", nameEn: "Right of way", icon: "ArrowUpRight", description: "Imtiyoz, yo'l berish va maxsus transport vositalari." },
  { slug: "piyodalar", nameUz: "Piyodalar xavfsizligi", nameRu: "Пешеходы", nameEn: "Pedestrians", icon: "Footprints", description: "Piyodalar o'tish joylari, bekatlar va turar joy dahalari." },
  { slug: "quvib-otish", nameUz: "Quvib o'tish va qarama-qarshi harakat", nameRu: "Обгон и встречный разъезд", nameEn: "Overtaking", icon: "ChevronsUp", description: "Quvib o'tish shartlari va taqiqlangan joylar." },
  { slug: "tezlik", nameUz: "Tezlik cheklovlari", nameRu: "Скорость", nameEn: "Speed limits", icon: "Gauge", description: "Ruxsat etilgan tezlik va xavfsiz masofa." },
  { slug: "toxtash", nameUz: "To'xtash va to'xtab turish", nameRu: "Остановка и стоянка", nameEn: "Stopping and parking", icon: "CircleParking", description: "To'xtash qoidalari va taqiqlangan joylar." },
  { slug: "temir-yol", nameUz: "Temir yo'l kesishmalari", nameRu: "Железнодорожные переезды", nameEn: "Railway crossings", icon: "TrainFront", description: "Kesishmalardan o'tish tartibi va taqiqlar." },
  { slug: "avtomagistral", nameUz: "Avtomagistrallar", nameRu: "Автомагистрали", nameEn: "Motorways", icon: "Milestone", description: "Avtomagistrallarda harakatlanish xususiyatlari." },
  { slug: "texnik-holat", nameUz: "Transport vositasining texnik holati", nameRu: "Техническое состояние", nameEn: "Vehicle condition", icon: "Wrench", description: "Nosozliklar va ulardan foydalanish taqiqlari." },
  { slug: "birinchi-yordam", nameUz: "Birinchi yordam asoslari", nameRu: "Первая помощь", nameEn: "First aid", icon: "HeartPulse", description: "Yo'l-transport hodisasida birinchi yordam ko'rsatish." },
  { slug: "xavfsiz-haydash", nameUz: "Xavfsiz haydash", nameRu: "Безопасное вождение", nameEn: "Safe driving", icon: "ShieldCheck", description: "Haydash texnikasi, xavfni oldindan sezish." },
  { slug: "huquq-majburiyat", nameUz: "Haydovchining huquq va majburiyatlari", nameRu: "Права и обязанности водителя", nameEn: "Driver duties", icon: "Scale", description: "Hujjatlar, YTH holatidagi harakatlar, umumiy majburiyatlar." },
];
