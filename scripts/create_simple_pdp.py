import os
import math
from PIL import Image, ImageDraw, ImageFont

os.makedirs("d:/Petosory_Web/public/docs", exist_ok=True)
artifact_dir = "C:/Users/HN/.gemini/antigravity/brain/eab76a0b-c218-428a-a908-c5666eb6c322"
os.makedirs(artifact_dir, exist_ok=True)

def get_fonts():
    font_path = "C:/Windows/Fonts/segoeui.ttf"
    font_bold = "C:/Windows/Fonts/segoeuib.ttf"
    try:
        return {
            "title": ImageFont.truetype(font_bold, 36),
            "subtitle": ImageFont.truetype(font_path, 20),
            "step_num": ImageFont.truetype(font_bold, 28),
            "step_title": ImageFont.truetype(font_bold, 20),
            "step_sub": ImageFont.truetype(font_bold, 14),
            "body": ImageFont.truetype(font_path, 15),
            "badge_title": ImageFont.truetype(font_bold, 12),
            "badge_text": ImageFont.truetype(font_bold, 14),
            "footer": ImageFont.truetype(font_path, 14),
        }
    except Exception as e:
        print("Font error:", e)
        default = ImageFont.load_default()
        return {k: default for k in ["title", "subtitle", "step_num", "step_title", "step_sub", "body", "badge_title", "badge_text", "footer"]}

fonts = get_fonts()

def draw_card(draw, x, y, w, h, bg_color, border_color, radius=16, border_width=2):
    draw.rounded_rectangle([x, y, x + w, y + h], radius=radius, fill=bg_color, outline=border_color, width=border_width)

def draw_arrow(draw, start, end, color="#64748b", width=3, arrowhead_len=14):
    x1, y1 = start
    x2, y2 = end
    draw.line([start, end], fill=color, width=width)
    angle = math.atan2(y2 - y1, x2 - x1)
    p1 = (x2 - arrowhead_len * math.cos(angle - math.pi / 6), y2 - arrowhead_len * math.sin(angle - math.pi / 6))
    p2 = (x2 - arrowhead_len * math.cos(angle + math.pi / 6), y2 - arrowhead_len * math.sin(angle + math.pi / 6))
    draw.polygon([end, p1, p2], fill=color)

