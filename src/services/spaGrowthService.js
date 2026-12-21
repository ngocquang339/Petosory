import { storage } from '../utils/storage.js';

const SPA_GROWTH_CACHE_KEY = 'petosory_spa_growth_reviews_v1';

export const DAYS_OF_WEEK_VI = [
  { id: 1, short: 'T2', label: 'Thứ 2' },
  { id: 2, short: 'T3', label: 'Thứ 3' },
  { id: 3, short: 'T4', label: 'Thứ 4' },
  { id: 4, short: 'T5', label: 'Thứ 5' },
  { id: 5, short: 'T6', label: 'Thứ 6' },
  { id: 6, short: 'T7', label: 'Thứ 7' },
  { id: 0, short: 'CN', label: 'Chủ nhật' },
];

export const SEED_SPA_GROWTH_CONFIG = {
  id: 'default',
  minAdBudget: 100000,
  minCpcBid: 1500,
  maxCpcBid: 25000,
  fraudWindowSec: 300,
  proximityWeight: 0.6,
  requireCheckoutForReview: true,
  blockOffplatformChat: true,
};

export const SEED_HAPPY_HOUR_DEALS = [
  {
    id: 'hh-seed-1',
    spaId: 'real-pethealth-tqd',
    spaName: 'Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu',
    title: 'Giờ Vàng Thấp Điểm T2–T5 (09:00–15:00) — Giảm ngay 20% mọi gói tắm & cắt tỉa',
    daysOfWeek: [1, 2, 3, 4],
    startHour: 9,
    endHour: 15,
    discountType: 'percent',
    discountValue: 20,
    minOrderAmount: 100000,
    isActive: true,
    createdAt: '10/12/2026',
  },
];

export const SEED_HYPERLOCAL_ADS = [
  {
    id: 'ad-seed-1',
    spaId: 'real-pethealth-tqd',
    spaName: 'Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu',
    headline: 'Tắm Ozone & Cắt tỉa chuẩn Nhật — Ưu tiên bán kính 5km quanh Đống Đa',
    lat: 21.0168,
    lng: 105.8235,
    radiusKm: 5,
    cpcBid: 3500,
    totalBudget: 500000,
    spentBudget: 14000,
    dailyBudget: 120000,
    impressions: 128,
    validClicks: 4,
    blockedFraudClicks: 1,
    status: 'ACTIVE',
    adminNote: null,
    createdAt: '10/12/2026',
    updatedAt: '10/12/2026',
  },
];

