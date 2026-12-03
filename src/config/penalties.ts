/**
 * Amaliy mashq xatolari uchun jarima ballari — SIMULYATORNING O'QUV SHKALASI.
 * Bu ballar rasmiy imtihon mezoni EMAS (isOfficial: false). Rasmiy mezonlar
 * «Haydovchilik imtihonlarini o'tkazish tartibi» (lex.uz/uz/docs/-3765833) bo'yicha
 * administrator tomonidan tekshirilib, admin paneldan o'zgartirilishi mumkin.
 */
export type Severity = "MINOR" | "MEDIUM" | "GROSS";

export interface PenaltyRuleDef {
  code: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  description: string;
  points: number;
  severity: Severity;
}

export const PENALTY_SOURCE_NOTE = "Simulyator o'quv shkalasi — rasmiy mezon emas";

export const DEFAULT_PENALTIES: PenaltyRuleDef[] = [
  { code: "SEATBELT_NOT_FASTENED", titleUz: "Xavfsizlik kamari taqilmagan", titleRu: "Не пристёгнут ремень", titleEn: "Seat belt not fastened", description: "Harakat kamar taqilmasdan boshlangan.", points: 5, severity: "GROSS" },
  { code: "DOOR_OPEN_DRIVING", titleUz: "Eshik ochiq holda harakatlanish", titleRu: "Движение с открытой дверью", titleEn: "Driving with door open", description: "Eshik ochiq holatda avtomobil harakatlantirildi.", points: 5, severity: "GROSS" },
  { code: "HANDBRAKE_DRIVING", titleUz: "Qo'l tormozi tushirilmagan", titleRu: "Не снят стояночный тормоз", titleEn: "Handbrake engaged while driving", description: "Qo'l tormozi ko'tarilgan holda harakatlanish.", points: 1, severity: "MINOR" },
  { code: "ENGINE_STALL", titleUz: "Dvigatel o'chib qoldi", titleRu: "Заглох двигатель", titleEn: "Engine stalled", description: "Mexanik uzatmalar qutisida dvigatel o'chirib yuborildi.", points: 1, severity: "MINOR" },
  { code: "NO_TURN_SIGNAL", titleUz: "Burilish ishorasi berilmadi", titleRu: "Не подан сигнал поворота", titleEn: "No turn signal", description: "Manevrdan oldin burilish ko'rsatkichi yoqilmadi.", points: 1, severity: "MINOR" },
  { code: "LINE_CROSSED", titleUz: "Chegara chizig'i bosildi", titleRu: "Наезд на линию разметки", titleEn: "Boundary line crossed", description: "G'ildirak mashq maydonining chegara chizig'ini bosdi.", points: 3, severity: "MEDIUM" },
  { code: "CONE_HIT", titleUz: "Konusga tegildi", titleRu: "Сбит конус", titleEn: "Cone hit", description: "Mashq konusi urib yuborildi yoki siljitildi.", points: 3, severity: "MEDIUM" },
  { code: "OBSTACLE_COLLISION", titleUz: "To'siqqa urilish", titleRu: "Наезд на препятствие", titleEn: "Collision with obstacle", description: "Bordyur, devor yoki boshqa to'siqqa urilish.", points: 5, severity: "GROSS" },
  { code: "RED_LIGHT", titleUz: "Qizil svetoforda o'tish", titleRu: "Проезд на красный", titleEn: "Red light violation", description: "Taqiqlovchi svetofor ishorasida to'xtash chizig'idan o'tildi.", points: 5, severity: "GROSS" },
  { code: "STOP_LINE_OVERRUN", titleUz: "To'xtash chizig'idan o'tib ketish", titleRu: "Остановка за стоп-линией", titleEn: "Stop line overrun", description: "Avtomobil to'xtash chizig'idan o'tib to'xtadi.", points: 3, severity: "MEDIUM" },
  { code: "SPEED_LIMIT", titleUz: "Tezlik cheklovi buzildi", titleRu: "Превышение скорости", titleEn: "Speed limit exceeded", description: "Avtodromda belgilangan tezlik chegarasi oshirildi.", points: 3, severity: "MEDIUM" },
  { code: "ROLLBACK", titleUz: "Estakadada orqaga ketish", titleRu: "Откат на эстакаде", titleEn: "Rollback on hill", description: "Qiyalikda harakatni boshlashda avtomobil 30 sm dan ko'p orqaga ketdi.", points: 3, severity: "MEDIUM" },
  { code: "HILL_STOP_ZONE_MISSED", titleUz: "Estakadada to'xtash zonasida to'xtalmadi", titleRu: "Не остановился в зоне на эстакаде", titleEn: "Missed hill stop zone", description: "Qiyalikdagi to'xtash zonasida to'liq to'xtash bajarilmadi.", points: 3, severity: "MEDIUM" },
  { code: "PEDESTRIAN_NOT_YIELDED", titleUz: "Piyodaga yo'l berilmadi", titleRu: "Не пропущен пешеход", titleEn: "Pedestrian not yielded", description: "Piyodalar o'tish joyida piyoda bo'lganda to'xtalmadi.", points: 5, severity: "GROSS" },
  { code: "RAILWAY_VIOLATION", titleUz: "Temir yo'l kesishmasi qoidasi buzildi", titleRu: "Нарушение на ж/д переезде", titleEn: "Railway crossing violation", description: "Yopiq shlagbaum yoki taqiqlovchi ishorada kesishmaga chiqildi.", points: 5, severity: "GROSS" },
  { code: "EMERGENCY_STOP_LATE", titleUz: "Favqulodda to'xtash kechikdi", titleRu: "Поздняя экстренная остановка", titleEn: "Late emergency stop", description: "Signal berilgandan keyin belgilangan masofada to'xtalmadi.", points: 3, severity: "MEDIUM" },
  { code: "PARKING_NOT_IN_ZONE", titleUz: "Avtomobil joyiga to'liq qo'yilmadi", titleRu: "Автомобиль не в зоне парковки", titleEn: "Not parked within the bay", description: "Parkovka joyiga to'liq kirilmadi yoki qiyshiq qo'yildi.", points: 3, severity: "MEDIUM" },
  { code: "PARKING_TIME_EXCEEDED", titleUz: "Mashq vaqti oshib ketdi", titleRu: "Превышено время упражнения", titleEn: "Exercise time exceeded", description: "Mashq belgilangan vaqtda bajarilmadi.", points: 1, severity: "MINOR" },
  { code: "OUT_OF_ZONE", titleUz: "Mashq hududidan chiqib ketish", titleRu: "Выезд за пределы упражнения", titleEn: "Left exercise area", description: "Avtomobil mashq maydonidan tashqariga chiqdi.", points: 5, severity: "GROSS" },
  { code: "EXERCISE_NOT_COMPLETED", titleUz: "Mashq bajarilmadi", titleRu: "Упражнение не выполнено", titleEn: "Exercise not completed", description: "Mashq oxirigacha bajarilmasdan o'tkazib yuborildi.", points: 5, severity: "GROSS" },
  { code: "ACCEL_SPEED_NOT_REACHED", titleUz: "Belgilangan tezlikka erishilmadi", titleRu: "Не достигнута заданная скорость", titleEn: "Target speed not reached", description: "Tezlanish bo'lagida belgigacha talab qilingan tezlikka erishilmadi.", points: 3, severity: "MEDIUM" },
  { code: "WRONG_DIRECTION", titleUz: "Noto'g'ri yo'nalish", titleRu: "Движение не по маршруту", titleEn: "Wrong direction", description: "Avtomobil marshrutga teskari yo'nalishda harakatlandi.", points: 3, severity: "MEDIUM" },
];
