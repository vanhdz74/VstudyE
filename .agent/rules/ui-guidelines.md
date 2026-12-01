---
description: Quy chuẩn thiết kế giao diện (UI/UX Guidelines) cho StudyE sử dụng Next.js + Tailwind CSS + shadcn/ui và tương thích nhúng vào hệ sinh thái VahizTech.
alwaysApply: true
---

# StudyE UI/UX Design Rules (shadcn/ui & VahizTech Standard)

Mọi giao diện, component và trang mới trong dự án **StudyE** phải tuân thủ nghiêm ngặt các quy tắc dưới đây để đảm bảo sự nhất quán, thẩm mỹ cao và sẵn sàng nhúng vào **VahizTech**.

## 1. Triết lý thiết kế (Learning-First Minimalism)
- **Tập trung vào nội dung học tập**: Loại bỏ nhiễu thị giác (visual clutter). Không lạm dụng hiệu ứng màu mè hay gradient chói; ưu tiên độ tương phản rõ ràng (WCAG AA tối thiểu 4.5:1) để người học đọc từ vựng lâu không mỏi mắt.
- **Phản hồi tức thì (Immediate Learning Feedback)**:
  - Đúng: Màu xanh lục (`emerald-600` / `--success`) kèm icon `CheckCircle2`, hiệu ứng phản hồi nhẹ.
  - Sai: Màu đỏ san hô (`rose-600` / `--destructive`) kèm icon `XCircle`, hiển thị rõ đáp án đúng và thông báo đã đưa vào hàng đợi làm lại cuối vòng.
  - Đang ôn lại (Retry Round): Màu hổ phách (`amber-600` / `--warning`) kèm badge phân biệt rõ vòng ôn tập (`Vòng ôn lại`).

## 2. Hệ thống màu sắc & Design Tokens (shadcn/ui Semantic Tokens)
- **Tuyệt đối không hardcode mã màu hex** (`#fff`, `#000`, `#3b82f6`) trực tiếp trong JSX/TSX.
- Luôn dùng **semantic CSS variables** của `shadcn/ui`:
  - Nền & bề mặt: `bg-background`, `bg-card`, `bg-muted`, `bg-popover`.
  - Chữ: `text-foreground`, `text-muted-foreground`, `text-card-foreground`.
  - Thương hiệu chính: `bg-primary` / `text-primary` (Indigo hiện đại `#4F46E5` ở light mode, `#818CF8` ở dark mode — dễ override qua CSS variables khi nhúng vào VahizTech).
  - Trạng thái học tập mở rộng: `--success`, `--warning`, `--destructive`, `--info`.
- Hỗ trợ đầy đủ cả **Light Mode** và **Dark Mode** thông qua class `.dark` và đồng bộ qua `postMessage` khi chạy trong `/embed`.

## 3. Typography & Hierarchy
- **Font chính**: `Plus Jakarta Sans` (hỗ trợ hoàn hảo tiếng Việt, Latin, giao diện sắc nét) với fallback `Inter`, system-ui.
- **Font monospace**: `JetBrains Mono` dành riêng cho phiên âm (IPA/Romaji), số đếm tiến độ, và phím tắt (`Space`, `1-4`, `Enter`).
- **Tỷ lệ chữ chuẩn**:
  - Tiêu đề trang (`h1`): `text-2xl sm:text-3xl font-bold tracking-tight`
  - Tiêu đề khu vực (`h2`): `text-lg font-semibold tracking-tight`
  - Mặt thẻ Flashcard (Từ vựng chính): `text-3xl sm:text-4xl font-bold tracking-tight text-center`
  - Văn bản thường: `text-sm leading-relaxed`
  - Nhãn phụ / metadata: `text-xs font-medium text-muted-foreground`

## 4. Layout, Spacing & Component Rules
- **Lưới 8px (8pt Grid)**: Sử dụng khoảng cách nhất quán (`gap-4`, `gap-6`, `p-4`, `p-6`, `space-y-6`).
- **Bo góc chuẩn**: Card & Container dùng `rounded-xl` (`--radius: 0.75rem`); Button & Input dùng `rounded-lg`; Badge dùng `rounded-full` hoặc `rounded-md`.
- **Component Primitives**: Mọi nút bấm, thẻ, input, dialog, tabs, progress bar, select, badge PHẢI sử dụng component từ `@/components/ui/*` (chuẩn `shadcn/ui` + Radix UI + `class-variance-authority` + `cn()`).
- **Icons**: Sử dụng duy nhất bộ icon `lucide-react` với kích thước nhất quán (`h-4 w-4` cho button/inline, `h-5 w-5` cho nav/header, `h-6 w-6` cho empty state/hero).
- **Responsive Mobile-First**: Thiết kế tốt từ mobile (`375px`) tới desktop (`1440px`), tối đa độ rộng nội dung học tập tập trung là `max-w-4xl` (Flashcard/Quiz) và `max-w-6xl` (Dashboard).

## 5. Trải nghiệm tương tác học tập (Micro-interactions & Keyboard-First)
- **Flashcard**:
  - Lật thẻ 3D mượt mà (`perspective-1000`, `transform-style: preserve-3d`, `duration-500`).
  - Hỗ trợ đầy đủ bàn phím: `Space` (lật thẻ), `←`/`→` (chuyển thẻ), `1` (Cần ôn), `2` (Đã nhớ), `A` (Đọc phát âm TTS).
- **Quiz (Trắc nghiệm Random & Retry Queue)**:
  - Hỗ trợ phím `1`, `2`, `3`, `4` chọn nhanh đáp án; `Enter` để chuyển câu tiếp theo.
  - Hiển thị rõ thanh tiến độ theo vòng (Round Progress), số câu đã vượt qua (Mastered) và số câu đang chờ làm lại (Retry Queue).
  - Sau khi chọn sai: khóa đáp án hiện tại, highlight đáp án đúng màu xanh + đáp án chọn sai màu đỏ, hiện nút "Câu tiếp theo" (hoặc Enter), đẩy câu đó vào danh sách ôn lại cuối vòng.

## 6. Quy chuẩn nhúng VahizTech (Embed-Ready Rules)
- Không dùng fixed positioning giả định full viewport khi đang ở trong route `/embed/*` (dùng container layout linh hoạt).
- Mọi route học tập cốt lõi đều có phiên bản không chrome (không Navbar/Footer) tại `/embed/flashcard` và `/embed/quiz`.
- Lắng nghe sự kiện `VAHIZTECH_SET_THEME` để đổi theme đồng bộ với trang chủ VahizTech, và phát sự kiện `STUDY_E_READY`, `STUDY_E_RESIZE`, `STUDY_E_QUIZ_COMPLETED` qua `window.postMessage`.
