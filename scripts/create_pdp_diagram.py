import os
import math
from PIL import Image, ImageDraw, ImageFont

# Ensure target directories exist
os.makedirs("d:/Petosory_Web/public/docs", exist_ok=True)
artifact_dir = "C:/Users/HN/.gemini/antigravity/brain/eab76a0b-c218-428a-a908-c5666eb6c322"
os.makedirs(artifact_dir, exist_ok=True)

def get_fonts():
    font_path = "C:/Windows/Fonts/segoeui.ttf"
    font_bold = "C:/Windows/Fonts/segoeuib.ttf"
    try:
        f_title = ImageFont.truetype(font_bold, 36)
        f_subtitle = ImageFont.truetype(font_path, 20)
        f_phase_num = ImageFont.truetype(font_bold, 15)
        f_phase_title = ImageFont.truetype(font_bold, 19)
        f_sec_header = ImageFont.truetype(font_bold, 13)
        f_body = ImageFont.truetype(font_path, 13)
        f_bold_body = ImageFont.truetype(font_bold, 13)
        f_tag = ImageFont.truetype(font_bold, 12)
        return {
            "title": f_title,
            "subtitle": f_subtitle,
            "phase_num": f_phase_num,
            "phase_title": f_phase_title,
            "sec_header": f_sec_header,
            "body": f_body,
            "bold_body": f_bold_body,
            "tag": f_tag,
        }
    except Exception as e:
        print("Font error:", e)
        default = ImageFont.load_default()
        return {k: default for k in ["title", "subtitle", "phase_num", "phase_title", "sec_header", "body", "bold_body", "tag"]}

fonts = get_fonts()

def draw_card(draw, x, y, w, h, bg_color, border_color, radius=16, border_width=2):
    draw.rounded_rectangle([x, y, x + w, y + h], radius=radius, fill=bg_color, outline=border_color, width=border_width)

def draw_arrow(draw, start, end, color="#f97316", width=3, arrowhead_len=14):
    x1, y1 = start
    x2, y2 = end
    draw.line([start, end], fill=color, width=width)
    angle = math.atan2(y2 - y1, x2 - x1)
    p1 = (x2 - arrowhead_len * math.cos(angle - math.pi / 6), y2 - arrowhead_len * math.sin(angle - math.pi / 6))
    p2 = (x2 - arrowhead_len * math.cos(angle + math.pi / 6), y2 - arrowhead_len * math.sin(angle + math.pi / 6))
    draw.polygon([end, p1, p2], fill=color)

