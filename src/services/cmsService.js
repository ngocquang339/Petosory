import { storage } from '../utils/storage.js';

const CMS_HOME_CACHE_KEY = 'petosory_cms_home_v1';
const CMS_BLOGS_CACHE_KEY = 'petosory_cms_blogs_v1';
const CMS_SITE_META_CACHE_KEY = 'petosory_cms_site_meta_v1';

export const FAQ_CATEGORIES = [
  'Mua hàng & Giao nhận',
  'Đặt lịch Spa & Thú y',
  'Thanh toán & Hoàn tiền',
  'Tài khoản, Xu & Voucher',
];

export const DEFAULT_SITE_CONTACT = {
  brandTagline: 'PETOSORY-Nền tảng chăm sóc thú cưng One For All',
  areaLabel: 'Hà Nội',
  hotline: '1900 6868',
  workingHours: '8:00 - 21:00',
  supportEmail: 'support@petosory.vn',
  headquartersAddress: '142 Hoàng Cầu, Đống Đa, Hà Nội',
  headerPerkText: 'Giao hàng tận nơi • Miễn phí vận chuyển từ 500k',
  footerAboutText:
    'PETOSORY - Nền tảng chăm sóc thú cưng One For All. Kết nối khách hàng, spa làm đẹp, phòng khám thú y và mua sắm thông minh.',
  copyrightText: '© 2026 Petosory Platform. Nền tảng chăm sóc thú cưng One For All tại Hà Nội.',
};

export const SEED_PAGE_SEO_RULES = [
  {
    id: 'seo-home',
    path: '/',
    pageLabel: 'Trang chủ Petosory',
    metaTitle: 'Petosory — Chăm sóc Thú cưng, Đặt lịch Spa & Pet Shop Hà Nội',
    metaDescription:
      'Định vị Pet Spa & Thú y quanh Hà Nội trên Pet Map thời gian thực, mua thức ăn hạt chính hãng giao nhanh 2H.',
    ogTitle: 'Petosory — Nền tảng Chăm sóc Thú cưng One For All',
    ogDescription: 'Đặt lịch Spa 30 giây • Siêu thị thú cưng chính hãng 100% giao hỏa tốc 2H.',
    ogImage:
      'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=1200&auto=format&fit=crop&q=80',
  },
  {
    id: 'seo-shop',
    path: '/shop',
    pageLabel: 'Cửa hàng Pet Shop',
    metaTitle: 'Siêu thị Thức ăn, Hạt, Pate & Phụ kiện Thú cưng | Petosory Shop',
    metaDescription:
      'Mua hạt Royal Canin, Zenith, cát đậu nành, sữa tắm và phụ kiện thú cưng chính hãng, kiểm duyệt hạn sử dụng từng lô.',
    ogTitle: 'Petosory Shop — 100% Chính Hãng Giao 2H Hà Nội',
    ogDescription: 'Săn deal Flash Sale & Voucher chuỗi đăng nhập mỗi ngày cho Boss yêu.',
    ogImage:
      'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=1200&auto=format&fit=crop&q=80',
  },
  {
    id: 'seo-map',
    path: '/map',
    pageLabel: 'Bản đồ Pet Map Spa & Thú y',
    metaTitle: 'Pet Map — Tìm Pet Spa, Grooming & Phòng khám Thú y gần bạn | Petosory',
    metaDescription:
      'So sánh không gian vệ sinh, giá dịch vụ theo cân nặng và đặt lịch hẹn thời gian thực tại hơn 50+ cơ sở Spa & Thú y Hà Nội.',
    ogTitle: 'Pet Map GPS — Tìm Spa & Thú y uy tín quanh bạn',
    ogDescription: 'Chỉ đường trực tiếp, xem khung giờ trống thực tế và đặt lịch chỉ 30 giây.',
    ogImage:
      'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=1200&auto=format&fit=crop&q=80',
  },
];

export const SEED_SEO_REDIRECTS = [
  {
    id: 'redir-1',
    fromPath: '/cua-hang-cu',
    toPath: '/shop',
    statusCode: 301,
    note: 'Chuyển hướng URL cửa hàng phiên bản cũ sang /shop',
    hitCount: 18,
    isActive: true,
  },
  {
    id: 'redir-2',
    fromPath: '/spa-ha-noi',
    toPath: '/map',
    statusCode: 301,
    note: 'Gộp trang danh bạ Spa cũ về bản đồ Pet Map',
    hitCount: 27,
    isActive: true,
  },
];

