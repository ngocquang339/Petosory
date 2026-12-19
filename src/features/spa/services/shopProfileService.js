import { storage } from '@/shared/utils/storage.js';

const SHOP_PROFILES_KEY = 'petosory_shop_profiles_v1';
export const VACATION_MAX_DAYS_BEFORE_HIDE = 14;

export const KYC_STATUS_META = {
  UNVERIFIED: {
    label: 'Chưa định danh KYC',
    color: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
  },
  PENDING_REVIEW: {
    label: 'Chờ Admin phê duyệt',
    color: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  APPROVED: {
    label: 'Đã duyệt mở bán',
    color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  REJECTED: {
    label: 'Yêu cầu bổ sung hồ sơ',
    color: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  SUSPENDED: {
    label: 'Đang bị tạm khóa',
    color: 'bg-red-600 text-white',
  },
};

export const SHOP_BADGE_META = {
  NONE: { label: 'Gian hàng tiêu chuẩn', shortLabel: '', color: '' },
  VERIFIED: {
    label: 'Shop Đã Định Danh KYC',
    shortLabel: 'KYC Verified',
    color: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  OFFICIAL_MALL: {
    label: 'Shop Chính Hãng • Pet Mall',
    shortLabel: 'Pet Mall',
    color: 'bg-gradient-to-r from-rose-600 to-orange-500 text-white',
  },
};

export const SUB_ACCOUNT_ROLES = {
  PACKER: {
    id: 'PACKER',
    label: 'Nhân viên đóng gói',
    description: 'Chỉ xem & xử lý Đơn hàng (xác nhận, đóng gói, in vận đơn). Không xem doanh thu hay KYC.',
    allowedTabs: ['orders'],
    badgeColor: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  CHAT_AGENT: {
    id: 'CHAT_AGENT',
    label: 'Nhân viên trực chat & CSKH',
    description: 'Chỉ xử lý Yêu cầu Đổi/Trả, Live Chat, Đánh giá/Q&A & CSKH. Không sửa kho hay xem báo cáo.',
    allowedTabs: ['crm', 'returns'],
    badgeColor: 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  ACCOUNTANT: {
    id: 'ACCOUNTANT',
    label: 'Kế toán đối soát',
    description: 'Chỉ xem Ví & Đối soát tài chính, Hóa đơn VAT và Thống kê Bán hàng. Không chỉnh sửa sản phẩm hay đơn.',
    allowedTabs: ['finance', 'analytics'],
    badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  STORE_MANAGER: {
    id: 'STORE_MANAGER',
    label: 'Quản lý vận hành cửa hàng',
    description: 'Quản lý Đơn hàng, Đổi/Trả, Sản phẩm, Marketing & Trang trí gian hàng (không đổi ngân hàng KYC hay rút tiền).',
    allowedTabs: ['orders', 'returns', 'products', 'marketing', 'storefront'],
    badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
};

export const HANOI_DISTRICT_COORDS = [
  { district: 'Quận Đống Đa', lat: 21.0172, lng: 105.8224 },
  { district: 'Quận Cầu Giấy', lat: 21.0362, lng: 105.7906 },
  { district: 'Quận Nam Từ Liêm', lat: 21.0169, lng: 105.7644 },
  { district: 'Quận Tây Hồ', lat: 21.0685, lng: 105.8248 },
  { district: 'Quận Thanh Xuân', lat: 20.9938, lng: 105.8056 },
  { district: 'Quận Ba Đình', lat: 21.0338, lng: 105.8142 },
  { district: 'Quận Hai Bà Trưng', lat: 21.0091, lng: 105.8565 },
  { district: 'Quận Hoàn Kiếm', lat: 21.0285, lng: 105.8542 },
  { district: 'Quận Long Biên', lat: 21.0365, lng: 105.8955 },
  { district: 'Quận Hà Đông', lat: 20.9718, lng: 105.7788 },
];

export const SHIPPING_CARRIERS = ['GHN Express', 'GHTK', 'Viettel Post'];

/**
 * Policy scanner: detects personal phone numbers or off-platform links (Facebook/Zalo/Telegram)
 * used to steer customers away from Petosory checkout.
 */
export const detectOffPlatformViolations = (text = '') => {
  const raw = String(text || '');
  const warnings = [];
  if (/(0|\+?84)[\s.-]*(3|5|7|8|9)[\s.-]*\d[\s.-]*\d[\s.-]*\d[\s.-]*\d[\s.-]*\d[\s.-]*\d[\s.-]*\d[\s.-]*\d/.test(raw)) {
    warnings.push('Chứa số điện thoại cá nhân (nguy cơ dẫn khách giao dịch ngoài sàn)');
  }
  if (/(facebook\.com|fb\.com|m\.me|zalo\.me|t\.me|telegram|whatsapp|shopee\.vn|lazada\.vn|tiktok\.com)/i.test(raw)) {
    warnings.push('Chứa đường dẫn mạng xã hội / sàn ngoài (Facebook, Zalo, Telegram...)');
  }
  if (/(inbox\s*(zalo|fb|riêng)|nhắn\s*zalo|mua\s*ngoài\s*sàn|chuyển\s*khoản\s*riêng)/i.test(raw)) {
    warnings.push('Chứa từ khóa kêu gọi liên hệ hoặc giao dịch ngoài sàn');
  }
  return warnings;
};

export const canSubAccountAccessTab = (subAccount, tabId) => {
  if (!subAccount) return true; // Main shop owner has full access
  if (subAccount.isActive === false) return false;
  const roleMeta = SUB_ACCOUNT_ROLES[subAccount.staffRole];
  if (!roleMeta) return false;
  return roleMeta.allowedTabs.includes(tabId);
};

const nowVi = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(
    2,
    '0'
  )}`;
};

export const SEED_SHOP_PROFILES = [
  {
    id: 'shop-flagship',
    ownerEmail: 'shop@petosory.vn',
    shopName: 'Petosory Flagship Store',
    kyc: {
      status: 'APPROVED',
      badge: 'OFFICIAL_MALL',
      legalEntityName: 'Công ty TNHH Chăm Sóc Thú Cưng Petosory Việt Nam',
      cccdNumber: '001095012345',
      cccdFrontFile: { name: 'cccd_mat_truoc_le_thi_hoa.jpg', uploadedAt: '10/12/2026' },
      cccdBackFile: { name: 'cccd_mat_sau_le_thi_hoa.jpg', uploadedAt: '10/12/2026' },
      businessLicenseNumber: '0109876543',
      businessLicenseFile: { name: 'gpkd_petosory_flagship.pdf', uploadedAt: '10/12/2026' },
      taxCode: '0109876543-001',
      bankInfo: {
        bankName: 'MB Bank (Quân Đội)',
        accountNumber: '0357355646',
        accountHolder: 'CONG TY TNHH PETOSORY VN',
        branch: 'Chi nhánh Đống Đa, Hà Nội',
      },
      sellsVetMedicineOrMajorBrand: true,
      vetPracticeCertFile: { name: 'chung_chi_hanh_nghe_thu_y_2026.pdf', uploadedAt: '10/12/2026' },
      brandAuthLetterFile: { name: 'giay_uy_quyen_royal_canin_vn.pdf', uploadedAt: '10/12/2026' },
      submittedAt: '10/12/2026 09:30',
      reviewedAt: '10/12/2026 14:15',
      reviewedBy: 'Quản trị viên Petosory',
      rejectionReason: null,
      suspensionReason: null,
    },
    decoration: {
      tagline: 'Siêu thị Hạt, Dinh dưỡng & Phụ kiện thú cưng Chính Hãng 100%',
      description:
        'Chuyên phân phối chính ngạch Royal Canin, Cature, Nourse và các dòng thực phẩm bổ sung thú y đạt chuẩn kiểm định tại Hà Nội.',
      avatarUrl:
        'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=300&auto=format&fit=crop&q=80',
      coverUrl:
        'https://images.unsplash.com/photo-1450778869180-41d0601e046e?w=1200&auto=format&fit=crop&q=80',
      customCategories: [
        { id: 'scat-1', name: 'Hạt Dinh Dưỡng Chính Hãng', order: 1 },
        { id: 'scat-2', name: 'Pate & Súp Thưởng Mèo', order: 2 },
        { id: 'scat-3', name: 'Vệ Sinh & Cát Đậu Nành', order: 3 },
        { id: 'scat-4', name: 'Thực Phẩm Chức Năng & Vitamin', order: 4 },
      ],
      featuredBanners: [
        {
          id: 'bn-1',
          title: 'Đại tiệc Hạt Royal Canin — Chính hãng 100%',
          subtitle: 'Tặng kèm muỗng đong định lượng cho mọi đơn từ 300K trên Petosory',
          imageUrl:
            'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=900&auto=format&fit=crop&q=80',
          targetCategory: 'food',
          moderationStatus: 'APPROVED',
          rejectionReason: null,
          policyWarnings: [],
          updatedAt: '11/12/2026 10:00',
        },
      ],
      moderationStatus: 'APPROVED',
      policyWarnings: [],
      moderationNote: null,
      updatedAt: '11/12/2026 10:00',
    },
    warehouses: [
      {
        id: 'wh-1',
        name: 'Kho Trung Tâm Đống Đa',
        address: 'Số 142 Hoàng Cầu, P. Ô Chợ Dừa',
        district: 'Quận Đống Đa',
        city: 'Hà Nội',
        contactName: 'Lê Thị Hoa',
        contactPhone: '0912345678',
        lat: 21.0172,
        lng: 105.8224,
        isDefault: true,
        carrierSyncStatus: 'SYNCED',
        syncedCarriers: ['GHN Express', 'GHTK', 'Viettel Post'],
        carrierSyncedAt: '11/12/2026 08:30',
      },
      {
        id: 'wh-2',
        name: 'Kho Phụ Cầu Giấy (Hỏa tốc 2H)',
        address: 'Số 68 Trần Thái Tông, P. Dịch Vọng Hậu',
        district: 'Quận Cầu Giấy',
        city: 'Hà Nội',
        contactName: 'Phạm Văn Nam',
        contactPhone: '0987654321',
        lat: 21.0362,
        lng: 105.7906,
        isDefault: false,
        carrierSyncStatus: 'PENDING_SYNC',
        syncedCarriers: [],
        carrierSyncedAt: null,
      },
    ],
    operations: {
      openTime: '08:00',
      closeTime: '21:00',
      workingDays: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
      vacationMode: {
        enabled: false,
        startDate: '',
        endDate: '',
        reason: '',
        enabledAt: null,
        daysOnVacation: 0,
        hiddenFromSearchByAdmin: false,
      },
    },
    subAccounts: [
      {
        id: 'sub-packer-1',
        fullName: 'Nguyễn Văn Tùng',
        email: 'tung.kho@petosory.vn',
        phone: '0934567891',
        staffRole: 'PACKER',
        isActive: true,
        createdAt: '11/12/2026 09:00',
      },
      {
        id: 'sub-chat-1',
        fullName: 'Trần Minh Thư',
        email: 'thu.cskh@petosory.vn',
        phone: '0934567892',
        staffRole: 'CHAT_AGENT',
        isActive: true,
        createdAt: '11/12/2026 09:15',
      },
      {
        id: 'sub-acc-1',
        fullName: 'Phạm Quỳnh Anh',
        email: 'anh.ketoan@petosory.vn',
        phone: '0934567893',
        staffRole: 'ACCOUNTANT',
        isActive: true,
        createdAt: '11/12/2026 09:30',
      },
    ],
    auditLogs: [
      {
        id: 'aud-1',
        actorType: 'ADMIN',
        actorName: 'Quản trị viên Petosory',
        actorEmail: 'admin@petosory.vn',
        actorRole: 'ADMIN',
        action: 'KYC_APPROVED',
        module: 'KYC',
        detail: 'Phê duyệt hồ sơ KYC & cấp nhãn Shop Chính Hãng • Pet Mall cho Petosory Flagship Store.',
        createdAt: '10/12/2026 14:15',
      },
      {
        id: 'aud-2',
        actorType: 'SUB_ACCOUNT',
        actorName: 'Nguyễn Văn Tùng',
        actorEmail: 'tung.kho@petosory.vn',
        actorRole: 'PACKER',
        action: 'ORDER_PACKED',
        module: 'Đơn hàng',
        detail: 'Đóng gói và bàn giao kiện hàng tại Kho Trung Tâm Đống Đa.',
        createdAt: '12/12/2026 10:20',
      },
      {
        id: 'aud-3',
        actorType: 'SUB_ACCOUNT',
        actorName: 'Phạm Quỳnh Anh',
        actorEmail: 'anh.ketoan@petosory.vn',
        actorRole: 'ACCOUNTANT',
        action: 'REPORT_VIEWED',
        module: 'Tài chính',
        detail: 'Kiểm tra bảng đối soát doanh thu bán lẻ & hoa hồng sàn tháng 12/2026.',
        createdAt: '13/12/2026 16:45',
      },
    ],
  },
  {
    id: 'shop-meow-house',
    ownerEmail: 'meowhouse@petosory.vn',
    shopName: 'Meow House Tây Hồ',
    kyc: {
      status: 'PENDING_REVIEW',
      badge: 'NONE',
      legalEntityName: 'Hộ Kinh Doanh Meow House Pet Supplies',
      cccdNumber: '001198045678',
      cccdFrontFile: { name: 'cccd_front_meowhouse.jpg', uploadedAt: '14/12/2026' },
      cccdBackFile: { name: 'cccd_back_meowhouse.jpg', uploadedAt: '14/12/2026' },
      businessLicenseNumber: '01D8045219',
      businessLicenseFile: { name: 'gpkd_meow_house.jpg', uploadedAt: '14/12/2026' },
      taxCode: '8452190321',
      bankInfo: {
        bankName: 'Vietcombank',
        accountNumber: '1029384756',
        accountHolder: 'NGUYEN THANH MAI',
        branch: 'Chi nhánh Tây Hồ, Hà Nội',
      },
      sellsVetMedicineOrMajorBrand: true,
      vetPracticeCertFile: { name: 'cc_thu_y_tay_ho.pdf', uploadedAt: '14/12/2026' },
      brandAuthLetterFile: null,
      submittedAt: '14/12/2026 15:20',
      reviewedAt: null,
      reviewedBy: null,
      rejectionReason: null,
      suspensionReason: null,
    },
    decoration: {
      tagline: 'Cát vệ sinh đậu nành & đồ chơi mèo cưng Tây Hồ',
      description: 'Cửa hàng chuyên cát Cature và phụ kiện cho mèo. Liên hệ Zalo 0988777666 để nhận giá sỉ.',
      avatarUrl:
        'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=300&auto=format&fit=crop&q=80',
      coverUrl:
        'https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?w=1200&auto=format&fit=crop&q=80',
      customCategories: [
        { id: 'mcat-1', name: 'Cát Đậu Nành Cature', order: 1 },
        { id: 'mcat-2', name: 'Cần Câu & Đồ Chơi Mèo', order: 2 },
      ],
      featuredBanners: [
        {
          id: 'mbn-1',
          title: 'Xả kho Cát Cature 6L — Inbox Zalo 0988777666 giảm thêm',
          subtitle: 'Nhắn Zalo riêng hoặc fb.com/meowhouse để mua ngoài sàn không mất phí',
          imageUrl:
            'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=900&auto=format&fit=crop&q=80',
          targetCategory: 'hygiene',
          moderationStatus: 'PENDING',
          rejectionReason: null,
          policyWarnings: [
            'Chứa số điện thoại cá nhân (nguy cơ dẫn khách giao dịch ngoài sàn)',
            'Chứa đường dẫn mạng xã hội / sàn ngoài (Facebook, Zalo, Telegram...)',
          ],
          updatedAt: '14/12/2026 15:30',
        },
      ],
      moderationStatus: 'FLAGGED',
      policyWarnings: ['Chứa số điện thoại cá nhân (nguy cơ dẫn khách giao dịch ngoài sàn)'],
      moderationNote: 'Hệ thống phát hiện SĐT cá nhân & từ khóa Zalo trong mô tả và banner.',
      updatedAt: '14/12/2026 15:30',
    },
    warehouses: [
      {
        id: 'mwh-1',
        name: 'Kho Meow House Lạc Long Quân',
        address: 'Số 218 Lạc Long Quân, P. Bưởi',
        district: 'Quận Tây Hồ',
        city: 'Hà Nội',
        contactName: 'Nguyễn Thanh Mai',
        contactPhone: '0988777666',
        lat: 21.0685,
        lng: 105.8248,
        isDefault: true,
        carrierSyncStatus: 'PENDING_SYNC',
        syncedCarriers: [],
        carrierSyncedAt: null,
      },
    ],
    operations: {
      openTime: '09:00',
      closeTime: '20:30',
      workingDays: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7'],
      vacationMode: {
        enabled: true,
        startDate: '2026-11-25',
        endDate: '2026-12-20',
        reason: 'Sửa chữa nâng cấp kho hàng Tây Hồ',
        enabledAt: '2026-11-25T08:00:00Z',
        daysOnVacation: 20,
        hiddenFromSearchByAdmin: false,
      },
    },
    subAccounts: [],
    auditLogs: [
      {
        id: 'maud-1',
        actorType: 'SHOP_OWNER',
        actorName: 'Nguyễn Thanh Mai',
        actorEmail: 'meowhouse@petosory.vn',
        actorRole: 'SHOP_OWNER',
        action: 'KYC_SUBMITTED',
        module: 'KYC',
        detail: 'Nộp hồ sơ định danh KYC & giấy phép kinh doanh chờ Admin phê duyệt mở bán.',
        createdAt: '14/12/2026 15:20',
      },
    ],
  },
];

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

const notifyShopsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:shops-updated'));
  }
};

const initLocalProfiles = () => {
  let list = storage.get(SHOP_PROFILES_KEY);
  if (!Array.isArray(list) || list.length === 0) {
    list = structuredClone(SEED_SHOP_PROFILES);
    storage.set(SHOP_PROFILES_KEY, list);
  }
  return list;
};

const saveLocalProfile = (updatedProfile) => {
  const list = initLocalProfiles();
  const idx = list.findIndex((s) => s.id === updatedProfile.id);
  if (idx !== -1) list[idx] = updatedProfile;
  else list.unshift(updatedProfile);
  storage.set(SHOP_PROFILES_KEY, list);
  notifyShopsUpdated();
  return updatedProfile;
};

const tryApiCall = async (url, options = {}) => {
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

const pushLocalAudit = (shop, { actor, action, module, detail }) => {
  const entry = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorType: actor?.actorType || 'SHOP_OWNER',
    actorName: actor?.fullName || actor?.name || 'Chủ Shop',
    actorEmail: actor?.email || shop.ownerEmail,
    actorRole: actor?.staffRole || actor?.role || 'SHOP_OWNER',
    action,
    module,
    detail,
    createdAt: nowVi(),
  };
  shop.auditLogs = [entry, ...(shop.auditLogs || [])].slice(0, 120);
};

export const shopProfileService = {
  getShopProfilesSync() {
    return initLocalProfiles();
  },

  async getShopProfiles() {
    const apiData = await tryApiCall('/api/shops/profiles', { method: 'GET' });
    if (Array.isArray(apiData?.items) && apiData.items.length > 0) {
      storage.set(SHOP_PROFILES_KEY, apiData.items);
      return apiData.items;
    }
    return initLocalProfiles();
  },

  async getShopForOwner(user) {
    const list = await this.getShopProfiles();
    const email = String(user?.email || '').trim().toLowerCase();
    const shopName = String(user?.shopName || '').trim().toLowerCase();
    return (
      list.find((s) => s.ownerEmail?.toLowerCase() === email) ||
      list.find((s) => shopName && s.shopName?.toLowerCase() === shopName) ||
      list[0]
    );
  },

  async submitKyc(shopId, payload, actor = null) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/kyc`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, actor }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const updated = {
      ...shop,
      kyc: {
        ...shop.kyc,
        ...payload,
        status: 'PENDING_REVIEW',
        rejectionReason: null,
        submittedAt: nowVi(),
      },
    };
    pushLocalAudit(updated, {
      actor,
      action: 'KYC_SUBMITTED',
      module: 'KYC',
      detail: `Gửi hồ sơ định danh KYC (CCCD: ${payload.cccdNumber || '—'}, MST: ${payload.taxCode || '—'}) chờ Admin duyệt.`,
    });
    return saveLocalProfile(updated);
  },

  async updateDecoration(shopId, payload, actor = null) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/decoration`, {
      method: 'PUT',
      body: JSON.stringify({ ...payload, actor }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const descWarnings = detectOffPlatformViolations(
      `${payload.tagline || ''} ${payload.description || ''}`
    );
    const nextBanners = (payload.featuredBanners || shop.decoration.featuredBanners || []).map(
      (b) => {
        const bWarnings = detectOffPlatformViolations(`${b.title || ''} ${b.subtitle || ''}`);
        const isEditedOrNew = !b.moderationStatus || b.isNew || b.isModified || bWarnings.length > 0;
        return {
          ...b,
          policyWarnings: bWarnings,
          moderationStatus: isEditedOrNew ? 'PENDING' : b.moderationStatus,
          updatedAt: nowVi(),
        };
      }
    );

    const updated = {
      ...shop,
      shopName: String(payload.shopName || shop.shopName).trim() || shop.shopName,
      decoration: {
        ...shop.decoration,
        ...payload,
        featuredBanners: nextBanners,
        policyWarnings: descWarnings,
        moderationStatus:
          descWarnings.length > 0 || nextBanners.some((b) => b.moderationStatus === 'PENDING')
            ? 'FLAGGED'
            : 'APPROVED',
        updatedAt: nowVi(),
      },
    };
    pushLocalAudit(updated, {
      actor,
      action: 'DECORATION_UPDATED',
      module: 'Trang trí Shop',
      detail: `Cập nhật hồ sơ trang trí gian hàng (${nextBanners.length} banner, ${
        descWarnings.length
      } cảnh báo chính sách).`,
    });
    return saveLocalProfile(updated);
  },

  async saveWarehouse(shopId, warehousePayload, actor = null) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/warehouses`, {
      method: 'POST',
      body: JSON.stringify({ ...warehousePayload, actor }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const warehouses = [...(shop.warehouses || [])];
    const id = warehousePayload.id || `wh-${Date.now()}`;
    const nextWh = {
      id,
      name: String(warehousePayload.name || '').trim(),
      address: String(warehousePayload.address || '').trim(),
      district: warehousePayload.district || 'Quận Đống Đa',
      city: warehousePayload.city || 'Hà Nội',
      contactName: String(warehousePayload.contactName || '').trim(),
      contactPhone: String(warehousePayload.contactPhone || '').trim(),
      lat: Number(warehousePayload.lat) || 21.0172,
      lng: Number(warehousePayload.lng) || 105.8224,
      isDefault: Boolean(warehousePayload.isDefault) || warehouses.length === 0,
      carrierSyncStatus: 'PENDING_SYNC',
      syncedCarriers: [],
      carrierSyncedAt: null,
    };
    if (nextWh.isDefault) {
      warehouses.forEach((w) => {
        w.isDefault = false;
      });
    }
    const existingIdx = warehouses.findIndex((w) => w.id === id);
    if (existingIdx !== -1) warehouses[existingIdx] = nextWh;
    else warehouses.push(nextWh);

    const updated = { ...shop, warehouses };
    pushLocalAudit(updated, {
      actor,
      action: existingIdx !== -1 ? 'WAREHOUSE_UPDATED' : 'WAREHOUSE_ADDED',
      module: 'Kho hàng',
      detail: `${existingIdx !== -1 ? 'Cập nhật' : 'Thêm mới'} kho "${nextWh.name}" (${nextWh.district}) — chờ Admin đồng bộ ĐVVC.`,
    });
    return saveLocalProfile(updated);
  },

  async deleteWarehouse(shopId, warehouseId, actor = null) {
    const apiRes = await tryApiCall(
      `/api/shops/${encodeURIComponent(shopId)}/warehouses/${encodeURIComponent(warehouseId)}`,
      { method: 'DELETE', body: JSON.stringify({ actor }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const target = (shop.warehouses || []).find((w) => w.id === warehouseId);
    const nextWarehouses = (shop.warehouses || []).filter((w) => w.id !== warehouseId);
    if (nextWarehouses.length > 0 && !nextWarehouses.some((w) => w.isDefault)) {
      nextWarehouses[0].isDefault = true;
    }
    const updated = { ...shop, warehouses: nextWarehouses };
    pushLocalAudit(updated, {
      actor,
      action: 'WAREHOUSE_DELETED',
      module: 'Kho hàng',
      detail: `Xóa địa chỉ kho "${target?.name || warehouseId}".`,
    });
    return saveLocalProfile(updated);
  },

  async updateOperations(shopId, opsPayload, actor = null) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/operations`, {
      method: 'PUT',
      body: JSON.stringify({ ...opsPayload, actor }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const prevVac = shop.operations?.vacationMode || {};
    const nextVac = {
      ...prevVac,
      ...(opsPayload.vacationMode || {}),
    };
    if (nextVac.enabled && !prevVac.enabled) {
      nextVac.enabledAt = new Date().toISOString();
      nextVac.daysOnVacation = 1;
    } else if (!nextVac.enabled) {
      nextVac.daysOnVacation = 0;
      nextVac.hiddenFromSearchByAdmin = false;
    }

    const updated = {
      ...shop,
      operations: {
        ...shop.operations,
        ...opsPayload,
        vacationMode: nextVac,
      },
    };
    pushLocalAudit(updated, {
      actor,
      action: nextVac.enabled ? 'VACATION_ENABLED' : 'OPERATIONS_UPDATED',
      module: 'Vận hành & Tạm nghỉ',
      detail: nextVac.enabled
        ? `Bật Chế độ Tạm nghỉ (${nextVac.startDate || 'hôm nay'} → ${nextVac.endDate || 'chưa định'}): ${
            nextVac.reason || 'Nghỉ lễ'
          }`
        : `Cập nhật giờ làm việc (${updated.operations.openTime} - ${updated.operations.closeTime}), trạng thái: Đang hoạt động.`,
    });
    return saveLocalProfile(updated);
  },

  async createSubAccount(shopId, payload, actor = null) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/sub-accounts`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, actor }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const cleanEmail = String(payload.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Vui lòng nhập email hợp lệ cho tài khoản nhân viên');
    }
    if ((shop.subAccounts || []).some((s) => s.email.toLowerCase() === cleanEmail)) {
      throw new Error(`Email "${cleanEmail}" đã được gán cho một nhân viên khác trong shop`);
    }

    const roleMeta = SUB_ACCOUNT_ROLES[payload.staffRole] || SUB_ACCOUNT_ROLES.PACKER;
    const newSub = {
      id: `sub-${Date.now()}`,
      fullName: String(payload.fullName || '').trim(),
      email: cleanEmail,
      phone: String(payload.phone || '').trim(),
      staffRole: roleMeta.id,
      isActive: true,
      createdAt: nowVi(),
    };
    const updated = {
      ...shop,
      subAccounts: [newSub, ...(shop.subAccounts || [])],
    };
    pushLocalAudit(updated, {
      actor,
      action: 'SUB_ACCOUNT_CREATED',
      module: 'Nhân viên phụ',
      detail: `Tạo tài khoản nhân viên "${newSub.fullName}" (${newSub.email}) — Vai trò: ${roleMeta.label}.`,
    });
    return saveLocalProfile(updated);
  },

  async toggleSubAccount(shopId, subId, actor = null) {
    const apiRes = await tryApiCall(
      `/api/shops/${encodeURIComponent(shopId)}/sub-accounts/${encodeURIComponent(subId)}`,
      { method: 'PATCH', body: JSON.stringify({ actor }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    let toggledTarget = null;
    const nextSubs = (shop.subAccounts || []).map((s) => {
      if (s.id !== subId) return s;
      toggledTarget = { ...s, isActive: !s.isActive };
      return toggledTarget;
    });
    const updated = { ...shop, subAccounts: nextSubs };
    if (toggledTarget) {
      pushLocalAudit(updated, {
        actor,
        action: toggledTarget.isActive ? 'SUB_ACCOUNT_ENABLED' : 'SUB_ACCOUNT_DISABLED',
        module: 'Nhân viên phụ',
        detail: `${toggledTarget.isActive ? 'Kích hoạt lại' : 'Tạm khóa'} tài khoản nhân viên "${toggledTarget.fullName}" (${toggledTarget.email}).`,
      });
    }
    return saveLocalProfile(updated);
  },

  async deleteSubAccount(shopId, subId, actor = null) {
    const apiRes = await tryApiCall(
      `/api/shops/${encodeURIComponent(shopId)}/sub-accounts/${encodeURIComponent(subId)}`,
      { method: 'DELETE', body: JSON.stringify({ actor }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy hồ sơ gian hàng');

    const target = (shop.subAccounts || []).find((s) => s.id === subId);
    const updated = {
      ...shop,
      subAccounts: (shop.subAccounts || []).filter((s) => s.id !== subId),
    };
    pushLocalAudit(updated, {
      actor,
      action: 'SUB_ACCOUNT_DELETED',
      module: 'Nhân viên phụ',
      detail: `Thu hồi & xóa tài khoản phụ "${target?.fullName || subId}" (${target?.email || ''}).`,
    });
    return saveLocalProfile(updated);
  },

  async recordAuditLog(shopId, { actor, action, module, detail }) {
    const apiRes = await tryApiCall(`/api/shops/${encodeURIComponent(shopId)}/audit-logs`, {
      method: 'POST',
      body: JSON.stringify({ actor, action, module, detail }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) return null;
    const updated = { ...shop };
    pushLocalAudit(updated, { actor, action, module, detail });
    return saveLocalProfile(updated);
  },

  // ===================== ADMIN GOVERNANCE ACTIONS =====================

  async adminReviewKyc(shopId, { decision, reason = '', badge = null }, adminUser = null) {
    const apiRes = await tryApiCall(`/api/admin/shops/${encodeURIComponent(shopId)}/review-kyc`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason, badge }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy gian hàng');

    const cleanReason = String(reason || '').trim();
    if ((decision === 'REJECTED' || decision === 'SUSPENDED') && cleanReason.length < 5) {
      throw new Error('Vui lòng nhập lý do cụ thể (tối thiểu 5 ký tự).');
    }

    const nextKyc = {
      ...shop.kyc,
      status: decision === 'RESTORED' ? 'APPROVED' : decision,
      reviewedAt: nowVi(),
      reviewedBy: adminUser?.fullName || 'Quản trị viên Petosory',
    };
    if (decision === 'APPROVED') {
      nextKyc.rejectionReason = null;
      nextKyc.suspensionReason = null;
      nextKyc.badge = badge || (shop.kyc.badge && shop.kyc.badge !== 'NONE' ? shop.kyc.badge : 'VERIFIED');
    } else if (decision === 'REJECTED') {
      nextKyc.rejectionReason = cleanReason;
    } else if (decision === 'SUSPENDED') {
      nextKyc.suspensionReason = cleanReason;
    } else if (decision === 'RESTORED') {
      nextKyc.suspensionReason = null;
    }

    const updated = { ...shop, kyc: nextKyc };
    pushLocalAudit(updated, {
      actor: {
        actorType: 'ADMIN',
        fullName: adminUser?.fullName || 'Quản trị viên Petosory',
        email: adminUser?.email || 'admin@petosory.vn',
        role: 'ADMIN',
      },
      action: `ADMIN_KYC_${decision}`,
      module: 'Kiểm duyệt KYC',
      detail:
        decision === 'APPROVED'
          ? `Phê duyệt mở bán gian hàng & gắn nhãn "${SHOP_BADGE_META[nextKyc.badge]?.label || nextKyc.badge}".`
          : decision === 'REJECTED'
          ? `Từ chối hồ sơ KYC — Lý do: ${cleanReason}`
          : decision === 'SUSPENDED'
          ? `Tạm khóa gian hàng do vi phạm pháp lý — Lý do: ${cleanReason}`
          : 'Mở khóa khôi phục quyền bán hàng cho gian hàng.',
    });
    return saveLocalProfile(updated);
  },

  async adminUpdateBadge(shopId, badge, adminUser = null) {
    const apiRes = await tryApiCall(`/api/admin/shops/${encodeURIComponent(shopId)}/review-kyc`, {
      method: 'POST',
      body: JSON.stringify({ decision: 'UPDATE_BADGE', badge }),
    });
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy gian hàng');

    const updated = {
      ...shop,
      kyc: { ...shop.kyc, badge: SHOP_BADGE_META[badge] ? badge : 'NONE' },
    };
    pushLocalAudit(updated, {
      actor: {
        actorType: 'ADMIN',
        fullName: adminUser?.fullName || 'Quản trị viên Petosory',
        email: adminUser?.email || 'admin@petosory.vn',
        role: 'ADMIN',
      },
      action: 'ADMIN_BADGE_UPDATED',
      module: 'Nhãn uy tín',
      detail: `Cập nhật nhãn uy tín gian hàng thành "${SHOP_BADGE_META[updated.kyc.badge]?.label}".`,
    });
    return saveLocalProfile(updated);
  },

  async adminReviewBanner(shopId, bannerId, { decision, reason = '' }, adminUser = null) {
    const apiRes = await tryApiCall(
      `/api/admin/shops/${encodeURIComponent(shopId)}/review-banner`,
      { method: 'POST', body: JSON.stringify({ bannerId, decision, reason }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy gian hàng');

    const cleanReason = String(reason || '').trim();
    if (decision === 'REJECTED' && cleanReason.length < 5) {
      throw new Error('Vui lòng nhập lý do từ chối banner (tối thiểu 5 ký tự).');
    }

    let bannerTitle = bannerId;
    const nextBanners = (shop.decoration?.featuredBanners || []).map((b) => {
      if (b.id !== bannerId) return b;
      bannerTitle = b.title || b.id;
      return {
        ...b,
        moderationStatus: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        rejectionReason: decision === 'REJECTED' ? cleanReason : null,
      };
    });

    const hasPendingOrRejected = nextBanners.some((b) => b.moderationStatus !== 'APPROVED');
    const updated = {
      ...shop,
      decoration: {
        ...shop.decoration,
        featuredBanners: nextBanners,
        moderationStatus:
          hasPendingOrRejected || (shop.decoration?.policyWarnings || []).length > 0
            ? 'FLAGGED'
            : 'APPROVED',
      },
    };
    pushLocalAudit(updated, {
      actor: {
        actorType: 'ADMIN',
        fullName: adminUser?.fullName || 'Quản trị viên Petosory',
        email: adminUser?.email || 'admin@petosory.vn',
        role: 'ADMIN',
      },
      action: `ADMIN_BANNER_${decision}`,
      module: 'Kiểm duyệt Trang trí',
      detail:
        decision === 'APPROVED'
          ? `Phê duyệt hiển thị banner "${bannerTitle}".`
          : `Chặn banner "${bannerTitle}" — Lý do: ${cleanReason}`,
    });
    return saveLocalProfile(updated);
  },

  async adminSyncWarehouses(shopId, carriers = SHIPPING_CARRIERS, adminUser = null) {
    const apiRes = await tryApiCall(
      `/api/admin/shops/${encodeURIComponent(shopId)}/sync-warehouses`,
      { method: 'POST', body: JSON.stringify({ carriers }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy gian hàng');

    const syncedAt = nowVi();
    const nextWarehouses = (shop.warehouses || []).map((w) => ({
      ...w,
      carrierSyncStatus: 'SYNCED',
      syncedCarriers: carriers,
      carrierSyncedAt: syncedAt,
    }));

    const updated = { ...shop, warehouses: nextWarehouses };
    pushLocalAudit(updated, {
      actor: {
        actorType: 'ADMIN',
        fullName: adminUser?.fullName || 'Quản trị viên Petosory',
        email: adminUser?.email || 'admin@petosory.vn',
        role: 'ADMIN',
      },
      action: 'ADMIN_WAREHOUSES_SYNCED',
      module: 'Đồng bộ Kho ĐVVC',
      detail: `Đồng bộ tọa độ ${nextWarehouses.length} kho lấy hàng sang ${carriers.join(', ')}.`,
    });
    return saveLocalProfile(updated);
  },

  async adminToggleSearchVisibility(shopId, { hidden, reason = '' }, adminUser = null) {
    const apiRes = await tryApiCall(
      `/api/admin/shops/${encodeURIComponent(shopId)}/visibility`,
      { method: 'POST', body: JSON.stringify({ hidden, reason }) }
    );
    if (apiRes?.shop) return saveLocalProfile(apiRes.shop);

    const list = initLocalProfiles();
    const shop = list.find((s) => s.id === shopId);
    if (!shop) throw new Error('Không tìm thấy gian hàng');

    const updated = {
      ...shop,
      operations: {
        ...shop.operations,
        vacationMode: {
          ...(shop.operations?.vacationMode || {}),
          hiddenFromSearchByAdmin: Boolean(hidden),
        },
      },
    };
    pushLocalAudit(updated, {
      actor: {
        actorType: 'ADMIN',
        fullName: adminUser?.fullName || 'Quản trị viên Petosory',
        email: adminUser?.email || 'admin@petosory.vn',
        role: 'ADMIN',
      },
      action: hidden ? 'ADMIN_HIDDEN_FROM_SEARCH' : 'ADMIN_RESTORED_TO_SEARCH',
      module: 'Kiểm soát Tạm nghỉ',
      detail: hidden
        ? `Ẩn gian hàng khỏi kết quả tìm kiếm (${reason || 'Bật chế độ tạm nghỉ quá lâu'}).`
        : 'Khôi phục hiển thị gian hàng trên kết quả tìm kiếm Pet Shop.',
    });
    return saveLocalProfile(updated);
  },
};

export default shopProfileService;
