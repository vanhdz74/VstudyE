import {
  DEFAULT_TENANT_ID,
  DEFAULT_USER_ID,
  VAHIZTECH_HEADERS,
  type ApiResponse,
  type BulkImportInput,
  type CreateDeckInput,
  type CreateQuizSessionInput,
  type Deck,
  type DeckWithCards,
  type FlashcardDeckProgress,
  type FlashcardReviewStatus,
  type QuizSessionState,
  type ServiceHealth,
  type SubmitQuizAnswerInput,
  type SubmitQuizAnswerResponse,
  type VocabCard,
  type VocabCardInput,
} from "@studye/contracts";
import { getBasePath } from "./utils";

let activeTenantId =
  process.env.NEXT_PUBLIC_VAHIZTECH_DEFAULT_TENANT || DEFAULT_TENANT_ID;
let activeUserId = DEFAULT_USER_ID;

export function setClientTenantContext(ctx: { tenantId?: string; userId?: string }) {
  if (ctx.tenantId) activeTenantId = ctx.tenantId;
  if (ctx.userId) activeUserId = ctx.userId;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${getBasePath()}/api/v1${path}`;
  const headers = new Headers(init?.headers);
  headers.set("content-type", "application/json");
  headers.set(VAHIZTECH_HEADERS.TENANT_ID, activeTenantId);
  headers.set(VAHIZTECH_HEADERS.USER_ID, activeUserId);

  const res = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
  });

  const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!json) {
    throw new Error(`Lỗi kết nối máy chủ (${res.status})`);
  }
  if (!json.success) {
    throw new Error(json.error?.message || "Yêu cầu thất bại");
  }
  return json.data;
}

export interface GatewayHealth {
  gateway: "healthy";
  services: {
    vocabulary: ServiceHealth;
    quiz: ServiceHealth;
  };
  timestamp: string;
}

export const studyeApi = {
  getHealth(): Promise<GatewayHealth> {
    return request<GatewayHealth>("/health");
  },

  listDecks(query?: string): Promise<Deck[]> {
    const qs = query ? `?q=${encodeURIComponent(query)}` : "";
    return request<Deck[]>(`/decks${qs}`);
  },

  getDeck(id: string): Promise<DeckWithCards> {
    return request<DeckWithCards>(`/decks/${id}`);
  },

  createDeck(input: CreateDeckInput): Promise<DeckWithCards> {
    return request<DeckWithCards>("/decks", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  deleteDeck(id: string): Promise<{ deleted: boolean; id: string }> {
    return request(`/decks/${id}`, { method: "DELETE" });
  },

  addCards(deckId: string, cards: VocabCardInput[]): Promise<VocabCard[]> {
    return request<VocabCard[]>(`/decks/${deckId}/cards`, {
      method: "POST",
      body: JSON.stringify({ cards }),
    });
  },

  deleteCard(deckId: string, cardId: string): Promise<{ deleted: boolean }> {
    return request(`/decks/${deckId}/cards/${cardId}`, { method: "DELETE" });
  },

  bulkImport(input: BulkImportInput): Promise<{
    deck: DeckWithCards;
    importedCount: number;
    invalidLines: { lineNumber: number; raw: string; reason: string }[];
  }> {
    return request("/import", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  createQuizSession(input: CreateQuizSessionInput): Promise<QuizSessionState> {
    return request<QuizSessionState>("/quiz/sessions", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  getQuizSession(sessionId: string): Promise<QuizSessionState> {
    return request<QuizSessionState>(`/quiz/sessions/${sessionId}`);
  },

  submitQuizAnswer(
    sessionId: string,
    input: SubmitQuizAnswerInput
  ): Promise<SubmitQuizAnswerResponse> {
    return request<SubmitQuizAnswerResponse>(`/quiz/sessions/${sessionId}/answer`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  getFlashcardProgress(deckId: string): Promise<FlashcardDeckProgress> {
    return request<FlashcardDeckProgress>(`/flashcard/progress/${deckId}`);
  },

  recordFlashcardReview(
    deckId: string,
    cardId: string,
    status: FlashcardReviewStatus
  ): Promise<FlashcardDeckProgress> {
    return request<FlashcardDeckProgress>("/flashcard/reviews", {
      method: "POST",
      body: JSON.stringify({ deckId, cardId, status }),
    });
  },
};