export const SEED_STATIC_PAGES = [
  {
    id: 'sp-about',
    slug: 'gioi-thieu',
    title: 'Giới thiệu về Petosory',
    sectionGroup: 'COMPANY',
    summary: 'Sứ mệnh xây dựng hệ sinh thái chăm sóc thú cưng minh bạch, chuẩn 5 sao tại Hà Nội.',
    content: `Petosory ra đời với mục tiêu trở thành nền tảng chăm sóc thú cưng "One For All" hàng đầu dành cho cộng đồng nuôi thú cưng tại Hà Nội.

1. Hệ sinh thái khép kín Shop ↔ Spa ↔ Thú y:
- Định vị và đặt lịch Spa/Grooming/Khám thú y theo thời gian thực qua Pet Map GPS.
- Mua sắm thức ăn, phụ kiện chính hãng được kiểm duyệt nguồn gốc và hạn sử dụng theo từng lô hàng.
- Hộ chiếu thú cưng (Pet Passport) và nhật ký theo dõi sức khỏe hậu khám kết nối trực tiếp chủ nuôi với bác sĩ & groomer.

2. Cam kết minh bạch:
- Mọi đơn hàng và tiền cọc dịch vụ đều được bảo vệ qua cơ chế ký quỹ Escrow của sàn.`,
    seoTitle: 'Giới thiệu về Petosory — Hệ sinh thái Chăm sóc Thú cưng One For All',
    seoDescription: 'Tìm hiểu tầm nhìn, giá trị cốt lõi và hệ sinh thái Pet Map, Pet Shop, Pet Passport của Petosory.',
    ogImage: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=1200&auto=format&fit=crop&q=80',
    isPublished: true,
  },
  {
    id: 'sp-careers',
    slug: 'tuyen-dung',
    title: 'Tuyển dụng tại Petosory',
    sectionGroup: 'COMPANY',
    summary: 'Gia nhập đội ngũ công nghệ, vận hành và chuyên gia chăm sóc thú cưng trẻ trung của Petosory.',
    content: `Petosory luôn chào đón những người yêu động vật và đam mê công nghệ cùng kiến tạo trải nghiệm chăm sóc thú cưng tốt hơn mỗi ngày.

Các vị trí đang mở tuyển tại văn phòng Hà Nội:
- Chuyên viên Phát triển Đối tác Spa & Phòng khám Thú y (BD).
- Chuyên viên Chăm sóc Khách hàng & Điều phối Tranh chấp (Trust & Safety).
- Kỹ sư Phần mềm Fullstack (React / Node.js / PostgreSQL).

Gửi CV về email tuyển dụng hoặc liên hệ trực tiếp qua mục Thông tin liên hệ ở cuối trang.`,
    seoTitle: 'Tuyển dụng Petosory — Cơ hội nghề nghiệp ngành Pet Tech Hà Nội',
    seoDescription: 'Khám phá các vị trí đang tuyển dụng tại Petosory Hà Nội cùng môi trường làm việc thân thiện thú cưng.',
    ogImage: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1200&auto=format&fit=crop&q=80',
    isPublished: true,
  },
  {
    id: 'sp-regulations',
    slug: 'quy-che-hoat-dong',
    title: 'Quy chế hoạt động & Chính sách sàn Petosory',
    sectionGroup: 'POLICY',
    summary: 'Quy định quyền và nghĩa vụ của Khách hàng, Chủ Shop, Chủ Spa và Ban quản trị sàn Petosory.',
    content: `Quy chế này quy định các nguyên tắc minh bạch và an toàn khi tham gia giao dịch trên sàn TMĐT & Dịch vụ thú cưng Petosory:

1. Định danh pháp lý (KYC) & Kiểm duyệt:
- Toàn bộ Chủ Shop và Chủ Spa phải hoàn tất xác minh CCCD, Giấy phép kinh doanh và chứng chỉ chuyên môn liên quan trước khi mở bán.

2. Bảo vệ người mua & Ký quỹ (Escrow):
- Tiền thanh toán đơn hàng và gói combo trả trước được sàn giữ trung gian an toàn, chỉ giải ngân khi khách xác nhận hoàn tất và hết hạn khiếu nại.

3. Chính sách chống giao dịch ngoài sàn & An toàn động vật:
- Nghiêm cấm chèn số điện thoại/link cá nhân lôi kéo ngoài sàn và cấm tuyệt đối mọi nội dung ngược đãi động vật.`,
    seoTitle: 'Quy chế hoạt động sàn TMĐT & Dịch vụ Thú cưng Petosory',
    seoDescription: 'Toàn văn quy chế hoạt động, cơ chế KYC đối tác, ký quỹ Escrow và phân xử tranh chấp của Petosory.',
    ogImage: '',
    isPublished: true,
  },
  {
    id: 'sp-guide',
    slug: 'huong-dan-mua-hang-dat-lich',
    title: 'Hướng dẫn Mua hàng & Đặt lịch Spa',
    sectionGroup: 'GUIDE',
    summary: 'Các bước chi tiết để đặt mua thức ăn giao nhanh 2H, áp dụng Voucher/Xu và đặt lịch hẹn trên Pet Map.',
    content: `Chỉ với 3 bước đơn giản trên Petosory:

A. Hướng dẫn đặt lịch Spa / Thú y:
1. Mở bản đồ Pet Map, chọn cơ sở uy tín gần bạn và xem bảng giá công khai theo loài & cân nặng.
2. Chọn thú cưng từ hồ sơ, chọn khung giờ trống (kèm ưu đãi Giờ Vàng nếu có), áp dụng Voucher đặt lịch hoặc Pet Xu.
3. Xác nhận đặt lịch — theo dõi trực tiếp tiến độ chăm sóc bé từ Check-in đến Check-out.

B. Hướng dẫn mua hàng Pet Shop:
1. Chọn sản phẩm chính hãng, thêm vào giỏ hàng hoặc chọn giao thẳng tới chi nhánh Spa (Click & Collect).
2. Áp dụng Voucher mua hàng & Pet Xu, thanh toán linh hoạt bằng COD hoặc chuyển khoản VietQR tự động xác nhận.`,
    seoTitle: 'Hướng dẫn Mua hàng & Đặt lịch Spa chi tiết | Petosory',
    seoDescription: 'Hướng dẫn từng bước đặt lịch Pet Spa trên Pet Map, dùng Voucher/Pet Xu và thanh toán VietQR tự động.',
    ogImage: '',
    isPublished: true,
  },
];

