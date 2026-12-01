import test from "node:test";
import assert from "node:assert/strict";
import { DeckService } from "./deck.service.js";
import type { DeckRepository } from "../repositories/deck.repository.js";
import type { CreateDeckInput, DeckWithCards, TenantContext } from "@studye/contracts";

test("DeckService.bulkImport creates a deck from parsed vocabulary lines", async () => {
  let capturedTitle = "";

  const mockRepo = {
    createDeck: async (_ctx: TenantContext, input: CreateDeckInput): Promise<DeckWithCards> => {
      capturedTitle = input.title;
      return {
        id: "deck-1",
        tenantId: "vahiztech-default",
        ownerId: "user-1",
        title: input.title,
        description: input.description,
        sourceLang: input.sourceLang,
        targetLang: input.targetLang,
        cardCount: input.cards.length,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        cards: input.cards.map((c, idx) => ({
          id: `card-${idx}`,
          deckId: "deck-1",
          term: c.term,
          meaning: c.meaning,
          phonetic: c.phonetic ?? null,
          example: c.example ?? null,
          partOfSpeech: c.partOfSpeech ?? null,
          position: idx,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
      };
    },
  } as unknown as DeckRepository;

  const service = new DeckService(mockRepo);
  const result = await service.bulkImport(
    { tenantId: "vahiztech-default", userId: "user-1", requestId: "req-1" },
    {
      rawText: "apple - quả táo\nbanana : quả chuối\ncherry = quả anh đào",
      delimiter: "auto",
      newDeckTitle: "Fruits",
      sourceLang: "en",
      targetLang: "vi",
    }
  );

  assert.equal(result.importedCount, 3);
  assert.equal(result.invalidLines.length, 0);
  assert.equal(capturedTitle, "Fruits");
  assert.equal(result.deck.cards[1]?.meaning, "quả chuối");
});
