import { storage } from '@/shared/utils/storage.js';

const MARKETING_CACHE_KEY = 'petosory_marketing_ads_v1';

export const VOUCHER_AUDIENCE_LABELS = {
  ALL_SHOP: 'Toàn bộ gian hàng',
  SPECIFIC_PRODUCTS: 'Sản phẩm chỉ định',
  FOLLOWERS_ONLY: 'Khách theo dõi Shop',
  REPEAT_BUYERS: 'Khách hàng mua lại',
};

export const FLASH_SLOTS = [
  '09:00 - 11:00',
  '12:00 - 14:00',
  '18:00 - 20:00',
  '20:00 - 22:00',
  '22:00 - 23:59',
];

export const DEFAULT_MARKETING_CONFIG = {
  allowStackShopAndPlatformVoucher: true,
  maxCombinedDiscountPercent: 40,
  maxPriceInflationPercent: 15,
  minAdBudgetVnd: 200000,
  minCpcBidVnd: 500,
  antiFraudCooldownSec: 60,
  livestreamPermissions: {
    'shop-flagship': true,
    'shop-meow-house': false,
  },
};

/**
 * 30-day baseline average prices (price history) used by Admin to detect fake-discount inflation
 * and verify platform campaign discount commitments.
 */
export const BASELINE_AVG_30D_PRICES = {
  'prod-1': 385000,
  'prod-2': 520000,
  'prod-3': 45000,
  'prod-4': 180000,
  'prod-5': 165000,
  'prod-6': 290000,
  'prod-7': 135000,
  'prod-8': 420000,
};

/**
 * Detects fake-discount price inflation: e.g. Shop inflates original price > 15% above 30-day average
 * right before launching a Flash Sale / Promo.
 */
export const detectPriceInflation = ({
  declaredOriginalPrice,
  avg30dPrice,
  salePrice,
  maxInflationPercent = 15,
}) => {
  const avg = Number(avg30dPrice) || 0;
  const orig = Number(declaredOriginalPrice) || avg;
  const sale = Number(salePrice) || 0;
  if (avg <= 0) return { flagged: false, inflationPercent: 0, note: '' };

  const inflationPercent = Number((((orig - avg) / avg) * 100).toFixed(1));
  if (inflationPercent > Number(maxInflationPercent || 15)) {
    return {
      flagged: true,
      inflationPercent,
      note: `Nghi vấn tăng giá gốc ảo +${inflationPercent}% so với giá TB 30 ngày (${avg.toLocaleString('vi-VN')}₫ → kê lên ${orig.toLocaleString('vi-VN')}₫ rồi giảm còn ${sale.toLocaleString('vi-VN')}₫).`,
    };
  }
  return { flagged: false, inflationPercent, note: '' };
};

/**
 * Automated Veterinary Medical Misinformation Scanner for Shop Community Posts & Livestreams.
 */
export const scanVeterinaryMedicalRisks = (text = '') => {
  const raw = String(text || '').toLowerCase();
  const reasons = [];
  if (/(paracetamol|acetaminophen|ibuprofen|thuốc giảm đau người|thuốc cảm người|panadol)/i.test(raw)) {
    reasons.push('Khuyến cáo dùng thuốc giảm đau/hạ sốt của người (độc tính cao gây suy gan/thận cho chó mèo)');
  }
  if (/(tự ý tiêm kháng sinh|tự chích vắc|kê kháng sinh liều cao|không cần bác sĩ thú y|khỏi 100% bệnh care|chữa dứt điểm parvo tại nhà)/i.test(raw)) {
    reasons.push('Tư vấn tự điều trị bệnh truyền nhiễm nguy hiểm / kê kháng sinh không qua bác sĩ thú y');
  }
  if (/(cho mèo ăn hành|cho chó ăn socola|tỏi sống trị giun)/i.test(raw)) {
    reasons.push('Khuyên dùng thực phẩm gây ngộ độc cho thú cưng');
  }
  return reasons;
};