export const SEED_FAQ_ITEMS = [
  {
    id: 'faq-1',
    category: 'Đặt lịch Spa & Thú y',
    question: 'Làm sao để đặt lịch Spa đúng khung giờ trống và tránh phải chờ đợi?',
    answer:
      'Bạn mở trang Pet Map, chọn cơ sở Spa mong muốn rồi bấm Đặt lịch. Hệ thống đồng bộ năng lực bàn cắt/bồn tắm và lịch khách vãng lai theo thời gian thực, chỉ hiển thị những khung giờ thực sự còn chỗ.',
    displayOrder: 1,
    isPublished: true,
  },
  {
    id: 'faq-2',
    category: 'Mua hàng & Giao nhận',
    question: 'Tôi có thể mua bao hạt lớn và nhờ giao thẳng tới tiệm Spa nơi bé đang lưu trú không?',
    answer:
      'Có! Tại bước Thanh toán (Checkout), bạn chọn hình thức "Gửi tại cơ sở Spa (Click & Collect)" và chọn lịch hẹn đang có. Shop sẽ giao thẳng tới chi nhánh Spa để thợ dùng đúng đồ ăn cho bé hoặc bàn giao lại khi bạn tới đón.',
    displayOrder: 2,
    isPublished: true,
  },
  {
    id: 'faq-3',
    category: 'Thanh toán & Hoàn tiền',
    question: 'Thanh toán bằng mã VietQR có tự động xác nhận đơn không?',
    answer:
      'Có. Mã VietQR tự điền sẵn đúng số tiền và nội dung chuyển khoản của đơn hàng. Ngay khi giao dịch hoàn tất, hệ thống đối soát tự động đóng cửa sổ QR và cập nhật trạng thái Đã thanh toán.',
    displayOrder: 3,
    isPublished: true,
  },
  {
    id: 'faq-4',
    category: 'Tài khoản, Xu & Voucher',
    question: 'Voucher mua hàng và Voucher đặt lịch có dùng chung với nhau được không?',
    answer:
      'Petosory phân tách rõ 2 loại Voucher: Voucher mua hàng dùng tại trang Thanh toán Pet Shop, còn Voucher đặt lịch dùng khi đặt dịch vụ Spa/Thú y. Bạn có thể nhận cả 2 loại luân phiên trong Chuỗi điểm danh đăng nhập hàng ngày cùng Pet Xu.',
    displayOrder: 4,
    isPublished: true,
  },
];

