import { storage } from '@/shared/utils/storage.js';

const FULFILLMENT_CACHE_KEY = 'petosory_fulfillment_governance_v1';

const addDaysIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

export const AUTOSHIP_INTERVALS = [
  { days: 15, label: 'Mỗi 15 ngày (2 lần/tháng)' },
  { days: 30, label: 'Mỗi 30 ngày (Hàng tháng — Phổ biến)' },
  { days: 45, label: 'Mỗi 45 ngày' },
  { days: 60, label: 'Mỗi 60 ngày (2 tháng/lần)' },
];

export const DEFAULT_SLA_CONFIG = {
  confirmHours: 24,
  handoverHours: 48,
  latePenaltyPoints: 5,
  autoshipLeadDays: 3,
};

export const DEFAULT_PLATFORM_CARRIERS = [
  {
    id: 'ghn',
    name: 'Giao Hàng Nhanh (GHN)',
    apiContractStatus: 'ACTIVE',
    baseFee: 25000,
    perKgBulkyFee: 4500,
    subsidyAmount: 15000,
    subsidyMinOrder: 300000,
    supportsBulky: true,
    supportsExpress2H: false,
    note: 'Hợp đồng API sàn — Phù hợp bao hạt 5–15kg và kiện hàng trung bình.',
  },
  {
    id: 'ghtk',
    name: 'Giao Hàng Tiết Kiệm (GHTK)',
    apiContractStatus: 'ACTIVE',
    baseFee: 22000,
    perKgBulkyFee: 4000,
    subsidyAmount: 15000,
    subsidyMinOrder: 300000,
    supportsBulky: true,
    supportsExpress2H: false,
    note: 'Hợp đồng API sàn — Cước tốt cho bao cát vệ sinh 10–20kg tuyến nội/ngoại thành.',
  },
  {
    id: 'ahamove',
    name: 'Ahamove Hỏa tốc Nội thành',
    apiContractStatus: 'ACTIVE',
    baseFee: 35000,
    perKgBulkyFee: 5000,
    subsidyAmount: 20000,
    subsidyMinOrder: 400000,
    supportsBulky: true,
    supportsExpress2H: true,
    note: 'Giao hỏa tốc 2H cho thức ăn tươi sống, bao cát 20kg, chuồng lồng cồng kềnh.',
  },
  {
    id: 'spx',
    name: 'SPX Express',
    apiContractStatus: 'ACTIVE',
    baseFee: 20000,
    perKgBulkyFee: 5500,
    subsidyAmount: 10000,
    subsidyMinOrder: 250000,
    supportsBulky: false,
    supportsExpress2H: false,
    note: 'Chuyên kiện hàng gọn nhẹ (pate, phụ kiện, sữa tắm, đồ chơi).',
  },
  {
    id: 'self_express',
    name: 'Chủ Shop tự liên hệ & giao Hỏa tốc 2H',
    apiContractStatus: 'SELF_ARRANGED',
    baseFee: 30000,
    perKgBulkyFee: 3000,
    subsidyAmount: 0,
    subsidyMinOrder: 0,
    supportsBulky: true,
    supportsExpress2H: true,
    note: 'Không dùng role Shipper hệ thống — Chủ Shop tự đặt tài xế ngoài / xe chở hàng cồng kềnh và cập nhật thông tin giao nhận.',
  },
];

export const SEED_SHOP_SHIPPING_CONFIGS = [
  {
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    enabledCarriers: ['ghn', 'ghtk', 'ahamove', 'spx', 'self_express'],
    express2hEnabled: true,
    express2hFee: 35000,
    heavyThresholdKg: 10,
    bulkySurcharge: 20000,
    defaultLengthCm: 40,
    defaultWidthCm: 30,
    defaultHeightCm: 25,
    defaultWeightKg: 3.0,
    selfArrangeNote:
      'Chủ Shop chủ động gọi GHN/Ahamove hoặc tài xế quen chở hàng nặng (bao hạt 10–20kg, chuồng lồng) và nhập mã vận đơn / SĐT tài xế lên đơn.',
  },
  {
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    enabledCarriers: ['ghtk', 'ahamove', 'self_express'],
    express2hEnabled: true,
    express2hFee: 30000,
    heavyThresholdKg: 12,
    bulkySurcharge: 18000,
    defaultLengthCm: 38,
    defaultWidthCm: 28,
    defaultHeightCm: 22,
    defaultWeightKg: 6.0,
    selfArrangeNote:
      'Shop tự gọi tài xế giao hỏa tốc nội thành Tây Hồ cho cát mèo số lượng lớn.',
  },
];