export const SEED_SHOP_PROMOTIONS = [
  {
    id: 'spromo-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    promoType: 'SHOP_VOUCHER',
    title: 'Voucher Tri ân Khách Theo Dõi Shop (-30K)',
    code: 'FOLLOWFLAG30',
    audienceScope: 'FOLLOWERS_ONLY',
    discountType: 'FIXED',
    discountValue: 30000,
    minOrderValue: 250000,
    usageLimit: 200,
    usedCount: 38,
    status: 'ACTIVE',
    priceInflationFlagged: false,
    inflationNote: '',
    createdAt: '10/12/2026 09:00',
  },
  {
    id: 'spromo-seed-2',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    promoType: 'COMBO_DEAL',
    title: 'Mua Hạt Royal Canin — Mua kèm Pate Mèo giá sốc 1.000₫',
    code: null,
    audienceScope: 'SPECIFIC_PRODUCTS',
    mainProductId: 'prod-1',
    mainProductName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    addonProductId: 'prod-3',
    addonProductName: 'Pate Whiskas vị cá ngừ cho mèo trưởng thành 80g',
    addonDealPrice: 1000,
    discountType: 'FIXED',
    discountValue: 44000,
    minOrderValue: 350000,
    usageLimit: 100,
    usedCount: 19,
    status: 'ACTIVE',
    priceInflationFlagged: false,
    inflationNote: '',
    createdAt: '12/12/2026 11:30',
  },
  {
    id: 'spromo-seed-3',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    promoType: 'SHOP_FLASH_SALE',
    title: 'Flash Sale Khung Vàng 20:00 — Cát đậu nành Cature Tofu',
    code: null,
    audienceScope: 'SPECIFIC_PRODUCTS',
    mainProductId: 'prod-7',
    mainProductName: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    flashSlot: '20:00 - 22:00',
    declaredOriginalPrice: 145000,
    avg30dPrice: 135000,
    salePrice: 109000,
    discountType: 'FIXED',
    discountValue: 26000,
    usageLimit: 50,
    usedCount: 14,
    status: 'ACTIVE',
    priceInflationFlagged: false,
    inflationNote: '',
    createdAt: '14/12/2026 14:00',
  },
];

export const SEED_PLATFORM_CAMPAIGNS = [
  {
    id: 'camp-petfest-2026',
    name: 'Ngày Hội Thú Cưng Petosory 12.12 — Siêu Sale Toàn Sàn',
    campaignType: 'PET_FESTIVAL',
    description:
      'Chiến dịch lớn nhất tháng 12 xuất hiện trên trang chủ và đầu mục Cửa hàng. Ưu tiên sản phẩm chất lượng cao, giảm giá thật so với giá trung bình 30 ngày.',
    bannerBadge: 'NGÀY HỘI THÚ CƯNG 12.12',
    startDate: '2026-12-12',
    endDate: '2026-12-25',
    minRating: 4.5,
    minDiscountPercent: 15,
    status: 'OPEN_FOR_REGISTRATION',
    createdBy: 'Quản trị viên Petosory',
    createdAt: '05/12/2026 10:00',
  },
  {
    id: 'camp-home-flash-2026',
    name: 'Flash Sale Trang Chủ — Deal Sốc Hạt & Cát Vệ Sinh',
    campaignType: 'HOME_FLASH_SALE',
    description:
      'Suất hiển thị khung giờ vàng 20:00 ngay trang chủ cho hạt dinh dưỡng và cát mèo đạt từ 4.6 sao trở lên.',
    bannerBadge: 'FLASH SALE TRANG CHỦ',
    startDate: '2026-12-16',
    endDate: '2026-12-31',
    minRating: 4.6,
    minDiscountPercent: 18,
    status: 'OPEN_FOR_REGISTRATION',
    createdBy: 'Quản trị viên Petosory',
    createdAt: '10/12/2026 15:00',
  },
];

export const SEED_CAMPAIGN_REGISTRATIONS = [
  {
    id: 'creg-seed-1',
    campaignId: 'camp-petfest-2026',
    campaignName: 'Ngày Hội Thú Cưng Petosory 12.12 — Siêu Sale Toàn Sàn',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    productId: 'prod-1',
    productName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    productRating: 4.9,
    avg30dPrice: 385000,
    committedPrice: 319000,
    discountPercent: 17.1,
    stockAllocated: 40,
    criteriaPassed: true,
    criteriaNote: 'Đạt chuẩn 4.9★ (≥ 4.5★) & giảm thật 17.1% (≥ 15%) so với giá TB 30 ngày.',
    status: 'APPROVED',
    adminNote: 'Đã duyệt suất nổi bật đầu mục Cửa hàng Ngày Hội Thú Cưng.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '12/12/2026 10:00',
    createdAt: '11/12/2026 16:00',
  },
];