export const CAMPAIGN_THEME_PRESETS = {
  TET_LUNAR: {
    id: 'TET_LUNAR',
    label: 'Tết Nguyên Đán (Đỏ - Vàng Phú Quý)',
    ribbonCls: 'bg-gradient-to-r from-red-700 via-rose-600 to-amber-500 text-white',
    cardCls: 'from-red-600 via-rose-600 to-amber-500 text-white',
    badgeCls: 'bg-amber-300 text-red-900',
  },
  PET_FESTIVAL: {
    id: 'PET_FESTIVAL',
    label: 'Ngày hội Thú cưng (Cam - Tím Rực Rỡ)',
    ribbonCls: 'bg-gradient-to-r from-orange-600 via-fuchsia-600 to-purple-600 text-white',
    cardCls: 'from-orange-500 via-fuchsia-600 to-purple-600 text-white',
    badgeCls: 'bg-white/25 text-white',
  },
  SUMMER_SPLASH: {
    id: 'SUMMER_SPLASH',
    label: 'Mùa hè Mát lạnh (Xanh Biển - Ngọc)',
    ribbonCls: 'bg-gradient-to-r from-sky-600 via-cyan-600 to-emerald-500 text-white',
    cardCls: 'from-sky-500 via-cyan-500 to-emerald-500 text-white',
    badgeCls: 'bg-white/25 text-white',
  },
  DEFAULT: {
    id: 'DEFAULT',
    label: 'Mặc định Petosory (Cam - Hổ Phách)',
    ribbonCls: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white',
    cardCls: 'from-orange-500 via-orange-600 to-amber-500 text-white',
    badgeCls: 'bg-white/25 text-white',
  },
};

export const BLOG_CATEGORIES = [
  'Sức Khỏe',
  'Dinh Dưỡng',
  'Chọn Thức Ăn',
  'Nuôi Dưỡng',
  'Huấn Luyện',
  'Grooming & Spa',
];

export const DEFAULT_CMS_LAYOUT_BLOCKS = [
  { id: 'banner_slider', label: 'Banner Slider động Trang chủ', visible: true },
  { id: 'seasonal_spotlight', label: 'Mục nổi bật theo mùa / Chiến dịch', visible: true },
  { id: 'flash_sale', label: 'Khối Flash Sale Trang chủ', visible: true },
  { id: 'priority_categories', label: 'Danh mục Ưu tiên Hệ sinh thái', visible: true },
  { id: 'pet_map', label: 'Bản đồ Pet Map GPS Thời gian thực', visible: true },
  { id: 'featured_products', label: 'Sản phẩm Dinh dưỡng & Phụ kiện nổi bật', visible: true },
  { id: 'pet_journal', label: 'Cẩm nang chăm sóc thú cưng (Blog)', visible: true },
  { id: 'testimonials', label: 'Đánh giá Cộng đồng Sen', visible: true },
  { id: 'dual_cta', label: 'Khối kêu gọi Khách hàng & Đối tác Spa', visible: true },
];

export const DEFAULT_BANNER_SLIDES = [
  {
    id: 'slide-1',
    badge: 'SIÊU ƯU ĐÃI MÙA ĐÔNG',
    title: 'Combo Spa Sục Ozon + Hạt Cao Cấp Giảm Tới 25%',
    subtitle: 'Đặt lịch Spa quanh Hà Nội trong 30 giây, giao hạt & pate hỏa tốc 2H tận cửa.',
    imageUrl: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=1200&auto=format&fit=crop&q=80',
    ctaLabel: 'Đặt lịch Pet Map ngay',
    ctaLink: '/map',
    active: true,
  },
  {
    id: 'slide-2',
    badge: 'CHÍNH HÃNG 100%',
    title: 'Dinh Dưỡng Chuẩn Thú Y Cho Chó & Mèo Mọi Độ Tuổi',
    subtitle: 'Royal Canin, Zenith, cát đậu nành khử mùi — kiểm duyệt hạn sử dụng từng lô hàng.',
    imageUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1200&auto=format&fit=crop&q=80',
    ctaLabel: 'Ghé Siêu thị Pet Shop',
    ctaLink: '/shop',
    active: true,
  },
];

