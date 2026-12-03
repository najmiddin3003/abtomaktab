import type { TrackConfig } from "./types";

/**
 * Standart o'quv avtodromi: soat mili bo'yicha yopiq aylana + qayrilish maydonchasi va finish.
 * Haqiqiy imtihon markazi xaritasi emas — mashqlar tartibi va o'lchamlari o'quv maqsadida tanlangan.
 * Real avtodrom talablari: lex.uz/docs/-6787886 (administrator tekshiradi).
 */
export const DEFAULT_TRACK: TrackConfig = {
  slug: "oquv-avtodrom",
  name: "O'quv avtodromi (standart)",
  version: 1,
  roadWidth: 7,
  speedLimitKmh: 40,
  modules: [
    { type: "START", length: 20 },
    { type: "CROSSWALK", length: 30, crosswalkAt: 20 },
    { type: "HILL", approach: 8, ramp: 12, top: 8, height: 1.6, stopZoneAt: 8 },
    { type: "TURN90", dir: "right", legA: 14, legB: 14, width: 5 },
    { type: "TRAFFIC_LIGHT", length: 45, stopLineAt: 22 },
    { type: "SLALOM", length: 46, cones: 5, spacing: 7, firstConeAt: 9 },
    { type: "TURN", dir: "right", radius: 12, angle: 90 },
    { type: "PARALLEL", length: 36, bayAt: 12, bayLength: 7, bayWidth: 2.7, timeLimitSec: 150 },
    { type: "RAILWAY", length: 40, railAt: 24 },
    { type: "STRAIGHT", length: 10 },
    { type: "TURN", dir: "right", radius: 12, angle: 90 },
    { type: "ACCEL", length: 45, markerAt: 32, targetKmh: 30 },
    { type: "EMERGENCY", length: 40, minKmh: 20, triggerFrom: 10, triggerTo: 22 },
    { type: "BOX", dir: "right", offset: 10, depth: 7.5 },
    { type: "FINISH", length: 22 },
  ],
};
