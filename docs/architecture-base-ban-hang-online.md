# Kiến Trúc Hệ Thống — Base-Ban_Hang_Online (`d:\WorkSpace\Base-Ban_Hang_Online`)

## 1. Tổng Quan & Tech Stack

**Base-Ban_Hang_Online** (MetaFruit / `Ban_Hoa_Qua_Online`) là hệ thống sàn thương mại điện tử đa gian hàng (multi-shop) chuyên về trái cây, xây dựng theo mô hình **Server-Side Rendering (Monolith)** trên nền tảng Java EE / Jakarta EE.

| Tầng | Công nghệ | Chi tiết |
| :--- | :--- | :--- |
| **Runtime & Build** | Java `17`, Apache Ant / NetBeans | Đóng gói `WAR` (`dist/Ban_Hoa_Qua_Online.war`), chạy trên Apache Tomcat `10.1` |
| **Web Layer** | Jakarta Servlet `6.0`, JSP `3.1`, JSTL `3.0` | `88` Servlets, `10` Filters, `5` Background `@WebListener`, `1` WebSocket (`ChatEndpoint`) |
| **Frontend UI** | JSP + Tailwind CSS + Vanilla JS | SweetAlert2, FontAwesome, Material Symbols, Custom Taglib (`fruitmkt.tld`) |
| **Database** | Microsoft SQL Server (`OnlineFruitShopping`) | `29` bảng, kết nối JDBC (`mssql-jdbc`) qua DBCP2 / Tomcat JDBC Pool / DriverManager |
| **Thư viện & Tích hợp** | Jackson, `jbcrypt`, `javax.mail` | SePay VietQR Webhook, Google OAuth2, Gemini AI Search (SSE), Gmail SMTP |

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể

```mermaid
flowchart TB
    Client["Trình duyệt (Guest / Customer / Shop Owner / Delivery / Admin)"] -->|"HTTP/HTTPS + WebSocket"| Filters["Filter Chain (10 Filters: SecurityHeaders, RateLimit, SessionRestore, CSRF, Auth, Role)"]
    Filters --> Servlets["88 Servlets & ChatEndpoint (/ws/chat/{sessionId})"]
    Servlets --> Services["Service Layer (Auth, Cart, Checkout, Order, Payment, Inventory, Settlement, Chat, AI)"]
    Services --> DAOs["DAO Layer (ConnectionPool + DaoSqlLogger)"]
    DAOs --> SQL["SQL Server (29 bảng)"]
    Listeners["5 Background @WebListener (AutoCancel, AutoExpiry, AutoSettlement, PaymentReconcile)"] --> Services
    Services --> Ext["Tích hợp ngoài: SePay VietQR, Gemini AI, Google OAuth2, Gmail SMTP, Local Upload Dir"]
```

---

## 3. Database Schema (Microsoft SQL Server — 29 Bảng)

| Nhóm | Các bảng chính | Vai trò |
| :--- | :--- | :--- |
| **Auth & Users** | `users`, `user_sessions`, `user_addresses` | 4 role (`CUSTOMER`, `SHOP_OWNER`, `DELIVERY`, `ADMIN`), khóa tài khoản khi đăng nhập sai, refresh token DB, sổ địa chỉ |
| **Shop & Catalog** | `shop_owner_profiles`, `categories`, `products`, `product_images`, `product_variants`, `product_packaging_options`, `inventory_logs` | Hồ sơ duyệt shop, sản phẩm nhiều biến thể (SKU, giá, tồn kho, giảm giá theo thời gian), tùy chọn đóng gói, log biến động kho & hạn sử dụng lô hàng |
| **Cart & Promo** | `cart`, `cart_items`, `promotions` | Giỏ hàng DB 1:1 theo customer, mã giảm giá theo phạm vi (`SHOP`/`ALL`, `ORDER`/`PRODUCT`, `MERCHANDISE`/`SHIPPING`/`PRODUCT`/`PAYMENT_METHOD`, `can_stack`) |
| **Orders & Payment** | `orders`, `order_items`, `order_promotions`, `payment_transactions`, `sepay_webhook_dedup` | Mô hình đơn **Parent/Child** (tách đơn theo từng shop), snapshot giá/tên sản phẩm lúc mua, giao dịch SePay VietQR & bảng chống trùng webhook |
| **Fulfillment & After-sales** | `delivery_trips`, `deliveries`, `return_requests`, `reviews` | Phân công shipper + ảnh chứng minh giao hàng, yêu cầu hủy/trả/đổi hàng, đánh giá theo từng `order_item` đã mua |
| **Settlement & Support** | `shop_settlements`, `shop_settlement_orders`, `chat_sessions`, `chat_messages`, `notifications`, `system_config`, `audit_logs` | Đối soát tiền hàng cho shop (phí sàn, ngày đóng băng), chat realtime Customer↔Shop/Admin, thông báo in-app, cấu hình động DB, audit log |

---

## 4. Kiến Trúc Backend (Filters, Listeners, Servlets & Integrations)

