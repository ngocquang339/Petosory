import { storage } from '../utils/storage.js';

const SPA_CARE_OPS_CACHE_KEY = 'petosory_spa_care_ops_v1';

export const SKIN_CONDITIONS = [
  { id: 'NORMAL', label: 'Da khỏe mạnh, không trầy xước' },
  { id: 'REDNESS_IRRITATION', label: 'Da nhạy cảm / mẩn đỏ nhẹ sẵn có' },
  { id: 'DERMATITIS_FUNGUS', label: 'Có dấu hiệu viêm da / nấm sẵn trước khi nhận' },
  { id: 'WOUND_SCRATCH', label: 'Có vết trầy xước / vết thương nhỏ sẵn có' },
];

export const COAT_CONDITIONS = [
  { id: 'NORMAL', label: 'Lông tơi bình thường' },
  { id: 'LIGHT_MATTED', label: 'Rối lông nhẹ (vùng tai/nách)' },
  { id: 'HEAVY_MATTED', label: 'Lông bết tảng nặng (cần gỡ rối chuyên sâu)' },
];

export const PARASITE_STATUSES = [
  { id: 'NONE', label: 'Không phát hiện ve rận' },
  { id: 'FLEAS_TICKS_DETECTED', label: 'Phát hiện có ve / bọ chét trên da lông' },
];

export const PRE_EXISTING_RISK_OPTIONS = [
  'Thú cưng cao tuổi (trên 8–10 tuổi)',
  'Có bệnh nền tim mạch / hô hấp / động kinh',
  'Viêm da / nấm da có sẵn trước khi bàn giao',
  'Bé nhát người / dễ stress khi sấy máy',
  'Vết trầy xước sẵn ở chân hoặc bụng',
];

export const ADJUSTMENT_REASON_TYPES = [
  { id: 'HIGHER_WEIGHT', label: 'Cân nặng thực tế cao hơn lúc đặt lịch' },
  { id: 'HEAVY_MATTING', label: 'Lông bết nặng cần thêm gói gỡ rối chuyên sâu' },
  { id: 'TICK_TREATMENT', label: 'Phát hiện ve rận cần tắm khử khuẩn chuyên dụng' },
  { id: 'OTHER', label: 'Phát sinh dịch vụ bổ sung khác theo tình trạng bé' },
];

export const FOOD_INTAKE_OPTIONS = [
  'Ăn hết 100% khẩu phần',
  'Ăn khoảng 70% khẩu phần',
  'Ăn ít (~40%) — đang theo dõi thêm',
  'Uống nước tốt, ăn thêm hạt thưởng',
];

export const LIVE_CARE_STEPS = [
  { id: 'WAITING', step: 1, label: 'Đã tiếp nhận', desc: 'Hoàn tất sàng lọc & kiểm tra bé' },
  { id: 'BATHING', step: 2, label: 'Đang tắm / sấy', desc: 'Tắm sục Ozone & sấy chải bông' },
  { id: 'STYLING', step: 3, label: 'Đang cắt tỉa', desc: 'Tạo kiểu & hoàn thiện chi tiết' },
  { id: 'READY_FOR_PICKUP', step: 4, label: 'Hoàn tất — Mời đón bé', desc: 'Bé đã thơm sạch, sẵn sàng về nhà!' },
];

export const getLiveStepIndex = (groomingStage) => {
  if (groomingStage === 'READY_FOR_PICKUP') return 3;
  if (groomingStage === 'STYLING') return 2;
  if (groomingStage === 'BATHING' || groomingStage === 'DRYING') return 1;
  return 0;
};

export const buildWaiverClauses = ({
  petName = 'Thú cưng',
  skinCondition = 'NORMAL',
  coatCondition = 'NORMAL',
  parasiteStatus = 'NONE',
  preExistingConditions = [],
} = {}) => {
  const clauses = [
    `Chủ nuôi xác nhận đã cùng nhân viên Spa kiểm tra thực tế tình trạng da, lông và sức khỏe của bé ${petName} trước khi bàn giao.`,
    'Hình ảnh/video tiếp nhận và biên bản này được lưu trữ bất biến trên hệ thống Petosory làm bằng chứng khách quan nếu phát sinh khiếu nại.',
  ];
  if (skinCondition !== 'NORMAL') {
    clauses.push('Ghi nhận bé có dấu hiệu da nhạy cảm/viêm da/vết trầy sẵn có trước giờ tiếp nhận; Spa cam kết thao tác dịu nhẹ nhưng miễn trừ trách nhiệm đối với tổn thương có từ trước.');
  }
  if (coatCondition === 'HEAVY_MATTED') {
    clauses.push('Lông bé bị bết nặng: quá trình gỡ rối/cạo sát có thể làm lộ vùng da hăm đỏ ẩn dưới lớp lông bết.');
  }
  if (parasiteStatus === 'FLEAS_TICKS_DETECTED') {
    clauses.push('Phát hiện ve rận trên bé: cần cách ly bồn tắm và khử khuẩn chuyên sâu sau khi làm.');
  }
  if (Array.isArray(preExistingConditions) && preExistingConditions.length > 0) {
    clauses.push(`Miễn trừ trách nhiệm đối với rủi ro phát sinh từ tình trạng nền đã khai báo: ${preExistingConditions.join(', ')}.`);
  }
  return clauses;
};