export const DEFAULT_CMS_HOMEPAGE_CONFIG = {
  id: 'default',
  layoutBlocks: structuredClone(DEFAULT_CMS_LAYOUT_BLOCKS),
  bannerSlides: structuredClone(DEFAULT_BANNER_SLIDES),
  flashSaleConfig: {
    title: 'Flash Sale Hôm Nay — Deal Sốc Cho Boss',
    subtitle: 'Số lượng có hạn — ưu đãi trực tiếp từ các Shop chính hãng trên Petosory.',
    badgeText: '⚡ GIẢM ĐẾN 35%',
    endsAt: '2026-12-31T23:59:00+07:00',
    productIds: [],
  },
  priorityCategoryIds: ['food', 'hygiene', 'accessories', 'health'],
  popupConfig: {
    enabled: false,
    badge: 'ƯU ĐÃI ĐỘC QUYỀN',
    title: 'Tặng Voucher 50.000đ cho lần đặt lịch Spa đầu tiên!',
    body: 'Khám phá hơn 50+ cơ sở Spa & Thú y xác thực quanh Hà Nội và tích xu đổi quà mỗi ngày.',
    imageUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
    ctaLabel: 'Khám phá ngay',
    ctaLink: '/map',
    startAt: null,
    endAt: null,
  },
  seoConfig: {
    siteTitle: 'Petosory — Nền tảng Chăm sóc Thú cưng, Đặt lịch Spa & Siêu thị Pet Shop Hà Nội',
    metaDescription:
      'Đặt lịch Pet Spa, Phòng khám thú y trên Pet Map GPS thời gian thực và mua thức ăn, phụ kiện thú cưng chính hãng giao nhanh 2H tại Hà Nội.',
    metaKeywords: 'petosory, pet spa ha noi, dat lich grooming, thuc an cho meo, thu y ha noi',
    ogImage: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=1200&auto=format&fit=crop&q=80',
  },
  updatedBy: 'Hệ thống',
};

export const SEED_SCHEDULED_CAMPAIGNS = [
  {
    id: 'camp-tet-2027',
    name: 'Tết Bính Ngọ — Sắm Tết & Làm Đẹp Cho Boss',
    themePreset: 'TET_LUNAR',
    ribbonText: '🧧 CHIẾN DỊCH TẾT NGUYÊN ĐÁN: Tắm cắt tỉa diện Tết & Freeship 2H mọi đơn hạt!',
    spotlightBadge: '🧧 SỰ KIỆN TẾT 2027',
    spotlightTitle: 'Tân Trang Lông Xinh Đón Tết — Ưu Đãi Combo Spa & Lì Xì Xu',
    spotlightSubtitle: 'Đặt trước khung giờ vàng Grooming Tết không lo tăng phụ phí, nhận ngay lì xì 500 Xu Petosory.',
    bannerImage: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=1000&auto=format&fit=crop&q=80',
    ctaLabel: 'Đặt lịch diện Tết ngay',
    ctaLink: '/map',
    popupTitle: '🧧 Khai Xuân Như Ý — Lì Xì Boss Yêu 50.000đ!',
    popupBody: 'Tự động bật từ 00:00 ngày mở chiến dịch Tết. Đặt lịch Spa & mua hạt Tết chính hãng giao 2H.',
    startAt: '2027-01-20T00:00:00+07:00',
    endAt: '2027-02-05T23:59:59+07:00',
    isEnabled: true,
  },
  {
    id: 'camp-pet-festival',
    name: 'Ngày hội Thú cưng Petosory — Pet Fest Hà Nội',
    themePreset: 'PET_FESTIVAL',
    ribbonText: '🎉 NGÀY HỘI THÚ CƯNG PETOSORY: Flash Sale 40% & Miễn phí kiểm tra da lông tại Spa đối tác!',
    spotlightBadge: '🎉 PET FESTIVAL',
    spotlightTitle: 'Ngày Hội Thú Cưng Toàn Sàn — Săn Deal Hạt & Khám Da Miễn Phí',
    spotlightSubtitle: 'Hàng trăm deal độc quyền cho Chó, Mèo, Chim và Thú nhỏ duy nhất trong tuần lễ Pet Fest.',
    bannerImage: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=1000&auto=format&fit=crop&q=80',
    ctaLabel: 'Săn ưu đãi Pet Fest',
    ctaLink: '/shop',
    popupTitle: '🎉 Chào mừng Ngày hội Thú cưng Petosory!',
    popupBody: 'Giảm sâu tới 40% thức ăn & phụ kiện, tặng gói kiểm tra sức khỏe thú cưng khi đặt lịch qua Pet Map.',
    startAt: '2027-03-01T00:00:00+07:00',
    endAt: '2027-03-07T23:59:59+07:00',
    isEnabled: true,
  },
];

