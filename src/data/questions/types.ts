import type { SceneSpec } from "@/components/scenes/types";

export interface SeedQuestion {
  code: string;
  cat: string;
  d: 1 | 2 | 3;
  text: string;
  options: string[];
  correct: number;
  expl: string;
  ref: string;
  scene?: SceneSpec;
  sign?: string;
  signValue?: number;
  animated?: boolean;
}

export const SOURCE_EDU = "AVTOEXAM 3D — mustaqil tuzilgan o'quv savollari";
