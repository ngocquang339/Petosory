# Kiến Trúc Hệ Thống — Petosory (`d:\WorkSpace\Petosory`)

## 1. Tổng Quan & Tech Stack

**Petosory** là nền tảng thương mại điện tử & đặt lịch Spa cho thú cưng, gồm **Frontend SPA** (React + Vite) và **Backend REST API** (Spring Boot + MySQL), kèm một phần dữ liệu Spa/Booking đang kết nối trực tiếp tới **Supabase**.

| Tầng | Công nghệ | Chi tiết |
| :--- | :--- | :--- |
| **Frontend** | React `19.3.1`, Vite `8.3.5`, Tailwind CSS `4.3.3` | `react-router-dom` `7.18.5`, `axios` `1.21.0`, `lucide-react` `1.65.0`, `oxlint` `1.89.0` |
| **Bản đồ** | Leaflet `1.9.4`, `react-leaflet` `5.0.0` | Pet Map tìm kiếm spa theo thành phố & GPS (Haversine distance) |
| **BaaS / Realtime** | `@supabase/supabase-js` `2.118.0` | Dùng cho bảng `spas` và `spa_bookings` (có Supabase Realtime `postgres_changes`) |
| **Backend** | Java `17`, Spring Boot `3.2.3` (Maven) | `spring-boot-starter-web`, `spring-boot-starter-security`, `spring-boot-starter-data-jpa`, `spring-boot-starter-validation`, `jjwt` `0.11.5`, `lombok` |
| **Database** | MySQL (`PetPlatformDB`) | Kết nối qua `mysql-connector-j`, `spring.jpa.hibernate.ddl-auto: update` |

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể (Hiện Tại)

```mermaid
flowchart LR
    User["Người dùng / Spa Owner"] --> FE["Frontend React 19 + Vite (Port 5173)"]
    FE -->|"spaService (spas, spa_bookings + Realtime)"| Supa["Supabase (PostgreSQL + Realtime)"]
    FE -->|"Hầu hết services hiện tại (Auth, Cart, Orders, Products, Blogs)"| LS["localStorage + Mock Constants"]
    FE -.->|"apiClient (axios, đã cấu hình nhưng chưa service nào gọi)"| BE["Spring Boot API (Port 8080)"]
    BE -->|"Spring Data JPA"| MySQL["MySQL (PetPlatformDB)"]
```

> **Lưu ý kiến trúc hiện tại:** Frontend và Backend đang bị **ngắt kết nối** (`src/services/api.js` đã cấu hình `axios` trỏ `http://localhost:8080/api`, nhưng chưa có service nào import để gọi). Các luồng Auth, Cart, Orders, Products, Profile, Blogs hiện chạy qua `localStorage` + dữ liệu mẫu; riêng Spa & Booking chạy qua Supabase (có fallback `localStorage`).

---

## 3. Kiến Trúc Frontend (`src/`)

### 3.1. Cấu trúc thư mục
- `src/context/`: `AuthContext.jsx`, `CartContext.jsx`, `LocationContext.jsx`, `ThemeContext.jsx`
- `src/hooks/`: `useAuth.js`, `useCart.js`, `useFetch.js`, `useLocation.js`, `useMap.js`
- `src/services/`: `api.js`, `authService.js`, `blogService.js`, `orderService.js`, `petMapService.js`, `productService.js`, `spaService.js`, `supabaseClient.js`, `userService.js`
- `src/utils/`: `constants.js`, `helpers.js`, `maps.js`, `storage.js`, `validators.js`
- `src/components/`:
  - `common/`: `Badge`, `Button`, `Input`, `Modal`, `RatingStars`
  - `layout/`: `Header`, `Footer`, `Sidebar`
  - `map/`: `Map`, `Marker`, `PetMapHeroView`, `SearchBox`, `SpaMapCard`
  - `owner/`: `Dashboard`, `Management`
  - `product/`: `CartItem`, `FeedbackModal`, `ProductCard`
  - `spa/`: `BookingModal`, `SpaCard`, `SpaList`
- `src/pages/`: 17 trang (`HomePage`, `MapPage`, `ShopPage`, `ProductDetailPage`, `SpaDetailPage`, `CartPage`, `CheckoutPage`, `OrdersPage`, `OrderDetailPage`, `BookingsPage`, `ProfilePage`, `BlogPage`, `BlogDetailPage`, `LoginPage`, `RegisterPage`, `ResetPasswordPage`, `OwnerDashboardPage`).

### 3.2. Routing & State
- **Routing (`App.jsx`):** Dùng `BrowserRouter`, chưa có `ProtectedRoute` / route guard cho `/owner-dashboard`, `/profile`, `/orders`, `/bookings`.
- **Context:**
  - `AuthContext`: Quản lý `user`, `role`, `isAuthenticated`, `login`, `loginAsDemo`, `logout`, `updateUserProfile`, `addPet`, `deletePet`.
  - `CartContext`: Lưu `cart_items` trong `localStorage`, tính phí ship (miễn phí đơn > 500.000₫, ngược lại 25.000₫), mã giảm giá hardcode (`PETOSORY20`, `FREESHIP`).
  - `LocationContext`: Chọn thành phố (mặc định Hà Nội) và định vị GPS trình duyệt.
  - `ThemeContext`: Dark/Light mode (`.dark` class trên `<html>`/`<body>`).