def generate_pdp():
    w, h = 2700, 1600
    img = Image.new("RGB", (w, h), color="#090e17")
    draw = ImageDraw.Draw(img)

    # Grid background dots
    for gx in range(0, w, 50):
        for gy in range(0, h, 50):
            draw.point((gx, gy), fill="#131c2d")

    # Header Bar
    draw_card(draw, 50, 40, w - 100, 120, "#111928", "#0284c7", radius=20, border_width=2)
    # Badge
    draw_card(draw, 80, 56, 320, 26, "#0369a1", "#38bdf8", radius=6, border_width=1)
    draw.text((95, 60), "PHẦN I • PRODUCT DEVELOPMENT PROCESS", font=fonts["tag"], fill="#ffffff")
    
    # Title & Subtitle
    draw.text((80, 92), "QUY TRÌNH PHÁT TRIỂN SẢN PHẨM PETOSORY WEB PLATFORM", font=fonts["title"], fill="#ffffff")
    draw.text((80, 134), "Mô hình quy trình Agile & Design Thinking 6 giai đoạn: Từ Nghiên cứu thị trường đến Lập trình Full-Stack & Triển khai Production", font=fonts["subtitle"], fill="#94a3b8")

    # 6 Phases Definition
    phases = [
        {
            "phase": "GIAI ĐOẠN 1",
            "name": "RESEARCH & DISCOVERY",
            "vn_name": "Nghiên cứu & Khám phá",
            "icon": "🔍",
            "color": "#06b6d4", # Cyan
            "bg": "#083344",
            "goal": "Thấu cảm người dùng & phân tích thị trường chăm sóc thú cưng",
            "activities": [
                "Khảo sát thói quen nuôi thú cưng tại Hà Nội & các đô thị lớn",
                "Phỏng vấn 2 nhóm đối tượng: Khách nuôi pet & Chủ cơ sở Spa",
                "Phân tích đối tượng cạnh tranh và thị trường ngách",
                "Xác định các Pain Points cốt lõi: Khó tìm tiệm gần nhà, mập mờ giá cả, đặt lịch thủ công dễ trùng ca"
            ],
            "tools": ["Google Forms", "Miro", "Notion", "User Interview"],
            "deliverables": [
                "Báo cáo Nghiên cứu thị trường",
                "Danh sách Pain Points & Cơ hội",
                "Phân tích Benchmark đối thủ"
            ]
        },
        {
            "phase": "GIAI ĐOẠN 2",
            "name": "DEFINE & STRATEGY",
            "vn_name": "Định nghĩa & Chiến lược",
            "icon": "🎯",
            "color": "#38bdf8", # Sky Blue
            "bg": "#0c4a6e",
            "goal": "Xác lập phạm vi tính năng & kiến trúc giải pháp One For All",
            "activities": [
                "Xây dựng 2 Persona: Khách hàng (Pet Parent) & Chủ cơ sở (Spa Owner)",
                "Định vị thương hiệu: Nền tảng chăm sóc thú cưng tích hợp One For All",
                "Phân tích Use Case & viết User Stories chi tiết",
                "Ưu tiên tính năng theo mô hình MoSCoW: Pet Map GPS, Booking, Shop"
            ],
            "tools": ["Jira / Linear", "Confluence", "PRD Doc", "MoSCoW Matrix"],
            "deliverables": [
                "User Personas & Journey Map",
                "Tài liệu đặc tả yêu cầu (PRD)",
                "Product Roadmap & Scope"
            ]
        },
        {
            "phase": "GIAI ĐOẠN 3",
            "name": "UI/UX DESIGN & PROTOTYPE",
            "vn_name": "Thiết kế Giao diện & Trải nghiệm",
            "icon": "🎨",
            "color": "#818cf8", # Indigo
            "bg": "#312e81",
            "goal": "Trực quan hóa luồng tương tác và xây dựng Design System chuẩn",
            "activities": [
                "Thiết kế Kiến trúc thông tin (Information Architecture & Sitemap)",
                "Phác thảo Wireframes (Low-fi) cho các màn hình chính",
                "Xây dựng Petosory Design System: Màu cam (#f97316), Dark/Light mode",
                "Thiết kế High-fidelity Mockups & Interactive Prototype trên Figma"
            ],
            "tools": ["Figma", "UI Component Kit", "Design System", "Lucide Icons"],
            "deliverables": [
                "Sitemap & User Flow Diagrams",
                "Design System & UI Library",
                "Interactive Figma Prototype"
            ]
        },
        {
            "phase": "GIAI ĐOẠN 4",
            "name": "FULL-STACK DEVELOPMENT",
            "vn_name": "Lập trình & Hiện thực hóa",
            "icon": "💻",
            "color": "#f97316", # Petosory Orange
            "bg": "#431407",
            "goal": "Lập trình hệ thống web tốc độ cao, tương tác mượt mà và bảo mật",
            "activities": [
                "Frontend: React 19, Vite, Tailwind CSS v4, Context API",
                "Bản đồ: Leaflet Google Maps, Nominatim Geocoding, GPS Radius Engine",
                "Backend & DB: Supabase PostgreSQL Cloud, Realtime WebSocket",
                "Owner Tools: Dashboard quản lý, duyệt/từ chối lịch hẹn, Mini Map Pin"
            ],
            "tools": ["React 19", "Vite", "Tailwind CSS", "Leaflet", "Supabase"],
            "deliverables": [
                "Source code hoàn chỉnh trên GitHub",
                "Database Schema Cloud & RLS",
                "Tích hợp API & State Manager"
            ]
        },
        {
            "phase": "GIAI ĐOẠN 5",
            "name": "TESTING & QA",
            "vn_name": "Kiểm thử & Đảm bảo chất lượng",
            "icon": "🧪",
            "color": "#34d399", # Emerald
            "bg": "#064e3b",
            "goal": "Đảm bảo tính chính xác nghiệp vụ, độ mượt mà và không có lỗi",
            "activities": [
                "Kiểm thử chức năng (Functional Testing): Đặt lịch, duyệt/từ chối kèm lý do",
                "Kiểm thử bản đồ: Geocoding địa chỉ, tính khoảng cách, zoom & flyTo",
                "Kiểm thử Responsive đa thiết bị & chuyển đổi Light/Dark theme",
                "Kiểm thử hiệu năng (Lighthouse) & sửa lỗi Line ending, Stacking context"
            ],
            "tools": ["Vitest", "Chrome DevTools", "Lighthouse", "Postman"],
            "deliverables": [
                "Test Cases & Bug Report",
                "Báo cáo tương thích đa thiết bị",
                "Tối ưu hóa hiệu năng & CSS"
            ]
        },
        {
            "phase": "GIAI ĐOẠN 6",
            "name": "DEPLOY & CONTINUOUS ITERATION",
            "vn_name": "Triển khai & Vận hành lặp",
            "icon": "🚀",
            "color": "#f43f5e", # Rose
            "bg": "#4c0519",
            "goal": "Đưa sản phẩm lên môi trường Internet và thu thập phản hồi cải tiến",
            "activities": [
                "Triển khai Production lên nền tảng Cloud (Vercel / Netlify CI/CD)",
                "Cấu hình biến môi trường an toàn (Supabase URL & Anon Key)",
                "Theo dõi hiệu năng thực tế và log lỗi máy chủ cơ sở dữ liệu",
                "Thu thập phản hồi từ người dùng và lên kế hoạch v2.0 (Thanh toán online, AI Chatbot)"
            ],
            "tools": ["Vercel / Netlify", "GitHub Actions", "Supabase Monitoring"],
            "deliverables": [
                "Web Production chạy Live",
                "CI/CD Pipeline tự động",
                "Kế hoạch nâng cấp Version 2.0"
            ]
        }
    ]

    col_w = 405
    start_x = 55
    gap_x = 22
    y_top = 200

    # Draw horizontal phase cards
    for idx, p in enumerate(phases):
        px = start_x + idx * (col_w + gap_x)
        
        # Header banner of the phase card
        draw_card(draw, px, y_top, col_w, 115, "#111928", p["color"], radius=16, border_width=2)
        
        # Phase badge
        draw_card(draw, px + 14, y_top + 14, 110, 24, p["bg"], p["color"], radius=6, border_width=1)
        draw.text((px + 22, y_top + 18), p["phase"], font=fonts["tag"], fill=p["color"])
        
        # Icon
        draw.text((px + col_w - 45, y_top + 14), p["icon"], font=fonts["phase_title"], fill="#ffffff")
        
        # Phase Name
        draw.text((px + 14, y_top + 46), p["name"], font=fonts["phase_title"], fill="#ffffff")
        draw.text((px + 14, y_top + 78), p["vn_name"], font=fonts["sec_header"], fill=p["color"])

        # Main Body Card
        body_y = y_top + 130
        body_h = 1180
        draw_card(draw, px, body_y, col_w, body_h, "#131d2e", "#233249", radius=16, border_width=1)

        # 1. SECTION: MỤC TIÊU (GOAL)
        sec1_y = body_y + 20
        draw_card(draw, px + 14, sec1_y, col_w - 28, 90, "#19263c", p["color"], radius=10, border_width=1)
        draw.text((px + 24, sec1_y + 12), "📌 MỤC TIÊU GIAI ĐOẠN:", font=fonts["sec_header"], fill=p["color"])
        
        # Goal text wrap
        words = p["goal"].split(" ")
        line1, line2 = "", ""
        for w_item in words:
            if len(line1 + " " + w_item) < 32:
                line1 += (" " if line1 else "") + w_item
            else:
                line2 += (" " if line2 else "") + w_item
        draw.text((px + 24, sec1_y + 38), line1, font=fonts["body"], fill="#f8fafc")
        if line2:
            draw.text((px + 24, sec1_y + 60), line2, font=fonts["body"], fill="#f8fafc")

        # 2. SECTION: HOẠT ĐỘNG CHÍNH (KEY ACTIVITIES)
        sec2_y = sec1_y + 110
        draw.text((px + 16, sec2_y), "⚙️ HOẠT ĐỘNG THỰC HIỆN:", font=fonts["sec_header"], fill="#e2e8f0")
        
        act_y = sec2_y + 28
        for act in p["activities"]:
            # Bullet point box
            draw.ellipse([px + 18, act_y + 6, px + 24, act_y + 12], fill=p["color"])
            
            # Text wrap for activity
            act_words = act.split(" ")
            l1, l2, l3 = "", "", ""
            for aw in act_words:
                if len(l1 + " " + aw) < 35:
                    l1 += (" " if l1 else "") + aw
                elif len(l2 + " " + aw) < 35:
                    l2 += (" " if l2 else "") + aw
                else:
                    l3 += (" " if l3 else "") + aw
            
            draw.text((px + 32, act_y), l1, font=fonts["body"], fill="#cbd5e1")
            act_y += 20
            if l2:
                draw.text((px + 32, act_y), l2, font=fonts["body"], fill="#94a3b8")
                act_y += 20
            if l3:
                draw.text((px + 32, act_y), l3, font=fonts["body"], fill="#94a3b8")
                act_y += 20
            act_y += 12

        # 3. SECTION: CÔNG CỤ SỬ DỤNG (TOOLS)
        sec3_y = body_y + 640
        draw.text((px + 16, sec3_y), "🛠️ CÔNG CỤ & KỸ THUẬT:", font=fonts["sec_header"], fill="#e2e8f0")
        
        tool_x = px + 16
        tool_y = sec3_y + 26
        for tool in p["tools"]:
            tw = len(tool) * 8 + 24
            if tool_x + tw > px + col_w - 16:
                tool_x = px + 16
                tool_y += 32
            draw_card(draw, tool_x, tool_y, tw, 26, "#1e293b", "#475569", radius=6, border_width=1)
            draw.text((tool_x + 10, tool_y + 5), tool, font=fonts["tag"], fill="#e2e8f0")
            tool_x += tw + 8

        # 4. SECTION: KẾT QUẢ ĐẦU RA (DELIVERABLES)
        sec4_y = body_y + 780
        draw_card(draw, px + 14, sec4_y, col_w - 28, 200, "#162236", "#334155", radius=12, border_width=1)
        draw.text((px + 24, sec4_y + 14), "📦 KẾT QUẢ ĐẦU RA (DELIVERABLES):", font=fonts["sec_header"], fill=p["color"])
        
        del_y = sec4_y + 44
        for dlv in p["deliverables"]:
            draw.text((px + 24, del_y), f"✓ {dlv}", font=fonts["bold_body"], fill="#f1f5f9")
            del_y += 36

        # Continuous iteration note at bottom of each card
        draw_card(draw, px + 14, body_y + 1010, col_w - 28, 65, "#0b121e", "#1e293b", radius=10, border_width=1)
        draw.text((px + 24, body_y + 1022), "ĐÁNH GIÁ & HOÀN THIỆN:", font=fonts["tag"], fill="#64748b")
        draw.text((px + 24, body_y + 1042), "Feedback Loop & Kiểm tra chéo (Peer Review)", font=fonts["tag"], fill="#10b981")

        # Connection Arrow to the next phase header
        if idx < len(phases) - 1:
            arrow_start = (px + col_w, y_top + 57)
            arrow_end = (px + col_w + gap_x, y_top + 57)
            draw_arrow(draw, arrow_start, arrow_end, color="#64748b", width=3, arrowhead_len=10)

    # Global Footer Note
    draw.text((80, h - 55), "PETOSORY WEB PLATFORM • PRODUCT DEVELOPMENT PROCESS (PDP) • Agile & Human-Centered Design Framework", font=fonts["body"], fill="#64748b")
    draw.text((w - 580, h - 55), "Tài liệu thiết kế quy trình sản phẩm công nghệ", font=fonts["bold_body"], fill="#0284c7")

    # Save to both destinations
    img.save("d:/Petosory_Web/public/docs/product_development_process.png", "PNG")
    img.save(os.path.join(artifact_dir, "product_development_process.png"), "PNG")
    print("Product Development Process diagram generated successfully!")

if __name__ == "__main__":
    generate_pdp()

