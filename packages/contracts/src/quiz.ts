import { z } from "zod";
import { vocabCardInputSchema } from "./vocabulary.js";

export const quizDirectionSchema = z.enum(["term_to_meaning", "meaning_to_term", "mixed"]);
export type QuizDirection = z.infer<typeof quizDirectionSchema>;

export const createQuizSessionSchema = z
  .object({
    deckId: z.string().uuid().optional(),
    title: z.string().trim().max(160).optional(),
    direction: quizDirectionSchema.default("term_to_meaning"),
    sourceLang: z.string().trim().min(2).max(16).default("en"),
    targetLang: z.string().trim().min(2).max(16).default("vi"),
    /**
     * Inline custom list of vocab pairs (for quick quiz without requiring a saved deck first).
     */
    customItems: z.array(vocabCardInputSchema).min(2, "Cần ít nhất 2 từ vựng để tạo trắc nghiệm").optional(),
  })
  .refine((data) => Boolean(data.deckId) || Boolean(data.customItems && data.customItems.length >= 2), {
    message: "Cần chọn bộ từ (deckId) hoặc nhập tối thiểu 2 từ vựng (customItems)",
  });

export type CreateQuizSessionInput = z.infer<typeof createQuizSessionSchema>;

export const submitQuizAnswerSchema = z.object({
  itemId: z.string().uuid(),
  selectedOptionId: z.string().min(1),
});

export type SubmitQuizAnswerInput = z.infer<typeof submitQuizAnswerSchema>;

export const flashcardReviewStatusSchema = z.enum(["new", "learning", "known"]);
export type FlashcardReviewStatus = z.infer<typeof flashcardReviewStatusSchema>;

export const recordFlashcardReviewSchema = z.object({
  deckId: z.string().uuid(),
  cardId: z.string().uuid(),
  status: flashcardReviewStatusSchema,
});

export type RecordFlashcardReviewInput = z.infer<typeof recordFlashcardReviewSchema>;

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestion {
  itemId: string;
  cardId: string;
  prompt: string;
  promptSubtext: string | null;
  promptLang: string;
  direction: "term_to_meaning" | "meaning_to_term";
  options: QuizOption[];
  roundNumber: number;
  isRetryItem: boolean;
}

export interface QuizProgress {
  currentRound: number;
  totalItems: number;
  masteredCount: number;
  roundTotal: number;
  roundCompleted: number;
  retryQueueCount: number;
  totalAttempts: number;
  totalWrongAnswers: number;
}

export interface QuizItemSummary {
  itemId: string;
  term: string;
  meaning: string;
  attempts: number;
  wrongCount: number;
  masteredOnRound: number | null;
}

export interface QuizSessionState {
  id: string;
  deckId: string | null;
  title: string;
  direction: QuizDirection;
  sourceLang: string;
  targetLang: string;
  status: "active" | "completed";
  progress: QuizProgress;
  currentQuestion: QuizQuestion | null;
  summary: QuizItemSummary[] | null;
  createdAt: string;
  completedAt: string | null;
}

export interface SubmitQuizAnswerResponse {
  isCorrect: boolean;
  correctOptionId: string;
  correctAnswerLabel: string;
  selectedOptionId: string;
  movedToRetryQueue: boolean;
  roundJustFinished: boolean;
  nextRoundNumber: number | null;
  retryCountForNextRound: number;
  session: QuizSessionState;
}

export interface FlashcardDeckProgress {
  deckId: string;
  reviews: Record<
    string,
    {
      status: FlashcardReviewStatus;
      reviewCount: number;
      lastReviewedAt: string;
    }
  >;
}
