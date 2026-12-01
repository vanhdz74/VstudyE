import * as React from "react";
import { FlashcardWorkspace } from "@/components/flashcard/flashcard-workspace";

export default async function FlashcardPage({
  searchParams,
}: {
  searchParams: Promise<{ deckId?: string }>;
}) {
  const params = await searchParams;
  return <FlashcardWorkspace initialDeckId={params.deckId} />;
}
