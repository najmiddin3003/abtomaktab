/** Savollar uchun protsedural yo'l vaziyati sahnalari spetsifikatsiyasi (yuqoridan ko'rinish). */

export type Arm = "N" | "S" | "E" | "W";
export type Maneuver = "straight" | "left" | "right" | "u" | "stop";
export type VehicleKind = "car" | "truck" | "bus" | "tram" | "moto" | "bicycle" | "police" | "ambulance" | "fire";
export type LightState = "red" | "yellow" | "green" | "red-yellow" | "flash-yellow" | "flash-green" | "off";

export interface SceneVehicle {
  id: string;
  kind?: VehicleKind;
  color?: string;
  /** Chorraha qaysi tomonidan yaqinlashmoqda */
  arm?: Arm;
  /** Bo'lak: 1 — eng o'ng (bordyur yonidagi) bo'lak */
  lane?: number;
  /** Chorraha chegarasigacha masofa (px) */
  dist?: number;
  /** Chorrahadan uzoqlashmoqda (chiqish bo'lagida) */
  away?: boolean;
  /** Erkin joylashuv (to'g'ri yo'l sahnalari uchun) */
  x?: number;
  y?: number;
  rot?: number;
  maneuver?: Maneuver;
  showPath?: boolean;
  signal?: "left" | "right" | "hazard";
  beacon?: boolean;
  label?: string;
  /** Asosiy (savoldagi) avtomobil — ajratib ko'rsatiladi */
  you?: boolean;
  /** Animatsiya rejimida harakatlanadi */
  move?: boolean;
  braking?: boolean;
}

export interface SceneLight {
  arm: Arm;
  state: LightState;
  /** Qo'shimcha seksiya (yashil strelka) */
  extra?: "right" | "left" | null;
  extraOn?: boolean;
  pedestrian?: boolean;
}

export interface SceneSign {
  arm?: Arm;
  code: string;
  value?: number;
  x?: number;
  y?: number;
  /** Chorraha tomonidagi o'ng yoki chap chekka */
  side?: "right" | "left";
  plate?: string;
}

export interface ScenePedestrian {
  x?: number;
  y?: number;
  arm?: Arm;
  /** Piyodalar o'tish joyidagi pozitsiya: 0..1 (yo'l kengligi bo'ylab) */
  t?: number;
  rot?: number;
  move?: boolean;
  child?: boolean;
}

export interface SceneSpec {
  layout: "cross" | "t" | "straight" | "railway" | "roundabout" | "regulator";
  /** T-chorrahada uchinchi yo'l tomoni */
  stem?: "S" | "N";
  lanesH?: number;
  lanesV?: number;
  centerLine?: "dashed" | "solid" | "double" | "none";
  centerLineV?: "dashed" | "solid" | "double" | "none";
  crosswalks?: Arm[];
  /** To'g'ri yo'l sahnasida piyodalar o'tish joyining x koordinatasi */
  crosswalkX?: number;
  stopLines?: Arm[];
  /** Asosiy yo'l: "H" — gorizontal, "V" — vertikal (chizmada qalinroq chegara bilan ko'rsatiladi) */
  mainRoad?: "H" | "V" | null;
  vehicles?: SceneVehicle[];
  lights?: SceneLight[];
  signs?: SceneSign[];
  pedestrians?: ScenePedestrian[];
  tramTracks?: "H" | "V" | null;
  railway?: { barrier: "up" | "down" | "none"; lights: "flash" | "off"; train?: boolean };
  regulator?: { pose: "arms-side" | "arm-up" | "right-forward"; facing: "front" | "side" | "back"; you?: "front" | "back" | "left" | "right" };
  night?: boolean;
  wet?: boolean;
  /** Animatsiya qilish (harakat va svetofor miltillashi) */
  animate?: boolean;
  caption?: string;
}
