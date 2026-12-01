import {
  VAHIZTECH_HEADERS,
  type ApiResponse,
  type DeckWithCards,
  type TenantContext,
} from "@studye/contracts";
import { env } from "../config/env.js";

/**
 * Internal microservice-to-microservice HTTP client for Vocabulary Service.
 * Ensures quiz-service never reaches across into vocab_service's database schema directly.
 */
export class VocabularyServiceClient {
  constructor(private readonly baseUrl: string = env.vocabServiceUrl) {}

  async getDeck(ctx: TenantContext, deckId: string): Promise<DeckWithCards | null> {
    const res = await fetch(`${this.baseUrl}/api/v1/decks/${deckId}`, {
      headers: {
        [VAHIZTECH_HEADERS.TENANT_ID]: ctx.tenantId,
        [VAHIZTECH_HEADERS.USER_ID]: ctx.userId,
        [VAHIZTECH_HEADERS.REQUEST_ID]: ctx.requestId,
      },
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`vocabulary-service returned ${res.status} while fetching deck ${deckId}`);
    }

    const json = (await res.json()) as ApiResponse<DeckWithCards>;
    if (!json.success) {
      throw new Error(json.error.message);
    }
    return json.data;
  }
}