---

## 4. Kiến Trúc Backend (`backend/src/main/java/com/petplatform`)

### 4.1. Cấu trúc Package
- `config/`: `SecurityConfig.java`
- `controller/`: `ProductController.java`, `PetMapController.java`, `OrderController.java`
- `model/`: `User.java`, `Role.java`, `Spa.java`, `Product.java`, `Order.java`, `OrderItem.java`
- `repository/`: `UserRepository.java`, `SpaRepository.java`, `ProductRepository.java`, `OrderRepository.java`
- *(Chưa có package `service/`, `dto/`, JWT filter/util, hay `@ControllerAdvice`.)*

### 4.2. Database Schema (`PetPlatformDB` & Supabase)
- **MySQL (`schema.sql` & JPA Entities):**
  - `users`: `id`, `fullName`, `email` (unique), `passwordHash`, `phone`, `role` (`GUEST | CUSTOMER | SPA_OWNER | ADMIN`), `address`, `avatarUrl`.
  - `spas`: `id`, `name`, `city`, `address`, `phone`, `latitude`, `longitude`, `rating`, `reviewCount`, `openTime`, `imageUrl`, `verified` *(cột `owner_id` có trong `schema.sql` nhưng chưa map trong `Spa.java`)*.
  - `products`: `id`, `name`, `category`, `petType`, `price`, `originalPrice`, `stock`, `imageUrl`, `description`, `brand`, `rating`, `reviewCount`.
  - `orders`: `id`, `userId`, `orderDate`, `status`, `totalAmount`, `shippingFee`, `discountAmount`, `receiverName`, `receiverPhone`, `receiverAddress`, `receiverNote`, `paymentMethod`, `paymentStatus`, quan hệ `1:N` tới `order_items`.
  - `order_items`: `id`, `order_id`, `productId`, `productName`, `price`, `quantity`, `imageUrl`.
  - `reviews`: Định nghĩa trong `schema.sql`, chưa có Entity/Repository/Controller trong Java.
- **Supabase:** `spas`, `spa_bookings` (phục vụ đặt lịch Spa và đồng bộ realtime giữa Customer và Spa Owner).

### 4.3. REST Endpoints hiện có
- `GET /api/products?category=&search=` — Lọc/tìm sản phẩm.
- `GET /api/products/{id}` — Chi tiết sản phẩm.
- `GET /api/pet-map/locations?city=all` — Danh sách spa theo thành phố.
- `GET /api/orders/my-orders?userId=usr-101&status=` — Danh sách đơn hàng theo `userId` và trạng thái.
- `GET /api/orders/{orderId}` — Chi tiết đơn hàng.
- `PUT /api/orders/{orderId}/receiver` — Cập nhật thông tin người nhận (chỉ khi `PENDING`).
- `PUT /api/orders/{orderId}/cancel?reason=...` — Hủy đơn hàng (khi `PENDING` hoặc `PROCESSING`).

---

## 5. Các Chức Năng Đã Có & Khoảng Trống Hiện Tại

### Đã có (chủ yếu ở Frontend UI + Supabase cho Spa)
- **Pet Map & Spa:** Bản đồ Leaflet, tìm spa theo thành phố/từ khóa/GPS, xem chi tiết spa, đặt lịch spa, hủy lịch online trong khung 3 giờ (`CANCEL_WINDOW_HOURS = 3`), **Owner Dashboard** duyệt/từ chối lịch đặt realtime qua Supabase.
- **Shop & Cart & Checkout (UI/LocalStorage):** Lọc/tìm kiếm sản phẩm, đánh giá sản phẩm, giỏ hàng, mã giảm giá mẫu, đặt hàng, xem/sửa thông tin nhận hàng/hủy đơn/feedback.
- **User & Blog (UI/LocalStorage):** Đăng nhập/đăng ký/demo login/quên mật khẩu (mock OTP), hồ sơ cá nhân & quản lý thú cưng, xem danh sách & chi tiết blog.

### Khoảng trống / Chưa hoàn thiện
1. **Backend chưa nối với Frontend:** `apiClient` chưa được gọi; thiếu `AuthController` (JWT login/register/refresh), `UserController` (profile/pets), `POST /api/orders` (tạo đơn + trừ kho), `ReviewController`, `SpaController` / `BookingController`.
2. **Bảo mật Backend đang mở hoàn toàn:** `SecurityConfig` đang `.anyRequest().permitAll()`, chưa có `PasswordEncoder` và JWT Filter.
3. **Thiếu các nghiệp vụ nâng cao (nếu cần cho sàn/bán hàng):** Quản trị Admin, thanh toán online thực tế (QR/Webhook), quản lý tồn kho chi tiết (biến thể/lô hàng), voucher DB, chat realtime, thông báo hệ thống, hoàn trả/đổi trả, đối soát.
