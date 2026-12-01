# StudyE — Quy Chuẩn Giao Diện (UI/UX Guidelines)

> Tài liệu này được đồng bộ với `.agent/rules/ui-guidelines.md` để cả đội ngũ phát triển và AI Agent luôn tạo ra giao diện nhất quán theo chuẩn `shadcn/ui` và sẵn sàng tích hợp vào **VahizTech**.

## 1. Kiến trúc Design System
- **UI Framework**: Tailwind CSS + `shadcn/ui` (Radix UI primitives + `cva` + `tailwind-merge`).
- **Iconography**: `lucide-react`.
- **Typography**: `Plus Jakarta Sans` (UI & Tiếng Việt) + `JetBrains Mono` (IPA, phím tắt, bộ đếm).
- **Color Palette (Semantic Tokens)**:
  | Token | Light Mode | Dark Mode | Mục đích |
  |---|---|---|---|
  | `--primary` | Indigo 600 (`239 84% 60%`) | Indigo 400 (`234 89% 74%`) | CTA chính, trạng thái active, brand |
  | `--success` | Emerald 600 (`160 84% 39%`) | Emerald 400 (`158 64% 52%`) | Đáp án đúng, thẻ đã thuộc |
  | `--warning` | Amber 500 (`38 92% 50%`) | Amber 400 (`43 96% 56%`) | Hàng đợi làm lại (Retry Queue), đang ôn |
  | `--destructive` | Rose 600 (`347 77% 50%`) | Rose 500 (`350 89% 60%`) | Đáp án sai, hành động xóa |
  | `--background` | Slate 50 (`210 40% 98%`) | Slate 950 (`222 47% 7%`) | Nền ứng dụng |
  | `--card` | White (`0 0% 100%`) | Slate 900 (`222 47% 11%`) | Mặt thẻ, panel nội dung |

## 2. Cấu trúc Component
```
apps/web/src/components/
├── ui/          # shadcn/ui primitives (Button, Card, Input, Textarea, Badge, Progress, Dialog, Tabs, Select...)
├── layout/      # AppShell, Navbar, EmbedShell, ThemeToggle, ServiceHealthBadge
├── deck/        # DeckCard, DeckEditorDialog, BulkImportBox
├── flashcard/   # FlashcardDeckView, FlipCard3D, FlashcardControls
└── quiz/        # QuickListInput, QuizSetupPanel, QuizRunner, QuizSummary
```

## 3. Quy ước phím tắt (Keyboard-First)
- **Flashcard**: `Space` (Lật thẻ), `←` / `→` (Trước / Sau), `1` (Cần ôn), `2` (Đã thuộc), `S` (Phát âm).
- **Quiz**: `1`–`4` (Chọn đáp án), `Enter` (Qua câu tiếp theo).

## 4. Tích hợp Theme với VahizTech
Khi nhúng vào VahizTech qua iframe hoặc Reverse Proxy, host app có thể truyền:
- Query param: `/embed/quiz?theme=dark&tenant=vahiztech&deckId=...`
- Hoặc `postMessage`: `{ type: "VAHIZTECH_SET_THEME", payload: { theme: "dark" } }`
