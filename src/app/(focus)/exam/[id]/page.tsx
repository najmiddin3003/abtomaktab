import type { Metadata } from "next";
import { TheoryExamRunner } from "@/features/theory/exam-runner";

export const metadata: Metadata = { title: "Nazariy imtihon" };

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TheoryExamRunner id={id} />;
}
