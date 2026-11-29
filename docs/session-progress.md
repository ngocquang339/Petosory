# Petosory — Nhật Ký Tiến Độ & Handoff

**Cập nhật lần cuối:** `2026-11-30 00:10`
**Workspace mở IDE:** [Petosory-Dev.code-workspace](file:///d:/WorkSpace/Petosory-Dev.code-workspace) (Multi-root: `Petosory` + `Base-Ban_Hang_Online`)

---

## 1. Đã Hoàn Thành

### 1.1. Skills & Extensions đã cài vào `Petosory`
- `github/spec-kit` (`specify init --integration agy --script ps`) → [.specify/](file:///d:/WorkSpace/Petosory/.specify) + `speckit-*` trong [.agents/skills/](file:///d:/WorkSpace/Petosory/.agents/skills)
- `pbakaus/impeccable` → [.agent/skills/impeccable/](file:///d:/WorkSpace/Petosory/.agent/skills/impeccable) + [.agents/hooks.json](file:///d:/WorkSpace/Petosory/.agents/hooks.json)
- `mattpocock/skills` (39 skills), `DietrichGebert/ponytail` (6 skills), `microsoft/playwright-cli` (`playwright-cli`), `sickn33/agentic-awesome-skills` (12 skills phù hợp stack).

### 1.2. Tài liệu kiến trúc 2 dự án
- [architecture-petosory.md](file:///d:/WorkSpace/Petosory/docs/architecture-petosory.md)
- [architecture-base-ban-hang-online.md](file:///d:/WorkSpace/Petosory/docs/architecture-base-ban-hang-online.md)

### 1.3. Phase 1 — Feature-Based & Auth Thật (Đã xong & Build Pass)
- **Backend (`com.petplatform`):**
  - Tái cấu trúc sang `common/` (`config`, `security`, `exception`, `util`) và `feature/` (`auth`, `user`, `catalog`, `spa`, `order`).
  - Thêm `spring-boot-starter-mail` vào [pom.xml](file:///d:/WorkSpace/Petosory/backend/pom.xml) và cấu hình JWT/OTP/Google/Lockout trong [application.yml](file:///d:/WorkSpace/Petosory/backend/src/main/resources/application.yml).
  - Triển khai [SecurityConfig.java](file:///d:/WorkSpace/Petosory/backend/src/main/java/com/petplatform/common/config/SecurityConfig.java), [JwtService.java](file:///d:/WorkSpace/Petosory/backend/src/main/java/com/petplatform/common/security/JwtService.java), [JwtAuthenticationFilter.java](file:///d:/WorkSpace/Petosory/backend/src/main/java/com/petplatform/common/security/JwtAuthenticationFilter.java).
  - Triển khai [AuthService.java](file:///d:/WorkSpace/Petosory/backend/src/main/java/com/petplatform/feature/auth/service/AuthService.java) & [AuthController.java](file:///d:/WorkSpace/Petosory/backend/src/main/java/com/petplatform/feature/auth/controller/AuthController.java): BCrypt, OTP Email (`email_otp_tokens`), Refresh Token rotation (`user_sessions`), Brute-force lock (5 lần / 15 phút), Google OAuth2 (`/api/auth/google`), Forgot/Reset/Change Password, `/api/auth/me`.
- **Frontend (`src/`):**
  - Thêm alias `@/` trong [vite.config.js](file:///d:/WorkSpace/Petosory/vite.config.js).
  - Tái cấu trúc toàn bộ 62 file sang `src/app/`, `src/shared/`, `src/features/*`.
  - Nối [apiClient.js](file:///d:/WorkSpace/Petosory/src/shared/api/apiClient.js) (auto refresh token 401), [authService.js](file:///d:/WorkSpace/Petosory/src/features/auth/services/authService.js), [AuthContext.jsx](file:///d:/WorkSpace/Petosory/src/features/auth/context/AuthContext.jsx), [ProtectedRoute.jsx](file:///d:/WorkSpace/Petosory/src/features/auth/components/ProtectedRoute.jsx).
- **Trạng thái kiểm tra:** `mvn -q compile` pass; `npx.cmd oxlint src` 0 errors; `npm.cmd run build` pass.

---

## 2. Quyết Định Chờ Team Thảo Luận (Open Decision)
- **Hiển thị thông tin khách hàng cho Shop/Spa Owner:** Chốt với team xem `Petosory` sẽ **che/mask SĐT & địa chỉ chi tiết** (chuẩn Shopee) hay **hiển thị đầy đủ** (như `Base-Ban_Hang_Online`).

---

## 3. Việc Làm Tiếp Theo (Ngày Mai)
Bắt đầu **Phase 2: Catalog Nâng Cao, Biến Thể Sản Phẩm, Tồn Kho/Lô Hàng & Sổ Địa Chỉ**:
1. Backend (`feature/catalog`, `feature/user`): Entities/Repos/Services/Controllers cho `Category`, `ProductVariant` (SKU, giá, tồn kho, giảm giá theo thời gian), `ProductImage`, `InventoryLog` (lô hàng, `expiresAt`, cảnh báo hết hạn), `UserAddress` (sổ địa chỉ).
2. Frontend (`features/catalog`, `features/user`): Giao diện chọn biến thể ở `ProductDetailPage`, quản lý biến thể & nhập/xuất/lô hàng cho Owner, và Sổ địa chỉ trong `ProfilePage`.

Các phase tiếp theo sau Phase 2:
- **Phase 3:** Giỏ hàng DB, Checkout, Mã giảm giá DB, SePay VietQR + Webhook, Tự hủy đơn quá hạn, Đổi/Trả/Hoàn tiền.
- **Phase 4:** Delivery Portal, Chat Realtime (WebSocket + ảnh/video), Thông báo in-app.
- **Phase 5:** Trợ lý AI Sức Khỏe Thú Cưng (`pet-ai`).
- **Phase 6:** Admin Portal (Duyệt Shop/Sản phẩm, Đối soát, Cấu hình hệ thống, Báo cáo).
