# StudyE — Kiến Trúc Microservice & Hướng Dẫn Nhúng VahizTech

## 1. Tổng quan kiến trúc

**StudyE** được thiết kế theo mô hình **Microservices Monorepo** (sử dụng `pnpm workspaces`), phân tách rạch ròi ranh giới nghiệp vụ (Bounded Contexts) và dữ liệu (Schema-per-Service trên PostgreSQL):

```mermaid
flowchart LR
    VahizTech["VahizTech Host (Future Embed / SSO)"] -.->|"iframe / postMessage / Reverse Proxy + Headers"| Web
    User["Người học (Browser)"] --> Web["apps/web (Next.js FE + BFF / API Gateway :3000)"]

    Web -->|"REST /api/v1/decks, /import"| VocabSvc["services/vocabulary-service (:4001)"]
    Web -->|"REST /api/v1/quiz, /flashcard"| QuizSvc["services/quiz-service (:4002)"]
    QuizSvc -.->|"Internal HTTP (lấy cards khi tạo session từ Deck)"| VocabSvc

    VocabSvc --> PG_Vocab[("PostgreSQL\nschema: vocab_service")]
    QuizSvc --> PG_Quiz[("PostgreSQL\nschema: quiz_service")]
```

## 2. Phân chia Service & Trách nhiệm

| Thành phần | Port | Công nghệ | Trách nhiệm cốt lõi | Database Schema |
|---|---|---|---|---|
| `apps/web` | `3000` | Next.js 15 (App Router), React 19, Tailwind CSS, `shadcn/ui` | Giao diện người dùng (Dashboard, Flashcard, Quiz, Bulk Import, Embed routes) + **BFF / API Gateway** (`/api/v1/*`) chuẩn hóa header VahizTech & định tuyến microservice | Không truy cập DB trực tiếp |
| `services/vocabulary-service` | `4001` | TypeScript, Hono, `pg`, Zod | Quản lý bộ từ vựng (`decks`), thẻ từ (`vocab_cards`), trình phân tích nhập nhanh danh sách từ vựng (`BulkVocabParser`) | `vocab_service` |
| `services/quiz-service` | `4002` | TypeScript, Hono, `pg`, Zod | Quản lý phiên trắc nghiệm (`quiz_sessions`), **Quiz Retry Engine** (random từng vòng, đúng qua câu, sai đưa vào hàng đợi làm lại sau khi hết vòng), lưu trạng thái học Flashcard (`flashcard_reviews`) | `quiz_service` |
| `packages/contracts` | — | TypeScript, Zod | Shared DTOs, API Envelope, Validation schemas, VahizTech Embed/Auth contracts | — |
| `packages/database` | — | PostgreSQL (`pg`) | Quản lý SQL migrations (schema-per-service) và seed data mẫu đa ngôn ngữ | Toàn bộ cluster |

## 3. Thuật toán Quiz Retry Queue (Đúng qua — Sai hết vòng làm lại)

Thuật toán nằm tại `services/quiz-service/src/domain/quiz-engine.ts`:
1. **Khởi tạo Vòng 1**: Toàn bộ từ vựng (từ Deck hoặc danh sách người dùng dán trực tiếp) được xáo trộn ngẫu nhiên bằng **Fisher-Yates Shuffle**.
2. **Sinh phương án trắc nghiệm (4 đáp án)**: Gồm 1 đáp án đúng + tối đa 3 đáp án nhiễu ngẫu nhiên từ cùng tập từ (không trùng lặp nghĩa).
3. **Xử lý trả lời**:
   - **Chọn ĐÚNG**: Đánh dấu mục `status = 'mastered'`, tăng `mastered_count`, chuyển ngay sang câu kế tiếp trong vòng.
   - **Chọn SAI**: Đánh dấu mục `status = 'wrong_retry'`, tăng `wrong_count`, trả về đáp án đúng để người học ghi nhớ, và đưa câu này vào danh sách chờ ôn lại cuối vòng. Người học vẫn tiếp tục đi hết các câu còn lại của vòng hiện tại.
4. **Kết thúc một vòng**:
   - Nếu không còn câu nào `wrong_retry` -> Phiên học chuyển sang `completed`, trả về thống kê chi tiết (số vòng, tỷ lệ đúng lần đầu, danh sách từ cần chú ý).
   - Nếu còn câu `wrong_retry` -> Tăng `current_round`, reset các câu sai thành `pending` ở vòng mới và **xáo trộn ngẫu nhiên lại** để người học làm lại cho đến khi đúng 100%!

## 4. Chuẩn bị tích hợp vào VahizTech

StudyE đã xây dựng sẵn các điểm nối (integration seams) để nhúng vào hệ sinh thái **VahizTech** mà không phải viết lại:
1. **Multi-tenant & User Context Headers**:
   - Next.js BFF tự động trích xuất & chuyển tiếp `X-VahizTech-Tenant`, `X-VahizTech-User-Id`, `X-Request-Id` xuống mọi microservice.
   - Tất cả bảng dữ liệu cốt lõi đều có cột `tenant_id` và `owner_id`/`user_id` kèm index.
2. **Embed Routes (Không Header/Footer thừa)**:
   - `/embed/flashcard?deckId=<uuid>&theme=light|dark&tenant=vahiztech`
   - `/embed/quiz?deckId=<uuid>&theme=light|dark&tenant=vahiztech`
3. **PostMessage Bridge (`apps/web/src/lib/vahiztech-bridge.ts`)**:
   - Nhận sự kiện từ VahizTech: `VAHIZTECH_SET_THEME`, `VAHIZTECH_SET_CONTEXT`.
   - Phát sự kiện về VahizTech: `STUDY_E_READY`, `STUDY_E_QUIZ_COMPLETED`, `STUDY_E_FLASHCARD_PROGRESS`.
4. **BasePath & Reverse Proxy Ready**:
   - `next.config.ts` hỗ trợ `NEXT_PUBLIC_BASE_PATH` để dễ dàng mount tại `https://vahiztech.com/apps/studye`.
