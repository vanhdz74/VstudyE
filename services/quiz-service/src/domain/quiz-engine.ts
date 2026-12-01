import type { QuizDirection, QuizOption, QuizQuestion } from "@studye/contracts";

export interface QuizItemRecord {
  id: string;
  sessionId: string;
  cardId: string;
  term: string;
  meaning: string;
  phonetic: string | null;
  roundNumber: number;
  queueOrder: number;
  questionDirection: "term_to_meaning" | "meaning_to_term";
  status: "pending" | "mastered" | "wrong_retry";
  attempts: number;
  wrongCount: number;
  masteredOnRound: number | null;
}

/**
 * Fisher-Yates unbiased shuffle.
 */
export function shuffleArray<T>(input: readonly T[], rng: () => number = Math.random): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function resolveItemDirection(
  sessionDirection: QuizDirection,
  rng: () => number = Math.random
): "term_to_meaning" | "meaning_to_term" {
  if (sessionDirection === "mixed") {
    return rng() < 0.5 ? "term_to_meaning" : "meaning_to_term";
  }
  return sessionDirection;
}

export function getAnswerLabel(item: Pick<QuizItemRecord, "term" | "meaning" | "questionDirection">): string {
  return item.questionDirection === "term_to_meaning" ? item.meaning : item.term;
}

export function getPromptLabel(item: Pick<QuizItemRecord, "term" | "meaning" | "questionDirection">): string {
  return item.questionDirection === "term_to_meaning" ? item.term : item.meaning;
}

/**
 * Build a 4-option multiple choice question (or fewer if total unique answers < 4).
 * Uses deterministic seeded shuffle per (item.id, item.roundNumber) so reloading mid-question
 * shows consistent options while still changing order on retry rounds!
 */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildQuizQuestion(
  currentItem: QuizItemRecord,
  allItems: readonly QuizItemRecord[],
  sourceLang: string,
  targetLang: string,
  optionCount = 4
): QuizQuestion {
  const rng = createSeededRng(`${currentItem.id}:r${currentItem.roundNumber}:a${currentItem.attempts}`);
  const correctLabel = getAnswerLabel(currentItem);
  const normalizedCorrect = correctLabel.trim().toLowerCase();

  const distractorPool = shuffleArray(
    allItems.filter((candidate) => candidate.id !== currentItem.id),
    rng
  );

  const options: QuizOption[] = [{ id: currentItem.id, label: correctLabel }];
  const seenLabels = new Set<string>([normalizedCorrect]);

  for (const candidate of distractorPool) {
    if (options.length >= optionCount) break;
    const candidateLabel =
      currentItem.questionDirection === "term_to_meaning" ? candidate.meaning : candidate.term;
    const norm = candidateLabel.trim().toLowerCase();
    if (seenLabels.has(norm)) continue;
    seenLabels.add(norm);
    options.push({ id: candidate.id, label: candidateLabel });
  }

  const shuffledOptions = shuffleArray(options, rng);

  return {
    itemId: currentItem.id,
    cardId: currentItem.cardId,
    prompt: getPromptLabel(currentItem),
    promptSubtext: currentItem.questionDirection === "term_to_meaning" ? currentItem.phonetic : null,
    promptLang: currentItem.questionDirection === "term_to_meaning" ? sourceLang : targetLang,
    direction: currentItem.questionDirection,
    options: shuffledOptions,
    roundNumber: currentItem.roundNumber,
    isRetryItem: currentItem.wrongCount > 0,
  };
}

export interface RoundTransitionResult {
  nextStatus: "active" | "completed";
  nextRound: number;
  roundJustFinished: boolean;
  retryItemsToRequeue: { itemId: string; queueOrder: number; roundNumber: number }[];
}

/**
 * Pure round-transition logic:
 * - If current round still has pending items -> stay in current round.
 * - If current round has 0 pending items:
 *    - If any item is in `wrong_retry` -> advance round, shuffle wrong items into new pending queue.
 *    - Otherwise -> session is completed!
 */
export function evaluateRoundTransition(
  allItems: readonly QuizItemRecord[],
  currentRound: number,
  rng: () => number = Math.random
): RoundTransitionResult {
  const remainingPending = allItems.filter(
    (item) => item.status === "pending" && item.roundNumber === currentRound
  );

  if (remainingPending.length > 0) {
    return {
      nextStatus: "active",
      nextRound: currentRound,
      roundJustFinished: false,
      retryItemsToRequeue: [],
    };
  }

  const wrongRetryItems = allItems.filter((item) => item.status === "wrong_retry");
  if (wrongRetryItems.length === 0) {
    return {
      nextStatus: "completed",
      nextRound: currentRound,
      roundJustFinished: true,
      retryItemsToRequeue: [],
    };
  }

  const nextRound = currentRound + 1;
  const shuffledRetries = shuffleArray(wrongRetryItems, rng);

  return {
    nextStatus: "active",
    nextRound,
    roundJustFinished: true,
    retryItemsToRequeue: shuffledRetries.map((item, idx) => ({
      itemId: item.id,
      queueOrder: idx,
      roundNumber: nextRound,
    })),
  };
}
