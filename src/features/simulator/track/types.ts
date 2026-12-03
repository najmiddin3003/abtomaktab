/**
 * Avtodrom konfiguratsiyasi. Trassa modullar ketma-ketligi sifatida tasvirlanadi:
 * har bir modul oldingisining chiqish nuqtasidan ("toshbaqa" usuli) quriladi.
 * Shu sababli yangi imtihon markazi xaritasini kod yozmasdan JSON orqali qo'shish mumkin.
 *
 * Koordinatalar: metr. Yo'nalish burchagi θ: oldinga = (sin θ, cos θ) — (x, z) tekisligida.
 * Mahalliy o'qlar: +z — oldinga, +x — chapga.
 */
export type ExerciseCode =
  | "START"
  | "CROSSWALK"
  | "HILL"
  | "TURN90"
  | "BOX"
  | "TRAFFIC_LIGHT"
  | "SLALOM"
  | "PARALLEL"
  | "RAILWAY"
  | "ACCEL"
  | "EMERGENCY"
  | "FINISH";

export type ModuleConfig =
  | { type: "START"; length: number }
  | { type: "FINISH"; length: number }
  | { type: "STRAIGHT"; length: number }
  | { type: "TURN"; dir: "left" | "right"; radius: number; angle: number }
  | { type: "CROSSWALK"; length: number; crosswalkAt: number }
  | { type: "HILL"; approach: number; ramp: number; top: number; height: number; stopZoneAt: number }
  | { type: "TURN90"; dir: "left" | "right"; legA: number; legB: number; width: number }
  | { type: "BOX"; dir: "left" | "right"; offset: number; depth: number }
  | { type: "TRAFFIC_LIGHT"; length: number; stopLineAt: number }
  | { type: "SLALOM"; length: number; cones: number; spacing: number; firstConeAt: number }
  | { type: "PARALLEL"; length: number; bayAt: number; bayLength: number; bayWidth: number; timeLimitSec: number }
  | { type: "RAILWAY"; length: number; railAt: number }
  | { type: "ACCEL"; length: number; markerAt: number; targetKmh: number }
  | { type: "EMERGENCY"; length: number; minKmh: number; triggerFrom: number; triggerTo: number };

export interface TrackConfig {
  slug: string;
  name: string;
  version: number;
  /** Asosiy yo'l kengligi */
  roadWidth: number;
  /** Avtodrom ichidagi umumiy tezlik chegarasi (km/soat) */
  speedLimitKmh: number;
  modules: ModuleConfig[];
}

export const EXERCISE_TITLES: Record<ExerciseCode, string> = {
  START: "Start: harakatni boshlash",
  CROSSWALK: "Piyodalar o'tish joyi",
  HILL: "Estakada (qiyalikda to'xtash va harakatni boshlash)",
  TURN90: "90° burilish (tor yo'lak)",
  BOX: "Cheklangan joyda qayrilib olish",
  TRAFFIC_LIGHT: "Svetoforli chorraha",
  SLALOM: "Ilon izi (slalom)",
  PARALLEL: "Parallel to'xtab turish",
  RAILWAY: "Temir yo'l kesishmasi",
  ACCEL: "Tezlanish bo'lagi",
  EMERGENCY: "Favqulodda to'xtash",
  FINISH: "Finish",
};

export const EXERCISE_HINTS: Record<ExerciseCode, string> = {
  START: "Eshikni yoping, kamarni taqing (B), dvigatelni yurgizing (I), qo'l tormozini tushiring (Space) va chapga burilish ishorasini (Q) bering.",
  CROSSWALK: "Piyodalar o'tish joyiga sekin yaqinlashing. Piyoda bo'lsa, to'xtash chizig'idan oldin to'xtab, unga yo'l bering.",
  HILL: "Estakadaga chiqing va ko'tarilishdagi sariq zonada to'liq to'xtang. Keyin orqaga ketmasdan harakatni davom ettiring.",
  TURN90: "Tor yo'lakda chiziqlarni bosmasdan 90° ga buriling. Burilishdan oldin ishora bering.",
  BOX: "Maydonchada chiziqlarni bosmasdan qayrilib oling. Zarur bo'lsa orqaga yurishdan (R) foydalaning.",
  TRAFFIC_LIGHT: "Svetofor ishorasiga amal qiling. Qizilda to'xtash chizig'idan oldin to'xtang.",
  SLALOM: "Konuslarni navbatma-navbat chap va o'ng tomondan aylanib o'ting, ularga tegmang.",
  PARALLEL: "Bo'sh joydan o'tib to'xtang, so'ng orqaga yurib avtomobilni joyga parallel qo'ying va to'xtang.",
  RAILWAY: "Chiroqlar yonsa yoki shlagbaum tushsa, to'xtash chizig'idan oldin to'xtang. Poyezd o'tgach harakatlaning.",
  ACCEL: "Belgigacha tezlikni ko'rsatilgan qiymatga yetkazing, so'ng tezlikni xavfsiz kamaytiring.",
  EMERGENCY: "Tezlikni oshiring. Ekranda «STOP» ishorasi chiqqanda darhol to'liq tormozlang.",
  FINISH: "Finish maydonchasida to'xtang va qo'l tormozini ko'taring.",
};