export const slugifyVi = (str) =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);

export const SEED_CMS_BLOGS = [
  {
    id: 'blog-1',
    slug: 'top-7-dau-hieu-nhan-biet-thu-cung-cua-ban-bi-di-ung-da-va-cach-xu-ly',
    title: 'Top 7 Dấu Hiệu Nhận Biết Thú Cưng Của Bạn Bị Dị Ứng Da Và Cách Xử Lý',
    excerpt:
      'Ngứa ngáy, gãi liên tục, rụng lông từng mảng là những biểu hiện thường thấy khi thời tiết giao mùa...',
    content: `Dị ứng da ở chó mèo là một trong những bệnh lý da liễu phổ biến nhất, đặc biệt là khi khí hậu chuyển mùa ẩm thấp.

1. Dấu hiệu điển hình:
- Bé liên tục liếm láp bàn chân hoặc cọ xát mặt vào thảm/ghế sofa.
- Da xuất hiện các nốt đỏ, mảng bong tróc vảy gàu hoặc rụng lông hình tròn.
- Tai có mùi hôi hoặc tiết dịch màu nâu đậm.

2. Nguyên nhân chính:
- Dị ứng thức ăn: đạm thịt bò hoặc ngũ cốc không phù hợp.
- Ký sinh trùng: bọ chét, ve rận cắn gây viêm da dị ứng cấp tính.

3. Hướng dẫn chăm sóc tại nhà:
- Tắm bằng sữa tắm chuyên dụng dịu nhẹ chứa yến mạch hoặc trà xanh.
- Đưa bé đến phòng khám thú y gần nhất trên Petosory Map để soi nấm nếu tình trạng kéo dài!`,
    category: 'Sức Khỏe',
    author: 'BS. Nguyễn Văn Hùng',
    readTime: '5 phút đọc',
    date: '28/10/2026',
    image:
      'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    publishAt: null,
    linkedProductIds: ['prod-1', 'prod-3'],
    linkedSpaIds: ['real-pethealth-tqd'],
    seoTitle: 'Top 7 Dấu Hiệu Thú Cưng Bị Dị Ứng Da & Cách Xử Lý | Petosory',
    seoDescription:
      'Nhận biết sớm 7 dấu hiệu dị ứng da ở chó mèo khi giao mùa và hướng dẫn chọn sữa tắm dịu nhẹ, khám thú y kịp thời.',
    seoKeywords: 'di ung da cho meo, sua tam thu cung, suc khoe thu cung, petosory',
  },
  {
    id: 'blog-2',
    slug: 'cam-nang-chon-thuc-an-hat-day-du-dinh-duong-cho-meo-moi-lua-tuoi',
    title: 'Cẩm Nang Chọn Thức Ăn Hạt Đầy Đủ Dinh Dưỡng Cho Mèo Mọi Lứa Tuổi',
    excerpt:
      'Thành phần đạm thô bao nhiêu là chuẩn? Có nên chọn hạt không ngũ cốc (Grain-Free) hay không?...',
    content: `Mèo là loài động vật ăn thịt bắt buộc (Obligate Carnivores), cần hàm lượng protein động vật cao và Taurine thiết yếu mỗi ngày.

1. Đọc bảng thành phần dinh dưỡng:
- Thành phần đầu tiên nên là thịt thật (thịt gà rút xương, cá hồi tươi) thay vì bột độn.
- Hàm lượng Protein thô tối thiểu từ 32% trở lên với mèo trưởng thành.

2. Kết hợp thức ăn khô và thức ăn ướt:
- Hạt khô hỗ trợ giảm mảng bám răng; bổ sung thêm pate/súp thưởng giúp tăng lượng nước, bảo vệ thận và đường tiết niệu.`,
    category: 'Dinh Dưỡng',
    author: 'ThS. Hoàng Thu Thảo',
    readTime: '6 phút đọc',
    date: '24/10/2026',
    image:
      'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    publishAt: null,
    linkedProductIds: ['prod-1', 'prod-2'],
    linkedSpaIds: ['real-pethealth-tqd'],
    seoTitle: 'Cẩm Nang Chọn Thức Ăn Hạt Dinh Dưỡng Cho Mèo | Petosory',
    seoDescription:
      'Hướng dẫn đọc bảng thành phần hạt cho mèo, tiêu chuẩn đạm thô, Taurine và cách phối hợp pate ngừa sỏi thận.',
    seoKeywords: 'chon hat cho meo, dinh duong meo, thuc an thu cung, petosory',
  },
  {
    id: 'blog-3',
    slug: 'bi-quyet-giup-cun-cung-hop-tac-khi-cat-mong-va-tam-tai-nha',
    title: 'Bí Quyết Giúp Cún Cưng Hợp Tác Khi Cắt Móng & Tắm Tại Nhà',
    excerpt:
      'Làm thế nào để giờ tắm không còn là cuộc chiến vật lộn giữa bạn và cún yêu?...',
    content: `Nhiều bé cún hoảng loạn khi nghe tiếng bấm móng hoặc tiếng máy sấy lông. Hãy áp dụng kỹ thuật củng cố tích cực:

- Bước 1: Đặt kìm cắt móng cạnh bánh thưởng trong vài ngày để bé làm quen không sợ hãi.
- Bước 2: Chạm nhẹ vào móng chân bé rồi thưởng ngay bánh pate.
- Bước 3: Chỉ cắt 1–2 móng mỗi lần khi bé bình tĩnh, tránh chạm phần tủy hồng; hoặc đặt lịch Spa Grooming chuyên nghiệp trên Petosory Map.`,
    category: 'Huấn Luyện',
    author: 'Groomer Minh Tuấn',
    readTime: '4 phút đọc',
    date: '19/10/2026',
    image:
      'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=800&auto=format&fit=crop&q=80',
    status: 'PUBLISHED',
    publishAt: null,
    linkedProductIds: ['prod-3'],
    linkedSpaIds: ['real-pethealth-tqd'],
    seoTitle: 'Bí Quyết Cắt Móng & Tắm Cún Cưng An Toàn Tại Nhà | Petosory',
    seoDescription:
      'Phương pháp củng cố tích cực giúp chó cưng hợp tác vui vẻ khi cắt móng, tắm sấy tại nhà hoặc đi Spa.',
    seoKeywords: 'cat mong cho, tam cho tai nha, huan luyen thu cung, petosory',
  },
];

