import { storage } from '@/shared/utils/storage.js';

const SHOP_SERVICES_CACHE_KEY = 'petosory_shop_services_booking_v1';

export const DEFAULT_SERVICE_GOV_CONFIG = {
  depositPercent: 30, // Thu cọc 30% trên sàn chống khách bom lịch
  noShowShopCompPercent: 80, // Nếu khách bom lịch, bồi hoàn 80% tiền cọc cho Shop
  commissionRates: {
    SPA_GROOMING: 10,
    PET_HOTEL: 12,
    VET_CLINIC: 10,
  },
};

export const SERVICE_CATEGORIES = [
  { id: 'SPA_GROOMING', label: 'Spa & Grooming (Tắm sấy, Cắt tỉa)', shortLabel: 'Spa & Grooming' },
  { id: 'PET_HOTEL', label: 'Khách sạn Thú cưng (Lưu trú)', shortLabel: 'Khách sạn Pet' },
  { id: 'VET_CLINIC', label: 'Phòng khám Thú y (Khám & Tiêm phòng)', shortLabel: 'Phòng khám Thú y' },
];

export const DEFAULT_WEIGHT_TIERS = [
  { id: 'w1', label: 'Dưới 5kg', minKg: 0, maxKg: 5, price: 220000 },
  { id: 'w2', label: '5kg – 10kg', minKg: 5, maxKg: 10, price: 320000 },
  { id: 'w3', label: '10kg – 20kg', minKg: 10, maxKg: 20, price: 450000 },
  { id: 'w4', label: 'Trên 20kg', minKg: 20, maxKg: 99, price: 600000 },
];

/**
 * Resolve exact weight-based pricing tier for a given pet weight (kg).
 */
export const resolveWeightTierPrice = (service, weightKg = 5) => {
  const tiers =
    Array.isArray(service?.weightPricing) && service.weightPricing.length > 0
      ? service.weightPricing
      : DEFAULT_WEIGHT_TIERS;
  const w = Math.max(0.2, Number(weightKg) || 5);
  const matched =
    tiers.find((t, idx) => {
      const min = Number(t.minKg) || 0;
      const max = Number(t.maxKg) || 999;
      return idx === 0 ? w <= max : w > min && w <= max;
    }) || tiers[tiers.length - 1];
  return {
    tierId: matched.id || 'w1',
    label: matched.label || 'Tiêu chuẩn',
    unitPrice: Math.max(0, Number(matched.price) || 0),
  };
};

/**
 * Calculate deposit held by platform (anti-no-show), commission & net Shop payout.
 */
export const calculateServiceBookingFinance = ({
  totalPrice = 0,
  category = 'SPA_GROOMING',
  config = DEFAULT_SERVICE_GOV_CONFIG,
}) => {
  const cfg = config || DEFAULT_SERVICE_GOV_CONFIG;
  const gross = Math.max(0, Math.round(Number(totalPrice) || 0));
  const depositPercent = Math.max(0, Math.min(100, Number(cfg.depositPercent) || 30));
  const depositAmount = Math.round((gross * depositPercent) / 100);
  const remainingAtShop = Math.max(0, gross - depositAmount);

  const commissionPercent =
    Number(cfg.commissionRates?.[category]) ||
    Number(DEFAULT_SERVICE_GOV_CONFIG.commissionRates[category]) ||
    10;
  const commissionAmount = Math.round((gross * commissionPercent) / 100);
  const shopNetPayout = Math.max(0, gross - commissionAmount);

  const noShowShopCompPercent = Math.max(0, Math.min(100, Number(cfg.noShowShopCompPercent) || 80));
  const noShowShopPayout = Math.round((depositAmount * noShowShopCompPercent) / 100);
  const noShowPlatformFee = Math.max(0, depositAmount - noShowShopPayout);

  return {
    gross,
    depositPercent,
    depositAmount,
    remainingAtShop,
    commissionPercent,
    commissionAmount,
    shopNetPayout,
    noShowShopCompPercent,
    noShowShopPayout,
    noShowPlatformFee,
  };
};

