import type { Pool } from "pg";
import type {
  CreateDeckInput,
  Deck,
  DeckWithCards,
  TenantContext,
  UpdateDeckInput,
  VocabCard,
  VocabCardInput,
} from "@studye/contracts";

interface DeckRow {
  id: string;
  tenant_id: string;
  owner_id: string;
  title: string;
  description: string;
  source_lang: string;
  target_lang: string;
  card_count: string;
  created_at: Date;
  updated_at: Date;
}

interface CardRow {
  id: string;
  deck_id: string;
  term: string;
  meaning: string;
  phonetic: string | null;
  example: string | null;
  part_of_speech: string | null;
  position: number;
  created_at: Date;
  updated_at: Date;
}

function mapDeck(row: DeckRow): Deck {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    sourceLang: row.source_lang,
    targetLang: row.target_lang,
    cardCount: Number(row.card_count || 0),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapCard(row: CardRow): VocabCard {
  return {
    id: row.id,
    deckId: row.deck_id,
    term: row.term,
    meaning: row.meaning,
    phonetic: row.phonetic,
    example: row.example,
    partOfSpeech: row.part_of_speech,
    position: row.position,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export class DeckRepository {
  constructor(private readonly pool: Pool) {}

  async listDecks(ctx: TenantContext, search?: string): Promise<Deck[]> {
    const params: unknown[] = [ctx.tenantId];
    let searchSql = "";
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      searchSql = ` AND (d.title ILIKE $2 OR d.description ILIKE $2)`;
    }

    const res = await this.pool.query<DeckRow>(
      `SELECT d.*, COUNT(c.id)::text AS card_count
       FROM vocab_service.decks d
       LEFT JOIN vocab_service.vocab_cards c ON c.deck_id = d.id
       WHERE d.tenant_id = $1 ${searchSql}
       GROUP BY d.id
       ORDER BY d.updated_at DESC`,
      params
    );

    return res.rows.map(mapDeck);
  }

  async getDeckWithCards(ctx: TenantContext, deckId: string): Promise<DeckWithCards | null> {
    const deckRes = await this.pool.query<DeckRow>(
      `SELECT d.*, COUNT(c.id)::text AS card_count
       FROM vocab_service.decks d
       LEFT JOIN vocab_service.vocab_cards c ON c.deck_id = d.id
       WHERE d.id = $1 AND d.tenant_id = $2
       GROUP BY d.id`,
      [deckId, ctx.tenantId]
    );

    const deckRow = deckRes.rows[0];
    if (!deckRow) return null;

    const cardsRes = await this.pool.query<CardRow>(
      `SELECT *
       FROM vocab_service.vocab_cards
       WHERE deck_id = $1
       ORDER BY position ASC, created_at ASC`,
      [deckId]
    );

    return {
      ...mapDeck(deckRow),
      cards: cardsRes.rows.map(mapCard),
    };
  }

  async createDeck(ctx: TenantContext, input: CreateDeckInput): Promise<DeckWithCards> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const deckRes = await client.query<DeckRow>(
        `INSERT INTO vocab_service.decks (tenant_id, owner_id, title, description, source_lang, target_lang)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *, '0'::text AS card_count`,
        [ctx.tenantId, ctx.userId, input.title, input.description, input.sourceLang, input.targetLang]
      );
      const deck = deckRes.rows[0]!;

      const insertedCards: VocabCard[] = [];
      for (let i = 0; i < input.cards.length; i++) {
        const card = input.cards[i]!;
        const cardRes = await client.query<CardRow>(
          `INSERT INTO vocab_service.vocab_cards (deck_id, term, meaning, phonetic, example, part_of_speech, position)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            deck.id,
            card.term,
            card.meaning,
            card.phonetic ?? null,
            card.example ?? null,
            card.partOfSpeech ?? null,
            i,
          ]
        );
        insertedCards.push(mapCard(cardRes.rows[0]!));
      }

      await client.query("COMMIT");
      return {
        ...mapDeck({ ...deck, card_count: String(insertedCards.length) }),
        cards: insertedCards,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async updateDeck(
    ctx: TenantContext,
    deckId: string,
    input: UpdateDeckInput
  ): Promise<Deck | null> {
    const res = await this.pool.query<DeckRow>(
      `UPDATE vocab_service.decks
       SET title = COALESCE($3, title),
           description = COALESCE($4, description),
           source_lang = COALESCE($5, source_lang),
           target_lang = COALESCE($6, target_lang),
           updated_at = NOW()
       WHERE id = $1 AND tenant_id = $2
       RETURNING *, (
         SELECT COUNT(*)::text FROM vocab_service.vocab_cards WHERE deck_id = vocab_service.decks.id
       ) AS card_count`,
      [
        deckId,
        ctx.tenantId,
        input.title ?? null,
        input.description ?? null,
        input.sourceLang ?? null,
        input.targetLang ?? null,
      ]
    );
    const row = res.rows[0];
    return row ? mapDeck(row) : null;
  }

  async deleteDeck(ctx: TenantContext, deckId: string): Promise<boolean> {
    const res = await this.pool.query(
      `DELETE FROM vocab_service.decks WHERE id = $1 AND tenant_id = $2`,
      [deckId, ctx.tenantId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async addCards(
    ctx: TenantContext,
    deckId: string,
    cards: VocabCardInput[]
  ): Promise<VocabCard[] | null> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const deckCheck = await client.query(
        `SELECT id FROM vocab_service.decks WHERE id = $1 AND tenant_id = $2`,
        [deckId, ctx.tenantId]
      );
      if (!deckCheck.rowCount) {
        await client.query("ROLLBACK");
        return null;
      }

      const maxPosRes = await client.query<{ max_pos: number | null }>(
        `SELECT MAX(position) AS max_pos FROM vocab_service.vocab_cards WHERE deck_id = $1`,
        [deckId]
      );
      let pos = (maxPosRes.rows[0]?.max_pos ?? -1) + 1;

      const inserted: VocabCard[] = [];
      for (const card of cards) {
        const res = await client.query<CardRow>(
          `INSERT INTO vocab_service.vocab_cards (deck_id, term, meaning, phonetic, example, part_of_speech, position)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            deckId,
            card.term,
            card.meaning,
            card.phonetic ?? null,
            card.example ?? null,
            card.partOfSpeech ?? null,
            pos++,
          ]
        );
        inserted.push(mapCard(res.rows[0]!));
      }

      await client.query(`UPDATE vocab_service.decks SET updated_at = NOW() WHERE id = $1`, [deckId]);
      await client.query("COMMIT");
      return inserted;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async updateCard(
    ctx: TenantContext,
    deckId: string,
    cardId: string,
    input: Partial<VocabCardInput>
  ): Promise<VocabCard | null> {
    const res = await this.pool.query<CardRow>(
      `UPDATE vocab_service.vocab_cards c
       SET term = COALESCE($4, c.term),
           meaning = COALESCE($5, c.meaning),
           phonetic = COALESCE($6, c.phonetic),
           example = COALESCE($7, c.example),
           part_of_speech = COALESCE($8, c.part_of_speech),
           updated_at = NOW()
       FROM vocab_service.decks d
       WHERE c.id = $1 AND c.deck_id = $2 AND d.id = c.deck_id AND d.tenant_id = $3
       RETURNING c.*`,
      [
        cardId,
        deckId,
        ctx.tenantId,
        input.term ?? null,
        input.meaning ?? null,
        input.phonetic ?? null,
        input.example ?? null,
        input.partOfSpeech ?? null,
      ]
    );

    const row = res.rows[0];
    return row ? mapCard(row) : null;
  }

  async deleteCard(ctx: TenantContext, deckId: string, cardId: string): Promise<boolean> {
    const res = await this.pool.query(
      `DELETE FROM vocab_service.vocab_cards c
       USING vocab_service.decks d
       WHERE c.id = $1 AND c.deck_id = $2 AND d.id = c.deck_id AND d.tenant_id = $3`,
      [cardId, deckId, ctx.tenantId]
    );
    return (res.rowCount ?? 0) > 0;
  }
}
