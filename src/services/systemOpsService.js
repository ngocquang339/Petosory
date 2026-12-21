// Self-contained Service & Pure Helpers for Admin Module 7:
// Third-party Integrations Hub, Feature Flags & Maintenance Mode, Global Settings, and Multi-Region / i18n.
// NOTE: Zero Vite-only imports so both Node ESM (server/checkoutServer.mjs) and Vite import cleanly.

const API_BASE = '/api';

export const INTEGRATION_CATEGORIES = {
  PAYMENT: { id: 'PAYMENT', label: 'Cổng thanh toán & VietQR' },
  MAPS: { id: 'MAPS', label: 'Bản đồ & Định vị dẫn đường' },
  MESSAGING: { id: 'MESSAGING', label: 'SMS / OTP & Email giao dịch' },
  STORAGE: { id: 'STORAGE', label: 'Lưu trữ Ảnh / Video & CDN' },
  MONITORING: { id: 'MONITORING', label: 'Giám sát Lỗi & Telemetry' },
};

export const SEED_SYSTEM_INTEGRATIONS = [
  {
    id: 'int-payment',
    category: 'PAYMENT',
    providerName: 'VietQR / SePay + VNPay Gateway',
    failoverProviderName: 'MoMo Business / ZaloPay Failover',
    activeProviderMode: 'PRIMARY',
    isEnabled: true,
    endpointUrl: 'https://my.sepay.vn/userapi/transactions',
    webhookUrl: 'https://api.petosory.vn/api/webhooks/sepay',
    apiKeyMasked: 'sp_live_••••••••8a42',
    apiKeySet: true,
    healthStatus: 'HEALTHY',
    latencyMs: 92,
    lastCheckedAt: '2026-12-21T18:00:00.000Z',
  },
  {
    id: 'int-maps',
    category: 'MAPS',
    providerName: 'OpenStreetMap Nominatim + OSRM Routing',
    failoverProviderName: 'Goong Maps Vietnam API',
    activeProviderMode: 'PRIMARY',
    isEnabled: true,
    endpointUrl: 'https://router.project-osrm.org/route/v1',
    webhookUrl: '',
    apiKeyMasked: 'osm_pub_••••••••001a',
    apiKeySet: true,
    healthStatus: 'HEALTHY',
    latencyMs: 118,
    lastCheckedAt: '2026-12-21T18:00:00.000Z',
  },
  {
    id: 'int-messaging',
    category: 'MESSAGING',
    providerName: 'eSMS Brandname OTP + Resend Email',
    failoverProviderName: 'Stringee SMS + AWS SES Backup',
    activeProviderMode: 'PRIMARY',
    isEnabled: true,
    endpointUrl: 'https://rest.esms.vn/MainService.svc/json',
    webhookUrl: 'https://api.petosory.vn/api/webhooks/sms-dlr',
    apiKeyMasked: 'esms_k_••••••••3f91',
    apiKeySet: true,
    healthStatus: 'DEGRADED',
    latencyMs: 640,
    lastCheckedAt: '2026-12-21T18:00:00.000Z',
  },
  {
    id: 'int-storage',
    category: 'STORAGE',
    providerName: 'Supabase Storage Media CDN',
    failoverProviderName: 'Cloudflare R2 PetMedia Bucket',
    activeProviderMode: 'PRIMARY',
    isEnabled: true,
    endpointUrl: 'https://fzmdekhwplkdhnzgnbuz.supabase.co/storage/v1',
    webhookUrl: '',
    apiKeyMasked: 'sb_stor_••••••••k7wQ',
    apiKeySet: true,
    healthStatus: 'HEALTHY',
    latencyMs: 64,
    lastCheckedAt: '2026-12-21T18:00:00.000Z',
  },
  {
    id: 'int-monitoring',
    category: 'MONITORING',
    providerName: 'Sentry Error Tracking & APM',
    failoverProviderName: 'Datadog RUM & Log Alerts',
    activeProviderMode: 'PRIMARY',
    isEnabled: true,
    endpointUrl: 'https://o450123.ingest.sentry.io/api',
    webhookUrl: 'https://hooks.slack.com/services/PETOSORY/OPS',
    apiKeyMasked: 'sntry_••••••••9d2e',
    apiKeySet: true,
    healthStatus: 'HEALTHY',
    latencyMs: 51,
    lastCheckedAt: '2026-12-21T18:00:00.000Z',
  },
];

