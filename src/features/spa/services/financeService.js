import { storage } from '@/shared/utils/storage.js';

const FINANCE_CACHE_KEY = 'petosory_seller_finance_v1';

const offsetIso = (days) => new Date(Date.now() + days * 86400000).toISOString();

export const CATEGORY_LABELS = {
  food: 'Thức ăn & Hạt dinh dưỡng',
  accessories: 'Phụ kiện & Đồ dùng',
  hygiene: 'Vệ sinh & Cát mèo',
  healthcare: 'Thuốc thú y & Vitamin',
  toys: 'Đồ chơi thú cưng',
  default: 'Ngành hàng khác',
};

export const DEFAULT_FINANCE_CONFIG = {
  escrowHoldDays: 7,
  autoPayoutLimitVnd: 5000000,
  minWithdrawalVnd: 100000,
  vatRatePercent: 10,
  categoryCommissions: {
    food: 5,
    accessories: 8,
    hygiene: 6,
    healthcare: 7,
    toys: 8,
    default: 6,
  },
  paymentGatewayFees: {
    VNPAY: 1.8,
    MOMO: 1.8,
    CARD: 2.2,
    COD: 1.0,
  },
  promoServiceFeePercent: 1.5,
  shopCommissionOverrides: {
    'shop-flagship': {
      enabled: true,
      label: 'Đối tác Chiến lược Pet Mall (Ưu đãi -1% hoa hồng)',
      customRatePercent: 4.0,
    },
  },
};

/**
 * Pure transparent fee-breakdown calculator used identically on Backend & Frontend.
 */
export const calculateOrderFeeBreakdown = ({
  grossAmount = 0,
  category = 'food',
  paymentMethod = 'VNPAY',
  hasPromo = false,
  shippingDiffFee = 0,
  penaltyFee = 0,
  shopId = null,
  feeConfig = DEFAULT_FINANCE_CONFIG,
}) => {
  const gross = Math.max(0, Math.round(Number(grossAmount) || 0));
  const cfg = feeConfig || DEFAULT_FINANCE_CONFIG;
  const catRates = cfg.categoryCommissions || DEFAULT_FINANCE_CONFIG.categoryCommissions;
  const shopOverride = shopId ? cfg.shopCommissionOverrides?.[shopId] : null;

  const baseCatRate = Number(catRates[category] ?? catRates.default ?? 6);
  const commissionRate =
    shopOverride?.enabled && Number.isFinite(Number(shopOverride.customRatePercent))
      ? Number(shopOverride.customRatePercent)
      : baseCatRate;

  const payMethodKey = String(paymentMethod || 'COD').toUpperCase();
  const payRates = cfg.paymentGatewayFees || DEFAULT_FINANCE_CONFIG.paymentGatewayFees;
  const paymentFeeRate = Number(payRates[payMethodKey] ?? payRates.COD ?? 1.0);
  const promoRate = hasPromo ? Number(cfg.promoServiceFeePercent ?? 1.5) : 0;

  const commissionFee = Math.round((gross * commissionRate) / 100);
  const paymentFee = Math.round((gross * paymentFeeRate) / 100);
  const promoServiceFee = Math.round((gross * promoRate) / 100);
  const shipDiff = Math.max(0, Math.round(Number(shippingDiffFee) || 0));
  const penalty = Math.max(0, Math.round(Number(penaltyFee) || 0));
  const totalFees = commissionFee + paymentFee + promoServiceFee + shipDiff + penalty;
  const netPayout = Math.max(0, gross - totalFees);

  return {
    grossAmount: gross,
    commissionRate,
    commissionFee,
    paymentFeeRate,
    paymentFee,
    promoServiceFee,
    shippingDiffFee: shipDiff,
    penaltyFee: penalty,
    totalFees,
    netPayout,
    isStrategicOverride: Boolean(shopOverride?.enabled),
  };
};

