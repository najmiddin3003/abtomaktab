/**
 * O'quv avtomobillari katalogi (sof ma'lumot — server va brauzer uchun umumiy).
 *
 * Bu modellar O'zbekistonda avtomaktablarda keng tarqalgan B/C-sinf sedanlarga o'lchamlari bo'yicha
 * YAQIN, lekin hech qaysi real avtomobil yoki brendning nusxasi EMAS: nomlari original, logotip yo'q.
 * Ko'rinishi — logotipsiz umumiy sedan 3D modeli (CC BY 4.0, muallifi: credits.ts), har bir turning
 * o'lchamlariga moslashtiriladi; model yuklanmasa, quyidagi profil bo'yicha protsedural kuzov chiziladi.
 * Fizika qiymatlari ta'lim simulyatori uchun soddalashtirilgan.
 *
 * Koordinatalar: avtomobil markazi (o'qlar o'rtasi) — boshlang'ich nuqta, +z — oldinga, +y — yuqoriga.
 * Kuzov profili [z, y] nuqtalari yon tomondan ko'rinishni tasvirlaydi.
 */

export type VehicleId = "compact" | "classic" | "modern";
export const VEHICLE_IDS = ["compact", "classic", "modern"] as const satisfies readonly VehicleId[];
export const DEFAULT_VEHICLE: VehicleId = "classic";

type P = [number, number];

export interface BodyStyle {
  color: string;
  colorName: string;
  /** Ostona (pastki chiziq) balandligi */
  sill: number;
  /** Old bamper pastki burchagi, old yuz yuqorisi, kapot oldi */
  noseLow: P;
  noseTop: P;
  hoodFront: P;
  /** Old oyna asosi (kapot orqasi) */
  cowl: P;
  roofFront: P;
  roofRear: P;
  /** Orqa oyna asosi (yukxona qopqog'i boshi) */
  deck: P;
  tailTop: P;
  tailLow: P;
  /** Tomning old-orqa o'rtasidagi qavariqligi (m) */
  roofBulge: number;
  /** Profil burchaklarining yumaloqligi (0..1) */
  round: number;
  /** Salon shishasining kuzovdan torayishi (har tomondan, m) */
  tumblehome: number;
  /** B-ustun markazi (z) */
  bPillarZ: number;
  /** C-ustunning yon oynaga kirib turgan qismi (m) — keng C-ustun */
  cPillarWidth: number;
  headlight: { w: number; h: number; y: number; x: number; tilt: number };
  taillight: { w: number; h: number; y: number; x: number };
  grille: { w: number; h: number; y: number };
  /** Bamperlardagi qora qoplama chizig'i */
  lowerTrim: boolean;
  /** Yon tomondagi xrom/qora molding balandligi (0 — yo'q) */
  sideMoldingY: number;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  summary: string;
  mass: number;
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  /** G'ildiraklar markazlari orasidagi ko'ndalang masofa (koleya) */
  track: number;
  wheelRadius: number;
  maxSteer: number;
  steerRate: number;
  finalDrive: number;
  gearsMT: number[];
  gearsAT: number[];
  reverseRatio: number;
  /** AT: uzatmalarni avtomatik almashtirish tezliklari (km/soat) */
  atShiftUp: number[];
  idleRpm: number;
  maxRpm: number;
  stallRpm: number;
  /** Dvigatel momenti egri chizig'ining ko'paytiruvchisi */
  torqueScale: number;
  brakeDecel: number;
  handbrakeDecel: number;
  rollingCoef: number;
  dragArea: number;
  g: number;
  body: BodyStyle;
}

const COMMON = {
  maxSteer: 0.6,
  steerRate: 1.6,
  gearsAT: [3.6, 2.2, 1.45, 1.05, 0.83, 0.68],
  reverseRatio: 3.3,
  atShiftUp: [18, 34, 52, 72, 95],
  idleRpm: 800,
  maxRpm: 6200,
  stallRpm: 450,
  brakeDecel: 8.5,
  handbrakeDecel: 4.0,
  rollingCoef: 0.015,
  g: 9.81,
};

