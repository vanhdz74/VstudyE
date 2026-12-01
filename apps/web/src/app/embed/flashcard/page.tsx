import { EmbedShell } from "@/components/layout/embed-shell";
import { FlashcardWorkspace } from "@/components/flashcard/flashcard-workspace";

export default async function EmbedFlashcardPage({
  searchParams,
}: {
  searchParams: Promise<{ deckId?: string }>;
}) {
  const params = await searchParams;
  return (
    <EmbedShell route="/embed/flashcard">
      <FlashcardWorkspace initialDeckId={params.deckId} embedMode />
    </EmbedShell>
  );
}
