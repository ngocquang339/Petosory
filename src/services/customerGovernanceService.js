import { storage } from '../utils/storage.js';

const GOV_CACHE_KEY = 'petosory_admin_customer_gov_v1';
const TAXONOMY_CACHE_KEY = 'petosory_public_pet_taxonomy_v1';

export const ACCOUNT_STATUS_META = {
  ACTIVE: { label: 'Đang hoạt động', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  SUSPENDED: { label: 'Tạm khóa có thời hạn', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  BANNED: { label: 'Khóa vĩnh viễn', cls: 'bg-rose-600 text-white border-rose-700' },
  ANONYMIZED: { label: 'Đã xóa / Ẩn danh hóa PII', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
};

export const ABUSE_REASON_PRESETS = [
  { id: 'FAKE_ORDERS', label: 'Tạo đơn hàng ảo' },
  { id: 'REPEATED_NO_SHOW', label: 'Bom hàng / Hủy đơn nhiều lần' },
  { id: 'COMMENT_SPAM', label: 'Spam bình luận / Đánh giá rác' },
  { id: 'VOUCHER_ABUSE', label: 'Trục lợi mã giảm giá / Tạo nhiều tài khoản' },
];

export const PRIVACY_REQUEST_TYPES = [
  {
    id: 'DATA_EXPORT',
    label: 'Xuất dữ liệu cá nhân (JSON)',
    desc: 'Trích xuất toàn bộ hồ sơ, thú cưng, đơn hàng, lịch hẹn & đánh giá theo chuẩn bảo vệ dữ liệu cá nhân.',
  },
  {
    id: 'MARKETING_OPT_OUT',
    label: 'Hủy nhận tin quảng cáo / khuyến mãi',
    desc: 'Ngừng toàn bộ email/tin nhắn Broadcast tiếp thị, chỉ giữ thông báo giao dịch thiết yếu.',
  },
  {
    id: 'ACCOUNT_ANONYMIZE',
    label: 'Xóa / Ẩn danh hóa tài khoản',
    desc: 'Xóa sạch PII (tên, email, SĐT, địa chỉ, ảnh) & đóng tài khoản vĩnh viễn; vẫn giữ chứng từ kế toán tài chính ẩn danh theo luật định.',
  },
];

export const PRIVACY_STATUS_META = {
  PENDING: { label: 'Chờ Admin xử lý', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  COMPLETED: { label: '✓ Đã hoàn tất thực thi', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  REJECTED: { label: 'Đã từ chối', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
};

export const HANOI_DISTRICTS = [
  'Đống Đa, Hà Nội',
  'Ba Đình, Hà Nội',
  'Cầu Giấy, Hà Nội',
  'Hai Bà Trưng, Hà Nội',
  'Tây Hồ, Hà Nội',
  'Thanh Xuân, Hà Nội',
  'Hoàn Kiếm, Hà Nội',
];

export const COMMUNITY_TOPIC_TAGS = [
  '#HỏiĐápThúY',
  '#DinhDưỡngChuẩn',
  '#PhòngBệnhTiêmPhòng',
  '#ChămSócMùaLạnh',
  '#KhoeBossXinh',
  '#KinhNghiệmSpa',
];

export const COMMUNITY_REPORT_REASONS = [
  {
    id: 'SPAM',
    label: 'Nội dung rác / Spam bình luận',
    severity: 'NORMAL',
    cls: 'bg-slate-100 text-slate-700 border-slate-300',
  },
  {
    id: 'ILLEGAL_AD',
    label: 'Quảng cáo trái phép / Chèn link kéo khách ngoài sàn',
    severity: 'HIGH',
    cls: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  {
    id: 'MEDICAL_MISINFO',
    label: 'Tư vấn thuốc / chữa bệnh thú y sai lệch gây hại',
    severity: 'HIGH',
    cls: 'bg-orange-100 text-orange-800 border-orange-300',
  },
  {
    id: 'ANIMAL_CRUELTY',
    label: 'KHẨN CẤP: Nội dung ngược đãi / bạo hành động vật',
    severity: 'CRITICAL',
    cls: 'bg-rose-600 text-white border-rose-700',
  },
];

export const UGC_POST_STATUS_META = {
  PENDING: { label: 'Chờ Admin duyệt', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  APPROVED: { label: 'Đã xuất bản', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  HIDDEN: { label: 'Đã ẩn vi phạm', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
  REJECTED: { label: 'Từ chối duyệt', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
};

export const SEED_MASTER_PET_TAXONOMY = [
  {
    id: 'tax-dog',
    speciesCode: 'dog',
    species: 'Chó (Canine)',
    breeds: [
      'Poodle Toy',
      'Corgi Pembroke',
      'Golden Retriever',
      'Shiba Inu',
      'Bichon Frise',
      'Pomeranian (Phốc sóc)',
      'Husky Siberian',
    ],
    lifeStages: ['Chó con (< 12 tháng)', 'Trưởng thành (1–7 tuổi)', 'Lão hóa (> 7 tuổi)'],
    weightByAgeRanges: [
      { ageGroup: 'Chó con (2–6 tháng)', minKg: 1.0, maxKg: 4.5, note: 'Giống nhỏ–trung; tăng cân đều mỗi tuần' },
      { ageGroup: 'Chó nhỡ (6–12 tháng)', minKg: 3.0, maxKg: 12.0, note: 'Chuyển dần sang hạt trưởng thành' },
      { ageGroup: 'Trưởng thành (1–7 tuổi)', minKg: 3.5, maxKg: 28.0, note: 'Theo dõi BCS tránh thừa cân sau triệt sản' },
      { ageGroup: 'Lão hóa (> 7 tuổi)', minKg: 3.0, maxKg: 25.0, note: 'Ưu tiên khẩu phần ít muối, bổ sung khớp' },
    ],
    standardAllergies: [
      'Dị ứng ngũ cốc (Grain)',
      'Dị ứng thịt gà',
      'Viêm da nhạy cảm',
      'Sợ tiếng máy sấy lớn',
    ],
    vaccinationSchedule: [
      { ageLabel: '6–8 tuần tuổi', vaccineName: 'Mũi 1: Vaccine 5 bệnh (Carre, Parvo...)', intervalNote: 'Bắt buộc trước khi ra ngoài' },
      { ageLabel: '9–11 tuần tuổi', vaccineName: 'Mũi 2: Vaccine 7 bệnh', intervalNote: 'Cách mũi 1 đúng 21–28 ngày' },
      { ageLabel: '12–16 tuần tuổi', vaccineName: 'Mũi 3: 7 bệnh + Phòng Dại (Rabies)', intervalNote: 'Hoàn thiện miễn dịch nền' },
      { ageLabel: 'Hàng năm', vaccineName: 'Tiêm nhắc lại 7 bệnh & Phòng Dại', intervalNote: 'Định kỳ mỗi 12 tháng' },
    ],
    dewormingSchedule: [
      { ageLabel: '2–12 tuần tuổi', protocol: 'Tẩy giun đường ruột dạng siro/viên theo kg', intervalNote: 'Mỗi 2 tuần/lần' },
      { ageLabel: '3–6 tháng tuổi', protocol: 'Tẩy nội ký sinh trùng tổng hợp', intervalNote: '1 lần/tháng' },
      { ageLabel: 'Trên 6 tháng', protocol: 'Tẩy giun định kỳ + phòng ve rận ngoài da', intervalNote: 'Mỗi 3 tháng/lần' },
    ],
  },
  {
    id: 'tax-cat',
    speciesCode: 'cat',
    species: 'Mèo (Feline)',
    breeds: [
      'Mèo Anh Lông Ngắn (ALN)',
      'Mèo Anh Lông Dài',
      'Mèo Ba Tư (Persian)',
      'Mèo Munchkin',
      'Mèo Ragdoll',
      'Mèo Mướp Việt Nam',
    ],
    lifeStages: ['Mèo con (< 12 tháng)', 'Trưởng thành (1–8 tuổi)', 'Mèo già (> 8 tuổi)'],
    weightByAgeRanges: [
      { ageGroup: 'Mèo con (2–6 tháng)', minKg: 0.8, maxKg: 2.5, note: 'Cần đạm cao & thức ăn mềm dễ tiêu' },
      { ageGroup: 'Mèo nhỡ (6–12 tháng)', minKg: 2.2, maxKg: 4.0, note: 'Giai đoạn hoàn thiện khung xương' },
      { ageGroup: 'Trưởng thành (1–8 tuổi)', minKg: 3.2, maxKg: 6.5, note: 'Mèo ALN/Ragdoll đực có thể tới 6.5kg' },
      { ageGroup: 'Mèo già (> 8 tuổi)', minKg: 3.0, maxKg: 5.5, note: 'Theo dõi thận & đường tiết niệu' },
    ],
    standardAllergies: [
      'Dị ứng hải sản/cá ngừ',
      'Nhạy cảm đường tiết niệu',
      'Sợ nước & người lạ',
      'Búi lông dạ dày',
    ],
    vaccinationSchedule: [
      { ageLabel: '8 tuần tuổi', vaccineName: 'Mũi 1: Vaccine 4 bệnh (Giảm bạch cầu, Hô hấp...)', intervalNote: 'Kiểm tra sức khỏe trước tiêm' },
      { ageLabel: '12 tuần tuổi', vaccineName: 'Mũi 2: Nhắc lại 4 bệnh', intervalNote: 'Cách mũi 1 đúng 28 ngày' },
      { ageLabel: '16 tuần tuổi', vaccineName: 'Vaccine Phòng Dại (Rabies)', intervalNote: 'Bảo vệ khi đi Spa/Lưu trú' },
      { ageLabel: 'Hàng năm', vaccineName: 'Nhắc lại 4 bệnh + Phòng Dại', intervalNote: 'Định kỳ mỗi 12 tháng' },
    ],
    dewormingSchedule: [
      { ageLabel: '4–12 tuần tuổi', protocol: 'Tẩy giun tròn/sán dây cho mèo con', intervalNote: 'Mỗi 2–3 tuần/lần' },
      { ageLabel: '3–6 tháng tuổi', protocol: 'Tẩy giun định kỳ + kiểm tra rận tai', intervalNote: '1 lần/tháng' },
      { ageLabel: 'Trên 6 tháng', protocol: 'Tẩy giun phổ rộng + nhỏ gáy phòng ký sinh trùng', intervalNote: 'Mỗi 3 tháng/lần' },
    ],
  },
  {
    id: 'tax-bird',
    speciesCode: 'bird',
    species: 'Chim cảnh (Avian)',
    breeds: ['Vẹt Cockatiel', 'Vẹt Yến Phụng (Budgie)', 'Vẹt Sun Conure', 'Vẹt Lovebird', 'Chào mào'],
    lifeStages: ['Chim non (< 6 tháng)', 'Trưởng thành (6 tháng–8 năm)', 'Lớn tuổi (> 8 năm)'],
    weightByAgeRanges: [
      { ageGroup: 'Vẹt nhỏ (Budgie / Lovebird)', minKg: 0.03, maxKg: 0.06, note: '30g – 60g; cân kiểm tra hàng tuần' },
      { ageGroup: 'Vẹt trung (Cockatiel / Sun Conure)', minKg: 0.08, maxKg: 0.14, note: '80g – 140g; giảm >10% cân cần khám ngay' },
    ],
    standardAllergies: [
      'Nhạy cảm khói bếp / chảo chống dính Teflon',
      'Dị ứng bụi hạt mốc',
      'Dễ cảm lạnh khi gặp gió lùa',
    ],
    vaccinationSchedule: [
      { ageLabel: 'Khi mới đón về', vaccineName: 'Tầm soát PBFD / Polyomavirus tại phòng khám chim cảnh', intervalNote: 'Cách ly 14–30 ngày trước khi ghép đàn' },
      { ageLabel: 'Mỗi 6–12 tháng', vaccineName: 'Khám tổng quát đường hô hấp & bổ sung Vitamin A/D3', intervalNote: 'Định kỳ tại bác sĩ thú y ngoại lai' },
    ],
    dewormingSchedule: [
      { ageLabel: 'Định kỳ', protocol: 'Tẩy ký sinh trùng đường tiêu hóa & kiểm tra rận lông', intervalNote: 'Mỗi 6 tháng/lần theo chỉ định thú y' },
    ],
  },
  {
    id: 'tax-reptile',
    speciesCode: 'reptile',
    species: 'Bò sát cảnh (Reptile)',
    breeds: ['Rồng Úc (Bearded Dragon)', 'Rùa Sulcata', 'Tắc kè Leopard Gecko', 'Kỳ nhông Iguana'],
    lifeStages: ['Con non (< 12 tháng)', 'Bán trưởng thành (1–2 tuổi)', 'Trưởng thành (> 2 tuổi)'],
    weightByAgeRanges: [
      { ageGroup: 'Gecko / Rồng Úc non (< 6 tháng)', minKg: 0.02, maxKg: 0.15, note: '20g – 150g; bổ sung Canxi + D3 đều đặn' },
      { ageGroup: 'Rồng Úc trưởng thành', minKg: 0.35, maxKg: 0.6, note: '350g – 600g; đảm bảo đèn UVB 10.0' },
      { ageGroup: 'Rùa Sulcata non–nhỡ', minKg: 0.1, maxKg: 3.5, note: 'Tránh thức ăn giàu đạm gây gồ mai' },
    ],
    standardAllergies: [
      'Thiếu hụt tia UVB gây bệnh xương MBD',
      'Nhạy cảm nhiệt độ thấp / sốc nhiệt',
      'Kẹt da lột ở ngón chân & đuôi',
    ],
    vaccinationSchedule: [
      { ageLabel: 'Mỗi 6 tháng', vaccineName: 'Soi phân kiểm tra cầu trùng/ký sinh trùng & kiểm tra mật độ xương', intervalNote: 'Bò sát không tiêm vaccine như chó mèo, ưu tiên tầm soát định kỳ' },
    ],
    dewormingSchedule: [
      { ageLabel: 'Mới đón / Định kỳ', protocol: 'Tẩy giun sán đường ruột sau khi xét nghiệm phân', intervalNote: 'Mỗi 6 tháng/lần theo liều lượng cân nặng chính xác' },
    ],
  },
  {
    id: 'tax-small',
    speciesCode: 'small_pet',
    species: 'Thú nhỏ (Hamster / Thỏ / Bọ ú)',
    breeds: ['Hamster Bear', 'Hamster Winter White', 'Thỏ Hà Lan (Holland Lop)', 'Bọ ú Guinea Pig'],
    lifeStages: ['Con non (< 3 tháng)', 'Trưởng thành (3 tháng–2 tuổi)', 'Lớn tuổi (> 2 tuổi)'],
    weightByAgeRanges: [
      { ageGroup: 'Hamster trưởng thành', minKg: 0.03, maxKg: 0.18, note: '30g – 180g tùy dòng Winter White / Bear' },
      { ageGroup: 'Bọ ú (Guinea Pig)', minKg: 0.7, maxKg: 1.2, note: 'Bắt buộc bổ sung Vitamin C hàng ngày' },
      { ageGroup: 'Thỏ Hà Lan (Holland Lop)', minKg: 1.2, maxKg: 2.2, note: '80% khẩu phần là cỏ khô Timothy để mài răng' },
    ],
    standardAllergies: [
      'Dị ứng mùn cưa thông (Pine/Cedar)',
      'Nhạy cảm sốc nhiệt (> 29°C)',
      'Rối loạn tiêu hóa do rau ướt / tinh bột',
    ],
    vaccinationSchedule: [
      { ageLabel: 'Thỏ từ 10–12 tuần', vaccineName: 'Vaccine phòng bệnh Xuất huyết ở Thỏ (RHDV)', intervalNote: 'Nhắc lại mỗi 12 tháng tại phòng khám chuyên thú nhỏ' },
    ],
    dewormingSchedule: [
      { ageLabel: 'Thỏ & Bọ ú định kỳ', protocol: 'Kiểm tra cầu trùng đường ruột & ve ghẻ tai', intervalNote: 'Mỗi 6 tháng/lần (tránh dùng thuốc trị ve của chó/mèo cho thỏ)' },
    ],
  },
];

export const SEED_COMMUNITY_UGC_POSTS = [
  {
    id: 'ugc-post-1',
    authorUserId: 'usr-101',
    authorName: 'Nguyễn Thị Hương',
    authorRole: 'customer',
    speciesCode: 'cat',
    title: 'Chia sẻ kinh nghiệm đổi hạt cho Mèo ALN bị nhạy cảm đường tiêu hóa',
    body: 'Bé Mochi nhà mình trước hay đi ngoài mềm mỗi lần đổi hạt. Mình áp dụng công thức trộn 7 ngày (25% -> 50% -> 75% -> 100%) kết hợp men tiêu hóa thú y thấy ổn định hẳn, lông mượt hơn rõ rệt!',
    imageUrl: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
    topicTags: ['#DinhDưỡngChuẩn', '#KhoeBossXinh'],
    featuredTopicTag: '#DinhDưỡngChuẩn',
    isPinned: true,
    moderationStatus: 'APPROVED',
    moderationReason: null,
    moderatedBy: 'Quản trị viên Petosory',
    likesCount: 34,
    createdAt: '20/12/2026 09:15',
  },
  {
    id: 'ugc-post-2',
    authorUserId: 'usr-102',
    authorName: 'Trần Minh Quân',
    authorRole: 'customer',
    speciesCode: 'dog',
    title: 'Hỏi đáp: Poodle 4 tháng tuổi đã tiêm mũi 2 thì bao lâu được đi tắm Spa?',
    body: 'Các sen cho mình hỏi bé Poodle nhà mình vừa tiêm mũi 7 bệnh lần 2 hôm qua. Bác sĩ dặn kiêng tắm mấy ngày và có cần đợi xong mũi 3 mới cho ra Spa cắt tỉa lông không ạ?',
    imageUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=800&auto=format&fit=crop&q=80',
    topicTags: ['#HỏiĐápThúY', '#PhòngBệnhTiêmPhòng'],
    featuredTopicTag: '#HỏiĐápThúY',
    isPinned: false,
    moderationStatus: 'APPROVED',
    moderationReason: null,
    moderatedBy: 'Quản trị viên Petosory',
    likesCount: 19,
    createdAt: '21/12/2026 14:20',
  },
  {
    id: 'ugc-post-3',
    authorUserId: 'usr-102',
    authorName: 'Trần Minh Quân',
    authorRole: 'customer',
    speciesCode: 'dog',
    title: 'Bán hạt xách tay giá rẻ sập sàn inbox Zalo 0999888777 nhận chiết khấu ngoài sàn',
    body: 'Ai cần mua hạt siêu rẻ không cần đặt qua web thì kết bạn Zalo riêng giảm 40%, nhận ship riêng toàn Hà Nội nhé mọi người!',
    imageUrl: '',
    topicTags: [],
    featuredTopicTag: null,
    isPinned: false,
    moderationStatus: 'APPROVED',
    moderationReason: null,
    moderatedBy: null,
    likesCount: 0,
    createdAt: '21/12/2026 18:05',
  },
];

export const SEED_COMMUNITY_UGC_COMMENTS = [
  {
    id: 'ugc-cmt-1',
    postId: 'ugc-post-1',
    authorUserId: 'usr-102',
    authorName: 'Trần Minh Quân',
    authorRole: 'customer',
    body: 'Cảm ơn chia sẻ siêu hữu ích ạ, mình cũng đang đổi hạt cho bé mèo 6 tháng ở nhà!',
    moderationStatus: 'APPROVED',
    moderationReason: null,
    createdAt: '20/12/2026 10:02',
  },
  {
    id: 'ugc-cmt-2',
    postId: 'ugc-post-2',
    authorUserId: 'usr-101',
    authorName: 'Nguyễn Thị Hương',
    authorRole: 'customer',
    body: 'Nên kiêng tắm ít nhất 7 ngày sau tiêm và đợi hoàn thành đủ 3 mũi + 14 ngày hãy cho bé tiếp xúc môi trường ngoài trời cho an toàn bạn nhé.',
    moderationStatus: 'APPROVED',
    moderationReason: null,
    createdAt: '21/12/2026 15:10',
  },
];

export const SEED_COMMUNITY_UGC_REPORTS = [
  {
    id: 'ugc-rep-1',
    reportCode: 'RPT-AD001',
    targetType: 'POST',
    targetId: 'ugc-post-3',
    postId: 'ugc-post-3',
    reporterUserId: 'usr-101',
    reporterName: 'Nguyễn Thị Hương',
    reasonCategory: 'ILLEGAL_AD',
    severity: 'HIGH',
    details: 'Bài viết spam rao bán hàng không rõ nguồn gốc và chèn số Zalo kéo khách giao dịch ngoài sàn.',
    status: 'OPEN',
    resolutionNote: null,
    accountSanction: 'NONE',
    resolvedBy: null,
    resolvedAt: null,
    createdAt: '21/12/2026 18:22',
  },
];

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

const notifyGovUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:customer-gov-updated'));
  }
};

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu quản trị người dùng & cộng đồng thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const customerGovernanceService = {
  getCachedOverview() {
    return (
      storage.get(GOV_CACHE_KEY) || {
        customers: [],
        privacyRequests: [],
        auditLogs: [],
        petTaxonomy: structuredClone(SEED_MASTER_PET_TAXONOMY),
      }
    );
  },

  getCachedPetTaxonomy() {
    return storage.get(TAXONOMY_CACHE_KEY) || structuredClone(SEED_MASTER_PET_TAXONOMY);
  },

  async getPublicPetTaxonomy() {
    const res = await fetch('/api/pet-taxonomy');
    const data = await res.json().catch(() => null);
    if (res.ok && Array.isArray(data?.petTaxonomy)) {
      storage.set(TAXONOMY_CACHE_KEY, data.petTaxonomy);
      return data.petTaxonomy;
    }
    return this.getCachedPetTaxonomy();
  },

  // Admin: fetch complete customer overview (spend, activity, lockouts, abuse signals, privacy requests, pet taxonomy)
  async getAdminOverview() {
    const data = await apiCall('/api/admin/customers/overview', { method: 'GET' });
    if (data && Array.isArray(data.customers)) {
      storage.set(GOV_CACHE_KEY, data);
    }
    if (Array.isArray(data?.petTaxonomy)) {
      storage.set(TAXONOMY_CACHE_KEY, data.petTaxonomy);
    }
    return data;
  },

  async adminUnlockLogin(userId) {
    const data = await apiCall(`/api/admin/customers/${encodeURIComponent(userId)}/unlock-login`, {
      method: 'POST',
    });
    notifyGovUpdated();
    return data;
  },

  async adminUpdateContact(userId, payload) {
    const data = await apiCall(`/api/admin/customers/${encodeURIComponent(userId)}/contact`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async adminModerateAccount(userId, payload) {
    const data = await apiCall(`/api/admin/customers/${encodeURIComponent(userId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async adminProcessPrivacyRequest(requestId, payload) {
    const data = await apiCall(`/api/admin/privacy/requests/${encodeURIComponent(requestId)}/process`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async adminSavePetTaxonomy(payload) {
    const data = await apiCall('/api/admin/pet-taxonomy', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (Array.isArray(data?.petTaxonomy)) {
      storage.set(TAXONOMY_CACHE_KEY, data.petTaxonomy);
    }
    notifyGovUpdated();
    return data;
  },

  async adminDeletePetTaxonomy(taxId) {
    const data = await apiCall(`/api/admin/pet-taxonomy/${encodeURIComponent(taxId)}`, {
      method: 'DELETE',
    });
    if (Array.isArray(data?.petTaxonomy)) {
      storage.set(TAXONOMY_CACHE_KEY, data.petTaxonomy);
    }
    notifyGovUpdated();
    return data;
  },

  // Customer self-service privacy rights
  async getMyPrivacyState() {
    return apiCall('/api/privacy/my-requests', { method: 'GET' });
  },

  async toggleMyMarketingOptOut(optOut) {
    const data = await apiCall('/api/privacy/marketing-opt-out', {
      method: 'PATCH',
      body: JSON.stringify({ optOut: Boolean(optOut) }),
    });
    notifyGovUpdated();
    return data;
  },

  async submitPrivacyRequest(payload) {
    const data = await apiCall('/api/privacy/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  // ===================== COMMUNITY UGC & MODERATION =====================
  async getCommunityFeed() {
    const res = await fetch('/api/community/posts', { headers: getAuthHeaders() });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.message || 'Không thể tải cộng đồng thú cưng.');
    return data;
  },

  async createCommunityPost(payload) {
    const data = await apiCall('/api/community/posts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async addCommunityComment(postId, payload) {
    const data = await apiCall(`/api/community/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async reportCommunityContent(payload) {
    const data = await apiCall('/api/community/reports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async getAdminCommunityOverview() {
    return apiCall('/api/admin/community/overview', { method: 'GET' });
  },

  async adminModeratePost(postId, payload) {
    const data = await apiCall(`/api/admin/community/posts/${encodeURIComponent(postId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async adminModerateComment(commentId, payload) {
    const data = await apiCall(`/api/admin/community/comments/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },

  async adminResolveReport(reportId, payload) {
    const data = await apiCall(`/api/admin/community/reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGovUpdated();
    return data;
  },
};

export default customerGovernanceService;
