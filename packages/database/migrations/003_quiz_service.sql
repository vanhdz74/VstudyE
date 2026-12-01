-- 003: Quiz & Flashcard Learning Microservice tables (schema: quiz_service)
CREATE TABLE IF NOT EXISTS quiz_service.quiz_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(100) NOT NULL DEFAULT 'vahiztech-default',
  user_id VARCHAR(120) NOT NULL DEFAULT 'guest-learner',
  deck_id UUID,
  title VARCHAR(160) NOT NULL,
  direction VARCHAR(32) NOT NULL DEFAULT 'term_to_meaning',
  source_lang VARCHAR(16) NOT NULL DEFAULT 'en',
  target_lang VARCHAR(16) NOT NULL DEFAULT 'vi',
  status VARCHAR(24) NOT NULL DEFAULT 'active',
  current_round INTEGER NOT NULL DEFAULT 1,
  total_items INTEGER NOT NULL DEFAULT 0,
  mastered_count INTEGER NOT NULL DEFAULT 0,
  total_attempts INTEGER NOT NULL DEFAULT 0,
  total_wrong_answers INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_sessions_tenant_user
  ON quiz_service.quiz_sessions (tenant_id, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS quiz_service.quiz_session_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES quiz_service.quiz_sessions(id) ON DELETE CASCADE,
  card_id UUID NOT NULL,
  term VARCHAR(255) NOT NULL,
  meaning VARCHAR(500) NOT NULL,
  phonetic VARCHAR(120),
  round_number INTEGER NOT NULL DEFAULT 1,
  queue_order INTEGER NOT NULL DEFAULT 0,
  question_direction VARCHAR(32) NOT NULL DEFAULT 'term_to_meaning',
  status VARCHAR(24) NOT NULL DEFAULT 'pending', -- pending | mastered | wrong_retry
  attempts INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  mastered_on_round INTEGER,
  last_answered_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_quiz_items_session_round_order
  ON quiz_service.quiz_session_items (session_id, status, round_number, queue_order);

CREATE TABLE IF NOT EXISTS quiz_service.flashcard_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(100) NOT NULL DEFAULT 'vahiztech-default',
  user_id VARCHAR(120) NOT NULL DEFAULT 'guest-learner',
  deck_id UUID NOT NULL,
  card_id UUID NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'new', -- new | learning | known
  review_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, user_id, deck_id, card_id)
);

CREATE INDEX IF NOT EXISTS idx_flashcard_reviews_lookup
  ON quiz_service.flashcard_reviews (tenant_id, user_id, deck_id);