export const SEED_AUTOSHIP_SUBSCRIPTIONS = [
  {
    id: 'as-seed-1',
    customerEmail: 'customer@petosory.vn',
    customerName: 'Nguyễn Thị Hương',
    customerPhone: '0912 345 678',
    shippingAddress: 'Số 15, Ngõ 91 Nguyễn Chí Thanh, P. Láng Hạ, Q. Đống Đa, Hà Nội',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    productId: 'prod-1',
    productName: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con',
    productImage: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
    variantLabel: 'Túi 2kg',
    unitPrice: 385000,
    discountPercent: 5,
    quantity: 2,
    intervalDays: 30,
    nextDeliveryDate: addDaysIso(2), // Due within 3-day Admin lead window!
    status: 'ACTIVE',
    paymentMethod: 'VNPAY',
    paymentReminderSentAt: null,
    lastOrderId: null,
    lastDispatchedAt: null,
    createdAt: '15/11/2026 09:30',
  },
  {
    id: 'as-seed-2',
    customerEmail: 'customer2@petosory.vn',
    customerName: 'Nguyễn Minh Anh',
    customerPhone: '0912 345 679',
    shippingAddress: 'Số 88 Xuân Thủy, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội',
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    productId: 'prod-7',
    productName: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L',
    productImage: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
    variantLabel: 'Hương Trà xanh 6L',
    unitPrice: 135000,
    discountPercent: 5,
    quantity: 3,
    intervalDays: 30,
    nextDeliveryDate: addDaysIso(10),
    status: 'ACTIVE',
    paymentMethod: 'COD',
    paymentReminderSentAt: null,
    lastOrderId: null,
    lastDispatchedAt: null,
    createdAt: '25/11/2026 14:10',
  },
];

export const SEED_WEIGHT_DISPUTES = [
  {
    id: 'wd-seed-1',
    orderId: 'ORD-8921',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    carrierName: 'Giao Hàng Nhanh (GHN)',
    trackingCode: 'GHN-8921-HN',
    declaredWeightKg: 10,
    carrierWeightKg: 14.5,
    extraFeeVnd: 28000,
    shopEvidenceNote:
      'Kiện hàng 1 bao hạt 8kg + 2 lon pate tổng cân thực tế tại kho 10kg (có ảnh đặt trên cân điện tử), ĐVVC đo quy đổi sai kích thước thùng.',
    status: 'OPEN',
    adminResolutionNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: '14/12/2026 11:15',
  },
];

export const SEED_ARBITRATION_CASES = [
  {
    id: 'arb-seed-1',
    orderId: 'ORD-8650',
    returnId: 'RET-8650',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    customerEmail: 'customer@petosory.vn',
    customerName: 'Nguyễn Thị Hương',
    orderAmount: 385000,
    customerClaimReason: 'Bao hạt Royal Canin bị bục góc, rớt hạt ra ngoài khi mở thùng',
    customerUnboxingVideo: 'video_mo_hop_khach_ord8650.mp4',
    shopCounterReason:
      'Bao hạt nguyên vẹn, có quấn chống sốc khi đóng gói; khách hoàn trả lại bao đã khui miệng và dùng mất 1/3 trọng lượng.',
    shopPackingVideo: 'video_dong_goi_kho_dong_da_ord8650.mp4',
    evidenceRequestedAt: null,
    evidenceRequestNote: null,
    status: 'PENDING_ARBITRATION',
    verdict: null,
    verdictNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: '14/12/2026 16:40',
  },
];

