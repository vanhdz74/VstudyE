import { z } from "zod";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "Tiếng Anh", speechLocale: "en-US" },
  { code: "vi", label: "Tiếng Việt", speechLocale: "vi-VN" },
  { code: "ja", label: "Tiếng Nhật", speechLocale: "ja-JP" },
  { code: "ko", label: "Tiếng Hàn", speechLocale: "ko-KR" },
  { code: "zh", label: "Tiếng Trung", speechLocale: "zh-CN" },
  { code: "fr", label: "Tiếng Pháp", speechLocale: "fr-FR" },
  { code: "de", label: "Tiếng Đức", speechLocale: "de-DE" },
  { code: "es", label: "Tiếng Tây Ban Nha", speechLocale: "es-ES" },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]["code"];

export const vocabCardInputSchema = z.object({
  term: z.string().trim().min(1, "Từ vựng không được để trống").max(255),
  meaning: z.string().trim().min(1, "Nghĩa không được để trống").max(500),
  phonetic: z.string().trim().max(120).optional().nullable(),
  example: z.string().trim().max(500).optional().nullable(),
  partOfSpeech: z.string().trim().max(60).optional().nullable(),
});

export type VocabCardInput = z.infer<typeof vocabCardInputSchema>;

export const createDeckSchema = z.object({
  title: z.string().trim().min(1, "Tên bộ từ không được để trống").max(160),
  description: z.string().trim().max(600).optional().default(""),
  sourceLang: z.string().trim().min(2).max(16).default("en"),
  targetLang: z.string().trim().min(2).max(16).default("vi"),
  cards: z.array(vocabCardInputSchema).optional().default([]),
});

export type CreateDeckInput = z.infer<typeof createDeckSchema>;

export const updateDeckSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(600).optional(),
  sourceLang: z.string().trim().min(2).max(16).optional(),
  targetLang: z.string().trim().min(2).max(16).optional(),
});

export type UpdateDeckInput = z.infer<typeof updateDeckSchema>;

export const bulkImportSchema = z.object({
  rawText: z.string().min(1, "Vui lòng nhập danh sách từ vựng"),
  delimiter: z.enum(["auto", "tab", "dash", "colon", "equals", "comma", "pipe"]).default("auto"),
  deckId: z.string().uuid().optional(),
  newDeckTitle: z.string().trim().min(1).max(160).optional(),
  sourceLang: z.string().trim().min(2).max(16).default("en"),
  targetLang: z.string().trim().min(2).max(16).default("vi"),
});

export type BulkImportInput = z.infer<typeof bulkImportSchema>;

export interface VocabCard {
  id: string;
  deckId: string;
  term: string;
  meaning: string;
  phonetic: string | null;
  example: string | null;
  partOfSpeech: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Deck {
  id: string;
  tenantId: string;
  ownerId: string;
  title: string;
  description: string;
  sourceLang: string;
  targetLang: string;
  cardCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeckWithCards extends Deck {
  cards: VocabCard[];
}

export interface ParseVocabResult {
  items: VocabCardInput[];
  invalidLines: { lineNumber: number; raw: string; reason: string }[];
}

/**
 * Pure parser for bulk vocabulary lists (supports tab from Excel/Sheets, -, :, =, |, ,).
 * Optional third segment is treated as phonetic/note (e.g. `ubiquitous - có mặt khắp nơi - /juːˈbɪk.wɪ.təs/`).
 */
export function parseVocabListText(
  rawText: string,
  delimiter: BulkImportInput["delimiter"] = "auto"
): ParseVocabResult {
  const lines = rawText.split(/\r?\n/);
  const items: VocabCardInput[] = [];
  const invalidLines: { lineNumber: number; raw: string; reason: string }[] = [];

  const splitLine = (line: string): string[] | null => {
    if (delimiter === "tab") return line.split("\t");
    if (delimiter === "pipe") return line.split("|");
    if (delimiter === "equals") return line.split("=");
    if (delimiter === "colon") return line.split(":");
    if (delimiter === "comma") return line.split(",");
    if (delimiter === "dash") return line.split(/\s+[-–—]\s+/);

    // Auto-detect priority: tab > pipe > spaced dash > equals > colon > comma
    if (line.includes("\t")) return line.split("\t");
    if (line.includes("|")) return line.split("|");
    if (/\s+[-–—]\s+/.test(line)) return line.split(/\s+[-–—]\s+/);
    if (line.includes("=")) return line.split("=");
    if (line.includes(":")) return line.split(":");
    if (line.includes(" - ")) return line.split(" - ");
    if (line.includes("-")) return line.split("-");
    if (line.includes(",")) return line.split(",");
    return null;
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return;

    // Strip leading numbering like "1. apple - quả táo" or "- apple - quả táo"
    const cleaned = trimmed.replace(/^(?:\d+[.)]\s+|•\s+)/, "");
    const parts = splitLine(cleaned);

    if (!parts || parts.length < 2) {
      invalidLines.push({
        lineNumber: idx + 1,
        raw: trimmed,
        reason: "Không tìm thấy dấu phân tách giữa từ vựng và nghĩa (dùng -, :, =, | hoặc Tab)",
      });
      return;
    }

    const term = (parts[0] ?? "").trim();
    const meaning = (parts[1] ?? "").trim();
    const phonetic = parts[2]?.trim() || null;
    const example = parts[3]?.trim() || null;

    if (!term || !meaning) {
      invalidLines.push({
        lineNumber: idx + 1,
        raw: trimmed,
        reason: "Thiếu từ vựng hoặc nghĩa",
      });
      return;
    }

    items.push({
      term,
      meaning,
      phonetic,
      example,
      partOfSpeech: null,
    });
  });

  return { items, invalidLines };
}