export const VEHICLES: Record<VehicleId, VehicleSpec> = {
  compact: {
    ...COMMON,
    id: "compact",
    name: "Ixcham sedan",
    summary: "Kalta va yengil, qisqa baza — tor joyda boshqarish oson.",
    mass: 1150,
    length: 4.31,
    width: 1.71,
    height: 1.505,
    wheelbase: 2.48,
    track: 1.46,
    wheelRadius: 0.3,
    finalDrive: 4.18,
    gearsMT: [3.55, 1.95, 1.28, 0.95, 0.76],
    torqueScale: 1.0,
    dragArea: 0.33 * 2.05,
    body: {
      color: "#b9c0c9",
      colorName: "kumush",
      sill: 0.37,
      noseLow: [2.12, 0.4],
      noseTop: [2.155, 0.6],
      hoodFront: [1.95, 0.82],
      cowl: [0.9, 0.98],
      roofFront: [0.02, 1.5],
      roofRear: [-0.9, 1.47],
      deck: [-1.38, 1.05],
      tailTop: [-2.0, 1.02],
      tailLow: [-2.155, 0.44],
      roofBulge: 0.06,
      round: 1,
      tumblehome: 0.1,
      bPillarZ: -0.12,
      cPillarWidth: 0.2,
      headlight: { w: 0.4, h: 0.16, y: 0.72, x: 0.55, tilt: 0.45 },
      taillight: { w: 0.32, h: 0.18, y: 0.86, x: 0.6 },
      grille: { w: 0.62, h: 0.12, y: 0.6 },
      lowerTrim: false,
      sideMoldingY: 0.56,
    },
  },
  classic: {
    ...COMMON,
    id: "classic",
    name: "Klassik sedan",
    summary: "Keng salon va uzun yukxona — avtomaktablarda eng ko'p uchraydigan turdagi sedan.",
    mass: 1190,
    length: 4.48,
    width: 1.735,
    height: 1.514,
    wheelbase: 2.62,
    track: 1.48,
    wheelRadius: 0.31,
    finalDrive: 4.1,
    gearsMT: [3.55, 2.05, 1.3, 0.95, 0.76],
    torqueScale: 0.97,
    dragArea: 0.33 * 2.1,
    body: {
      color: "#f1f2ef",
      colorName: "oq",
      sill: 0.36,
      noseLow: [2.2, 0.38],
      noseTop: [2.24, 0.66],
      hoodFront: [2.1, 0.8],
      cowl: [0.98, 0.96],
      roofFront: [0.1, 1.51],
      roofRear: [-0.98, 1.49],
      deck: [-1.52, 1.0],
      tailTop: [-2.13, 0.98],
      tailLow: [-2.24, 0.42],
      roofBulge: 0.03,
      round: 0.3,
      tumblehome: 0.09,
      bPillarZ: -0.2,
      cPillarWidth: 0.16,
      headlight: { w: 0.42, h: 0.13, y: 0.7, x: 0.56, tilt: 0.3 },
      taillight: { w: 0.4, h: 0.14, y: 0.84, x: 0.58 },
      grille: { w: 0.86, h: 0.16, y: 0.58 },
      lowerTrim: true,
      sideMoldingY: 0,
    },
  },
  modern: {
    ...COMMON,
    id: "modern",
    name: "Zamonaviy sedan",
    summary: "Keng kuzov va turbo dvigatel — tezlanishi kuchliroq.",
    mass: 1130,
    length: 4.47,
    width: 1.73,
    height: 1.47,
    wheelbase: 2.6,
    track: 1.49,
    wheelRadius: 0.32,
    finalDrive: 3.95,
    gearsMT: [3.73, 2.05, 1.32, 0.97, 0.78],
    torqueScale: 1.15,
    dragArea: 0.3 * 2.05,
    body: {
      color: "#3b4c63",
      colorName: "to'q ko'k",
      sill: 0.38,
      noseLow: [2.21, 0.38],
      noseTop: [2.235, 0.68],
      hoodFront: [2.1, 0.84],
      cowl: [0.92, 1.0],
      roofFront: [0.14, 1.47],
      roofRear: [-0.72, 1.45],
      deck: [-1.64, 1.06],
      tailTop: [-2.16, 1.05],
      tailLow: [-2.235, 0.45],
      roofBulge: 0.04,
      round: 0.8,
      tumblehome: 0.11,
      bPillarZ: -0.16,
      cPillarWidth: 0.24,
      headlight: { w: 0.48, h: 0.08, y: 0.76, x: 0.55, tilt: 0.55 },
      taillight: { w: 0.46, h: 0.08, y: 0.95, x: 0.52 },
      grille: { w: 0.7, h: 0.2, y: 0.55 },
      lowerTrim: true,
      sideMoldingY: 0,
    },
  },
};

export function isVehicleId(v: unknown): v is VehicleId {
  return typeof v === "string" && (VEHICLE_IDS as readonly string[]).includes(v);
}

export function getVehicleSpec(id: string | null | undefined): VehicleSpec {
  return isVehicleId(id) ? VEHICLES[id] : VEHICLES[DEFAULT_VEHICLE];
}

/** Simulyatordagi minimal burilish diametri (tashqi g'ildirak bo'yicha, m) */
export function turningDiameter(s: VehicleSpec): number {
  return 2 * (s.wheelbase / Math.tan(s.maxSteer) + s.track / 2);
}
