import os
from PIL import Image, ImageDraw, ImageFont

# Ensure target directories exist
os.makedirs("d:/Petosory_Web/public/docs", exist_ok=True)
artifact_dir = "C:/Users/HN/.gemini/antigravity/brain/eab76a0b-c218-428a-a908-c5666eb6c322"
os.makedirs(artifact_dir, exist_ok=True)

# Helper function to get fonts
def get_fonts():
    font_path = "C:/Windows/Fonts/segoeui.ttf"
    font_bold = "C:/Windows/Fonts/segoeuib.ttf"
    try:
        f_title = ImageFont.truetype(font_bold, 36)
        f_subtitle = ImageFont.truetype(font_path, 20)
        f_section = ImageFont.truetype(font_bold, 24)
        f_card_title = ImageFont.truetype(font_bold, 18)
        f_card_sub = ImageFont.truetype(font_path, 14)
        f_badge = ImageFont.truetype(font_bold, 13)
        f_small = ImageFont.truetype(font_path, 12)
        return {
            "title": f_title,
            "subtitle": f_subtitle,
            "section": f_section,
            "card_title": f_card_title,
            "card_sub": f_card_sub,
            "badge": f_badge,
            "small": f_small,
        }
    except Exception as e:
        print("Font error:", e)
        default = ImageFont.load_default()
        return {k: default for k in ["title", "subtitle", "section", "card_title", "card_sub", "badge", "small"]}

fonts = get_fonts()

def draw_card(draw, x, y, w, h, bg_color, border_color, radius=16, border_width=2):
    # Rounded rectangle
    draw.rounded_rectangle([x, y, x + w, y + h], radius=radius, fill=bg_color, outline=border_color, width=border_width)

def draw_arrow(draw, start, end, color="#f97316", width=3, arrowhead_len=14):
    x1, y1 = start
    x2, y2 = end
    draw.line([start, end], fill=color, width=width)
    import math
    angle = math.atan2(y2 - y1, x2 - x1)
    p1 = (x2 - arrowhead_len * math.cos(angle - math.pi / 6), y2 - arrowhead_len * math.sin(angle - math.pi / 6))
    p2 = (x2 - arrowhead_len * math.cos(angle + math.pi / 6), y2 - arrowhead_len * math.sin(angle + math.pi / 6))
    draw.polygon([end, p1, p2], fill=color)

def draw_elbow_arrow(draw, points, color="#f97316", width=3, arrowhead_len=14):
    for i in range(len(points) - 1):
        if i == len(points) - 2:
            draw_arrow(draw, points[i], points[i+1], color=color, width=width, arrowhead_len=arrowhead_len)
        else:
            draw.line([points[i], points[i+1]], fill=color, width=width)

