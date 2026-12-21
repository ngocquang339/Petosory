import { storage } from '../utils/storage.js';

const SPA_PROFILE_CACHE_KEY = 'petosory_spa_kyc_branches_v1';

export const SPA_KYC_STATUS_META = {
  UNVERIFIED: {
    label: 'Chưa nộp hồ sơ KYC',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
  PENDING_REVIEW: {
    label: 'Chờ Admin thẩm định KYC',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-700',
  },
  NEEDS_REVISION: {
    label: 'Yêu cầu bổ sung hồ sơ',
    cls: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-300 dark:border-orange-700',
  },
  APPROVED: {
    label: 'Đã duyệt mở bán',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
  },
  REJECTED: {
    label: 'Bị từ chối hồ sơ',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-300 dark:border-rose-700',
  },
  SUSPENDED: {
    label: 'Tạm đình chỉ (Vi phạm an toàn)',
    cls: 'bg-red-600 text-white border-red-700',
  },
};

export const INSPECTION_METHODS = [
  { id: 'DOCUMENT_ONLY', label: 'Thẩm định hồ sơ pháp lý & chứng chỉ' },
  { id: 'VIDEO_CALL', label: 'Đã gọi Video kiểm tra cơ sở trực tuyến' },
  { id: 'ONSITE_SURVEY', label: 'Đã khảo sát thực tế trực tiếp tại cơ sở' },
];

export const BRANCH_MEDIA_CATEGORIES = [
  { id: 'BATH_DRY', label: 'Khu tắm sấy', shortLabel: 'Tắm sấy' },
  { id: 'EQUIPMENT', label: 'Máy móc & Thiết bị', shortLabel: 'Máy móc' },
  { id: 'HOTEL_CAGE', label: 'Hạng chuồng lưu trú', shortLabel: 'Chuồng lưu trú' },
  { id: 'STERILIZATION', label: 'Quy trình khử trùng', shortLabel: 'Khử trùng' },
];

export const MEDIA_REJECT_PRESETS = [
  'Ảnh giả / ảnh lấy từ mạng không đúng thực tế cơ sở',
  'Hình ảnh hoặc chú thích chèn SĐT / Zalo / Facebook kéo khách ra ngoài sàn',
  'Không gian khu tắm/chuồng chưa đảm bảo tiêu chuẩn vệ sinh an toàn',
];

export const SPA_SUB_ACCOUNT_ROLES = {
  RECEPTIONIST: {
    id: 'RECEPTIONIST',
    label: 'Lễ tân (Xếp lịch & Check-in/out)',
    shortLabel: 'Lễ tân',
    description: 'Xác nhận/từ chối lịch hẹn, check-in/out khách và gán thợ Groomer phụ trách từng ca.',
    allowedTabs: ['dashboard', 'care_ops'],
    canConfirmReject: true,
    canCheckInOut: true,
    canAssignGroomer: true,
    canUpdateProgress: true,
    onlyAssignedBookings: false,
    badgeCls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  },
  GROOMER: {
    id: 'GROOMER',
    label: 'Thợ Groomer (Chỉ xem lịch được gán & cập nhật tiến độ)',
    shortLabel: 'Thợ Groomer',
    description: 'Chỉ xem các lịch hẹn được phân công cho bản thân và cập nhật từng bước chăm sóc bé.',
    allowedTabs: ['dashboard', 'care_ops'],
    canConfirmReject: false,
    canCheckInOut: false,
    canAssignGroomer: false,
    canUpdateProgress: true,
    onlyAssignedBookings: true,
    badgeCls: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
  },
  ACCOUNTANT: {
    id: 'ACCOUNTANT',
    label: 'Kế toán (Xem ví & đối soát tài chính)',
    shortLabel: 'Kế toán',
    description: 'Chỉ xem thống kê doanh thu, ví đối soát hoa hồng sàn — không tác động lịch hẹn hay KYC.',
    allowedTabs: ['analytics'],
    canConfirmReject: false,
    canCheckInOut: false,
    canAssignGroomer: false,
    canUpdateProgress: false,
    onlyAssignedBookings: false,
    badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
};

export const GROOMING_STAGES = [
  { id: 'WAITING', label: 'Chờ tiếp nhận', badgeCls: 'bg-slate-200 text-slate-700' },
  { id: 'BATHING', label: 'Đang tắm sục Ozone', badgeCls: 'bg-sky-100 text-sky-800' },
  { id: 'DRYING', label: 'Đang sấy chải bông', badgeCls: 'bg-amber-100 text-amber-800' },
  { id: 'STYLING', label: 'Đang cắt tỉa tạo kiểu', badgeCls: 'bg-purple-100 text-purple-800' },
  { id: 'READY_FOR_PICKUP', label: 'Hoàn tất — Sẵn sàng đón bé', badgeCls: 'bg-emerald-100 text-emerald-800' },
];

export const canSpaSubAccountAccessTab = (subAccount, tabId) => {
  if (!subAccount) return true; // Primary Spa Owner has full access
  if (subAccount.status === 'DISABLED') return false;
  const roleMeta = SPA_SUB_ACCOUNT_ROLES[subAccount.staffRole];
  if (!roleMeta) return false;
  return roleMeta.allowedTabs.includes(tabId);
};

/**
 * Compute effective concurrent Spa/Grooming slot limit from declared physical capacity & Admin ceiling.
 */
export const computeBranchEffectiveSlotCap = (cap) => {
  if (!cap) return 2;
  const tables = Math.max(1, Number(cap.groomingTables) || 1);
  const tubs = Math.max(1, Number(cap.bathTubs) || 1);
  const physicalCap = Math.min(tables, tubs);
  const adminCap =
    cap.adminMaxSlotCap !== null && cap.adminMaxSlotCap !== undefined && Number(cap.adminMaxSlotCap) > 0
      ? Number(cap.adminMaxSlotCap)
      : physicalCap;
  return Math.max(1, Math.min(physicalCap, adminCap));
};

export const computeTotalHotelCages = (cap) => {
  if (!cap) return 0;
  return (
    (Number(cap.standardCages) || 0) +
    (Number(cap.vipGlassRooms) || 0) +
    (Number(cap.catZoneCages) || 0)
  );
};

/**
 * Automated off-platform solicitation & contact leak scanner for Spa branch descriptions & gallery captions.
 */
export const scanSpaOffPlatformContent = (rawText = '') => {
  const text = String(rawText || '');
  const violations = [];
  const phoneRegex = /(?:\+?84|0)[\s.-]*(?:3|5|7|8|9)(?:[\s.-]*\d){8}\b/g;
  const zaloRegex = /\b(?:zalo|zl\.me|zalo\.me|kb\s*zalo|nhắn\s*zalo)\b/gi;
  const socialRegex = /(?:facebook\.com|fb\.com|fb\.me|m\.me|tiktok\.com|instagram\.com|https?:\/\/[^\s]+)/gi;

  const phoneHits = text.match(phoneRegex);
  if (phoneHits) {
    violations.push(`Chèn số điện thoại cá nhân (${phoneHits[0]})`);
  }
  if (zaloRegex.test(text)) {
    violations.push('Chèn thông tin Zalo kéo khách ngoài sàn');
  }
  const socialHits = text.match(socialRegex);
  if (socialHits) {
    violations.push(`Chèn liên kết ngoài (${socialHits[0].slice(0, 40)})`);
  }
  return {
    hasViolation: violations.length > 0,
    violations,
  };
};

// ===================== SEED DATA =====================

export const SEED_SPA_KYC_PROFILES = [
  {
    id: 'spa-acct-1',
    ownerEmail: 'spa-owner@petosory.vn',
    brandName: 'Petosory Flagship Spa & Pet Hotel',
    ownerFullName: 'Trần Văn Quản Lý',
    cccdNumber: '001092018456',
    cccdDocName: 'CCCD_TranVanQuanLy_2mat.pdf',
    businessLicenseNo: '01A8029451-HKD',
    businessLicenseDocName: 'GPKD_PetosorySpa_DongDa.pdf',
    bankName: 'MB Bank (Ngân hàng Quân đội)',
    bankAccountNo: '0988123456888',
    bankAccountHolder: 'TRAN VAN QUAN LY',
    leadGroomerName: 'Lê Minh Thư (Master Groomer)',
    groomingCertNo: 'CKA-VN-2025-0412',
    groomingCertDocName: 'ChungChi_Grooming_CKA_LeMinhThu.pdf',
    hasPetHotel: true,
    hygieneCertNo: 'VSAT-TY-HN-2025-889',
    vaccinationLogDocName: 'So_KhuKhuan_TiemPhong_DinhKy_2026.pdf',
    kycStatus: 'PENDING_REVIEW', // Admin inspects via Video/Onsite & grants "Spa Xác Thực"!
    inspectionMethod: 'DOCUMENT_ONLY',
    verifiedBadge: false,
    adminNote: null,
    reviewedBy: null,
    reviewedAt: null,
    createdAt: '14/12/2026 09:00',
  },
  {
    id: 'spa-acct-2',
    ownerEmail: 'petcare.tayho@petosory.vn',
    brandName: 'HappyPaws Grooming & Vet Clinic',
    ownerFullName: 'Phạm Hoàng Nam',
    cccdNumber: '001089044120',
    cccdDocName: 'CCCD_PhamHoangNam.pdf',
    businessLicenseNo: '01B8041122-HKD',
    businessLicenseDocName: 'GPKD_HappyPaws_BaDinh.pdf',
    bankName: 'Vietcombank (VCB)',
    bankAccountNo: '1029384756',
    bankAccountHolder: 'PHAM HOANG NAM',
    leadGroomerName: 'Nguyễn Thảo Vy',
    groomingCertNo: 'IGA-PRO-2024-118',
    groomingCertDocName: 'ChungChi_IGA_ThaoVy.pdf',
    hasPetHotel: true,
    hygieneCertNo: 'VSAT-TY-HN-2025-312',
    vaccinationLogDocName: 'BienBan_VeSinh_HappyPaws.pdf',
    kycStatus: 'APPROVED',
    inspectionMethod: 'ONSITE_SURVEY',
    verifiedBadge: true,
    adminNote: 'Đã khảo sát thực tế tại cơ sở Ba Đình — đạt tiêu chuẩn vệ sinh & phòng cách ly.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '10/12/2026 15:30',
    createdAt: '08/12/2026 11:00',
  },
];

export const SEED_SPA_BRANCHES = [
  {
    id: 'spb-1',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-pethealth-tqd',
    branchName: 'Petosory Spa — Chi nhánh Đống Đa (Cơ sở chính)',
    address: 'Số 55 Trần Quang Diệu, P. Ô Chợ Dừa, Q. Đống Đa, Hà Nội',
    district: 'Q. Đống Đa',
    openTime: '08:00 - 20:30',
    description:
      'Không gian Spa rộng 120m² tách biệt hoàn toàn khu chó và khu mèo, sử dụng nước lọc tinh khiết kết hợp máy sục Ozone Nano và buồng sấy ion âm chống stress cho thú cưng.',
    sterilizationProtocol: 'Đèn UV-C toàn phòng + Sục Ozone bồn tắm & Dung dịch Cloramin B chuẩn thú y',
    sanitizationFrequency: 'Khử khuẩn ngay sau mỗi lượt thú cưng & tổng vệ sinh cuối ngày',
    hasCatSeparation: true,
    hasCamera247: true,
    hotelCageTiers: ['Chuồng Inox 304 tiêu chuẩn', 'Phòng kính VIP điều hòa 2 chiều', 'Phòng riêng cách âm cho Mèo'],
    equipmentSummary: '3 Bồn sục Ozone Nano, 4 Máy sấy Ion âm giảm ồn (<55dB), 4 Bàn cắt thủy lực chống trượt',
    hygieneScore: 98,
    contentModerationStatus: 'APPROVED',
    detectedViolations: [],
    adminModerationNote: null,
    isActive: true,
    createdAt: '14/12/2026 09:15',
  },
  {
    id: 'spb-2',
    spaAccountId: 'spa-acct-1',
    linkedSpaId: 'real-kunmiu-hqv',
    branchName: 'Petosory Spa — Chi nhánh Cầu Giấy (Grooming & Hotel)',
    address: 'Số 108 Xuân Thủy, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội',
    district: 'Q. Cầu Giấy',
    openTime: '08:30 - 20:00',
    description:
      'Chi nhánh chuyên cắt tỉa tạo kiểu Poodle/Bichon và khách sạn thú cưng ngắn ngày với hệ thống lọc không khí HEPA khử mùi chuyên sâu.',
    sterilizationProtocol: 'Phun sương Nano Bạc + Tủ tiệt trùng UV cho kéo & tông đơ cắt tỉa',
    sanitizationFrequency: 'Tiệt trùng dụng cụ sau từng bé & khử khuẩn sàn 3 lần/ngày',
    hasCatSeparation: false,
    hasCamera247: true,
    hotelCageTiers: ['Chuồng Inox 304 tiêu chuẩn', 'Phòng kính VIP điều hòa'],
    equipmentSummary: '2 Bồn tắm nước ấm cảm biến nhiệt, 3 Máy sấy chuyên dụng, Tủ tiệt trùng UV kéo cắt',
    hygieneScore: 92,
    contentModerationStatus: 'APPROVED',
    detectedViolations: [],
    adminModerationNote: null,
    isActive: true,
    createdAt: '14/12/2026 09:40',
  },
  {
    id: 'spb-3',
    spaAccountId: 'spa-acct-2',
    linkedSpaId: 'real-petmart-kimma',
    branchName: 'HappyPaws — Chi nhánh Ba Đình (Spa & Lưu trú chuẩn Y khoa)',
    address: 'Số 42 Liễu Giai, P. Cống Vị, Q. Ba Đình, Hà Nội',
    district: 'Q. Ba Đình',
    openTime: '08:00 - 21:00',
    description:
      'Mô hình Spa kết hợp phòng khám thú y trực chiến, kiểm tra da lông trước khi tắm và khu khách sạn chuẩn bệnh viện không lây nhiễm chéo.',
    sterilizationProtocol: 'Khử khuẩn phòng áp suất âm + Tiệt trùng hấp Autoclave dụng cụ thú y',
    sanitizationFrequency: 'Khử khuẩn liên tục mỗi ca & kiểm tra vi sinh định kỳ hàng tuần',
    hasCatSeparation: true,
    hasCamera247: true,
    hotelCageTiers: ['Phòng kính VIP điều hòa', 'Phòng cách ly theo dõi hậu khám', 'Khu riêng biệt cho Mèo'],
    equipmentSummary: 'Hệ thống tắm trị liệu vi bọt Micro-Bubble, Máy sấy buồng đứng tự động, Đèn soi nấm Wood',
    hygieneScore: 96,
    contentModerationStatus: 'APPROVED',
    detectedViolations: [],
    adminModerationNote: null,
    isActive: true,
    createdAt: '10/12/2026 15:40',
  },
];

export const SEED_SPA_BRANCH_MEDIA = [
  {
    id: 'smed-1',
    branchId: 'spb-1',
    spaAccountId: 'spa-acct-1',
    category: 'BATH_DRY',
    title: 'Khu bồn tắm sục Ozone Nano rộng rãi',
    caption: 'Bồn inox 304 nguyên khối có cảm biến nhiệt độ nước 38°C an toàn cho da bé.',
    imageUrl: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Ảnh thực tế rõ nét',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:00',
    createdAt: '14/12/2026 09:20',
  },
  {
    id: 'smed-2',
    branchId: 'spb-1',
    spaAccountId: 'spa-acct-1',
    category: 'EQUIPMENT',
    title: 'Bàn cắt tỉa thủy lực & máy sấy Ion âm',
    caption: 'Trang bị máy sấy giảm ồn dưới 55dB giúp chó mèo nhát không bị hoảng sợ.',
    imageUrl: 'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Ảnh thực tế rõ nét',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:00',
    createdAt: '14/12/2026 09:22',
  },
  {
    id: 'smed-3',
    branchId: 'spb-1',
    spaAccountId: 'spa-acct-1',
    category: 'HOTEL_CAGE',
    title: 'Phòng kính VIP Khách sạn thú cưng có Camera 24/7',
    caption: 'Mỗi phòng có điều hòa 2 chiều, cây cào móng riêng cho mèo và khử mùi HEPA.',
    imageUrl: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Đạt chuẩn lưu trú',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:02',
    createdAt: '14/12/2026 09:25',
  },
  {
    id: 'smed-4',
    branchId: 'spb-1',
    spaAccountId: 'spa-acct-1',
    category: 'STERILIZATION',
    title: 'Quy trình tiệt trùng UV-C dụng cụ & phòng tắm',
    caption: 'Tất cả lược, kéo cắt và khăn tắm đều được hấp khử khuẩn riêng cho từng thú cưng.',
    imageUrl: 'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Đạt chuẩn khử khuẩn',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:05',
    createdAt: '14/12/2026 09:28',
  },
  {
    id: 'smed-5',
    branchId: 'spb-2',
    spaAccountId: 'spa-acct-1',
    category: 'BATH_DRY',
    title: 'Khu Grooming & Sấy tạo kiểu Cầu Giấy',
    caption: 'Khu vực sấy chải bông thoáng sáng với hệ thống hút lông chuyên dụng.',
    imageUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Ảnh thực tế rõ nét',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:10',
    createdAt: '14/12/2026 09:45',
  },
  {
    id: 'smed-6',
    branchId: 'spb-3',
    spaAccountId: 'spa-acct-2',
    category: 'STERILIZATION',
    title: 'Phòng khử khuẩn áp suất âm chuẩn Y khoa',
    caption: 'Kiểm soát lây nhiễm chéo tuyệt đối cho khu lưu trú và khu Spa Ba Đình.',
    imageUrl: 'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?auto=format&fit=crop&w=800&q=80',
    moderationStatus: 'APPROVED',
    violationFlags: [],
    adminNote: 'Đã thẩm định thực tế',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '10/12/2026 15:45',
    createdAt: '10/12/2026 15:42',
  },
];

export const SEED_SPA_CAPACITIES = [
  {
    branchId: 'spb-1',
    spaAccountId: 'spa-acct-1',
    groomingTables: 3,
    bathTubs: 2,
    standardCages: 10,
    vipGlassRooms: 4,
    catZoneCages: 6,
    openHour: '08:00',
    closeHour: '20:30',
    autoCloseFullSlots: true,
    adminMaxSlotCap: null,
  },
  {
    branchId: 'spb-2',
    spaAccountId: 'spa-acct-1',
    groomingTables: 2,
    bathTubs: 2,
    standardCages: 6,
    vipGlassRooms: 2,
    catZoneCages: 0,
    openHour: '08:30',
    closeHour: '20:00',
    autoCloseFullSlots: true,
    adminMaxSlotCap: null,
  },
  {
    branchId: 'spb-3',
    spaAccountId: 'spa-acct-2',
    groomingTables: 4,
    bathTubs: 3,
    standardCages: 8,
    vipGlassRooms: 5,
    catZoneCages: 6,
    openHour: '08:00',
    closeHour: '21:00',
    autoCloseFullSlots: true,
    adminMaxSlotCap: null,
  },
];

export const SEED_SPA_SUB_ACCOUNTS = [
  {
    id: 'ssub-rec-1',
    spaAccountId: 'spa-acct-1',
    fullName: 'Nguyễn Lan Anh',
    email: 'letan.dongda@petosory.vn',
    staffRole: 'RECEPTIONIST',
    assignedBranchId: 'spb-1',
    permissionsNote: 'Xếp lịch, xác nhận ca, check-in/out & phân công thợ Groomer tại Đống Đa',
    status: 'ACTIVE',
    createdAt: '14/12/2026 10:00',
  },
  {
    id: 'ssub-grm-1',
    spaAccountId: 'spa-acct-1',
    fullName: 'Lê Minh Thư',
    email: 'groomer.thu@petosory.vn',
    staffRole: 'GROOMER',
    assignedBranchId: 'spb-1',
    permissionsNote: 'Master Groomer — chỉ xem lịch được gán và cập nhật tiến độ làm bé',
    status: 'ACTIVE',
    createdAt: '14/12/2026 10:05',
  },
  {
    id: 'ssub-grm-2',
    spaAccountId: 'spa-acct-1',
    fullName: 'Phạm Quốc Bảo',
    email: 'groomer.bao@petosory.vn',
    staffRole: 'GROOMER',
    assignedBranchId: 'spb-2',
    permissionsNote: 'Groomer chuyên chó lớn tại Cầu Giấy',
    status: 'ACTIVE',
    createdAt: '14/12/2026 10:10',
  },
  {
    id: 'ssub-acc-1',
    spaAccountId: 'spa-acct-1',
    fullName: 'Đặng Thu Hà',
    email: 'ketoan.spa@petosory.vn',
    staffRole: 'ACCOUNTANT',
    assignedBranchId: 'spb-1',
    permissionsNote: 'Xem ví, doanh thu và bảng đối soát hoa hồng Spa',
    status: 'ACTIVE',
    createdAt: '14/12/2026 10:12',
  },
];

export const SEED_SPA_AUDIT_LOGS = [
  {
    id: 'saud-seed-1',
    spaAccountId: 'spa-acct-1',
    branchId: 'spb-1',
    actorType: 'OWNER',
    subAccountId: null,
    actorName: 'Trần Văn Quản Lý (Chủ Spa)',
    staffRole: 'OWNER',
    action: 'INIT_CAPACITY_SETUP',
    targetId: 'spb-1',
    detail: 'Thiết lập năng lực Đống Đa: 3 bàn cắt, 2 bồn tắm, 20 chuồng/phòng lưu trú (08:00 - 20:30)',
    createdAt: '14/12/2026 10:00',
  },
  {
    id: 'saud-seed-2',
    spaAccountId: 'spa-acct-1',
    branchId: 'spb-1',
    actorType: 'OWNER',
    subAccountId: 'ssub-grm-1',
    actorName: 'Trần Văn Quản Lý (Chủ Spa)',
    staffRole: 'OWNER',
    action: 'CREATE_SUB_ACCOUNT',
    targetId: 'ssub-grm-1',
    detail: 'Cấp tài khoản phụ Thợ Groomer cho Lê Minh Thư (groomer.thu@petosory.vn)',
    createdAt: '14/12/2026 10:05',
  },
];

// ===================== FRONTEND API CLIENT =====================

const ACTIVE_SPA_SUB_KEY = 'active_spa_sub_account';

export const setActiveSpaSubAccountSession = (subAccount) => {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (!subAccount) sessionStorage.removeItem(`petosory_${ACTIVE_SPA_SUB_KEY}`);
    else sessionStorage.setItem(`petosory_${ACTIVE_SPA_SUB_KEY}`, JSON.stringify(subAccount));
  } catch {
    // ignore
  }
};

export const getActiveSpaSubAccountSession = () => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(`petosory_${ACTIVE_SPA_SUB_KEY}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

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
  const sub = getActiveSpaSubAccountSession();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  if (sub?.id) {
    headers['x-spa-sub-account-id'] = String(sub.id);
    headers['x-spa-sub-account-name'] = encodeURIComponent(sub.fullName || '');
    headers['x-spa-sub-account-role'] = String(sub.staffRole || '');
  }
  return headers;
};

const notifySpaProfilesUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-profiles-updated'));
  }
};

const getDefaultState = () => ({
  profiles: structuredClone(SEED_SPA_KYC_PROFILES),
  branches: structuredClone(SEED_SPA_BRANCHES),
  media: structuredClone(SEED_SPA_BRANCH_MEDIA),
  capacities: structuredClone(SEED_SPA_CAPACITIES),
  subAccounts: structuredClone(SEED_SPA_SUB_ACCOUNTS),
  auditLogs: structuredClone(SEED_SPA_AUDIT_LOGS),
  bookingAssignments: {},
  slotCapacitySnapshot: {},
  publicBranches: SEED_SPA_BRANCHES.map((b) => {
    const prof = SEED_SPA_KYC_PROFILES.find((p) => p.id === b.spaAccountId);
    return {
      ...b,
      kycStatus: prof?.kycStatus || 'APPROVED',
      verifiedBadge: Boolean(prof?.verifiedBadge),
      brandName: prof?.brandName || b.branchName,
      approvedMedia: SEED_SPA_BRANCH_MEDIA.filter(
        (m) => m.branchId === b.id && m.moderationStatus === 'APPROVED'
      ),
    };
  }),
});

const apiCall = async (url, options = {}) => {
  try {
    const res = await fetch(url, {
      ...options,
      headers: { ...getAuthHeaders(), ...(options.headers || {}) },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status >= 400 && res.status < 500 && data?.message) {
        const err = new Error(data.message);
        err.status = res.status;
        err.code = data.code;
        throw err;
      }
      return null;
    }
    return data;
  } catch (err) {
    if (err?.status >= 400 && err?.status < 500) throw err;
    return null;
  }
};

export const spaProfileService = {
  getStateSync() {
    const cached = storage.get(SPA_PROFILE_CACHE_KEY);
    return cached && Array.isArray(cached.profiles) ? cached : getDefaultState();
  },

  async getState() {
    const data = await apiCall('/api/spa-profiles/state', { method: 'GET' });
    if (data && Array.isArray(data.profiles)) {
      storage.set(SPA_PROFILE_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(SPA_PROFILE_CACHE_KEY, local);
    return local;
  },

  // Spa Owner submits or updates legal KYC, Grooming cert & Hotel hygiene/vaccination dossier
  async submitKycProfile(accountId, payload) {
    const data = await apiCall(`/api/spa-profiles/kyc/${encodeURIComponent(accountId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.profile) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.profile;
    }
    throw new Error('Không thể nộp hồ sơ pháp lý & chứng chỉ Spa.');
  },

  // Admin reviews KYC (DOCUMENT_ONLY | VIDEO_CALL | ONSITE_SURVEY) -> APPROVE (+Spa Xác Thực) | NEEDS_REVISION | REJECT | SUSPEND
  async adminReviewKyc(accountId, payload) {
    const data = await apiCall(`/api/admin/spa-profiles/kyc/${encodeURIComponent(accountId)}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.profile) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.profile;
    }
    throw new Error('Không thể cập nhật kết quả thẩm định KYC Spa.');
  },

  // Spa Owner adds a new branch on their account (auto-scans description for off-platform phone/Zalo!)
  async createBranch(payload) {
    const data = await apiCall('/api/spa-profiles/branches', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.branch) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.branch;
    }
    throw new Error('Không thể tạo chi nhánh Spa mới.');
  },

  // Spa Owner updates branch space description, sterilization standards & equipment
  async updateBranch(branchId, payload) {
    const data = await apiCall(`/api/spa-profiles/branches/${encodeURIComponent(branchId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.branch) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.branch;
    }
    throw new Error('Không thể cập nhật thông tin chi nhánh Spa.');
  },

  // Spa Owner adds categorized space/facility photo (auto-scans caption for phone/Zalo; queues for Admin moderation)
  async addBranchMedia(branchId, payload) {
    const data = await apiCall(`/api/spa-profiles/branches/${encodeURIComponent(branchId)}/media`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.media) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.media;
    }
    throw new Error('Không thể tải lên ảnh không gian cơ sở.');
  },

  // Admin moderates branch content/description (APPROVED | FLAGGED_OFF_PLATFORM)
  async adminModerateBranch(branchId, payload) {
    const data = await apiCall(`/api/admin/spa-profiles/branches/${encodeURIComponent(branchId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.branch) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.branch;
    }
    throw new Error('Không thể hậu kiểm nội dung chi nhánh.');
  },

  // Admin approves or rejects branch gallery photo (blocks fake / off-platform photos!)
  async adminModerateMedia(mediaId, payload) {
    const data = await apiCall(`/api/admin/spa-profiles/media/${encodeURIComponent(mediaId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.media) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.media;
    }
    throw new Error('Không thể duyệt hình ảnh cơ sở Spa.');
  },

  // Spa Owner or Admin updates Branch Capacity Setup (tables, tubs, hotel room tiers, working hours & Admin auto-close)
  async updateBranchCapacity(branchId, payload) {
    const data = await apiCall(`/api/spa-profiles/branches/${encodeURIComponent(branchId)}/capacity`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.capacity) {
      await this.getState();
      notifySpaProfilesUpdated();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:spas-updated'));
      }
      return data;
    }
    throw new Error('Không thể cập nhật năng lực phục vụ chi nhánh.');
  },

  // Spa Owner creates internal staff Sub-Account (RECEPTIONIST | GROOMER | ACCOUNTANT)
  async createSubAccount(payload) {
    const data = await apiCall('/api/spa-profiles/sub-accounts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.subAccount) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.subAccount;
    }
    throw new Error('Không thể tạo tài khoản nhân viên nội bộ.');
  },

  // Spa Owner updates or toggles Sub-Account ACTIVE / DISABLED
  async updateSubAccount(subId, payload) {
    const data = await apiCall(`/api/spa-profiles/sub-accounts/${encodeURIComponent(subId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (data?.subAccount) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.subAccount;
    }
    throw new Error('Không thể cập nhật tài khoản nhân viên.');
  },

  // Receptionist/Owner assigns Groomer OR Groomer updates pet grooming progress (strict RBAC + Admin Audit Log!)
  async updateBookingAssignmentOrProgress(bookingId, payload) {
    const data = await apiCall(
      `/api/spa-profiles/bookings/${encodeURIComponent(bookingId)}/assign-progress`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (data?.assignment) {
      await this.getState();
      notifySpaProfilesUpdated();
      return data.assignment;
    }
    throw new Error('Không thể phân công thợ hoặc cập nhật tiến độ chăm sóc.');
  },
};

export default spaProfileService;