export const SEED_FEATURE_FLAGS = [
  {
    id: 'ff-pet-cam',
    flagKey: 'pet_camera_live_stream',
    name: 'Camera chuồng lưu trú trực tiếp (Boarding Live Cam)',
    description: 'Cho phép chủ nuôi xem luồng camera thời gian thực khi bé lưu trú tại khách sạn thú cưng.',
    isEnabled: true,
    rolloutPct: 10,
    killSwitchTriggered: false,
    targetRoles: ['customer', 'spa_owner'],
    owner: 'Spa Ops Team',
    expiresAt: '2027-03-31',
  },
  {
    id: 'ff-ai-nutrition',
    flagKey: 'ai_pet_nutrition_advisor',
    name: 'Gợi ý khẩu phần & cảnh báo dị ứng AI',
    description: 'Phân tích Hộ chiếu thú cưng (cân nặng, giống, dị ứng) để tự động gợi ý dòng hạt phù hợp.',
    isEnabled: true,
    rolloutPct: 25,
    killSwitchTriggered: false,
    targetRoles: ['customer'],
    owner: 'Growth & Data Team',
    expiresAt: '2027-04-30',
  },
  {
    id: 'ff-vietqr-auto',
    flagKey: 'vietqr_auto_reconcile',
    name: 'VietQR SePay tự động xác nhận chuyển khoản',
    description: 'Tự động đóng khung mã QR và xác nhận thanh toán đơn hàng/đặt cọc ngay khi nhận webhook ngân hàng.',
    isEnabled: true,
    rolloutPct: 100,
    killSwitchTriggered: false,
    targetRoles: ['customer'],
    owner: 'Payments Team',
    expiresAt: '2027-12-31',
  },
  {
    id: 'ff-click-collect',
    flagKey: 'click_and_collect_spa',
    name: 'Giao hàng Shop tới cơ sở Spa (Click & Collect)',
    description: 'Cho phép khách mua bao hạt/cát mèo và chọn giao thẳng tới tiệm Spa nơi có lịch hẹn.',
    isEnabled: true,
    rolloutPct: 100,
    killSwitchTriggered: false,
    targetRoles: ['customer', 'shop_owner', 'spa_owner'],
    owner: 'Ecosystem Team',
    expiresAt: '2027-12-31',
  },
  {
    id: 'ff-pet-taxi',
    flagKey: 'instant_2h_pet_taxi',
    name: 'Điều phối Pet Taxi đưa đón thú cưng tận cửa',
    description: 'Kích hoạt luồng gán nhân viên đón/trả thú cưng và chụp bằng chứng bàn giao tại cửa.',
    isEnabled: false,
    rolloutPct: 0,
    killSwitchTriggered: false,
    targetRoles: ['customer', 'spa_owner'],
    owner: 'Spa Ops Team',
    expiresAt: '2027-06-30',
  },
];