/**
 * Pure SLA calculator for an order based on Admin SLA config (confirmHours=24, handoverHours=48).
 */
export const computeOrderSlaStatus = (order, slaConfig = DEFAULT_SLA_CONFIG, nowMs = Date.now()) => {
  if (!order) return { applicable: false, breached: false, remainingHours: null, label: '' };
  const st = order.status;
  if (st !== 'PENDING' && st !== 'PROCESSING') {
    return { applicable: false, breached: Boolean(order.slaBreached), remainingHours: null, label: '' };
  }

  const createdMs = order.createdAt ? new Date(order.createdAt).getTime() : nowMs;
  const baseMs = Number.isNaN(createdMs) ? nowMs : createdMs;
  const limitHours =
    st === 'PENDING'
      ? Number(slaConfig?.confirmHours) || 24
      : Number(slaConfig?.handoverHours) || 48;

  const deadlineIso =
    st === 'PENDING' ? order.slaConfirmDeadline : order.slaHandoverDeadline;
  const deadlineMs =
    deadlineIso && !Number.isNaN(new Date(deadlineIso).getTime())
      ? new Date(deadlineIso).getTime()
      : baseMs + limitHours * 3600 * 1000;

  const diffHours = (deadlineMs - nowMs) / (3600 * 1000);
  const breached = diffHours <= 0;

  return {
    applicable: true,
    stage: st === 'PENDING' ? 'CONFIRM' : 'HANDOVER',
    limitHours,
    deadlineIso: new Date(deadlineMs).toISOString(),
    remainingHours: Number(diffHours.toFixed(1)),
    breached,
    label: breached
      ? `QUÁ HẠN SLA ${Math.abs(Math.floor(diffHours))}h (${
          st === 'PENDING' ? 'Chưa xác nhận' : 'Chưa bàn giao vận chuyển'
        })`
      : `Còn ${Math.max(1, Math.ceil(diffHours))}h để ${
          st === 'PENDING' ? 'xác nhận đơn' : 'bàn giao vận chuyển'
        }`,
  };
};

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

const notifyFulfillmentUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:fulfillment-updated'));
  }
};