export const SEED_SPONSORED_ADS = [
  {
    id: 'ad-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    productId: 'prod-7',
    productName: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    productImage:
      'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
    adType: 'KEYWORD_SEARCH',
    keywords: ['cát đậu nành', 'cát mèo', 'cature', 'cát vệ sinh'],
    bannerHeadline: 'Cát Đậu Nành Cature Tofu Chính Hãng — Vón Cực Nhanh, Xả Bồn Cầu An Toàn',
    bidCpcVnd: 1800,
    budgetVnd: 600000,
    spentVnd: 54000,
    fundingSource: 'SELLER_WALLET',
    impressions: 1240,
    validClicks: 30,
    blockedFraudClicks: 4,
    status: 'ACTIVE',
    adminNote: 'Nội dung quảng cáo chuẩn xác, đã kích hoạt đấu thầu từ khóa.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '13/12/2026 11:00',
    createdAt: '13/12/2026 09:45',
  },
];

export const SEED_COMMUNITY_CONTENTS = [
  {
    id: 'comm-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    contentType: 'FEED_POST',
    title: 'Kinh nghiệm chuyển đổi hạt cho cún con dưới 6 tháng tuổi không bị rối loạn tiêu hóa',
    body: 'Nên trộn dần hạt mới với hạt cũ theo lộ trình 7 ngày (25% -> 50% -> 75% -> 100%), kết hợp bổ sung đủ nước sạch và theo dõi phân của bé. Nếu bé có dấu hiệu nôn ói kéo dài trên 24h, hãy đưa tới phòng khám thú y để bác sĩ kiểm tra trực tiếp.',
    coverImage:
      'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=800&auto=format&fit=crop&q=80',
    streamSchedule: null,
    viewerCount: 0,
    taggedProducts: [
      {
        id: 'prod-1',
        name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
        price: 385000,
        image:
          'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
      },
    ],
    medicalRiskFlagged: false,
    medicalRiskReasons: [],
    status: 'APPROVED',
    adminNote: 'Nội dung chăm sóc dinh dưỡng an toàn, có khuyến cáo thăm khám thú y phù hợp.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '14/12/2026 10:00',
    createdAt: '14/12/2026 08:30',
  },
  {
    id: 'comm-seed-2',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    contentType: 'LIVESTREAM',
    title: 'LIVE 20:00 Tối Nay: Săn Deal Cát Đậu Nành & Test Khả Năng Hút Mùi Thực Tế!',
    body: 'Livestream trực tiếp tại kho Đống Đa — review độ vón, độ bụi của cát đậu nành Cature Tofu & tặng Voucher FOLLOWFLAG30 cho khách xem live.',
    coverImage:
      'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=800&auto=format&fit=crop&q=80',
    streamSchedule: '20:00 - 21:30 hôm nay',
    viewerCount: 186,
    taggedProducts: [
      {
        id: 'prod-7',
        name: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
        price: 135000,
        image:
          'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
      },
    ],
    medicalRiskFlagged: false,
    medicalRiskReasons: [],
    status: 'LIVE',
    adminNote: 'Shop đã được cấp quyền Livestream & kiểm duyệt kịch bản hợp lệ.',
    reviewedBy: 'Quản trị viên Petosory',
    reviewedAt: '15/12/2026 18:00',
    createdAt: '15/12/2026 17:30',
  },
];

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

const notifyMarketingUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:marketing-updated'));
  }
};