def generate_simple_pdp():
    w, h = 2400, 950
    # Sleek dark background
    img = Image.new("RGB", (w, h), color="#0b1320")
    draw = ImageDraw.Draw(img)

    # Grid background dots
    for gx in range(0, w, 40):
        for gy in range(0, h, 40):
            draw.point((gx, gy), fill="#142136")

    # Header section
    draw_card(draw, 75, 45, w - 150, 100, "#111c2e", "#1e293b", radius=18, border_width=2)
    draw.text((105, 60), "🐾 QUY TRÌNH PHÁT TRIỂN SẢN PHẨM PETOSORY", font=fonts["title"], fill="#ffffff")
    draw.text((105, 105), "Product Development Process • 6 giai đoạn phát triển phần mềm chuẩn Agile (Từ Ý tưởng đến Vận hành)", font=fonts["subtitle"], fill="#94a3b8")

    # 6 Simple, Clean Steps
    steps = [
        {
            "num": "01",
            "title": "KHÁM PHÁ",
            "en": "Discovery",
            "icon": "🔍",
            "color": "#06b6d4", # Cyan
            "bg": "#083344",
            "bullets": [
                "Khảo sát thị trường thú cưng",
                "Phỏng vấn người nuôi cún mèo",
                "Tìm ra các vấn đề cốt lõi"
            ],
            "output": "Báo cáo nghiên cứu"
        },
        {
            "num": "02",
            "title": "ĐỊNH NGHĨA",
            "en": "Definition",
            "icon": "🎯",
            "color": "#38bdf8", # Sky
            "bg": "#0c4a6e",
            "bullets": [
                "Xây dựng chân dung Persona",
                "Lập tài liệu yêu cầu (PRD)",
                "Ưu tiên tính năng cốt lõi"
            ],
            "output": "Tài liệu PRD & Roadmap"
        },
        {
            "num": "03",
            "title": "THIẾT KẾ",
            "en": "UI/UX Design",
            "icon": "🎨",
            "color": "#818cf8", # Indigo
            "bg": "#312e81",
            "bullets": [
                "Vẽ Sitemap & User Flow",
                "Xây dựng Petosory Design System",
                "Thiết kế Prototype trên Figma"
            ],
            "output": "Figma Prototype & UI Kit"
        },
        {
            "num": "04",
            "title": "LẬP TRÌNH",
            "en": "Development",
            "icon": "💻",
            "color": "#f97316", # Orange
            "bg": "#431407",
            "bullets": [
                "Frontend: React 19 + Tailwind",
                "Tích hợp Bản đồ Pet Map Leaflet",
                "Database Supabase Realtime"
            ],
            "output": "Mã nguồn hoàn chỉnh"
        },
        {
            "num": "05",
            "title": "KIỂM THỬ",
            "en": "Testing & QA",
            "icon": "🧪",
            "color": "#34d399", # Emerald
            "bg": "#064e3b",
            "bullets": [
                "Kiểm thử luồng đặt lịch & GPS",
                "Kiểm tra tương thích đa thiết bị",
                "Tối ưu hiệu năng & sửa lỗi"
            ],
            "output": "Hệ thống ổn định & Sạch lỗi"
        },
        {
            "num": "06",
            "title": "TRIỂN KHAI",
            "en": "Deployment",
            "icon": "🚀",
            "color": "#f43f5e", # Rose
            "bg": "#4c0519",
            "bullets": [
                "Triển khai Production Cloud",
                "Vận hành và theo dõi máy chủ",
                "Thu thập góp ý để nâng cấp v2.0"
            ],
            "output": "Website chạy thực tế (Live)"
        }
    ]

    card_w = 345
    card_h = 580
    gap_x = 36
    start_x = 75
    y_card = 185

    for idx, s in enumerate(steps):
        cx = start_x + idx * (card_w + gap_x)
        
        # Outer Card
        draw_card(draw, cx, y_card, card_w, card_h, "#111a2a", "#1e2c42", radius=20, border_width=2)

        # Header Box of Card
        draw_card(draw, cx, y_card, card_w, 140, s["bg"], s["color"], radius=20, border_width=2)
        # Inner fill top fix
        draw.rectangle([cx + 2, y_card + 30, cx + card_w - 2, y_card + 138], fill=s["bg"])

        # Number & Icon
        draw.text((cx + 24, y_card + 20), s["num"], font=fonts["step_num"], fill=s["color"])
        draw.text((cx + card_w - 55, y_card + 20), s["icon"], font=fonts["step_num"], fill="#ffffff")

        # Titles
        draw.text((cx + 24, y_card + 68), s["title"], font=fonts["step_title"], fill="#ffffff")
        draw.text((cx + 24, y_card + 98), s["en"].upper(), font=fonts["step_sub"], fill=s["color"])

        # Body - Bullets
        bullet_y = y_card + 180
        for b in s["bullets"]:
            # Bullet dot
            draw.ellipse([cx + 24, bullet_y + 6, cx + 32, bullet_y + 14], fill=s["color"])
            draw.text((cx + 42, bullet_y), b, font=fonts["body"], fill="#e2e8f0")
            bullet_y += 52

        # Output Box at bottom of card
        out_y = y_card + 420
        draw_card(draw, cx + 20, out_y, card_w - 40, 115, "#162238", s["color"], radius=14, border_width=1)
        draw.text((cx + 36, out_y + 16), "KẾT QUẢ ĐẦU RA:", font=fonts["badge_title"], fill="#94a3b8")
        draw.text((cx + 36, out_y + 48), f"✓ {s['output']}", font=fonts["badge_text"], fill=s["color"])

        # Draw arrow connecting to next card
        if idx < len(steps) - 1:
            arrow_start = (cx + card_w + 6, y_card + card_h // 2)
            arrow_end = (cx + card_w + gap_x - 6, y_card + card_h // 2)
            draw_arrow(draw, arrow_start, arrow_end, color="#475569", width=3, arrowhead_len=12)

    # Footer section
    foot_y = 810
    draw_card(draw, 75, foot_y, w - 150, 70, "#111c2e", "#1e293b", radius=14, border_width=1)
    draw.text((105, foot_y + 24), "🔄 VÒNG LẶP AGILE / SCRUM: Sản phẩm được phát triển và tối ưu hóa liên tục dựa trên phản hồi của khách hàng và chủ spa", font=fonts["footer"], fill="#38bdf8")
    draw.text((w - 420, foot_y + 24), "Petosory Web Platform • 2026", font=fonts["footer"], fill="#64748b")

    # Save clean diagrams
    img.save("d:/Petosory_Web/public/docs/product_development_process.png", "PNG")
    img.save(os.path.join(artifact_dir, "product_development_process.png"), "PNG")
    print("Simple PDP diagram generated successfully!")

if __name__ == "__main__":
    generate_simple_pdp()

