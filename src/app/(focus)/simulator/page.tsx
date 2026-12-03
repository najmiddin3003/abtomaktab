import type { Metadata } from "next";
import { SimulatorLoader } from "@/features/simulator/simulator-loader";
import type { PracticalModeT } from "@/lib/practical/types";

export const metadata: Metadata = { title: "3D simulyator" };

const MODES: PracticalModeT[] = ["TRAINING", "EXERCISE", "EXAM", "FULL"];
const BACK: Record<PracticalModeT, string> = { TRAINING: "/practical", EXERCISE: "/practical/exercises", EXAM: "/practical/exam", FULL: "/full-exam" };

export default async function SimulatorPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const raw = typeof sp.mode === "string" ? sp.mode.toUpperCase() : "TRAINING";
  const mode = (MODES as string[]).includes(raw) ? (raw as PracticalModeT) : "TRAINING";
  const exercise = typeof sp.exercise === "string" && /^[A-Z0-9_]{2,20}$/.test(sp.exercise) ? sp.exercise : undefined;
  const fullExamId = typeof sp.fullExam === "string" && /^[a-f0-9]{24}$/i.test(sp.fullExam) ? sp.fullExam : undefined;
  return <SimulatorLoader key={`${mode}-${exercise ?? ""}`} mode={mode} exerciseCode={exercise} fullExamId={fullExamId} backHref={BACK[mode]} />;
}
