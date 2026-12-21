import { storage } from '../utils/storage.js';

const SPA_SAFETY_CACHE_KEY = 'petosory_spa_safety_health_v1';

export const INCIDENT_TYPES = [
  { id: 'HEATSTROKE', label: 'Sốc nhiệt (lồng sấy / thời tiết)', severity: 'CRITICAL' },
  { id: 'FAINTING', label: 'Bé ngất / khó thở đột ngột', severity: 'CRITICAL' },
  { id: 'SCISSOR_SCRATCH', label: 'Trầy xước do kéo / tông đơ', severity: 'HIGH' },
  { id: 'BOARDING_BITE', label: 'Cắn nhau ở khu lưu trú', severity: 'CRITICAL' },
  { id: 'PET_ESCAPE', label: 'Sổng chuồng / thất lạc thú cưng', severity: 'CRITICAL' },
];

export const INCIDENT_STATUS_META = {
  ALERT_TRIGGERED: { label: '🚨 Cảnh báo Khẩn cấp Trust & Safety', cls: 'bg-rose-600 text-white border-rose-700' },
  TRUST_SAFETY_ACTIVE: { label: 'Đội Trust & Safety đang xác minh khẩn', cls: 'bg-red-100 text-red-800 border-red-300' },
  INSURANCE_ACTIVATED: { label: 'Đã kích hoạt Bảo hiểm Thú cưng', cls: 'bg-purple-100 text-purple-800 border-purple-300' },
  LEGAL_MEDIATION: { label: 'Admin kết nối Y tế & Pháp lý 2 bên', cls: 'bg-amber-100 text-amber-900 border-amber-300' },
  RESOLVED: { label: 'Đã xử lý xong & Chốt bồi thường', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
};

export const INSURANCE_STATUS_META = {
  NONE: { label: 'Chưa kích hoạt bảo hiểm', cls: 'bg-slate-100 text-slate-600' },
  ACTIVATED: { label: 'Đã mở hồ sơ Bảo hiểm Thú cưng', cls: 'bg-sky-100 text-sky-800' },
  APPROVED: { label: 'Đã duyệt chi trả bồi thường', cls: 'bg-purple-100 text-purple-800' },
  PAID: { label: 'Đã chi trả bồi thường cho Khách', cls: 'bg-emerald-100 text-emerald-700' },
};

export const APPEAL_REQUEST_TYPES = [
  { id: 'PENALTY_APPEAL', label: 'Kháng nghị gỡ điểm phạt vận hành' },
  { id: 'REVIEW_DISPUTE_APPEAL', label: 'Kháng nghị đánh giá sai sự thật (VD: khách đến muộn đánh 1 sao)' },
  { id: 'SUPPORT_TICKET', label: 'Ticket hỗ trợ kỹ thuật / vận hành Spa' },
];

export const APPEAL_STATUS_META = {
  OPEN: { label: 'Mới gửi — Chờ Admin tiếp nhận', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  UNDER_REVIEW: { label: 'Admin đang đối chiếu Check-in & Chat', cls: 'bg-sky-100 text-sky-800 border-sky-300' },
  APPROVED_REVERSED: { label: '✓ Chấp nhận kháng nghị (Đã gỡ phạt)', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  REJECTED: { label: 'Từ chối kháng nghị (Giữ nguyên)', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
};

export const SANCTION_TIER_META = {
  TOP_RATED: { label: '🏆 Top Rated Spa (Ưu tiên hiển thị)', cls: 'bg-emerald-600 text-white' },
  HEALTHY: { label: 'Ổn định (Đạt chuẩn sàn)', cls: 'bg-sky-100 text-sky-800' },
  TIER_1_WARNING: { label: 'Bậc 1: Cảnh cáo vận hành & Giám sát SLA', cls: 'bg-amber-100 text-amber-900' },
  TIER_2_DEMOTED: { label: 'Bậc 2: Giảm hiển thị tìm kiếm & Tạm khóa Ads', cls: 'bg-orange-100 text-orange-800' },
  TIER_3_SUSPENDED: { label: 'Bậc 3: Đình chỉ nhận lịch do vi phạm lặp lại', cls: 'bg-rose-600 text-white' },
};

export const SEED_SAFETY_HEALTH_CONFIG = {
  id: 'default',
  topRatedMinScore: 90,
  tier1WarnThreshold: 80,
  tier2DemoteThreshold: 65,
  tier3SuspendThreshold: 50,
  insurancePartnerName: 'Bảo Việt PetCare & PTI Thú Cưng',
  autoLockOnCriticalIncident: true,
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

const notifySafetyUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-safety-updated'));
    window.dispatchEvent(new CustomEvent('petosory:spas-updated'));
  }
};

const getDefaultState = () => ({
  incidents: [],
  penalties: [],
  appeals: [],
  lockedSpas: {},
  spaBadges: {},
  analytics: {
    spaId: 'real-pethealth-tqd',
    utilizationRatePct: 78,
    repeatCustomerRatePct: 64,
    healthScore: 96,
    activePenaltyPoints: 0,
    sanctionTier: 'TOP_RATED',
    topRatedBadge: true,
    revenueByService: [],
    revenueByGroomer: [],
  },
  config: structuredClone(SEED_SAFETY_HEALTH_CONFIG),
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu An toàn & Sức khỏe Spa thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const spaSafetyHealthService = {
  getStateSync() {
    const cached = storage.get(SPA_SAFETY_CACHE_KEY);
    return cached && cached.analytics ? cached : getDefaultState();
  },

  async getState(spaId = 'real-pethealth-tqd') {
    try {
      const qs = spaId ? `?spaId=${encodeURIComponent(spaId)}` : '';
      const data = await apiCall(`/api/spa-safety/state${qs}`, { method: 'GET' });
      if (data && data.analytics) {
        storage.set(SPA_SAFETY_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    return this.getStateSync();
  },

  // 1. Emergency Incident Report (Spa triggers -> Customer receives -> Admin Trust & Safety)
  async createIncident(payload) {
    const data = await apiCall('/api/spa-safety/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  async customerAcknowledgeIncident(incidentId, payload = {}) {
    const data = await apiCall(`/api/spa-safety/incidents/${encodeURIComponent(incidentId)}/customer-ack`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  async adminManageIncident(incidentId, payload) {
    const data = await apiCall(`/api/admin/spa-safety/incidents/${encodeURIComponent(incidentId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  // 2. Penalties, Health Score, Top Rated Badge & Tiered Sanctions
  async adminAddPenalty(payload) {
    const data = await apiCall('/api/admin/spa-safety/penalties', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  // 3. Appeals & Support Tickets
  async submitAppealTicket(payload) {
    const data = await apiCall('/api/spa-safety/appeals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  async adminResolveAppeal(appealId, payload) {
    const data = await apiCall(`/api/admin/spa-safety/appeals/${encodeURIComponent(appealId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },

  async adminUpdateConfig(payload) {
    const data = await apiCall('/api/admin/spa-safety/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifySafetyUpdated();
    return data;
  },
};

export default spaSafetyHealthService;
