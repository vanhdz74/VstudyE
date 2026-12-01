import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { createDatabasePool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../../.env"), override: true });

const SEED_DECKS = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    title: "IELTS Academic — Core Vocabulary",
    description: "Từ vựng học thuật thông dụng cho IELTS Reading & Writing band 7.0+.",
    sourceLang: "en",
    targetLang: "vi",
    cards: [
      {
        term: "resilient",
        meaning: "kiên cường, có khả năng phục hồi nhanh",
        phonetic: "/rɪˈzɪl.jənt/",
        example: "Local economies proved remarkably resilient after the downturn.",
        partOfSpeech: "adj",
      },
      {
        term: "ubiquitous",
        meaning: "có mặt ở khắp mọi nơi",
        phonetic: "/juːˈbɪk.wɪ.təs/",
        example: "Smartphones have become ubiquitous in modern classrooms.",
        partOfSpeech: "adj",
      },
      {
        term: "mitigate",
        meaning: "làm giảm nhẹ, xoa dịu hậu quả",
        phonetic: "/ˈmɪt.ɪ.ɡeɪt/",
        example: "Urban trees help mitigate the heat island effect.",
        partOfSpeech: "verb",
      },
      {
        term: "pragmatic",
        meaning: "thực tế, thực dụng",
        phonetic: "/præɡˈmæt.ɪk/",
        example: "We need a pragmatic approach to solving transit congestion.",
        partOfSpeech: "adj",
      },
      {
        term: "ephemeral",
        meaning: "thoáng qua, ngắn ngủi",
        phonetic: "/ɪˈfem.ər.əl/",
        example: "Social media trends are often ephemeral.",
        partOfSpeech: "adj",
      },
      {
        term: "catalyst",
        meaning: "chất xúc tác, động lực thúc đẩy",
        phonetic: "/ˈkæt.əl.ɪst/",
        example: "Remote work acted as a catalyst for digital collaboration tools.",
        partOfSpeech: "noun",
      },
      {
        term: "coherent",
        meaning: "mạch lạc, chặt chẽ",
        phonetic: "/kəʊˈhɪə.rənt/",
        example: "She presented a coherent argument supported by recent data.",
        partOfSpeech: "adj",
      },
      {
        term: "scrutinize",
        meaning: "xem xét kỹ lưỡng, kiểm tra cẩn thận",
        phonetic: "/ˈskruː.tɪ.naɪz/",
        example: "Auditors will scrutinize the quarterly expense report.",
        partOfSpeech: "verb",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    title: "Tiếng Nhật N5 — Giao Tiếp Hằng Ngày",
    description: "Các từ vựng cơ bản JLPT N5 kèm cách đọc Romaji giúp làm quen nhanh.",
    sourceLang: "ja",
    targetLang: "vi",
    cards: [
      {
        term: "ありがとう",
        meaning: "cảm ơn",
        phonetic: "arigatou",
        example: "助けてくれてありがとう。",
        partOfSpeech: "phrase",
      },
      {
        term: "勉強 (べんきょう)",
        meaning: "học tập",
        phonetic: "benkyou",
        example: "毎日日本語を勉強します。",
        partOfSpeech: "noun",
      },
      {
        term: "友達 (ともだち)",
        meaning: "bạn bè",
        phonetic: "tomodachi",
        example: "週末に友達と映画を見ます。",
        partOfSpeech: "noun",
      },
      {
        term: "時間 (じかん)",
        meaning: "thời gian",
        phonetic: "jikan",
        example: "時間がありません。",
        partOfSpeech: "noun",
      },
      {
        term: "食べる (たべる)",
        meaning: "ăn",
        phonetic: "taberu",
        example: "朝ごはんを食べます。",
        partOfSpeech: "verb",
      },
      {
        term: "新しい (あたらしい)",
        meaning: "mới",
        phonetic: "atarashii",
        example: "新しい本を買いました。",
        partOfSpeech: "adj",
      },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    title: "Tiếng Hàn Sơ Cấp — Chủ Đề Đời Sống",
    description: "Bộ từ vựng tiếng Hàn TOPIK I phổ biến trong sinh hoạt và công việc.",
    sourceLang: "ko",
    targetLang: "vi",
    cards: [
      {
        term: "안녕하세요",
        meaning: "xin chào",
        phonetic: "annyeonghaseyo",
        example: "안녕하세요, 만나서 반갑습니다.",
        partOfSpeech: "phrase",
      },
      {
        term: "감사합니다",
        meaning: "cảm ơn (trang trọng)",
        phonetic: "gamsahamnida",
        example: "도와주셔서 감사합니다.",
        partOfSpeech: "phrase",
      },
      {
        term: "공부하다",
        meaning: "học bài",
        phonetic: "gongbuhada",
        example: "도서관에서 한국어를 공부해요.",
        partOfSpeech: "verb",
      },
      {
        term: "약속",
        meaning: "cuộc hẹn, lời hứa",
        phonetic: "yaksok",
        example: "오늘 저녁에 친구와 약속이 있어요.",
        partOfSpeech: "noun",
      },
      {
        term: "날씨",
        meaning: "thời tiết",
        phonetic: "nalssi",
        example: "오늘 날씨가 정말 좋아요.",
        partOfSpeech: "noun",
      },
      {
        term: "행복하다",
        meaning: "hạnh phúc",
        phonetic: "haengbokhada",
        example: "가족과 함께 있어서 행복해요.",
        partOfSpeech: "adj",
      },
    ],
  },
];

async function seed() {
  const pool = createDatabasePool();
  try {
    for (const deck of SEED_DECKS) {
      const existing = await pool.query(
        "SELECT id FROM vocab_service.decks WHERE id = $1",
        [deck.id]
      );

      if (existing.rowCount && existing.rowCount > 0) {
        console.log(`[db:seed] Deck already exists, skipping: ${deck.title}`);
        continue;
      }

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query(
          `INSERT INTO vocab_service.decks (id, tenant_id, owner_id, title, description, source_lang, target_lang)
           VALUES ($1, 'vahiztech-default', 'guest-learner', $2, $3, $4, $5)`,
          [deck.id, deck.title, deck.description, deck.sourceLang, deck.targetLang]
        );

        for (let i = 0; i < deck.cards.length; i++) {
          const card = deck.cards[i]!;
          await client.query(
            `INSERT INTO vocab_service.vocab_cards (deck_id, term, meaning, phonetic, example, part_of_speech, position)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [deck.id, card.term, card.meaning, card.phonetic, card.example, card.partOfSpeech, i]
          );
        }

        await client.query("COMMIT");
        console.log(`[db:seed] Seeded deck: ${deck.title} (${deck.cards.length} cards)`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    }
    console.log("[db:seed] Completed.");
  } finally {
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("[db:seed] Failed:", err);
  process.exit(1);
});
