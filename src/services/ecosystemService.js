import { storage } from '../utils/storage.js';

const ECO_CACHE_KEY = 'petosory_ecosystem_v1';

export const SEED_ECO_CONFIG = {
  id: 'default',
  affiliateCommissionRate: 0.08, // 8% affiliate commission credited to Spa Owner wallet
  b2bPlatformFeeRate: 0.025, // 2.5% B2B wholesale fee (lower than 8% retail!)
  retailPlatformFeeRate: 0.08,
  allowComarketingStacking: false, // Admin strictly blocks stacking by default
};

export const SEED_B2B_VERIFICATIONS = [
  {
    accountId: 'spa-acct-1',
    role: 'spa_owner',
    businessName: 'Petosory Flagship Spa & Pet Hotel',
    taxCode: '0109887766',
    status: 'VERIFIED',
    adminNote: 'Đã xác minh GPKD & chứng chỉ Grooming — đủ điều kiện mua sỉ B2B',
    verifiedAt: '02/12/2026',
  },
  {
    accountId: 'shop-flagship',
    role: 'shop_owner',
    businessName: 'Petosory Flagship Store',
    taxCode: '0108112233',
    status: 'VERIFIED',
    adminNote: 'Nhà phân phối sỉ chính hãng đã xác minh VAT B2B',
    verifiedAt: '02/12/2026',
  },
];

export const SEED_B2B_CATALOG = [
  {
    id: 'b2b-shampoo-5l',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    sku: 'B2B-SOS-5L',
    name: 'Sữa tắm yến mạch dưỡng lông chuyên dụng Spa (Can 5 Lít)',
    category: 'Vật tư tắm sấy',
    unitLabel: 'Can 5L',
    image: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
    retailPrice: 780000,
    wholesalePrice: 540000,
    minOrderQty: 2,
    tier2Qty: 5,
    tier2Price: 490000,
    stock: 48,
    isActive: true,
    createdAt: '05/12/2026',
  },
  {
    id: 'b2b-litter-20kg',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    sku: 'B2B-CAT-20KG',
    name: 'Cát đậu nành khử mùi lưu trú khách sạn mèo (Bao 20kg)',
    category: 'Vệ sinh chuồng lưu trú',
    unitLabel: 'Bao 20kg',
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=600&q=80',
    retailPrice: 420000,
    wholesalePrice: 295000,
    minOrderQty: 3,
    tier2Qty: 10,
    tier2Price: 265000,
    stock: 80,
    isActive: true,
    createdAt: '05/12/2026',
  },
  {
    id: 'b2b-pads-100',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    sku: 'B2B-PAD-100',
    name: 'Tã lót thấm hút than hoạt tính bàn cắt & chuồng (Thùng 100 tấm)',
    category: 'Vật tư tiêu hao',
    unitLabel: 'Thùng 100 tấm',
    image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=600&q=80',
    retailPrice: 310000,
    wholesalePrice: 215000,
    minOrderQty: 2,
    tier2Qty: 6,
    tier2Price: 195000,
    stock: 120,
    isActive: true,
    createdAt: '06/12/2026',
  },
];

export const SEED_COMARKETING_CAMPAIGNS = [
  {
    id: 'comkt-seed-1',
    title: 'Đi Spa xong nhận ngay Voucher 50.000₫ mua hạt tại Petosory Flagship Store',
    direction: 'SPA_TO_SHOP',
    initiatorRole: 'spa_owner',
    spaAccountId: 'spa-acct-1',
    spaName: 'Petosory Flagship Spa & Pet Hotel',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    voucherCode: 'SPATOSHOP50',
    discountType: 'fixed',
    discountValue: 50000,
    minTriggerAmount: 150000,
    minRedeemAmount: 250000,
    areaTag: 'Quận Đống Đa, Hà Nội',
    status: 'ACTIVE',
    acceptedBy: 'Nguyễn Minh Khôi (Shop Owner)',
    acceptedAt: '08/12/2026',
    claimedByUsers: [],
    redeemedCount: 0,
    attributedGmv: 0,
    createdAt: '08/12/2026',
  },
];

