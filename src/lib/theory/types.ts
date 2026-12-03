import type { SceneSpec } from "@/components/scenes/types";

export type QStatus = "DRAFT" | "REVIEW" | "APPROVED" | "REJECTED" | "ARCHIVED";

export interface PublicQuestion {
  id: string;
  code: string;
  text: string;
  options: { id: string; text: string }[];
  scene: SceneSpec | null;
  signCode: string | null;
  signValue: number | null;
  imageUrl: string | null;
  animated: boolean;
  category: { slug: string; nameUz: string };
  status: QStatus;
  difficulty: number;
  /** Faqat imtihon yakunlangach yoki mashq rejimida javobdan keyin */
  correctOptionId?: string | null;
  explanation?: string;
  ruleRef?: string | null;
  source?: string | null;
}

export interface TheorySessionItem {
  position: number;
  selectedOptionId: string | null;
  isCorrect: boolean | null;
  question: PublicQuestion;
}

export interface TheorySessionView {
  id: string;
  mode: "EXAM" | "TICKET" | "FULL";
  pool: "VERIFIED" | "EDUCATIONAL";
  status: "IN_PROGRESS" | "FINISHED" | "EXPIRED" | "ABANDONED";
  ticketNo: number | null;
  questionCount: number;
  maxMistakes: number;
  durationSec: number;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  resultId: string | null;
  fullExamId: string | null;
  items: TheorySessionItem[];
}

export interface AnswerFeedback {
  correct: boolean;
  correctOptionId: string;
  explanation: string;
  ruleRef: string | null;
}
