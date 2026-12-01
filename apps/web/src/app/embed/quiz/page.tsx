import { EmbedShell } from "@/components/layout/embed-shell";
import { QuizWorkspace } from "@/components/quiz/quiz-workspace";

export default async function EmbedQuizPage({
  searchParams,
}: {
  searchParams: Promise<{ deckId?: string }>;
}) {
  const params = await searchParams;
  return (
    <EmbedShell route="/embed/quiz">
      <QuizWorkspace initialDeckId={params.deckId} embedMode />
    </EmbedShell>
  );
}