export const resolveB2BUnitPrice = (item, qty) => {
  const safeQty = Math.max(1, Number(qty) || 1);
  if (item.tier2Qty > 0 && item.tier2Price > 0 && safeQty >= item.tier2Qty) {
    return Number(item.tier2Price);
  }
  return Number(item.wholesalePrice) || Number(item.retailPrice) || 0;
};

export const B2B_ORDER_STATUS_META = {
  PENDING_SHOP: { label: 'Chờ Shop duyệt đơn sỉ', cls: 'bg-amber-100 text-amber-800 border-amber-300' },
  APPROVED: { label: 'Shop đã duyệt — Đang soạn hàng sỉ', cls: 'bg-sky-100 text-sky-800 border-sky-300' },
  SHIPPING: { label: 'Đang giao vật tư tới Spa', cls: 'bg-purple-100 text-purple-800 border-purple-300' },
  DELIVERED: { label: 'Đã nhận đủ vật tư sỉ', cls: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-rose-100 text-rose-700 border-rose-300' },
};

export const CLICK_COLLECT_PURPOSES = [
  {
    id: 'COLLECT_AT_SPA',
    label: 'Click & Collect (Nhận hộ đồ nặng: bao hạt lớn, cát mèo — lấy khi đón bé)',
    shortLabel: 'Nhận hộ tại Spa (Click & Collect)',
  },
  {
    id: 'USE_FOR_BOARDING',
    label: 'Gửi đồ kèm lưu trú (Spa dùng đúng đồ ăn/đồ chơi riêng cho bé đang ở khách sạn)',
    shortLabel: 'Gửi đồ ăn/đồ chơi kèm lưu trú',
  },
];

export const CLICK_COLLECT_STATUS_META = {
  ORDER_PLACED: {
    label: 'Khách vừa đặt giao tới Spa',
    custodian: 'SHOP_OWNER',
    cls: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  SHOP_DISPATCHED_TO_SPA: {
    label: 'Shop đang giao tới Chi nhánh Spa',
    custodian: 'SHOP_OWNER',
    cls: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  SPA_RECEIVED_PROXY: {
    label: 'Spa đã xác nhận nhận hộ kiện hàng',
    custodian: 'SPA_OWNER',
    cls: 'bg-purple-100 text-purple-800 border-purple-300',
  },
  SPA_USED_FOR_BOARDING: {
    label: 'Spa đã mở dùng đúng đồ riêng cho bé lưu trú',
    custodian: 'SPA_OWNER',
    cls: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  },
  HANDED_TO_CUSTOMER: {
    label: 'Spa đã bàn giao tận tay cho Khách',
    custodian: 'CUSTOMER',
    cls: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  },
  DISPUTE_FLAGGED: {
    label: 'Khiếu nại thất lạc / nhầm đồ (Chờ Admin quy trách nhiệm)',
    custodian: 'ADMIN_REVIEW',
    cls: 'bg-rose-100 text-rose-700 border-rose-300',
  },
};

export const LIABILITY_PARTY_META = {
  SHOP_LIABLE: { label: 'Quy trách nhiệm: Shop Owner (giao thiếu / sai kiện)', cls: 'bg-orange-100 text-orange-800' },
  SPA_LIABLE: { label: 'Quy trách nhiệm: Spa Owner (thất lạc / nhầm đồ sau khi đã nhận hộ)', cls: 'bg-rose-100 text-rose-700' },
  RESOLVED_NO_FAULT: { label: 'Đã đối chiếu minh bạch — Hoàn tất không lỗi', cls: 'bg-emerald-100 text-emerald-700' },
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

const notifyEcosystemUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:ecosystem-updated'));
    window.dispatchEvent(new CustomEvent('petosory:orders-updated'));
  }
};

const getDefaultState = () => ({
  affiliateCarts: [],
  spaAffiliateWallet: { balance: 0, totalEarned: 0, ledger: [] },
  b2bCatalog: [],
  b2bOrders: [],
  b2bVerifications: structuredClone(SEED_B2B_VERIFICATIONS),
  comarketingCampaigns: structuredClone(SEED_COMARKETING_CAMPAIGNS),
  clickCollectParcels: [],
  config: structuredClone(SEED_ECO_CONFIG),
});

const apiCall = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.message || 'Yêu cầu hệ sinh thái thất bại.');
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }
  return data;
};