const getDefaultMarketingState = () => ({
  config: structuredClone(DEFAULT_MARKETING_CONFIG),
  shopPromotions: structuredClone(SEED_SHOP_PROMOTIONS),
  platformCampaigns: structuredClone(SEED_PLATFORM_CAMPAIGNS),
  campaignRegistrations: structuredClone(SEED_CAMPAIGN_REGISTRATIONS),
  sponsoredAds: structuredClone(SEED_SPONSORED_ADS),
  communityContents: structuredClone(SEED_COMMUNITY_CONTENTS),
  baselinePrices: { ...BASELINE_AVG_30D_PRICES },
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

export const marketingService = {
  getStateSync() {
    const cached = storage.get(MARKETING_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultMarketingState();
  },

  async getState() {
    const data = await apiCall('/api/marketing/state', { method: 'GET' });
    if (data?.config) {
      storage.set(MARKETING_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(MARKETING_CACHE_KEY, local);
    return local;
  },

  // Shop: Create Shop Voucher / Combo Deal / Shop Flash Sale (auto-checked for fake discount inflation!)
  async createShopPromotion(payload) {
    const data = await apiCall('/api/marketing/shop-promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.promotion) {
      await this.getState();
      notifyMarketingUpdated();
      return data.promotion;
    }
    throw new Error('Không thể tạo chương trình khuyến mãi của Shop.');
  },

  // Admin: Disable or approve flagged Shop Promotion
  async moderateShopPromotion(promoId, { status, note = '' }) {
    const data = await apiCall(`/api/admin/marketing/shop-promotions/${encodeURIComponent(promoId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    });
    if (data?.promotion) {
      await this.getState();
      notifyMarketingUpdated();
      return data.promotion;
    }
    throw new Error('Không thể kiểm duyệt khuyến mãi của Shop.');
  },

  // Admin: Update stacking rules, price inflation threshold, CPC min budget & anti-fraud settings
  async updateMarketingConfig(payload) {
    const data = await apiCall('/api/admin/marketing/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyMarketingUpdated();
      return data.config;
    }
    throw new Error('Không thể cập nhật cấu hình Marketing & Quảng cáo.');
  },

  // Admin: Create new Platform Campaign with eligibility criteria (minRating, minDiscountPercent)
  async createPlatformCampaign(payload) {
    const data = await apiCall('/api/admin/marketing/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.campaign) {
      await this.getState();
      notifyMarketingUpdated();
      return data.campaign;
    }
    throw new Error('Không thể tạo chiến dịch của Sàn.');
  },

  // Shop: Register product for Platform Campaign
  async registerForCampaign(campaignId, payload) {
    const data = await apiCall(`/api/marketing/campaigns/${encodeURIComponent(campaignId)}/register`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.registration) {
      await this.getState();
      notifyMarketingUpdated();
      return data.registration;
    }
    throw new Error('Không thể đăng ký sản phẩm vào chiến dịch.');
  },

  // Admin: Approve or Reject Campaign Registration
  async reviewCampaignRegistration(regId, { decision, adminNote = '' }) {
    const data = await apiCall(`/api/admin/marketing/campaign-registrations/${encodeURIComponent(regId)}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote }),
    });
    if (data?.registration) {
      await this.getState();
      notifyMarketingUpdated();
      return data.registration;
    }
    throw new Error('Không thể duyệt hồ sơ tham gia chiến dịch.');
  },

  // Shop: Create Sponsored CPC Ad (optional deduction straight from Seller Wallet!)
  async createSponsoredAd(payload) {
    const data = await apiCall('/api/marketing/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.ad) {
      await this.getState();
      notifyMarketingUpdated();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:finance-updated'));
      }
      return data;
    }
    throw new Error('Không thể tạo chiến dịch quảng cáo nội sàn.');
  },

  // Admin: Moderate Sponsored Ad banner (APPROVED -> ACTIVE, REJECTED -> refunds wallet if wallet-funded)
  async moderateSponsoredAd(adId, { decision, adminNote = '' }) {
    const data = await apiCall(`/api/admin/marketing/ads/${encodeURIComponent(adId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminNote }),
    });
    if (data?.ad) {
      await this.getState();
      notifyMarketingUpdated();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:finance-updated'));
      }
      return data;
    }
    throw new Error('Không thể kiểm duyệt quảng cáo nội sàn.');
  },

  // Storefront / Anti-Fraud: Record CPC Click (deducts bidCpcVnd for valid click; blocks repeat fraud clicks!)
  async recordAdClick(adId, visitorKey = 'guest-browser') {
    const data = await apiCall(`/api/marketing/ads/${encodeURIComponent(adId)}/click`, {
      method: 'POST',
      body: JSON.stringify({ visitorKey }),
    });
    if (data?.ad) {
      await this.getState();
      notifyMarketingUpdated();
      return data;
    }
    return null;
  },

  // Admin: Grant or revoke Shop Livestream permission
  async toggleLivestreamPermission(shopId, allowed) {
    const data = await apiCall(`/api/admin/marketing/shops/${encodeURIComponent(shopId)}/livestream-access`, {
      method: 'POST',
      body: JSON.stringify({ allowed }),
    });
    if (data?.config) {
      await this.getState();
      notifyMarketingUpdated();
      return data.config;
    }
    throw new Error('Không thể cập nhật quyền Livestream của Shop.');
  },

  // Shop: Publish Feed Post (with tagged products) or Livestream (requires Admin permission)
  async createCommunityContent(payload) {
    const data = await apiCall('/api/marketing/community', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.content) {
      await this.getState();
      notifyMarketingUpdated();
      return data.content;
    }
    throw new Error('Không thể đăng nội dung cộng đồng / livestream.');
  },

  // Admin: Moderate Feed Post / Livestream (veterinary medical safety check)
  async moderateCommunityContent(contentId, { status, adminNote = '' }) {
    const data = await apiCall(`/api/admin/marketing/community/${encodeURIComponent(contentId)}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ status, adminNote }),
    });
    if (data?.content) {
      await this.getState();
      notifyMarketingUpdated();
      return data.content;
    }
    throw new Error('Không thể kiểm duyệt nội dung cộng đồng.');
  },
};

export default marketingService;
