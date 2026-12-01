import * as React from "react";
import { QuizWorkspace } from "@/components/quiz/quiz-workspace";

export default async function QuizPage({
  searchParams,
}: {
  searchParams: Promise<{ deckId?: string }>;
}) {
  const params = await searchParams;
  return <QuizWorkspace initialDeckId={params.deckId} />;
}