export const SEED_SELLER_WALLETS = [
  {
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    pendingBalance: 2158800, // 2 HOLDING escrow orders (1 matured + 1 still inside 7d hold)
    availableBalance: 8450000,
    totalWithdrawn: 12500000,
    totalPlatformFees: 486200,
    isFrozen: false,
    frozenReason: null,
    frozenBy: null,
    frozenAt: null,
    updatedAt: '15/12/2026 09:00',
  },
  {
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    pendingBalance: 594000,
    availableBalance: 3250000,
    totalWithdrawn: 4000000,
    totalPlatformFees: 168500,
    isFrozen: false,
    frozenReason: null,
    frozenBy: null,
    frozenAt: null,
    updatedAt: '15/12/2026 08:30',
  },
];

export const SEED_ESCROW_ENTRIES = [
  {
    id: 'esc-seed-1',
    orderId: 'ORD-8801',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'food',
    paymentMethod: 'VNPAY',
    grossAmount: 1500000,
    commissionRate: 4.0,
    commissionFee: 60000,
    paymentFeeRate: 1.8,
    paymentFee: 27000,
    promoServiceFee: 22500,
    shippingDiffFee: 0,
    penaltyFee: 0,
    totalFees: 109500,
    netPayout: 1390500,
    status: 'HOLDING',
    deliveredAt: offsetIso(-8), // Delivered 8 days ago -> matured & ready to release!
    releaseAt: offsetIso(-1),
    releasedAt: null,
    createdAt: '07/12/2026 14:20',
  },
  {
    id: 'esc-seed-2',
    orderId: 'ORD-8912',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'accessories',
    paymentMethod: 'MOMO',
    grossAmount: 850000,
    commissionRate: 4.0,
    commissionFee: 34000,
    paymentFeeRate: 1.8,
    paymentFee: 15300,
    promoServiceFee: 12750,
    shippingDiffFee: 19650,
    penaltyFee: 0,
    totalFees: 81700,
    netPayout: 768300,
    status: 'HOLDING',
    deliveredAt: offsetIso(-2), // Delivered 2 days ago -> 5 days remaining in 7-day hold
    releaseAt: offsetIso(5),
    releasedAt: null,
    createdAt: '13/12/2026 16:05',
  },
  {
    id: 'esc-seed-3',
    orderId: 'ORD-8620',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'food',
    paymentMethod: 'VNPAY',
    grossAmount: 2400000,
    commissionRate: 4.0,
    commissionFee: 96000,
    paymentFeeRate: 1.8,
    paymentFee: 43200,
    promoServiceFee: 36000,
    shippingDiffFee: 0,
    penaltyFee: 20000,
    totalFees: 195200,
    netPayout: 2204800,
    status: 'RELEASED',
    deliveredAt: offsetIso(-14),
    releaseAt: offsetIso(-7),
    releasedAt: '08/12/2026 09:00',
    createdAt: '01/12/2026 11:30',
  },
  {
    id: 'esc-seed-4',
    orderId: 'ORD-8890',
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    category: 'hygiene',
    paymentMethod: 'COD',
    grossAmount: 650000,
    commissionRate: 6.0,
    commissionFee: 39000,
    paymentFeeRate: 1.0,
    paymentFee: 6500,
    promoServiceFee: 10500,
    shippingDiffFee: 0,
    penaltyFee: 0,
    totalFees: 56000,
    netPayout: 594000,
    status: 'HOLDING',
    deliveredAt: offsetIso(-3),
    releaseAt: offsetIso(4),
    releasedAt: null,
    createdAt: '12/12/2026 10:15',
  },
];

export const SEED_WALLET_LEDGER = [
  {
    id: 'led-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    orderId: 'ORD-8912',
    entryType: 'ESCROW_CREDIT',
    bucket: 'PENDING',
    amount: 768300,
    balanceAfter: 2158800,
    description: 'Ghi có tạm giữ Escrow đơn #ORD-8912 (giữ 7 ngày bảo vệ đổi/trả, đã trừ phí sàn 81.700₫)',
    actor: 'Hệ thống Escrow',
    createdAt: '13/12/2026 16:05',
  },
  {
    id: 'led-seed-2',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    orderId: 'ORD-8620',
    entryType: 'ESCROW_RELEASE',
    bucket: 'AVAILABLE',
    amount: 2204800,
    balanceAfter: 8450000,
    description: 'Giải ngân Escrow đơn #ORD-8620 sang Số dư khả dụng (hết hạn khiếu nại 7 ngày)',
    actor: 'Hệ thống Giải ngân Tự động',
    createdAt: '08/12/2026 09:00',
  },
  {
    id: 'led-seed-3',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    orderId: null,
    entryType: 'WITHDRAWAL_DEBIT',
    bucket: 'AVAILABLE',
    amount: -3500000,
    balanceAfter: 6245200,
    description: 'Rút tiền tự động về MB Bank ••••5646 (Mã GD: FT-AUTO-261205)',
    actor: 'Chủ Shop (Tự động duyệt ≤ 5tr)',
    createdAt: '05/12/2026 15:40',
  },
];