export const DEFAULT_MAINTENANCE_MODE = {
  enabled: false,
  title: 'Petosory đang nâng cấp hệ thống định kỳ',
  message:
    'Chúng tôi đang tối ưu máy chủ đặt lịch Spa và thanh toán VietQR để phục vụ bạn và Boss mượt mà hơn. Mọi đơn hàng & lịch hẹn đã xác nhận vẫn được bảo toàn 100%.',
  scheduledStartAt: '',
  scheduledEndAt: '',
  allowAdminBypass: true,
  updatedBy: 'System Ops',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

export const DEFAULT_GLOBAL_SETTINGS = {
  otpExpirySeconds: 300,
  cartCheckoutHoldMinutes: 15,
  bookingSlotHoldMinutes: 10,
  maxUploadSizeMb: 20,
  allowedUploadFormats: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'webm'],
  bannedKeywords: [
    'thuốc kháng sinh cấm',
    'tiêm chui không phép',
    'chuyển khoản ngoài sàn',
    'zalo cá nhân giảm giá',
    'hàng giả rep 1:1',
  ],
  searchRankingWeights: {
    relevance: 35,
    rating: 25,
    salesVolume: 20,
    proximity: 12,
    verifiedBadge: 8,
  },
  updatedBy: 'System Ops',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

export const DEFAULT_LOCALIZATION_CONFIG = {
  id: 'default',
  defaultLocale: 'vi',
  supportedLocales: ['vi', 'en'],
  timezone: 'Asia/Ho_Chi_Minh',
  currencyCode: 'VND',
  usdExchangeRate: 25400,
  supportedProvinces: [
    { code: 'HN', name: 'Hà Nội', region: 'Miền Bắc', isEnabled: true, partnerCount: 42 },
    { code: 'HCM', name: 'TP. Hồ Chí Minh', region: 'Miền Nam', isEnabled: true, partnerCount: 18 },
    { code: 'DN', name: 'Đà Nẵng', region: 'Miền Trung', isEnabled: false, partnerCount: 4 },
    { code: 'HP', name: 'Hải Phòng', region: 'Miền Bắc', isEnabled: false, partnerCount: 2 },
    { code: 'CT', name: 'Cần Thơ', region: 'Miền Nam', isEnabled: false, partnerCount: 0 },
    { code: 'BN', name: 'Bắc Ninh', region: 'Miền Bắc', isEnabled: false, partnerCount: 1 },
  ],
  translations: {
    vi: {
      'nav.home': 'Trang chủ',
      'nav.shop': 'Cửa hàng',
      'nav.bookings': 'Lịch hẹn',
      'nav.help': 'Trợ giúp',
      'cta.book_now': 'Đặt lịch Spa ngay',
      'cta.buy_now': 'Mua sắm ngay',
      'checkout.pay_now': 'Thanh toán an toàn',
    },
    en: {
      'nav.home': 'Home',
      'nav.shop': 'Pet Shop',
      'nav.bookings': 'Bookings',
      'nav.help': 'Help Center',
      'cta.book_now': 'Book Pet Spa Now',
      'cta.buy_now': 'Shop Now',
      'checkout.pay_now': 'Secure Checkout',
    },
  },
  updatedBy: 'System Ops',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

/**
 * Masks secret API keys so raw secrets are NEVER echoed back to clients or logs.
 */
export function maskApiKey(rawKey = '') {
  const s = String(rawKey || '').trim();
  if (!s) return '';
  if (s.length <= 8) return `${s.slice(0, 2)}••••••`;
  return `${s.slice(0, 6)}••••••••${s.slice(-4)}`;
}

/**
 * Deterministic 0..99 rollout bucket evaluation for a Feature Flag.
 */
export function evaluateFeatureFlagForUser(flag, userSeed = 'anonymous') {
  if (!flag || !flag.isEnabled || flag.killSwitchTriggered) return false;
  const pct = Math.max(0, Math.min(100, Number(flag.rolloutPct) || 0));
  if (pct <= 0) return false;
  if (pct >= 100) return true;
  const str = `${flag.flagKey}:${String(userSeed || 'anon')}`;
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % 100;
  }
  return hash < pct;
}

// ============================================================================
// Frontend REST Client
// ============================================================================
const readStoredJson = (store, key) => {
  try {
    if (!store) return null;
    const raw = store.getItem(`petosory_${key}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
};

const getAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  if (typeof window === 'undefined') return headers;
  const token =
    readStoredJson(window.sessionStorage, 'auth_token') ||
    readStoredJson(window.localStorage, 'auth_token');
  const user =
    readStoredJson(window.sessionStorage, 'current_user') ||
    readStoredJson(window.localStorage, 'current_user');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  return headers;
};

async function apiReq(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Lỗi API (${res.status})`);
  }
  return data;
}

export const systemOpsService = {
  // Public safe runtime config (Maintenance Mode, Flags, Localization)
  getRuntimeConfig: async () => {
    try {
      const res = await fetch(`${API_BASE}/system/runtime-config`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  // Admin-only System Ops APIs
  getOverview: () => apiReq('/admin/system-ops/overview'),
  updateIntegration: (id, payload) =>
    apiReq(`/admin/system-ops/integrations/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  runHealthCheck: (id, payload = {}) =>
    apiReq(`/admin/system-ops/integrations/${encodeURIComponent(id)}/health-check`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  switchFailover: (id, payload = {}) =>
    apiReq(`/admin/system-ops/integrations/${encodeURIComponent(id)}/failover`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFeatureFlag: (flagKey, payload) =>
    apiReq(`/admin/system-ops/feature-flags/${encodeURIComponent(flagKey)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  saveMaintenanceMode: (payload) =>
    apiReq('/admin/system-ops/maintenance', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  saveGlobalSettings: (payload) =>
    apiReq('/admin/system-ops/global-settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  saveLocalization: (payload) =>
    apiReq('/admin/system-ops/localization', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
