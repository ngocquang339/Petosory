---
description: Bắt buộc kiểm tra, đọc và tuân thủ các skill đã cài trong .agents/skills/ trước khi thực hiện mọi tác vụ.
---

# Quy tắc Bắt buộc: Luôn Làm Theo Skill Đã Cài

Trước khi bắt tay vào **bất kỳ** công việc nào trong dự án `d:\Petosory_Web` (thiết kế UI/UX, viết code, sửa lỗi, refactor, review, hay thao tác Git), agent **BẮT BUỘC** phải:

1. **Xác định skill phù hợp** trong thư mục `.agents/skills/` theo bảng tham chiếu bên dưới.
2. **Đọc trực tiếp file `SKILL.md`** của skill liên quan bằng `read_file` **trước khi** đề xuất thiết kế, chỉnh sửa code hoặc trả lời.
3. **Tuân thủ đúng quy trình** được quy định trong `SKILL.md` đó (ví dụ: không nhảy cóc sang viết code khi skill yêu cầu lập kế hoạch hoặc viết test trước).
4. **Nêu rõ trong phản hồi** những skill đã đọc và áp dụng cho tác vụ vừa làm.

## Bản đồ Skill ưu tiên theo loại công việc

- **Định vị & Tra cứu Mã nguồn (Bắt buộc dùng trước khi đọc toàn dự án)**: `graphify` (khi `graphify-out/graph.json` đã tồn tại, **ưu tiên tra cứu qua bản đồ** bằng `graphify outline <file>`, `graphify def <symbol>`, `graphify callers <symbol>`, `graphify importers <file>`, hoặc `graphify query "<câu hỏi>"` để định vị chính xác `file:line` cần sửa thay vì đọc dàn trải toàn bộ dự án; sau khi thêm/sửa nhiều file code thì chạy `graphify update` để đồng bộ bản đồ).
- **Khởi đầu & Lập kế hoạch**: `using-superpowers`, `using-agent-skills`, `brainstorming`, `writing-plans`, `planning-and-task-breakdown`
- **Thiết kế UI / UX & Giao diện**: `ui-ux-pro-max`, `frontend-ui-engineering`, `ui-styling`, `design-system`, `accessibility-engineering`
- **Viết code & Tối giản**: `ponytail`, `incremental-implementation`, `api-and-interface-design`
- **Gỡ lỗi & Kiểm thử**: `systematic-debugging`, `debugging-and-error-recovery`, `test-driven-development`, `browser-testing-with-devtools`
- **Kiểm tra & Hoàn tất**: `verification-before-completion`, `code-review-and-quality`, `ponytail-review`, `git-workflow-and-versioning`

## Quy tắc phụ trợ
- Không commit thư mục `.agents/` và `graphify-out/` lên Git trừ khi người dùng yêu cầu.
- Luôn chạy kiểm chứng thực tế (như `npm run build` hoặc test liên quan) trước khi kết luận hoàn thành.