export const ecosystemService = {
  getStateSync() {
    const cached = storage.get(ECO_CACHE_KEY);
    return cached && Array.isArray(cached.comarketingCampaigns) ? cached : getDefaultState();
  },

  async getState() {
    try {
      const data = await apiCall('/api/ecosystem/state', { method: 'GET' });
      if (data && Array.isArray(data.comarketingCampaigns)) {
        storage.set(ECO_CACHE_KEY, data);
        return data;
      }
    } catch {
      // fallback
    }
    return this.getStateSync();
  },

  // 1. Spa-to-Shop Affiliate Recommended Carts
  async createAffiliateCart(payload) {
    const data = await apiCall('/api/ecosystem/affiliate-carts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async purchaseAffiliateCart(cartId, payload = {}) {
    const data = await apiCall(`/api/ecosystem/affiliate-carts/${encodeURIComponent(cartId)}/buy`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  // 2. B2B Wholesale Catalog & Orders
  async upsertB2BItem(payload) {
    const data = await apiCall('/api/ecosystem/b2b-catalog', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async createB2BOrder(payload) {
    const data = await apiCall('/api/ecosystem/b2b-orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async updateB2BOrderStatus(orderId, { status }) {
    const data = await apiCall(`/api/ecosystem/b2b-orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async adminVerifyB2BAccount(payload) {
    const data = await apiCall('/api/admin/ecosystem/b2b-verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async adminIssueB2BInvoice(orderId) {
    const data = await apiCall(`/api/admin/ecosystem/b2b-orders/${encodeURIComponent(orderId)}/invoice`, {
      method: 'POST',
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  // 3. Co-marketing Vouchers & Stacking Governance
  async proposeComarketing(payload) {
    const data = await apiCall('/api/ecosystem/comarketing', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async acceptComarketing(campaignId) {
    const data = await apiCall(`/api/ecosystem/comarketing/${encodeURIComponent(campaignId)}/accept`, {
      method: 'POST',
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async claimComarketingVoucher(campaignId) {
    const data = await apiCall(`/api/ecosystem/comarketing/${encodeURIComponent(campaignId)}/claim`, {
      method: 'POST',
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async redeemComarketingVoucher(campaignId, payload = {}) {
    const data = await apiCall(`/api/ecosystem/comarketing/${encodeURIComponent(campaignId)}/redeem`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async adminUpdateEcosystemConfig(payload) {
    const data = await apiCall('/api/admin/ecosystem/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  // 4. Click & Collect / Boarding Supply Custody Chain
  async createClickCollectParcel(payload) {
    const data = await apiCall('/api/ecosystem/click-collect', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async shopDispatchClickCollect(parcelId, payload) {
    const data = await apiCall(`/api/ecosystem/click-collect/${encodeURIComponent(parcelId)}/shop-dispatch`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async spaActionClickCollect(parcelId, payload) {
    const data = await apiCall(`/api/ecosystem/click-collect/${encodeURIComponent(parcelId)}/spa-action`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async customerConfirmClickCollect(parcelId, payload) {
    const data = await apiCall(
      `/api/ecosystem/click-collect/${encodeURIComponent(parcelId)}/customer-confirm`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },

  async adminResolveClickCollect(parcelId, payload) {
    const data = await apiCall(`/api/admin/ecosystem/click-collect/${encodeURIComponent(parcelId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await this.getState();
    notifyEcosystemUpdated();
    return data;
  },
};

export default ecosystemService;