export const AD_STATUS_META = {
  ACTIVE: { label: 'Đang phân phối trên Bản đồ', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  PAUSED: { label: 'Tạm dừng', cls: 'bg-slate-100 text-slate-700 border-slate-300' },
  BUDGET_EXHAUSTED: { label: 'Hết ngân sách', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  ADMIN_SUSPENDED: { label: 'Admin tạm đình chỉ', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
};

export const REVIEW_REPORT_STATUS_META = {
  NONE: { label: 'Hiển thị công khai', cls: 'bg-emerald-100 text-emerald-700' },
  REPORTED: { label: 'Spa đã báo cáo — Chờ Admin phân xử', cls: 'bg-amber-100 text-amber-800' },
  KEPT: { label: 'Admin giữ nguyên (Đánh giá hợp lệ)', cls: 'bg-sky-100 text-sky-700' },
  REMOVED: { label: 'Admin đã gỡ ẩn (Rác / Chơi xấu)', cls: 'bg-rose-100 text-rose-700' },
};

export const formatDaysVi = (days = []) => {
  const set = new Set(Array.isArray(days) ? days.map(Number) : []);
  return DAYS_OF_WEEK_VI.filter((d) => set.has(d.id))
    .map((d) => d.short)
    .join(', ');
};

/**
 * Pure helper: evaluates whether a booking date (YYYY-MM-DD) & time (HH:mm) qualifies for an active Happy Hour deal.
 */
export const evaluateHappyHourDiscount = (deals = [], spaId, bookingDate, bookingTime, basePrice = 0) => {
  if (!Array.isArray(deals) || !spaId || !bookingDate || !bookingTime || basePrice <= 0) {
    return { matched: false, deal: null, discountAmount: 0 };
  }
  const [y, m, d] = String(bookingDate).split('-').map(Number);
  if (!y || !m || !d) return { matched: false, deal: null, discountAmount: 0 };
  const dayOfWeek = new Date(y, m - 1, d).getDay(); // 0=Sun..6=Sat
  const hour = Number(String(bookingTime).split(':')[0]);
  if (!Number.isFinite(hour)) return { matched: false, deal: null, discountAmount: 0 };

  let best = null;
  let bestDiscount = 0;

  for (const deal of deals) {
    if (!deal || !deal.isActive) continue;
    if (deal.spaId !== spaId && deal.spaId !== 'ALL') continue;
    const days = Array.isArray(deal.daysOfWeek) ? deal.daysOfWeek.map(Number) : [];
    if (!days.includes(dayOfWeek)) continue;
    if (hour < Number(deal.startHour) || hour >= Number(deal.endHour)) continue;
    if (basePrice < (Number(deal.minOrderAmount) || 0)) continue;

    const disc =
      deal.discountType === 'fixed'
        ? Math.min(basePrice, Number(deal.discountValue) || 0)
        : Math.round((basePrice * (Number(deal.discountValue) || 0)) / 100);
    if (disc > bestDiscount) {
      bestDiscount = disc;
      best = deal;
    }
  }

  return best ? { matched: true, deal: best, discountAmount: bestDiscount } : { matched: false, deal: null, discountAmount: 0 };
};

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

const notifyGrowthUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-growth-updated'));
  }
};

const getDefaultState = () => ({
  happyHourDeals: structuredClone(SEED_HAPPY_HOUR_DEALS),
  hyperlocalAds: structuredClone(SEED_HYPERLOCAL_ADS),
  rankedAds: [],
  adClickLogs: [],
  consultChats: [],
  chatAuditLogs: [],
  verifiedReviews: [],
  config: structuredClone(SEED_SPA_GROWTH_CONFIG),
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu Marketing/Tư vấn/Đánh giá Spa thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const spaGrowthService = {
  getStateSync() {
    const cached = storage.get(SPA_GROWTH_CACHE_KEY);
    return cached && Array.isArray(cached.happyHourDeals) ? cached : getDefaultState();
  },

  async getState({ lat, lng } = {}) {
    try {
      const qs =
        Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
          ? `?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
          : '';
      const data = await apiCall(`/api/spa-growth/state${qs}`, { method: 'GET' });
      if (data && Array.isArray(data.happyHourDeals)) {
        storage.set(SPA_GROWTH_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    return this.getStateSync();
  },

  // 1. Off-peak / Happy Hour Deals
  async saveHappyHourDeal(payload) {
    const data = await apiCall('/api/spa-growth/happy-hours', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async toggleHappyHourDeal(dealId, isActive) {
    const data = await apiCall(`/api/spa-growth/happy-hours/${encodeURIComponent(dealId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  // 2. Hyper-local Map Ads & Anti-Fraud Clicks
  async createOrTopupAd(payload) {
    const data = await apiCall('/api/spa-growth/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async updateAdStatus(adId, payload) {
    const data = await apiCall(`/api/spa-growth/ads/${encodeURIComponent(adId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async trackAdClick(adId, payload = {}) {
    const data = await apiCall(`/api/spa-growth/ads/${encodeURIComponent(adId)}/click`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notifyGrowthUpdated();
    return data;
  },

  // 3. Pre-booking Consultation Chat (with coat photo, detangling quote & Admin anti-leak filter)
  async startOrSendConsultMessage(payload) {
    const data = await apiCall('/api/spa-growth/chats/message', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  // 4. Verified Post-Checkout Spa Reviews (Customer submit, Spa reply/pin/report, Admin adjudicate)
  async submitVerifiedReview(payload) {
    const data = await apiCall('/api/spa-growth/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async spaUpdateReview(reviewId, payload) {
    const data = await apiCall(`/api/spa-growth/reviews/${encodeURIComponent(reviewId)}/spa-action`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async adminResolveReviewReport(reviewId, payload) {
    const data = await apiCall(`/api/admin/spa-growth/reviews/${encodeURIComponent(reviewId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },

  async adminUpdateGrowthConfig(payload) {
    const data = await apiCall('/api/admin/spa-growth/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyGrowthUpdated();
    return data;
  },
};

export default spaGrowthService;
