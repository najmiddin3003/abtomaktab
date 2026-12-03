/**
 * Boshqaruv kiritmalari: klaviatura va sensorli ekran. Analog qiymatlar (gaz, tormoz, rul)
 * tugmalar bosilganda silliq o'zgaradi — real pedal va rulga yaqinroq his beradi.
 */
export interface InputState {
  throttleKey: boolean;
  brakeKey: boolean;
  leftKey: boolean;
  rightKey: boolean;
  clutchKey: boolean;
  throttle: number;
  brake: number;
  steer: number;
  clutch: number;
  /** Sensorli boshqaruvdan to'g'ridan-to'g'ri qiymatlar (null — ishlatilmaydi) */
  touchSteer: number | null;
  touchThrottle: number | null;
  touchBrake: number | null;
}

export function createInput(): InputState {
  return { throttleKey: false, brakeKey: false, leftKey: false, rightKey: false, clutchKey: false, throttle: 0, brake: 0, steer: 0, clutch: 0, touchSteer: null, touchThrottle: null, touchBrake: null };
}

const approach = (v: number, target: number, rate: number, dt: number) => (v < target ? Math.min(target, v + rate * dt) : Math.max(target, v - rate * dt));

/** Har kadrda analog qiymatlarni yangilash */
export function updateInput(s: InputState, dt: number) {
  s.throttle = s.touchThrottle ?? approach(s.throttle, s.throttleKey ? 1 : 0, s.throttleKey ? 1.6 : 4, dt);
  s.brake = s.touchBrake ?? approach(s.brake, s.brakeKey ? 1 : 0, s.brakeKey ? 2.5 : 5, dt);
  const steerTarget = (s.leftKey ? 1 : 0) - (s.rightKey ? 1 : 0);
  // Rulni qo'yib yuborsa — markazga qaytadi
  s.steer = s.touchSteer ?? approach(s.steer, steerTarget, steerTarget === 0 ? 1.8 : 1.1, dt);
  // Mufta: bosish tez, qo'yib yuborish sekinroq (0.7 s) — silliq qo'zg'alish uchun
  s.clutch = approach(s.clutch, s.clutchKey ? 1 : 0, s.clutchKey ? 6 : 1.4, dt);
}

export type ActionKey =
  | "ignition"
  | "belt"
  | "signalLeft"
  | "signalRight"
  | "hazard"
  | "handbrake"
  | "lights"
  | "wipers"
  | "horn"
  | "camera"
  | "door"
  | "gearP"
  | "gearR"
  | "gearN"
  | "gearD"
  | "gear1"
  | "gear2"
  | "gear3"
  | "gear4"
  | "gear5"
  | "pause"
  | "fullscreen";

export const KEYMAP: Record<string, ActionKey> = {
  KeyI: "ignition",
  KeyB: "belt",
  KeyQ: "signalLeft",
  KeyE: "signalRight",
  KeyZ: "hazard",
  KeyX: "hazard",
  Space: "handbrake",
  KeyL: "lights",
  KeyV: "wipers",
  KeyH: "horn",
  KeyC: "camera",
  KeyO: "door",
  KeyP: "gearP",
  KeyR: "gearR",
  KeyN: "gearN",
  KeyF: "gearD",
  Digit1: "gear1",
  Digit2: "gear2",
  Digit3: "gear3",
  Digit4: "gear4",
  Digit5: "gear5",
  Escape: "pause",
  F11: "fullscreen",
};

export const CONTROLS_HELP: [string, string][] = [
  ["W / ↑", "Gaz"],
  ["S / ↓", "Tormoz"],
  ["A D / ← →", "Rul"],
  ["I", "Dvigatel (START/STOP)"],
  ["B", "Xavfsizlik kamari"],
  ["O", "Eshik"],
  ["Space", "Qo'l tormozi"],
  ["Q / E", "Chap / o'ng burilish ishorasi"],
  ["Z", "Avariya ishorasi"],
  ["P R N F", "AT: P, R, N, D"],
  ["1–5, Shift", "MT: uzatmalar, mufta"],
  ["L / V / H", "Faralar / tozalagich / signal"],
  ["C", "Kamera"],
  ["Esc", "Pauza"],
];