### 4.1. Chuỗi Filter bảo mật (`web.xml`)
`GlobalExceptionFilter` → `SecurityHeadersFilter` → `RateLimitFilter` (5 req/phút cho auth, 60 req/phút cho `/api/*`) → `EncodingFilter` → `LoggingFilter` → `ExpiresFilter` → `SessionRestoreFilter` (tái tạo session từ HMAC access cookie + DB refresh cookie) → `CsrfFilter` → `AuthFilter` → `RoleFilter` (kiểm tra quyền theo `ActorAccessPolicy` và trạng thái duyệt shop).

### 4.2. Background Jobs (`@WebListener`)
- `AutoCancelUnpaidListener` (mỗi 2 phút): Hủy đơn `PENDING_PAYMENT` quá 15 phút (hoàn kho) và đơn `CONFIRMED` quá hạn shop nhận đơn.
- `AutoExpiryListener` (mỗi 24 giờ): Trừ tồn kho các lô hàng hết hạn và gửi cảnh báo sắp hết hạn.
- `AutoSettlementListener` (mỗi 1 giờ): Tự động tổng hợp đối soát doanh thu cho shop (`SettlementService`).
- `PaymentReconcileListener` (mỗi 5 phút): Đối chiếu đồng bộ trạng thái đơn cha/con khi giao dịch thanh toán đã hoàn tất.

### 4.3. Nhóm Endpoints chính (88 Servlets + 1 WebSocket)
- **Public & AI:** `/home`, `/products`, `/products/detail`, `/shop-view`, `/guest/cart`, `/api/ai/search` (Gemini AI + SSE streaming), `/uploads/*`.
- **Auth:** `/auth/login`, `/auth/register`, `/auth/verify` (OTP email), `/auth/forgot*`, `/auth/reset-password`, `/auth/change-password`, `/auth/google-login`, `/GoogleCallback`.
- **Customer:** `/customer/dashboard`, `/customer/shop-apply`, `/cart`, `/api/cart/sync`, `/checkout`, `/api/checkout/quote`, `/api/coupon/validate`, `/orders*`, `/returns`, `/reviews`, `/notifications*`, `/api/address`, `/chat`.
- **Shop Owner:** `/shop/dashboard`, `/shop/status`, `/shop/profile`, `/shop/products`, `/shop/product-create`, `/shop/product-edit`, `/shop/inventory`, `/shop/orders`, `/shop/promotions`, `/shop/settlement`, `/shop/reports`, `/shop/chat`.
- **Delivery:** `/delivery/dashboard`, `/delivery/list`, `/delivery/detail`, `/delivery/confirm-success`, `/delivery/api/update`.
- **Admin:** `/admin/dashboard`, `/admin/users*`, `/admin/shops*`, `/admin/categories`, `/admin/products*`, `/admin/orders*`, `/admin/order-monitor`, `/admin/refunds`, `/admin/payments`, `/admin/settlements`, `/admin/reviews*`, `/admin/notifications`, `/admin/config`, `/admin/reports`, `/admin/chat`.
- **Webhook & Realtime:** `POST /api/payment/webhook` (SePay), `@ServerEndpoint("/ws/chat/{sessionId}")` (WebSocket chat hỗ trợ ảnh/video).

---

## 5. Tổng Hợp Các Nghiệp Vụ Đã Có Trong `Base-Ban_Hang_Online`

1. **Auth & Bảo mật hoàn chỉnh:** Đăng ký + OTP email, BCrypt, khóa brute-force, Access/Refresh token cookie + thu hồi session, Google OAuth2, đổi/quên mật khẩu, CSRF, Rate limit, Audit log.
2. **Catalog nâng cao & AI Search:** Biến thể sản phẩm (SKU, cân nặng, giảm giá theo khung giờ), tùy chọn đóng gói, đa ảnh, kiểm duyệt sản phẩm, tìm kiếm ngôn ngữ tự nhiên bằng Gemini AI.
3. **Giỏ hàng DB & Checkout đa shop:** Đồng bộ giỏ Guest→User, báo giá checkout realtime, validate coupon đa điều kiện (chồng mã, theo shop/toàn sàn, theo sản phẩm/vận chuyển), tách đơn Parent/Child, thanh toán **COD** & **Chuyển khoản SePay VietQR** (tự xác nhận qua webhook).
4. **Quản lý tồn kho & hạn dùng:** Giữ/nhả/trừ kho theo vòng đời đơn, nhật ký nhập/xuất/hư hỏng, tự động xử lý lô hết hạn & cảnh báo sắp hết hạn.
5. **Giao vận (Delivery):** Phân chuyến giao hàng, giao diện riêng cho Shipper cập nhật trạng thái và upload ảnh xác nhận giao thành công.
6. **Hoàn trả, Hoàn tiền & Đánh giá:** Quy trình yêu cầu hủy/trả/đổi hàng kèm bằng chứng, xử lý hoàn tiền/đổi hàng, đánh giá theo đơn hàng đã mua và kiểm duyệt ẩn/hiện review.
7. **Quản trị Sàn & Đối soát tài chính:** Duyệt đăng ký mở Shop, tính toán đối soát tự động (phí sàn, thời gian đóng băng), khiếu nại đối soát, cấu hình hệ thống động (`system_config`), báo cáo thống kê.
8. **Chat Realtime & Thông báo:** Chat WebSocket Customer↔Shop và Customer↔Admin (kèm upload ảnh/video), hệ thống chuông thông báo in-app.