export const SEED_WITHDRAWALS = [
  {
    id: 'wdl-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    amount: 3500000,
    bankName: 'MB Bank (Quân Đội)',
    accountNumber: '0357355646',
    accountHolder: 'CONG TY TNHH PETOSORY VN',
    status: 'AUTO_APPROVED',
    requiresAdminApproval: false,
    bankRefCode: 'FT-AUTO-261205',
    adminNote: 'Duyệt chi tự động (trong hạn mức ≤ 5.000.000₫)',
    failureReason: null,
    processedBy: 'Hệ thống Giải ngân Tự động',
    processedAt: '05/12/2026 15:40',
    createdAt: '05/12/2026 15:40',
  },
  {
    id: 'wdl-seed-2',
    shopId: 'shop-meow-house',
    shopName: 'Meow House Tây Hồ',
    amount: 6200000,
    bankName: 'Vietcombank',
    accountNumber: '1029384756',
    accountHolder: 'NGUYEN THANH MAI',
    status: 'TRANSFER_FAILED',
    requiresAdminApproval: true,
    bankRefCode: 'FT-ERR-261213',
    adminNote: 'Ngân hàng báo lỗi bảo trì cổng NAPAS 24/7 — cần Kế toán chuyển lại hoặc hoàn ví',
    failureReason: 'NAPAS_BANK_MAINTENANCE',
    processedBy: 'Kế toán Admin',
    processedAt: '13/12/2026 17:10',
    createdAt: '13/12/2026 16:30',
  },
];

export const SEED_VAT_INVOICES = [
  {
    id: 'vat-seed-202611',
    invoiceNumber: 'VAT-PS-202611-0001',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    legalEntityName: 'Công ty TNHH Chăm Sóc Thú Cưng Petosory Việt Nam',
    taxCode: '0109876543-001',
    billingPeriod: '2026-11',
    orderCount: 42,
    totalCommissionFee: 1120000,
    totalPaymentFee: 410000,
    totalPromoFee: 270000,
    totalOtherFee: 50000,
    subtotalFee: 1850000,
    vatRate: 10,
    vatAmount: 185000,
    totalInvoiceAmount: 2035000,
    status: 'ISSUED',
    issuedBy: 'Kế toán Sàn Petosory',
    issuedAt: '01/12/2026 10:00',
  },
];

export const SEED_SHIPPING_CLAIMS = [
  {
    id: 'sclaim-seed-1',
    orderId: 'ORD-8744',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    carrierName: 'Giao Hàng Nhanh (GHN)',
    trackingCode: 'GHN-8744-HN',
    claimType: 'DAMAGED_IN_TRANSIT',
    claimedAmount: 420000,
    approvedAmount: 0,
    description:
      'Thùng 12 lon pate bị đè móp vỡ 6 lon trong quá trình trung chuyển kho Bắc Từ Liêm, có biên bản đồng kiểm với bưu tá.',
    evidenceFile: 'bien_ban_dong_kiem_ghn_8744.jpg',
    status: 'OPEN',
    adminNote: null,
    resolvedBy: null,
    resolvedAt: null,
    createdAt: '14/12/2026 15:20',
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

const notifyFinanceUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:finance-updated'));
  }
};