const getDefaultFulfillmentState = () => ({
  slaConfig: { ...DEFAULT_SLA_CONFIG },
  platformCarriers: structuredClone(DEFAULT_PLATFORM_CARRIERS),
  shopShippingConfigs: structuredClone(SEED_SHOP_SHIPPING_CONFIGS),
  autoships: structuredClone(SEED_AUTOSHIP_SUBSCRIPTIONS),
  weightDisputes: structuredClone(SEED_WEIGHT_DISPUTES),
  arbitrationCases: structuredClone(SEED_ARBITRATION_CASES),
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

export const fulfillmentService = {
  getStateSync() {
    const cached = storage.get(FULFILLMENT_CACHE_KEY);
    return cached && cached.slaConfig ? cached : getDefaultFulfillmentState();
  },

  async getState() {
    const data = await apiCall('/api/fulfillment/state', { method: 'GET' });
    if (data?.slaConfig) {
      storage.set(FULFILLMENT_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(FULFILLMENT_CACHE_KEY, local);
    return local;
  },

  async saveShopShippingConfig(shopId, payload) {
    const data = await apiCall(`/api/shops/${encodeURIComponent(shopId)}/shipping-config`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.config;
    }
    throw new Error('Không thể lưu cấu hình vận chuyển gian hàng.');
  },

  async updateAdminFulfillmentConfig(payload) {
    const data = await apiCall('/api/admin/fulfillment/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.slaConfig) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data;
    }
    throw new Error('Không thể cập nhật cấu hình SLA & Hãng vận chuyển.');
  },

  async enforceOrderSla() {
    const data = await apiCall('/api/admin/orders/enforce-sla', { method: 'POST' });
    if (data) {
      await this.getState();
      notifyFulfillmentUpdated();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:catalog-governance-updated'));
      }
      return data;
    }
    throw new Error('Không thể chạy quét SLA đơn hàng.');
  },

  async markOrderDeliveryFailed(orderId, reason) {
    const data = await apiCall(`/api/orders/${encodeURIComponent(orderId)}/delivery-failed`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    if (data?.order) {
      notifyFulfillmentUpdated();
      return data.order;
    }
    throw new Error('Không thể cập nhật trạng thái Giao thất bại / Hoàn hàng.');
  },

  async submitCancelRequest(orderId, reason) {
    const data = await apiCall(`/api/orders/${encodeURIComponent(orderId)}/cancel-request`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    if (data?.order) {
      notifyFulfillmentUpdated();
      return data.order;
    }
    throw new Error('Không thể gửi yêu cầu hủy đơn.');
  },

  async reviewCancelRequest(orderId, { decision, note = '' }) {
    const data = await apiCall(`/api/orders/${encodeURIComponent(orderId)}/cancel-request/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, note }),
    });
    if (data?.order) {
      notifyFulfillmentUpdated();
      return data.order;
    }
    throw new Error('Không thể duyệt yêu cầu hủy đơn.');
  },

  // ---- Auto-ship / Recurring Subscriptions ----
  async createAutoship(payload) {
    const data = await apiCall('/api/autoship', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.subscription) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.subscription;
    }
    throw new Error('Không thể đăng ký gói Mua định kỳ (Auto-ship).');
  },

  async updateAutoship(subId, patch) {
    const data = await apiCall(`/api/autoship/${encodeURIComponent(subId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    if (data?.subscription) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.subscription;
    }
    throw new Error('Không thể cập nhật gói Auto-ship.');
  },

  async sendAutoshipPaymentReminder(subId) {
    const data = await apiCall(`/api/admin/autoship/${encodeURIComponent(subId)}/remind`, {
      method: 'POST',
    });
    if (data?.subscription) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.subscription;
    }
    throw new Error('Không thể gửi nhắc thanh toán Auto-ship.');
  },

  async runDueAutoships() {
    const data = await apiCall('/api/admin/autoship/run-due', { method: 'POST' });
    if (data) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data;
    }
    throw new Error('Không thể chạy lịch đẩy đơn định kỳ.');
  },

  // ---- Shipping Weight Discrepancy Reconciliation ----
  async createWeightDispute(payload) {
    const data = await apiCall('/api/shipping/weight-disputes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.dispute) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.dispute;
    }
    throw new Error('Không thể gửi đối soát sai lệch cân nặng.');
  },

  async resolveWeightDispute(disputeId, { decision, adminResolutionNote = '' }) {
    const data = await apiCall(
      `/api/admin/shipping/weight-disputes/${encodeURIComponent(disputeId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, adminResolutionNote }),
      }
    );
    if (data?.dispute) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.dispute;
    }
    throw new Error('Không thể xử lý đối soát cân nặng.');
  },

  // ---- Shop Counter-Dispute & Admin Arbitration (Video Evidence) ----
  async createArbitrationCase(payload) {
    const data = await apiCall('/api/disputes/arbitration', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.arbitrationCase) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.arbitrationCase;
    }
    throw new Error('Không thể gửi khiếu nại ngược lên Trọng tài Admin.');
  },

  async requestArbitrationEvidence(caseId, note = '') {
    const data = await apiCall(
      `/api/admin/disputes/arbitration/${encodeURIComponent(caseId)}/request-evidence`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    );
    if (data?.arbitrationCase) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data.arbitrationCase;
    }
    throw new Error('Không thể gửi yêu cầu bổ sung video bằng chứng.');
  },

  async issueArbitrationVerdict(caseId, { verdict, verdictNote = '' }) {
    const data = await apiCall(
      `/api/admin/disputes/arbitration/${encodeURIComponent(caseId)}/verdict`,
      {
        method: 'POST',
        body: JSON.stringify({ verdict, verdictNote }),
      }
    );
    if (data?.arbitrationCase) {
      await this.getState();
      notifyFulfillmentUpdated();
      return data;
    }
    throw new Error('Không thể ban hành phán quyết trọng tài.');
  },
};

export default fulfillmentService;