export const buildShopServiceSettlementSummary = (bookings = []) => {
  const summary = {
    totalBookings: bookings.length,
    completedCount: 0,
    noShowCount: 0,
    depositsHeldAtPlatform: 0,
    completedGmv: 0,
    platformCommissionEarned: 0,
    shopNetEarned: 0,
  };
  bookings.forEach((b) => {
    if (b.depositStatus === 'PAID_HELD_BY_PLATFORM') {
      summary.depositsHeldAtPlatform += Number(b.depositAmount) || 0;
    }
    if (b.status === 'COMPLETED') {
      summary.completedCount += 1;
      summary.completedGmv += Number(b.totalPrice) || 0;
      summary.platformCommissionEarned += Number(b.commissionAmount) || 0;
      summary.shopNetEarned += Number(b.shopNetPayout) || 0;
    } else if (b.status === 'NO_SHOW') {
      summary.noShowCount += 1;
      summary.platformCommissionEarned += Number(b.commissionAmount) || 0;
      summary.shopNetEarned += Number(b.shopNetPayout) || 0;
    }
  });
  return summary;
};

// ===================== SEED DATA =====================

const getFutureDateIso = (daysAhead = 1) => {
  const d = new Date(Date.now() + daysAhead * 24 * 3600 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const SEED_SERVICE_FACILITIES = [
  {
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    address: 'Số 55 Trần Quang Diệu, Q. Đống Đa, Hà Nội',
    areaSqm: 95,
    serviceTypes: ['SPA_GROOMING', 'PET_HOTEL', 'VET_CLINIC'],
    groomingCertNo: 'CKA-GROOM-2025-HN088',
    vetLicenseNo: 'GPHN-TY-HN-2024-119',
    hygieneNotes:
      'Khu Spa khử khuẩn UV sau mỗi ca, 12 phòng kính khách sạn điều hòa riêng biệt & camera 24/7 cho chủ xem.',
    facilityPhotos: [
      'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=600&q=80',
      'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=600&q=80',
    ],
    approvalStatus: 'PENDING_REVIEW', // Admin approves facility dossier before Shop accepts public bookings!
    adminNote: null,
    reviewedBy: null,
    reviewedAt: null,
  },
];

export const SEED_SERVICE_PACKAGES = [
  {
    id: 'ssvc-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'SPA_GROOMING',
    name: 'Combo Tắm sục Ozone, Sấy tạo kiểu & Cắt tỉa móng',
    description:
      'Tắm dầu gội thảo dược cao cấp, vắt tuyến hôi, vệ sinh tai, cạo bàn chân, sấy chải bông & cắt tỉa tạo kiểu theo giống.',
    durationMinutes: 90,
    unitLabel: 'lần',
    weightPricing: [
      { id: 'w1', label: 'Dưới 5kg', minKg: 0, maxKg: 5, price: 220000 },
      { id: 'w2', label: '5kg – 10kg', minKg: 5, maxKg: 10, price: 320000 },
      { id: 'w3', label: '10kg – 20kg', minKg: 10, maxKg: 20, price: 460000 },
      { id: 'w4', label: 'Trên 20kg', minKg: 20, maxKg: 99, price: 620000 },
    ],
    isActive: true,
    createdAt: '14/12/2026 09:00',
  },
  {
    id: 'ssvc-2',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'PET_HOTEL',
    name: 'Lưu trú Khách sạn Thú cưng Phòng VIP điều hòa (Camera 24/7)',
    description:
      'Phòng kính rộng rãi, khử khuẩn hàng ngày, 2 bữa hạt cao cấp/ngày, dắt đi dạo sân chơi riêng và gửi video báo cáo mỗi tối.',
    durationMinutes: 1440,
    unitLabel: 'đêm',
    weightPricing: [
      { id: 'w1', label: 'Dưới 5kg', minKg: 0, maxKg: 5, price: 200000 },
      { id: 'w2', label: '5kg – 10kg', minKg: 5, maxKg: 10, price: 280000 },
      { id: 'w3', label: '10kg – 20kg', minKg: 10, maxKg: 20, price: 380000 },
      { id: 'w4', label: 'Trên 20kg', minKg: 20, maxKg: 99, price: 500000 },
    ],
    isActive: true,
    createdAt: '14/12/2026 09:15',
  },
  {
    id: 'ssvc-3',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'VET_CLINIC',
    name: 'Khám tổng quát Thú y, Tẩy giun & Kiểm tra da liễu',
    description:
      'Bác sĩ thú y kiểm tra tim phổi, soi kính hiển vi da tai, cân đo dinh dưỡng và lên phác đồ chăm sóc dự phòng.',
    durationMinutes: 45,
    unitLabel: 'lần',
    weightPricing: [
      { id: 'w1', label: 'Dưới 5kg', minKg: 0, maxKg: 5, price: 180000 },
      { id: 'w2', label: '5kg – 10kg', minKg: 5, maxKg: 10, price: 220000 },
      { id: 'w3', label: '10kg – 20kg', minKg: 10, maxKg: 20, price: 280000 },
      { id: 'w4', label: 'Trên 20kg', minKg: 20, maxKg: 99, price: 350000 },
    ],
    isActive: true,
    createdAt: '14/12/2026 09:30',
  },
];

export const SEED_SERVICE_TIME_SLOTS = [
  {
    id: 'slot-seed-1',
    shopId: 'shop-flagship',
    slotDate: getFutureDateIso(1),
    startTime: '09:00',
    endTime: '10:30',
    capacity: 2,
    bookedCount: 0,
    status: 'OPEN',
  },
  {
    id: 'slot-seed-2',
    shopId: 'shop-flagship',
    slotDate: getFutureDateIso(1),
    startTime: '14:00',
    endTime: '15:30',
    capacity: 2,
    bookedCount: 0,
    status: 'OPEN',
  },
  {
    id: 'slot-seed-3',
    shopId: 'shop-flagship',
    slotDate: getFutureDateIso(2),
    startTime: '10:00',
    endTime: '11:30',
    capacity: 3,
    bookedCount: 0,
    status: 'OPEN',
  },
];

export const SEED_SERVICE_BOOKINGS = [];

// ===================== FRONTEND API CLIENT =====================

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

const notifyShopServicesUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:shop-services-updated'));
  }
};