const getDefaultFinanceState = () => ({
  config: structuredClone(DEFAULT_FINANCE_CONFIG),
  wallets: structuredClone(SEED_SELLER_WALLETS),
  escrowEntries: structuredClone(SEED_ESCROW_ENTRIES),
  ledger: structuredClone(SEED_WALLET_LEDGER),
  withdrawals: structuredClone(SEED_WITHDRAWALS),
  vatInvoices: structuredClone(SEED_VAT_INVOICES),
  shippingClaims: structuredClone(SEED_SHIPPING_CLAIMS),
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

export const financeService = {
  getStateSync() {
    const cached = storage.get(FINANCE_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultFinanceState();
  },

  async getState() {
    const data = await apiCall('/api/finance/state', { method: 'GET' });
    if (data?.config) {
      storage.set(FINANCE_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(FINANCE_CACHE_KEY, local);
    return local;
  },

  // Shop Owner: request withdrawal to KYC bank account
  async createWithdrawal(payload) {
    const data = await apiCall('/api/finance/withdrawals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.withdrawal) {
      await this.getState();
      notifyFinanceUpdated();
      return data;
    }
    throw new Error('Không thể tạo lệnh rút tiền.');
  },

  // Shop Owner: submit shipping loss/damage compensation claim
  async createShippingClaim(payload) {
    const data = await apiCall('/api/finance/shipping-claims', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.claim) {
      await this.getState();
      notifyFinanceUpdated();
      return data.claim;
    }
    throw new Error('Không thể gửi hồ sơ khiếu nại đền bù vận chuyển.');
  },

  // Admin: update platform fee schedule, escrow hold days, auto-payout limit, strategic shop overrides
  async updateFeeConfig(payload) {
    const data = await apiCall('/api/admin/finance/fee-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyFinanceUpdated();
      return data.config;
    }
    throw new Error('Không thể cập nhật biểu phí sàn & cấu hình Escrow.');
  },

  // Admin: freeze or unfreeze a seller wallet
  async toggleWalletFreeze(shopId, { freeze, reason = '' }) {
    const data = await apiCall(`/api/admin/finance/wallets/${encodeURIComponent(shopId)}/freeze`, {
      method: 'POST',
      body: JSON.stringify({ freeze, reason }),
    });
    if (data?.wallet) {
      await this.getState();
      notifyFinanceUpdated();
      return data.wallet;
    }
    throw new Error('Không thể cập nhật trạng thái đóng băng ví Shop.');
  },

  // Admin: release matured escrow entries (all due or single entryId)
  async releaseDueEscrow(entryId = null) {
    const data = await apiCall('/api/admin/finance/escrow/release-due', {
      method: 'POST',
      body: JSON.stringify(entryId ? { entryId } : {}),
    });
    if (data) {
      await this.getState();
      notifyFinanceUpdated();
      return data;
    }
    throw new Error('Không thể chạy lệnh giải ngân Escrow.');
  },

  // Admin accountant: review withdrawal (APPROVE | REJECT | MARK_FAILED | RETRY_TRANSFER | REFUND_FAILED)
  async reviewWithdrawal(withdrawalId, { action, bankRefCode = '', adminNote = '' }) {
    const data = await apiCall(
      `/api/admin/finance/withdrawals/${encodeURIComponent(withdrawalId)}/review`,
      {
        method: 'POST',
        body: JSON.stringify({ action, bankRefCode, adminNote }),
      }
    );
    if (data?.withdrawal) {
      await this.getState();
      notifyFinanceUpdated();
      return data;
    }
    throw new Error('Không thể xử lý lệnh rút tiền.');
  },

  // Admin: issue monthly VAT invoice for platform service fees
  async issueVatInvoice({ shopId, billingPeriod }) {
    const data = await apiCall('/api/admin/finance/vat-invoices/issue', {
      method: 'POST',
      body: JSON.stringify({ shopId, billingPeriod }),
    });
    if (data?.invoice) {
      await this.getState();
      notifyFinanceUpdated();
      return data.invoice;
    }
    throw new Error('Không thể phát hành Hóa đơn GTGT (VAT).');
  },

  // Admin: resolve shipping loss/damage claim (APPROVE credits shop Available balance!)
  async resolveShippingClaim(claimId, { decision, approvedAmount = 0, adminNote = '' }) {
    const data = await apiCall(
      `/api/admin/finance/shipping-claims/${encodeURIComponent(claimId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, approvedAmount, adminNote }),
      }
    );
    if (data?.claim) {
      await this.getState();
      notifyFinanceUpdated();
      return data;
    }
    throw new Error('Không thể xử lý hồ sơ đền bù vận chuyển.');
  },
};

export default financeService;
