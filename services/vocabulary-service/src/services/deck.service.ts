import {
  parseVocabListText,
  type BulkImportInput,
  type CreateDeckInput,
  type Deck,
  type DeckWithCards,
  type TenantContext,
  type UpdateDeckInput,
  type VocabCard,
  type VocabCardInput,
} from "@studye/contracts";
import type { DeckRepository } from "../repositories/deck.repository.js";

export interface BulkImportResult {
  deck: DeckWithCards;
  importedCount: number;
  invalidLines: { lineNumber: number; raw: string; reason: string }[];
}

export class DeckService {
  constructor(private readonly repo: DeckRepository) {}

  listDecks(ctx: TenantContext, search?: string): Promise<Deck[]> {
    return this.repo.listDecks(ctx, search);
  }

  getDeck(ctx: TenantContext, deckId: string): Promise<DeckWithCards | null> {
    return this.repo.getDeckWithCards(ctx, deckId);
  }

  createDeck(ctx: TenantContext, input: CreateDeckInput): Promise<DeckWithCards> {
    return this.repo.createDeck(ctx, input);
  }

  updateDeck(ctx: TenantContext, deckId: string, input: UpdateDeckInput): Promise<Deck | null> {
    return this.repo.updateDeck(ctx, deckId, input);
  }

  deleteDeck(ctx: TenantContext, deckId: string): Promise<boolean> {
    return this.repo.deleteDeck(ctx, deckId);
  }

  addCards(ctx: TenantContext, deckId: string, cards: VocabCardInput[]): Promise<VocabCard[] | null> {
    return this.repo.addCards(ctx, deckId, cards);
  }

  updateCard(
    ctx: TenantContext,
    deckId: string,
    cardId: string,
    input: Partial<VocabCardInput>
  ): Promise<VocabCard | null> {
    return this.repo.updateCard(ctx, deckId, cardId, input);
  }

  deleteCard(ctx: TenantContext, deckId: string, cardId: string): Promise<boolean> {
    return this.repo.deleteCard(ctx, deckId, cardId);
  }

  async bulkImport(ctx: TenantContext, input: BulkImportInput): Promise<BulkImportResult> {
    const parsed = parseVocabListText(input.rawText, input.delimiter);
    if (parsed.items.length === 0) {
      throw new Error("Không phân tích được từ vựng hợp lệ nào từ danh sách đã nhập.");
    }

    if (input.deckId) {
      const added = await this.repo.addCards(ctx, input.deckId, parsed.items);
      if (!added) {
        throw new Error("Không tìm thấy bộ từ vựng đích để thêm thẻ.");
      }
      const updatedDeck = await this.repo.getDeckWithCards(ctx, input.deckId);
      if (!updatedDeck) {
        throw new Error("Không tìm thấy bộ từ vựng sau khi cập nhật.");
      }
      return {
        deck: updatedDeck,
        importedCount: added.length,
        invalidLines: parsed.invalidLines,
      };
    }

    const title =
      input.newDeckTitle?.trim() ||
      `Bộ từ nhập nhanh (${new Date().toLocaleDateString("vi-VN")})`;

    const created = await this.repo.createDeck(ctx, {
      title,
      description: `Tạo từ danh sách nhập nhanh (${parsed.items.length} từ vựng).`,
      sourceLang: input.sourceLang,
      targetLang: input.targetLang,
      cards: parsed.items,
    });

    return {
      deck: created,
      importedCount: created.cards.length,
      invalidLines: parsed.invalidLines,
    };
  }
}
