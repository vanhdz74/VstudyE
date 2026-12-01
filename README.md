# StudyE — Nền Tảng Học Ngoại Ngữ (Flashcard & Quiz Microservices)

**StudyE** là ứng dụng web học ngoại ngữ theo phong cách Quizlet, được thiết kế chỉn chu theo kiến trúc **Microservice Monorepo**, sử dụng **Next.js (FE + BFF/API Gateway)**, **shadcn/ui**, **PostgreSQL** (Schema-per-Service) và chuẩn bị sẵn các điểm tích hợp để nhúng vào hệ sinh thái **VahizTech**.

## Tính năng giai đoạn 1
- **Flashcard 3D thông minh (`/flashcard`)**: Lật thẻ 3D mượt mà, phím tắt bàn phím (`Space`, `←`, `→`, `1`, `2`, `S`), phát âm đa ngôn ngữ qua Web Speech API (TTS), đảo mặt từ/nghĩa, xáo trộn, lọc thẻ chưa thuộc, lưu tiến độ xuống PostgreSQL.
- **Trắc nghiệm Random & Ôn lại câu sai (`/quiz`)**:
  - Nhập trực tiếp danh sách từ vựng & nghĩa (hỗ trợ `-`, `:`, `=`, `|`, Tab dán từ Excel/Google Sheets) kèm xem trước trực tiếp, hoặc chọn từ bộ từ đã lưu.
  - Chọn **đúng** -> vượt qua ngay.
  - Chọn **sai** -> hiện đáp án đúng và đưa vào hàng đợi ôn lại; sau khi chọn hết vòng hiện tại, tự động mở vòng tiếp theo (xáo trộn ngẫu nhiên lại các câu sai) cho đến khi trả lời đúng 100%.
- **Quản lý bộ từ vựng & Nhập hàng loạt (`/decks`)**: CRUD bộ từ và từng thẻ từ, nhập nhanh nhiều từ cùng lúc.
- **Sẵn sàng nhúng vào VahizTech (`/embed/flashcard`, `/embed/quiz`)**: Giao diện không header thừa, đồng bộ Light/Dark theme qua query param hoặc `postMessage`, phân tách multi-tenant qua header `X-VahizTech-Tenant` & `X-VahizTech-User-Id`.

## Cấu trúc thư mục
```
StudyE/
├── .agent/rules/ui-guidelines.md     # Quy chuẩn UI/UX tự nạp cho AI Agent
├── docs/
│   ├── ARCHITECTURE.md               # Tài liệu kiến trúc Microservice & tích hợp VahizTech
│   └── UI_GUIDELINES.md              # Tài liệu Design System (shadcn/ui)
├── apps/
│   └── web/                          # Next.js 15 FE (shadcn/ui) + BFF/API Gateway (:3001)
├── services/
│   ├── vocabulary-service/           # Microservice quản lý Deck/Cards & Bulk Import (:4001)
│   └── quiz-service/                 # Microservice Quiz Retry Engine & Flashcard Progress (:4002)
├── packages/
│   ├── contracts/                    # Shared DTOs, Zod schemas, Bulk Parser, VahizTech contracts
│   └── database/                     # PostgreSQL migrations (schema-per-service) & seed data
└── infrastructure/
    ├── docker/init-db.sql
    └── docker-compose.yml            # Full-stack Docker Compose
```

## Hướng dẫn khởi chạy nhanh

### Cách 1: Chạy local với PostgreSQL
1. Tạo file `.env` từ mẫu:
   ```bash
   cp .env.example .env
   ```
2. Cài đặt dependencies:
   ```bash
   pnpm install
   ```
3. Khởi động PostgreSQL qua Docker (cổng `5435`, tránh đụng cổng `5432`/`5433` trên máy) và tạo schema + dữ liệu mẫu:
   ```bash
   pnpm docker:db
   pnpm db:setup
   ```
4. Chạy đồng thời Web + Vocabulary Service + Quiz Service:
   ```bash
   pnpm dev
   ```
   - Web App: `http://localhost:3001`
   - Vocabulary Service: `http://localhost:4001/health`
   - Quiz Service: `http://localhost:4002/health`
   - Gateway Health: `http://localhost:3001/api/v1/health`

### Cách 2: Chạy toàn bộ bằng Docker Compose
```bash
pnpm docker:up
```