export function applyDocumentSeo({
  title,
  description,
  keywords,
  ogTitle,
  ogDescription,
  ogImage,
  ogUrl,
  ogType = 'website',
} = {}) {
  if (typeof document === 'undefined') return;
  if (title) document.title = title;

  const setMetaByAttr = (attr, key, content) => {
    if (!content) return;
    let el = document.querySelector(`meta[${attr}="${key}"]`);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMetaByAttr('name', 'description', description);
  setMetaByAttr('name', 'keywords', keywords);
  setMetaByAttr('property', 'og:type', ogType);
  setMetaByAttr('property', 'og:title', ogTitle || title);
  setMetaByAttr('property', 'og:description', ogDescription || description);
  if (ogImage) setMetaByAttr('property', 'og:image', ogImage);
  const resolvedUrl = ogUrl || (typeof window !== 'undefined' ? window.location.href : '');
  if (resolvedUrl) setMetaByAttr('property', 'og:url', resolvedUrl);
  setMetaByAttr('name', 'twitter:card', ogImage ? 'summary_large_image' : 'summary');
  setMetaByAttr('name', 'twitter:title', ogTitle || title);
  setMetaByAttr('name', 'twitter:description', ogDescription || description);
  if (ogImage) setMetaByAttr('name', 'twitter:image', ogImage);
}

// ===================== FRONTEND REST API CLIENT =====================

const readSessionJson = (key) => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`petosory_${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const getAuthHeaders = () => {
  const token = readSessionJson('auth_token') || storage.get('auth_token');
  const user = readSessionJson('current_user') || storage.get('current_user');
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  return headers;
};

const notifyCmsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:cms-updated'));
  }
};

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Thao tác quản trị CMS thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const cmsService = {
  getCachedHomepageCms() {
    return (
      storage.get(CMS_HOME_CACHE_KEY) || {
        config: structuredClone(DEFAULT_CMS_HOMEPAGE_CONFIG),
        activeCampaign: null,
        activePopup: null,
        flashSaleProducts: [],
      }
    );
  },

  async getPublicHomepageCms() {
    try {
      const res = await fetch('/api/cms/homepage');
      const data = await res.json().catch(() => null);
      if (res.ok && data?.config) {
        storage.set(CMS_HOME_CACHE_KEY, data);
        return data;
      }
    } catch {
      // Fallback to cache
    }
    return this.getCachedHomepageCms();
  },

  async getPublicBlogs() {
    try {
      const res = await fetch('/api/cms/blogs');
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.blogs)) {
        storage.set(CMS_BLOGS_CACHE_KEY, data.blogs);
        return data.blogs;
      }
    } catch {
      // Fallback
    }
    return storage.get(CMS_BLOGS_CACHE_KEY) || SEED_CMS_BLOGS;
  },

  async getPublicBlogByIdOrSlug(idOrSlug) {
    try {
      const res = await fetch(`/api/cms/blogs/${encodeURIComponent(idOrSlug)}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.blog) return data.blog;
    } catch {
      // Fallback
    }
    const list = storage.get(CMS_BLOGS_CACHE_KEY) || SEED_CMS_BLOGS;
    return list.find((b) => b.id === idOrSlug || b.slug === idOrSlug) || null;
  },

  // Admin CMS APIs
  async getAdminCmsOverview() {
    return apiCall('/api/admin/cms/overview', { method: 'GET' });
  },

  async saveHomepageConfig(payload) {
    const data = await apiCall('/api/admin/cms/homepage', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async saveScheduledCampaign(payload) {
    const data = await apiCall('/api/admin/cms/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async deleteScheduledCampaign(id) {
    const data = await apiCall(`/api/admin/cms/campaigns/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },

  async saveCmsBlog(payload) {
    const data = await apiCall('/api/admin/cms/blogs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async deleteCmsBlog(id) {
    const data = await apiCall(`/api/admin/cms/blogs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },

  // ===================== SITE-WIDE SEO, SITEMAP, 301 REDIRECTS, STATIC PAGES, FAQ & HEADER/FOOTER =====================
  getCachedSiteMeta() {
    return (
      storage.get(CMS_SITE_META_CACHE_KEY) || {
        siteContact: structuredClone(DEFAULT_SITE_CONTACT),
        pageSeoRules: structuredClone(SEED_PAGE_SEO_RULES),
        redirects: structuredClone(SEED_SEO_REDIRECTS),
        staticPages: structuredClone(SEED_STATIC_PAGES),
        faqs: structuredClone(SEED_FAQ_ITEMS),
      }
    );
  },

  async getPublicSiteMeta() {
    try {
      const res = await fetch('/api/cms/site-meta');
      const data = await res.json().catch(() => null);
      if (res.ok && data?.siteContact) {
        storage.set(CMS_SITE_META_CACHE_KEY, data);
        return data;
      }
    } catch {
      // Fallback
    }
    return this.getCachedSiteMeta();
  },

  async getPublicStaticPage(slug) {
    try {
      const res = await fetch(`/api/cms/pages/${encodeURIComponent(slug)}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.page) return data.page;
    } catch {
      // Fallback
    }
    const cached = this.getCachedSiteMeta();
    return (cached.staticPages || []).find((p) => p.slug === slug && p.isPublished) || null;
  },

  async recordRedirectHit(redirectId) {
    try {
      await fetch(`/api/seo/redirects/${encodeURIComponent(redirectId)}/hit`, { method: 'POST' });
    } catch {
      // ignore
    }
  },

  async getSitemapXmlPreview() {
    const res = await fetch('/api/seo/sitemap.xml');
    return res.text();
  },

  async getAdminSeoStaticOverview() {
    return apiCall('/api/admin/seo-static/overview', { method: 'GET' });
  },

  async adminSaveSiteContact(payload) {
    const data = await apiCall('/api/admin/cms/site-contact', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async adminSavePageSeoRule(payload) {
    const data = await apiCall('/api/admin/seo/page-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async adminDeletePageSeoRule(id) {
    const data = await apiCall(`/api/admin/seo/page-rules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },

  async adminSaveRedirect301(payload) {
    const data = await apiCall('/api/admin/seo/redirects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async adminDeleteRedirect301(id) {
    const data = await apiCall(`/api/admin/seo/redirects/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },

  async adminSaveStaticPage(payload) {
    const data = await apiCall('/api/admin/cms/pages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async adminDeleteStaticPage(id) {
    const data = await apiCall(`/api/admin/cms/pages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },

  async adminSaveFaq(payload) {
    const data = await apiCall('/api/admin/cms/faqs', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyCmsUpdated();
    return data;
  },

  async adminDeleteFaq(id) {
    const data = await apiCall(`/api/admin/cms/faqs/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    notifyCmsUpdated();
    return data;
  },
};

export default cmsService;