export const SEED_CARE_OPS_CONFIG = {
  id: 'default',
  minDailyDiaryUpdates: 2,
  enforcePriceLock: true,
  requireOwnerOnlyCamera: true,
  escrowHoldHours: 72,
};

export const PET_TAXI_STEPS = [
  { id: 'ASSIGNED', step: 1, label: 'Đã gán tài xế đón/trả', desc: 'Nhân viên Pet Taxi đã nhận lệnh điều phối' },
  { id: 'EN_ROUTE_PICKUP', step: 2, label: 'Đang tới nhà đón bé', desc: 'Tài xế đang di chuyển đến địa chỉ khách' },
  { id: 'PICKED_UP_AT_DOOR', step: 3, label: 'Đã đón bé tại cửa nhà', desc: 'Đã chụp ảnh nhận bé — chờ khách xác nhận giao' },
  { id: 'ARRIVED_SPA', step: 4, label: 'Đã đưa bé tới Spa an toàn', desc: 'Bàn giao bé cho bộ phận tiếp nhận Spa' },
  { id: 'EN_ROUTE_RETURN', step: 5, label: 'Đang đưa bé về nhà', desc: 'Tài xế đang vận chuyển bé trả về nhà khách' },
  { id: 'RETURNED_AT_DOOR', step: 6, label: 'Đã trả bé tại cửa nhà', desc: 'Đã chụp ảnh bàn giao — chờ khách xác nhận nhận bé' },
];

export const getPetTaxiStepIndex = (status) => {
  const idx = PET_TAXI_STEPS.findIndex((s) => s.id === status);
  return idx >= 0 ? idx : 0;
};

export const ESCROW_STATUS_META = {
  AWAITING_CUSTOMER_CONFIRM: {
    label: 'Chờ Khách xác nhận đón bé an toàn',
    cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300',
  },
  HOLDING_ESCROW: {
    label: 'Đang đếm ngược giữ tiền ký quỹ',
    cls: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300',
  },
  RELEASED: {
    label: 'Đã giải ngân cho Spa',
    cls: 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  FROZEN_DISPUTE: {
    label: 'Tạm đóng băng (Khiếu nại / Tranh chấp)',
    cls: 'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300',
  },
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

const notifyCareOpsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:spa-care-ops-updated'));
    window.dispatchEvent(new CustomEvent('petosory:bookings-updated'));
  }
};

const getDefaultState = () => ({
  checkins: [],
  adjustments: [],
  diaryLogs: [],
  cameras: [],
  petTaxiTrips: [],
  checkouts: [],
  config: structuredClone(SEED_CARE_OPS_CONFIG),
  boardingCompliance: [],
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu vận hành chăm sóc thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const spaCareOpsService = {
  getStateSync() {
    const cached = storage.get(SPA_CARE_OPS_CACHE_KEY);
    return cached && Array.isArray(cached.checkins) ? cached : getDefaultState();
  },

  async getState() {
    try {
      const data = await apiCall('/api/spa-ops/state', { method: 'GET' });
      if (data && Array.isArray(data.checkins)) {
        storage.set(SPA_CARE_OPS_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    const local = this.getStateSync();
    storage.set(SPA_CARE_OPS_CACHE_KEY, local);
    return local;
  },

  async createDigitalCheckin(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/checkin`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async signCheckinWaiver(bookingId, { signatureName }) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/checkin/sign`, {
      method: 'POST',
      body: JSON.stringify({ signatureName }),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async createOnsiteAdjustment(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/adjustments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async respondToAdjustment(adjustmentId, { decision, customerNote = '' }) {
    const data = await apiCall(`/api/spa-ops/adjustments/${encodeURIComponent(adjustmentId)}/respond`, {
      method: 'POST',
      body: JSON.stringify({ decision, customerNote }),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async addPetDiaryLog(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/diary`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async upsertBoardingCamera(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/camera`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async getAuthorizedCameraStream(bookingId) {
    return apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/camera-stream`, {
      method: 'GET',
    });
  },

  async adminUpdateCareOpsConfig(payload) {
    const data = await apiCall('/api/admin/spa-ops/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  // --- Pet Taxi Dispatch & Handover ---
  async upsertPetTaxi(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/pet-taxi`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async confirmPetTaxiLeg(bookingId, { leg, note = '' }) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/pet-taxi/confirm`, {
      method: 'POST',
      body: JSON.stringify({ leg, note }),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  // --- Check-out Handover, Before/After, Final Invoice, Customer Review & Admin Escrow ---
  async finalizeSpaCheckout(bookingId, payload) {
    const data = await apiCall(`/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/checkout`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async customerConfirmCheckout(bookingId, payload) {
    const data = await apiCall(
      `/api/spa-ops/bookings/${encodeURIComponent(bookingId)}/checkout/customer-confirm`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },

  async adminManageEscrow(bookingId, { action, note = '' }) {
    const data = await apiCall(`/api/admin/spa-ops/escrow/${encodeURIComponent(bookingId)}`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
    await this.getState();
    notifyCareOpsUpdated();
    return data;
  },
};

export default spaCareOpsService;
