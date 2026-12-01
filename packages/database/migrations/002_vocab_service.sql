-- 002: Vocabulary Microservice tables (schema: vocab_service)
CREATE TABLE IF NOT EXISTS vocab_service.decks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(100) NOT NULL DEFAULT 'vahiztech-default',
  owner_id VARCHAR(120) NOT NULL DEFAULT 'guest-learner',
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  source_lang VARCHAR(16) NOT NULL DEFAULT 'en',
  target_lang VARCHAR(16) NOT NULL DEFAULT 'vi',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_decks_tenant_owner
  ON vocab_service.decks (tenant_id, owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS vocab_service.vocab_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id UUID NOT NULL REFERENCES vocab_service.decks(id) ON DELETE CASCADE,
  term VARCHAR(255) NOT NULL,
  meaning VARCHAR(500) NOT NULL,
  phonetic VARCHAR(120),
  example VARCHAR(500),
  part_of_speech VARCHAR(60),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vocab_cards_deck_position
  ON vocab_service.vocab_cards (deck_id, position ASC, created_at ASC);