# ==========================================
# 1. GENERATE SITEMAP DIAGRAM (sitemap_diagram.png)
# ==========================================
def generate_sitemap():
    w, h = 2500, 1550
    img = Image.new("RGB", (w, h), color="#0b1320")
    draw = ImageDraw.Draw(img)

    # Grid background dots
    for gx in range(0, w, 50):
        for gy in range(0, h, 50):
            draw.point((gx, gy), fill="#172235")

    # Header Bar
    draw_card(draw, 50, 40, w - 100, 110, "#111928", "#1e293b", radius=20, border_width=2)
    # Icon & Brand Title
    draw.text((80, 58), "🐾 PETOSORY - KIẾN TRÚC THÔNG TIN & SITEMAP", font=fonts["title"], fill="#ffffff")
    draw.text((80, 105), "Toàn bộ cấu trúc phân cấp màn hình, trang phụ và modal trong nền tảng chăm sóc thú cưng One For All", font=fonts["subtitle"], fill="#94a3b8")
    
    # Global Header Component representation
    draw_card(draw, w - 620, 60, 530, 70, "#1e293b", "#f97316", radius=12, border_width=2)
    draw.text((w - 600, 72), "GLOBAL HEADER & NAVIGATION", font=fonts["card_title"], fill="#f97316")
    draw.text((w - 600, 98), "Logo | Chọn Tỉnh/Thành | Search | Giỏ hàng | Theme | Switch Role", font=fonts["small"], fill="#cbd5e1")

    # ROOT NODE: TRANG CHỦ (HOMEPAGE)
    rx, ry, rw, rh = 1000, 190, 500, 100
    draw_card(draw, rx, ry, rw, rh, "#1e293b", "#f97316", radius=16, border_width=3)
    draw_card(draw, rx + 15, ry + 15, 60, 70, "#ea580c", "#f97316", radius=12)
    draw.text((rx + 33, ry + 36), "🏠", font=fonts["card_title"], fill="#ffffff")
    draw.text((rx + 90, ry + 26), "TRANG CHỦ (HOMEPAGE)", font=fonts["card_title"], fill="#ffffff")
    draw.text((rx + 90, ry + 54), "URL: /  •  Màn hình chính hợp nhất trải nghiệm", font=fonts["card_sub"], fill="#fb923c")

    # 5 MAIN BRANCHES (COLUMNS)
    branches = [
        {
            "title": "1. PET MAP & GROOMING",
            "url": "URL: / hoặc /map",
            "icon": "📍",
            "color": "#f97316",
            "bg": "#1c1917",
            "subcards": [
                ("Tìm kiếm chính xác tiệm & địa chỉ", "Input tìm kiếm + Autocomplete dropdown", "Component"),
                ("Bộ lọc khu vực & dịch vụ", "Dropdown: Quận Huyện, Bán kính, Dịch vụ", "Component"),
                ("Bản đồ tương tác Leaflet Maps", "Hiển thị marker giọt nước cam dấu chân thú cưng", "Interactive Map"),
                ("Chi tiết cơ sở Spa & Review", "URL: /spa/:id • Bảng giá, đánh giá sao, hình ảnh", "Page /spa/:id"),
                ("Modal Đặt lịch Spa trực tiếp", "Form chọn pet, chọn dịch vụ, ngày giờ hẹn", "Modal Popup"),
            ]
        },
        {
            "title": "2. CỬA HÀNG THÚ CƯNG",
            "url": "URL: /shop",
            "icon": "🛍️",
            "color": "#38bdf8",
            "bg": "#0c4a6e",
            "subcards": [
                ("Danh mục sản phẩm", "Hạt, Bánh thưởng/Pate, Phụ kiện, Vệ sinh, Y tế", "Categories"),
                ("Tìm kiếm & Sắp xếp giá", "Search bar theo tên sản phẩm, lọc theo giá", "Toolbar"),
                ("Lưới sản phẩm (Product Grid)", "Thẻ sản phẩm, hiển thị giá sale, rating sao", "Grid View"),
                ("Trang Chi tiết sản phẩm", "URL: /product/:id • Mô tả, tính năng, chọn SL", "Page /product/:id"),
                ("Thêm vào Giỏ hàng tức thì", "Cập nhật badge giỏ hàng trên Header theo thời gian thực", "Cart Action"),
            ]
        },
        {
            "title": "3. GIỎ HÀNG & THANH TOÁN",
            "url": "URL: /cart & /checkout",
            "icon": "🛒",
            "color": "#818cf8",
            "bg": "#312e81",
            "subcards": [
                ("Trang Giỏ hàng (/cart)", "Xem danh sách món, tăng/giảm số lượng, xóa món", "Page /cart"),
                ("Tính tổng tiền & Khuyến mãi", "Tạm tính, phí giao hàng, giảm giá ưu đãi", "Calculation"),
                ("Trang Thanh toán (/checkout)", "Nhập họ tên, SĐT, địa chỉ nhận hàng", "Page /checkout"),
                ("Phương thức thanh toán", "Lựa chọn: Trả khi nhận (COD) hoặc Chuyển khoản QR", "Payment Option"),
                ("Hoàn tất đặt đơn hàng", "Lưu đơn hàng, hiển thị mã đơn và thông báo", "Success Flow"),
            ]
        },
        {
            "title": "4. QUẢN LÝ LỊCH HẸN",
            "url": "URL: /bookings",
            "icon": "📅",
            "color": "#34d399",
            "bg": "#064e3b",
            "subcards": [
                ("Danh sách lịch đã đặt", "Xem tất cả lịch hẹn dịch vụ spa của khách", "List View"),
                ("Trạng thái: Chờ duyệt", "Badge màu vàng: Cơ sở đang xử lý", "Status Badge"),
                ("Trạng thái: Đã xác nhận", "Badge màu xanh: Cơ sở đã duyệt nhận lịch", "Status Badge"),
                ("Trạng thái: Bị từ chối", "Badge màu đỏ kèm Hộp hiển thị lý do chi tiết từ chủ spa", "Alert Box"),
                ("Hủy lịch đặt hẹn", "Khách hàng có thể chủ động hủy khi có việc bận", "Action Button"),
            ]
        },
        {
            "title": "5. DASHBOARD CHỦ SPA",
            "url": "URL: /owner-dashboard",
            "icon": "⚙️",
            "color": "#f43f5e",
            "bg": "#4c0519",
            "subcards": [
                ("Thống kê vận hành cơ sở", "Tổng lịch hẹn, chờ duyệt, doanh thu ước tính", "Metrics KPI"),
                ("Quản lý & Duyệt lịch hẹn", "Bảng duyệt lịch khách đặt theo thời gian thực", "Booking Board"),
                ("Modal nhập Lý do từ chối", "Bắt buộc điền lý do khi từ chối khách (quá tải, đóng cửa)", "Modal Popup"),
                ("Đăng ký & Định vị cơ sở mới", "Kéo ghim hoặc click trực tiếp trên Leaflet Mini Map", "Interactive Map"),
                ("Cài đặt menu bảng giá", "Thiết lập dịch vụ tắm, cắt tỉa, thú y kèm giá tiền", "Settings Menu"),
            ]
        }
    ]

    col_w = 440
    start_x = 70
    gap_x = 45
    main_y = 350

    # Draw connection lines from Root Node to columns
    root_bottom = (rx + rw // 2, ry + rh)
    branch_top_y = 320
    draw.line([root_bottom, (root_bottom[0], branch_top_y)], fill="#ea580c", width=3)
    draw.line([(start_x + col_w // 2, branch_top_y), (start_x + 4 * (col_w + gap_x) + col_w // 2, branch_top_y)], fill="#ea580c", width=3)

    for i, b in enumerate(branches):
        bx = start_x + i * (col_w + gap_x)
        by = main_y

        # Drop line from branch line
        draw_arrow(draw, (bx + col_w // 2, branch_top_y), (bx + col_w // 2, by), color=b["color"], width=3)

        # Branch Header Card
        draw_card(draw, bx, by, col_w, 90, "#111928", b["color"], radius=16, border_width=2)
        draw.text((bx + 18, by + 18), f"{b['icon']} {b['title']}", font=fonts["card_title"], fill="#ffffff")
        draw.text((bx + 20, by + 52), b["url"], font=fonts["card_sub"], fill=b["color"])

        # Subcards under each branch
        sub_y = by + 115
        prev_bottom = (bx + col_w // 2, by + 90)

        for sc_title, sc_desc, sc_type in b["subcards"]:
            # Connection line
            draw.line([(bx + col_w // 2, sub_y - 15), (bx + col_w // 2, sub_y)], fill=b["color"], width=2)
            
            # Subcard box
            draw_card(draw, bx + 10, sub_y, col_w - 20, 110, "#162032", "#334155", radius=12, border_width=1)
            
            # Badge
            draw_card(draw, bx + 22, sub_y + 12, 110, 24, "#1e293b", b["color"], radius=6, border_width=1)
            draw.text((bx + 28, sub_y + 16), sc_type.upper(), font=fonts["badge"], fill=b["color"])
            
            # Titles
            draw.text((bx + 22, sub_y + 44), sc_title, font=fonts["card_title"], fill="#f8fafc")
            
            # Description (word wrap simulation)
            draw.text((bx + 22, sub_y + 74), sc_desc[:48], font=fonts["small"], fill="#94a3b8")
            if len(sc_desc) > 48:
                draw.text((bx + 22, sub_y + 90), sc_desc[48:95], font=fonts["small"], fill="#94a3b8")

            sub_y += 135

    # Footer note
    draw.text((80, h - 50), "Hệ thống phân cấp màn hình Petosory Web Platform • Sơ đồ kiến trúc thông tin chuẩn UI/UX", font=fonts["small"], fill="#64748b")
    draw.text((w - 450, h - 50), "Đồng bộ Supabase PostgreSQL Cloud Database", font=fonts["small"], fill="#10b981")

    # Save to both destinations
    img.save("d:/Petosory_Web/public/docs/sitemap_diagram.png", "PNG")
    img.save(os.path.join(artifact_dir, "sitemap_diagram.png"), "PNG")
    print("Sitemap generated successfully!")

# ==========================================
# 2. GENERATE USER FLOW DIAGRAM (user_flow_diagram.png)
# ==========================================
def generate_user_flow():
    w, h = 2700, 1850
    img = Image.new("RGB", (w, h), color="#090e17")
    draw = ImageDraw.Draw(img)

    # Grid background dots
    for gx in range(0, w, 50):
        for gy in range(0, h, 50):
            draw.point((gx, gy), fill="#141c2c")

    # Header Bar
    draw_card(draw, 50, 40, w - 100, 110, "#111928", "#ea580c", radius=20, border_width=2)
    draw.text((80, 58), "🔀 PETOSORY - USER FLOW DIAGRAM (SƠ ĐỒ LUỒNG NGƯỜI DÙNG)", font=fonts["title"], fill="#ffffff")
    draw.text((80, 105), "Chi tiết các điểm chạm (Touchpoints), màn hình và quyết định hành vi: Đặt lịch Spa, Mua sắm Pet Shop & Chủ cơ sở Spa", font=fonts["subtitle"], fill="#cbd5e1")

    tracks = [
        {
            "id": "booking",
            "title": "LUỒNG 1: TÌM KIẾM & ĐẶT LỊCH PET SPA",
            "role": "Dành cho Khách hàng nuôi thú cưng (Pet Parent)",
            "color": "#f97316",
            "accent": "#ea580c",
            "x": 80,
            "steps": [
                {
                    "title": "BƯỚC 1: TRUY CẬP TRANG CHỦ",
                    "screen": "Màn hình: Homepage (/) hoặc /map",
                    "action": "Người dùng truy cập vào trang chủ. Ngay phần đầu hiển thị Pet Map Hero tương tác với các cơ sở spa quanh khu vực.",
                    "type": "MÀN HÌNH CHÍNH"
                },
                {
                    "title": "BƯỚC 2: TÌM KIẾM & ĐỊNH VỊ CƠ SỞ",
                    "screen": "Component: Search Bar & Filters",
                    "action": "Người dùng có thể:\n• Gõ tên tiệm Spa (VD: Petosory, Moon Pet) hoặc gõ địa chỉ\n• Bấm 'Vị trí của bạn' để định vị GPS\n• Chọn Quận / Bán kính (1-10km) / Dịch vụ",
                    "type": "TƯƠNG TÁC TÌM KIẾM"
                },
                {
                    "title": "BƯỚC 3: XEM VỊ TRÍ TRÊN BẢN ĐỒ",
                    "screen": "Màn hình: Interactive Leaflet Map",
                    "action": "Bản đồ tự động flyTo bay tới cơ sở, marker giọt nước cam dấu chân thú cưng sáng lên. Xem khoảng cách, số sao đánh giá và giờ mở cửa.",
                    "type": "HIỂN THỊ KẾT QUẢ"
                },
                {
                    "title": "BƯỚC 4: BẤM [ĐẶT LỊCH NGAY]",
                    "screen": "Action: Trigger Modal đặt lịch",
                    "action": "Người dùng bấm nút [Đặt lịch ngay] tại thẻ Spa bên trái hoặc bấm trên popup bản đồ để mở form đặt hẹn.",
                    "type": "HÀNH ĐỘNG"
                },
                {
                    "title": "BƯỚC 5: ĐIỀN THÔNG TIN ĐẶT LỊCH",
                    "screen": "Màn hình: BookingModal",
                    "action": "Khách hàng chọn dịch vụ (Tắm/Cắt tỉa/Thú y), điền tên thú cưng, chọn loài (Chó/Mèo), chọn Ngày hẹn và Giờ hẹn, thêm ghi chú.",
                    "type": "NHẬP LIỆU FORM"
                },
                {
                    "title": "BƯỚC 6: XÁC NHẬN & LƯU REAL-TIME",
                    "screen": "Hệ thống: Supabase Cloud Database",
                    "action": "Hệ thống kiểm tra tính hợp lệ, lưu vào bảng 'spa_bookings'. Phát sự kiện Realtime tới máy chủ quản lý của chủ Spa.",
                    "type": "XỬ LÝ DỮ LIỆU"
                },
                {
                    "title": "BƯỚC 7: THEO DÕI TẠI TRANG LỊCH HẸN",
                    "screen": "Màn hình: Quản lý lịch hẹn (/bookings)",
                    "action": "Khách chuyển tới trang /bookings. Lịch hẹn hiển thị trạng thái: 'Chờ duyệt' (Vàng) -> 'Đã duyệt' (Xanh) hoặc 'Từ chối' kèm lý do cụ thể.",
                    "type": "THEO DÕI KẾT QUẢ"
                }
            ]
        },
        {
            "id": "shopping",
            "title": "LUỒNG 2: MUA SẮM & THANH TOÁN PET SHOP",
            "role": "Dành cho Khách mua thức ăn, phụ kiện, hạt, pate",
            "color": "#38bdf8",
            "accent": "#0284c7",
            "x": 950,
            "steps": [
                {
                    "title": "BƯỚC 1: TRUY CẬP CỬA HÀNG PET SHOP",
                    "screen": "Màn hình: Cửa hàng (/shop)",
                    "action": "Khách bấm vào 'Cửa hàng' trên Menu hoặc bấm banner ưu đãi trên bản đồ Pet Map để vào siêu thị thú cưng.",
                    "type": "MÀN HÌNH CHÍNH"
                },
                {
                    "title": "BƯỚC 2: DUYỆT & LỌC SẢN PHẨM",
                    "screen": "Component: Category Filter & Search",
                    "action": "Lọc theo danh mục: Thức ăn & Hạt, Pate & Bánh thưởng, Phụ kiện, Vệ sinh, Y tế. Gõ tìm kiếm tên sản phẩm theo nhu cầu.",
                    "type": "TƯƠNG TÁC TÌM KIẾM"
                },
                {
                    "title": "BƯỚC 3: XEM CHI TIẾT SẢN PHẨM",
                    "screen": "Màn hình: Product Detail (/product/:id)",
                    "action": "Xem hình ảnh sản phẩm chất lượng cao, giá niêm yết & giá khuyến mãi, đặc điểm nổi bật, nguồn gốc xuất xứ và đánh giá review.",
                    "type": "XEM CHI TIẾT"
                },
                {
                    "title": "BƯỚC 4: THÊM VÀO GIỎ HÀNG",
                    "screen": "Action: Add to Cart",
                    "action": "Chọn số lượng món cần mua -> Bấm [Thêm vào giỏ hàng]. Icon Giỏ hàng trên thanh Header tự động nhảy số badge và hiện Toast thông báo.",
                    "type": "HÀNH ĐỘNG"
                },
                {
                    "title": "BƯỚC 5: KIỂM TRA GIỎ HÀNG",
                    "screen": "Màn hình: Giỏ hàng (/cart)",
                    "action": "Xem lại các mặt hàng trong giỏ, tăng/giảm số lượng món, áp dụng mã voucher giảm giá, kiểm tra tổng tiền tạm tính.",
                    "type": "QUẢN LÝ ĐƠN HÀNG"
                },
                {
                    "title": "BƯỚC 6: TIẾN HÀNH THANH TOÁN",
                    "screen": "Màn hình: Thanh toán (/checkout)",
                    "action": "Điền thông tin nhận hàng (Họ tên, SĐT, Địa chỉ). Chọn hình thức thanh toán: COD (Thanh toán khi nhận) hoặc Chuyển khoản quét mã QR.",
                    "type": "NHẬP LIỆU GIAO HÀNG"
                },
                {
                    "title": "BƯỚC 7: ĐẶT HÀNG THÀNH CÔNG",
                    "screen": "Màn hình: Order Success Confirmation",
                    "action": "Hệ thống xác nhận đơn hàng thành công, hiển thị mã đơn, xóa giỏ hàng và chuyển khách hàng theo dõi trạng thái đơn hàng.",
                    "type": "HOÀN TẤT GIAO DỊCH"
                }
            ]
        },
        {
            "id": "owner",
            "title": "LUỒNG 3: CHỦ SPA TIẾP NHẬN & QUẢN LÝ",
            "role": "Dành cho Đối tác Chủ cơ sở Spa (Spa Owner)",
            "color": "#34d399",
            "accent": "#059669",
            "x": 1820,
            "steps": [
                {
                    "title": "BƯỚC 1: TRUY CẬP OWNER DASHBOARD",
                    "screen": "Màn hình: Quản lý Chủ Spa (/owner-dashboard)",
                    "action": "Chủ Spa chuyển vai trò (Switch role) và đăng nhập vào bảng điều khiển quản lý cơ sở.",
                    "type": "MÀN HÌNH CHÍNH"
                },
                {
                    "title": "BƯỚC 2: THEO DÕI LỊCH HẸN MỚI",
                    "screen": "Component: Realtime Booking Table",
                    "action": "Bảng hiển thị các đơn đặt lịch mới từ khách hàng theo thời gian thực (tên khách, SĐT, pet, dịch vụ, ngày giờ hẹn).",
                    "type": "THEO DÕI ĐƠN HÀNG"
                },
                {
                    "title": "BƯỚC 3: QUYẾT ĐỊNH DUYỆT / TỪ CHỐI",
                    "screen": "Decision: Chấp nhận hoặc Từ chối lịch",
                    "action": "Chủ tiệm xem tình trạng ca làm việc của nhân viên groomer:\n• Nếu còn chỗ: Bấm nút [Duyệt lịch]\n• Nếu quá tải/bận: Bấm nút [Từ chối]",
                    "type": "QUYẾT ĐỊNH"
                },
                {
                    "title": "BƯỚC 4: NHẬP LÝ DO KHI TỪ CHỐI",
                    "screen": "Modal: Rejection Reason Modal",
                    "action": "Nếu từ chối, modal mở ra yêu cầu nhập lý do cụ thể (VD: 'Cửa hàng đã kín lịch khung giờ này, mong bạn thông cảm đổi sang 15:00').",
                    "type": "XỬ LÝ TỪ CHỐI"
                },
                {
                    "title": "BƯỚC 5: ĐĂNG KÝ CƠ SỞ SPA MỚI",
                    "screen": "Màn hình: Quản lý cơ sở (Management.jsx)",
                    "action": "Chủ Spa chuyển sang tab đăng ký cơ sở: Nhập tên thương hiệu, số hotline CSKH, địa chỉ và khung giờ mở cửa.",
                    "type": "CẤU HÌNH THÔNG TIN"
                },
                {
                    "title": "BƯỚC 6: CHẤM TỌA ĐỘ TRÊN BẢN ĐỒ",
                    "screen": "Component: Leaflet Mini Map Picker",
                    "action": "Chủ tiệm bấm trực tiếp lên nóc nhà của quán mình trên Mini Map hoặc kéo thả marker cam để lấy tọa độ GPS chính xác [lat, lng].",
                    "type": "ĐỊNH VỊ BẢN ĐỒ"
                },
                {
                    "title": "BƯỚC 7: LƯU & XUẤT BẢN CƠ SỞ",
                    "screen": "Hệ thống: Supabase 'spas' Cloud Table",
                    "action": "Bấm [Lưu cơ sở]. Tọa độ & thông tin lưu lên Cloud Database. Cơ sở lập tức cắm ghim giọt nước cam trên Pet Map cho toàn bộ khách hàng!",
                    "type": "XUẤT BẢN THÀNH CÔNG"
                }
            ]
        }
    ]

    card_w = 800
    card_h = 160
    gap_y = 40

    for track in tracks:
        tx = track["x"]
        
        # Track Header Banner
        draw_card(draw, tx, 190, card_w, 85, "#111928", track["color"], radius=16, border_width=2)
        draw.text((tx + 20, 205), track["title"], font=fonts["card_title"], fill="#ffffff")
        draw.text((tx + 20, 238), track["role"], font=fonts["card_sub"], fill=track["color"])

        curr_y = 310
        for idx, step in enumerate(track["steps"]):
            # Step Card
            draw_card(draw, tx, curr_y, card_w, card_h, "#141e2e", "#243247", radius=16, border_width=1)
            
            # Step Badge Number
            draw_card(draw, tx + 18, curr_y + 16, 175, 26, "#1e293b", track["color"], radius=8, border_width=1)
            draw.text((tx + 26, curr_y + 20), step["type"], font=fonts["badge"], fill=track["color"])
            
            # Step Title
            draw.text((tx + 210, curr_y + 18), step["title"], font=fonts["card_title"], fill="#f8fafc")
            
            # Screen Name
            draw.text((tx + 20, curr_y + 54), f"🖥️ {step['screen']}", font=fonts["card_sub"], fill=track["color"])
            
            # Action Text (support multi-line)
            action_lines = step["action"].split("\n")
            line_y = curr_y + 84
            for al in action_lines:
                draw.text((tx + 20, line_y), al, font=fonts["small"], fill="#94a3b8")
                line_y += 20

            # Connector Arrow to next step
            if idx < len(track["steps"]) - 1:
                arrow_start = (tx + card_w // 2, curr_y + card_h)
                arrow_end = (tx + card_w // 2, curr_y + card_h + gap_y)
                draw_arrow(draw, arrow_start, arrow_end, color=track["color"], width=3, arrowhead_len=12)

            curr_y += card_h + gap_y

    # Footer note
    draw.text((80, h - 50), "Petosory Web Platform • User Journey & Screen Interaction Flows • Đồng bộ Supabase Realtime", font=fonts["small"], fill="#64748b")
    draw.text((w - 550, h - 50), "Thiết kế chuẩn hóa luồng người dùng UI/UX", font=fonts["small"], fill="#f97316")

    # Save to both destinations
    img.save("d:/Petosory_Web/public/docs/user_flow_diagram.png", "PNG")
    img.save(os.path.join(artifact_dir, "user_flow_diagram.png"), "PNG")
    print("User flow diagram generated successfully!")

if __name__ == "__main__":
    generate_sitemap()
    generate_user_flow()