const getDefaultState = () => ({
  config: structuredClone(DEFAULT_SERVICE_GOV_CONFIG),
  facilities: structuredClone(SEED_SERVICE_FACILITIES),
  services: structuredClone(SEED_SERVICE_PACKAGES),
  slots: structuredClone(SEED_SERVICE_TIME_SLOTS),
  bookings: structuredClone(SEED_SERVICE_BOOKINGS),
  settlementSummaryByShop: {
    'shop-flagship': buildShopServiceSettlementSummary([]),
  },
  platformSettlementSummary: buildShopServiceSettlementSummary([]),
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

export const shopServicesBookingService = {
  getStateSync() {
    const cached = storage.get(SHOP_SERVICES_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultState();
  },

  async getState() {
    const data = await apiCall('/api/shop-services/state', { method: 'GET' });
    if (data?.config) {
      storage.set(SHOP_SERVICES_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(SHOP_SERVICES_CACHE_KEY, local);
    return local;
  },

  // Shop Owner submits or updates facility dossier & certificates for Admin review
  async submitFacilityDossier(shopId, payload) {
    const data = await apiCall(`/api/shop-services/facility/${encodeURIComponent(shopId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.facility) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.facility;
    }
    throw new Error('Không thể cập nhật hồ sơ cơ sở vật chất & chứng chỉ.');
  },

  // Admin approves or rejects shop facility dossier
  async adminReviewFacility(shopId, { decision, adminNote = '' }) {
    const data = await apiCall(`/api/admin/shop-services/facility/${encodeURIComponent(shopId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote }),
    });
    if (data?.facility) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.facility;
    }
    throw new Error('Không thể duyệt hồ sơ cơ sở vật chất.');
  },

  // Shop Owner creates a service package with weight-based pricing tiers
  async createServicePackage(payload) {
    const data = await apiCall('/api/shop-services/packages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.service) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.service;
    }
    throw new Error('Không thể tạo gói dịch vụ mới.');
  },

  // Shop Owner opens a new time slot or toggles OPEN/CLOSED
  async createOrUpdateSlot(payload) {
    const data = await apiCall('/api/shop-services/slots', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.slot) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.slot;
    }
    throw new Error('Không thể cập nhật khung giờ trống.');
  },

  // Customer creates a service booking with weight-tier pricing & anti-no-show platform deposit
  async createBooking(payload) {
    const data = await apiCall('/api/shop-services/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.booking) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.booking;
    }
    throw new Error('Không thể đặt lịch dịch vụ lúc này.');
  },

  // Shop Owner confirms / reschedules / completes / reports NO_SHOW / cancels booking
  async performBookingAction(bookingId, payload) {
    const data = await apiCall(`/api/shop-services/bookings/${encodeURIComponent(bookingId)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.booking) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.booking;
    }
    throw new Error('Không thể xử lý lịch hẹn dịch vụ.');
  },

  // Admin updates deposit % anti-no-show & commission rates per service category
  async updateGovernanceConfig(payload) {
    const data = await apiCall('/api/admin/shop-services/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyShopServicesUpdated();
      return data.config;
    }
    throw new Error('Không thể lưu cấu hình tiền cọc & hoa hồng dịch vụ.');
  },
};

export default shopServicesBookingService;
