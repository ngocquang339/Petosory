// Self-contained Service & Engines for Admin Module 6:
// Anti-Fraud Detection, Legal Versioning & Re-Consent Log, and Platform Customer Helpdesk.
// NOTE: Keep zero Vite-only imports so both Node ESM (server/checkoutServer.mjs) and Vite import cleanly.

const API_BASE = '/api';

export const FRAUD_SIGNAL_META = {
  MULTI_ACCOUNT_PROMO: {
    id: 'MULTI_ACCOUNT_PROMO',
    label: 'Đa tài khoản cùng IP/Thiết bị săn mã mới',
    tone: 'rose',
  },
  CARD_TESTING_PAYMENT: {
    id: 'CARD_TESTING_PAYMENT',
    label: 'Thanh toán lỗi liên tiếp (Nghi thử thẻ đánh cắp)',
    tone: 'purple',
  },
  ABNORMAL_CANCEL_REFUND: {
    id: 'ABNORMAL_CANCEL_REFUND',
    label: 'Tỷ lệ hủy / hoàn đơn bất thường',
    tone: 'amber',
  },
  BOT_DDOS_TRAFFIC: {
    id: 'BOT_DDOS_TRAFFIC',
    label: 'Lưu lượng ảo / Bot / Nghi DDoS',
    tone: 'orange',
  },
};

export const DEFAULT_FRAUD_RULES = {
  maxAccountsPerDeviceIp: 3,
  maxFailedPaymentsIn15m: 5,
  maxCancelRefundRatePct: 40,
  minOrdersForCancelAlert: 3,
  maxRequestsPerMinutePerIp: 180,
};

export const SEED_FRAUD_ALERTS = [
  {
    id: 'frd-001',
    signalType: 'MULTI_ACCOUNT_PROMO',
    severity: 'CRITICAL',
    riskScore: 94,
    subjectKey: 'IP 113.190.42.18 • DEV-FP-88A1C',
    affectedAccounts: ['sanma01@tempmail.vn', 'sanma02@tempmail.vn', 'sanma03@tempmail.vn', 'sanma04@tempmail.vn'],
    evidenceSummary:
      'Phát hiện 4 tài khoản mới đăng ký trong 25 phút từ cùng thiết bị DEV-FP-88A1C và IP 113.190.42.18, cùng nhập mã PETOSORY20 & SPABOOK15K.',
    metrics: { accountsCount: 4, voucherClaims: 7, windowMinutes: 25, ip: '113.190.42.18', deviceId: 'DEV-FP-88A1C' },
    status: 'OPEN',
    actionTaken: '',
    resolvedBy: '',
    resolvedAt: null,
    createdAt: '2026-12-21T09:10:00.000Z',
  },
  {
    id: 'frd-002',
    signalType: 'CARD_TESTING_PAYMENT',
    severity: 'CRITICAL',
    riskScore: 91,
    subjectKey: 'IP 45.119.83.204 • usr-suspect-card',
    affectedAccounts: ['anon.checkout88@mail.com'],
    evidenceSummary:
      '9 lần thanh toán VNPay/Thẻ quốc tế thất bại liên tiếp trong 6 phút với 6 đầu BIN thẻ khác nhau (dấu hiệu card-testing đánh cắp thẻ).',
    metrics: { failedAttempts: 9, distinctBins: 6, windowMinutes: 6, ip: '45.119.83.204' },
    status: 'OPEN',
    actionTaken: '',
    resolvedBy: '',
    resolvedAt: null,
    createdAt: '2026-12-21T10:25:00.000Z',
  },
  {
    id: 'frd-003',
    signalType: 'BOT_DDOS_TRAFFIC',
    severity: 'HIGH',
    riskScore: 84,
    subjectKey: 'IP 103.82.144.91 • HeadlessBot/2.1',
    affectedAccounts: [],
    evidenceSummary:
      'Ghi nhận 412 request/phút vào /api/products và /api/vouchers/validate từ cùng địa chỉ IP 103.82.144.91 (vượt ngưỡng 180 req/phút).',
    metrics: { requestsPerMinute: 412, threshold: 180, ip: '103.82.144.91', deviceId: 'HeadlessBot/2.1' },
    status: 'OPEN',
    actionTaken: '',
    resolvedBy: '',
    resolvedAt: null,
    createdAt: '2026-12-21T11:05:00.000Z',
  },
];

export const LEGAL_POLICY_TYPES = {
  TERMS_OF_USE: { id: 'TERMS_OF_USE', label: 'Điều khoản Sử dụng Sàn Petosory' },
  PRIVACY_POLICY: { id: 'PRIVACY_POLICY', label: 'Chính sách Bảo mật Thông tin' },
  DATA_PROTECTION: { id: 'DATA_PROTECTION', label: 'Chính sách Bảo vệ Dữ liệu Cá nhân (NĐ 13/2023)' },
};

export const SEED_LEGAL_POLICIES = [
  {
    id: 'pol-tos-v1-0',
    policyType: 'TERMS_OF_USE',
    title: 'Điều khoản Sử dụng Sàn TMĐT & Đặt lịch Petosory',
    version: '1.0',
    changeSummary: 'Phiên bản khởi tạo quy chế sử dụng nền tảng Petosory.',
    content:
      '1. Người dùng cam kết cung cấp thông tin chính xác khi mua sắm và đặt lịch chăm sóc thú cưng.\n2. Mọi giao dịch qua sàn được bảo vệ bởi cơ chế ký quỹ Escrow và chính sách hoàn trả minh bạch.\n3. Nghiêm cấm tạo nhiều tài khoản ảo trục lợi mã khuyến mãi hoặc giao dịch ngoài sàn nhằm né tránh cơ chế bảo vệ.',
    requireReconsent: false,
    isActive: true,
    publishedBy: 'Ban Pháp chế Petosory',
    publishedAt: '2026-06-01T08:00:00.000Z',
  },
  {
    id: 'pol-priv-v1-0',
    policyType: 'PRIVACY_POLICY',
    title: 'Chính sách Bảo mật Thông tin Khách hàng',
    version: '1.0',
    changeSummary: 'Quy định thu thập, lưu trữ và ẩn danh hóa số điện thoại sau khi hoàn tất dịch vụ.',
    content:
      '1. Petosory chỉ thu thập thông tin cần thiết để giao nhận hàng hóa và thực hiện lịch hẹn Spa/Thú y.\n2. Số điện thoại thật của khách hàng được ẩn tự động với đối tác sau khi đơn hàng/ca khám hoàn tất.\n3. Khách hàng có quyền xuất dữ liệu cá nhân hoặc yêu cầu xóa/ẩn danh hóa tài khoản bất cứ lúc nào.',
    requireReconsent: false,
    isActive: true,
    publishedBy: 'Ban Pháp chế Petosory',
    publishedAt: '2026-06-01T08:00:00.000Z',
  },
  {
    id: 'pol-dp-v1-0',
    policyType: 'DATA_PROTECTION',
    title: 'Chính sách Bảo vệ Dữ liệu Cá nhân (Tuân thủ NĐ 13/2023/NĐ-CP)',
    version: '1.0',
    changeSummary: 'Ban hành tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân & Hộ chiếu thú cưng.',
    content:
      '1. Dữ liệu cá nhân và hồ sơ sức khỏe thú cưng được xử lý trên nguyên tắc minh bạch, đúng mục đích.\n2. Khách hàng có quyền rút lại sự đồng ý nhận tin tiếp thị và yêu cầu cung cấp bản sao dữ liệu cá nhân trong 72 giờ.\n3. Chứng từ kế toán giao dịch vẫn được lưu giữ theo quy định của Luật Kế toán Việt Nam.',
    requireReconsent: false,
    isActive: true,
    publishedBy: 'Ban Pháp chế Petosory',
    publishedAt: '2026-06-01T08:00:00.000Z',
  },
];

export const SEED_LEGAL_CONSENT_LOGS = [
  {
    id: 'cns-seed-001',
    userId: 'usr-101',
    userEmail: 'customer@petosory.vn',
    userName: 'Nguyễn Thị Hương',
    userRole: 'customer',
    policyId: 'pol-tos-v1-0',
    policyType: 'TERMS_OF_USE',
    policyVersion: '1.0',
    ipAddress: '118.70.128.45',
    userAgent: 'Chrome/132 Windows',
    consentedAt: '2026-06-02T09:15:00.000Z',
  },
  {
    id: 'cns-seed-002',
    userId: 'usr-102',
    userEmail: 'minh.tran@gmail.com',
    userName: 'Trần Quang Minh',
    userRole: 'customer',
    policyId: 'pol-tos-v1-0',
    policyType: 'TERMS_OF_USE',
    policyVersion: '1.0',
    ipAddress: '14.232.190.12',
    userAgent: 'Safari/18 iOS',
    consentedAt: '2026-06-04T14:22:00.000Z',
  },
];

export const HELPDESK_CATEGORIES = [
  { id: 'PAYMENT_ISSUE', label: 'Thanh toán / VietQR lỗi', defaultPriority: 'URGENT' },
  { id: 'OTP_LOGIN', label: 'Không nhận được OTP / Đăng nhập', defaultPriority: 'HIGH' },
  { id: 'VOUCHER_ERROR', label: 'Lỗi áp mã giảm giá / Pet Xu', defaultPriority: 'HIGH' },
  { id: 'UI_BUG', label: 'Lỗi giao diện / Ứng dụng', defaultPriority: 'MEDIUM' },
  { id: 'FEATURE_REQUEST', label: 'Góp ý tính năng mới', defaultPriority: 'LOW' },
  { id: 'OTHER', label: 'Hỗ trợ tài khoản khác', defaultPriority: 'MEDIUM' },
];

export const HELPDESK_CATEGORY_MAP = Object.fromEntries(HELPDESK_CATEGORIES.map((c) => [c.id, c]));

export const SEED_HELPDESK_TICKETS = [
  {
    id: 'hd-001',
    ticketCode: 'HD-2612-001',
    userId: 'usr-102',
    userEmail: 'minh.tran@gmail.com',
    userName: 'Trần Quang Minh',
    category: 'VOUCHER_ERROR',
    priority: 'HIGH',
    subject: 'Áp mã SPABOOK15K cho lịch tắm bé Corgi bị báo không đủ điều kiện',
    description: 'Đơn đặt lịch 250.000đ nhưng khi chọn voucher đặt lịch SPABOOK15K hệ thống không áp giảm.',
    status: 'RESOLVED',
    adminReply: 'Đã kiểm tra và gỡ giới hạn khung giờ cho mã SPABOOK15K. Bạn có thể áp mã bình thường ở bước xác nhận lịch nhé!',
    assignedTo: 'CSKH Linh Nhi',
    firstResponseAt: '2026-12-20T09:18:00.000Z',
    firstResponseMinutes: 14,
    resolvedAt: '2026-12-20T09:35:00.000Z',
    csatScore: 5,
    csatComment: 'Hỗ trợ cực kỳ nhanh và dễ hiểu!',
    csatRatedAt: '2026-12-20T10:02:00.000Z',
    createdAt: '2026-12-20T09:04:00.000Z',
    updatedAt: '2026-12-20T10:02:00.000Z',
  },
  {
    id: 'hd-002',
    ticketCode: 'HD-2612-002',
    userId: 'usr-101',
    userEmail: 'customer@petosory.vn',
    userName: 'Nguyễn Thị Hương',
    category: 'OTP_LOGIN',
    priority: 'HIGH',
    subject: 'Chờ 2 phút vẫn chưa nhận được mã OTP đổi mật khẩu qua SMS',
    description: 'Mình bấm gửi lại mã OTP trên số 0912345678 nhưng hộp tin nhắn chưa thấy.',
    status: 'OPEN',
    adminReply: '',
    assignedTo: '',
    firstResponseAt: null,
    firstResponseMinutes: null,
    resolvedAt: null,
    csatScore: null,
    csatComment: '',
    csatRatedAt: null,
    createdAt: '2026-12-21T08:15:00.000Z',
    updatedAt: '2026-12-21T08:15:00.000Z',
  },
];

/**
 * Pure Anti-Fraud Scan Engine — inspects live orders for abnormal cancel/refund spikes
 * and aggregates platform-wide risk alerts + blocklist metrics.
 */
export function runFraudDetectionScan({
  existingAlerts = [],
  orders = [],
  rules = DEFAULT_FRAUD_RULES,
  blockedIps = [],
  blockedDevices = [],
}) {
  const cfg = { ...DEFAULT_FRAUD_RULES, ...(rules || {}) };
  const alerts = [...(existingAlerts || [])];
  const existingKeys = new Set(
    alerts.map((a) => `${a.signalType}::${String(a.subjectKey || '').toLowerCase()}`)
  );

  // Live scan: detect customers with abnormal cancel/refund rate from live orders
  const byUser = new Map();
  for (const o of orders || []) {
    const uid = String(o.userId || o.receiver?.phone || '').trim();
    if (!uid) continue;
    const entry = byUser.get(uid) || { total: 0, bad: 0, totalVnd: 0 };
    entry.total += 1;
    entry.totalVnd += Number(o.totalAmount) || 0;
    const st = String(o.status || '').toUpperCase();
    if (st === 'CANCELLED' || st === 'REFUNDED' || st === 'RETURNED') {
      entry.bad += 1;
    }
    byUser.set(uid, entry);
  }

  const newlyDetected = [];
  for (const [uid, stat] of byUser.entries()) {
    if (stat.total < (Number(cfg.minOrdersForCancelAlert) || 3)) continue;
    const badRatePct = Math.round((stat.bad / stat.total) * 100);
    if (badRatePct < (Number(cfg.maxCancelRefundRatePct) || 40)) continue;
    const dedupKey = `ABNORMAL_CANCEL_REFUND::${uid.toLowerCase()}`;
    if (existingKeys.has(dedupKey)) continue;
    existingKeys.add(dedupKey);
    const alert = {
      id: `frd-live-${uid.replace(/[^a-z0-9]/gi, '').slice(0, 16)}-${Date.now().toString(36)}`,
      signalType: 'ABNORMAL_CANCEL_REFUND',
      severity: badRatePct >= 75 ? 'CRITICAL' : 'HIGH',
      riskScore: Math.min(99, 55 + Math.round(badRatePct * 0.45)),
      subjectKey: uid,
      affectedAccounts: [uid],
      evidenceSummary: `Tài khoản ${uid} có tỷ lệ hủy/hoàn đơn ${badRatePct}% (${stat.bad}/${stat.total} đơn, tổng giá trị ${stat.totalVnd.toLocaleString('vi-VN')}đ) vượt ngưỡng ${cfg.maxCancelRefundRatePct}%.`,
      metrics: { totalOrders: stat.total, cancelRefundOrders: stat.bad, cancelRefundRatePct: badRatePct },
      status: 'OPEN',
      actionTaken: '',
      resolvedBy: '',
      resolvedAt: null,
      createdAt: new Date().toISOString(),
      isLiveDetected: true,
    };
    newlyDetected.push(alert);
    alerts.unshift(alert);
  }

  const openAlerts = alerts.filter((a) => a.status === 'OPEN' || a.status === 'INVESTIGATING');
  const criticalOpenCount = openAlerts.filter((a) => a.severity === 'CRITICAL').length;

  return {
    alerts,
    newlyDetected,
    rules: cfg,
    blockedIps,
    blockedDevices,
    summary: {
      totalAlerts: alerts.length,
      openAlertsCount: openAlerts.length,
      criticalOpenCount,
      blockedCount: alerts.filter((a) => a.status === 'BLOCKED').length,
      blockedIpsCount: (blockedIps || []).length,
      blockedDevicesCount: (blockedDevices || []).length,
    },
  };
}

/**
 * Compute pending required legal policies that an authenticated user has NOT yet consented to.
 */
export function getPendingConsentsForUser({ userId, userRole, policies = [], consentLogs = [] }) {
  if (!userId || userRole === 'admin') return [];
  const activeRequired = (policies || []).filter((p) => p.isActive !== false && Boolean(p.requireReconsent));
  return activeRequired.filter((pol) => {
    const hasConsented = (consentLogs || []).some(
      (log) =>
        String(log.userId) === String(userId) &&
        log.policyType === pol.policyType &&
        String(log.policyVersion) === String(pol.version)
    );
    return !hasConsented;
  });
}

/**
 * Compute Platform Helpdesk SLA & CSAT metrics.
 */
export function computeHelpdeskMetrics(tickets = [], slaTargetMinutes = 30) {
  const list = tickets || [];
  const openCount = list.filter((t) => t.status === 'OPEN').length;
  const inProgressCount = list.filter((t) => t.status === 'IN_PROGRESS').length;
  const resolvedCount = list.filter((t) => t.status === 'RESOLVED' || t.status === 'CLOSED').length;

  const responded = list.filter((t) => Number.isFinite(Number(t.firstResponseMinutes)));
  const avgResponseMinutes =
    responded.length > 0
      ? Number(
          (responded.reduce((s, t) => s + Number(t.firstResponseMinutes), 0) / responded.length).toFixed(1)
        )
      : 0;
  const slaOnTimePct =
    responded.length > 0
      ? Math.round(
          (responded.filter((t) => Number(t.firstResponseMinutes) <= slaTargetMinutes).length /
            responded.length) *
            100
        )
      : 100;

  const rated = list.filter((t) => Number(t.csatScore) >= 1 && Number(t.csatScore) <= 5);
  const avgCsatScore =
    rated.length > 0
      ? Number((rated.reduce((s, t) => s + Number(t.csatScore), 0) / rated.length).toFixed(2))
      : 0;
  const csatSatisfiedPct =
    rated.length > 0
      ? Math.round((rated.filter((t) => Number(t.csatScore) >= 4).length / rated.length) * 100)
      : 0;

  const byCategory = HELPDESK_CATEGORIES.map((c) => ({
    ...c,
    count: list.filter((t) => t.category === c.id).length,
  }));

  return {
    totalTickets: list.length,
    openCount,
    inProgressCount,
    resolvedCount,
    avgResponseMinutes,
    slaTargetMinutes,
    slaOnTimePct,
    ratedCount: rated.length,
    avgCsatScore,
    csatSatisfiedPct,
    byCategory,
  };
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

export const trustLegalHelpdeskService = {
  // Admin Anti-Fraud
  getFraudOverview: () => apiReq('/admin/trust-safety/fraud/overview'),
  runFraudScan: () => apiReq('/admin/trust-safety/fraud/scan', { method: 'POST', body: JSON.stringify({}) }),
  actOnFraudAlert: (id, payload) =>
    apiReq(`/admin/trust-safety/fraud/alerts/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveFraudRules: (payload) =>
    apiReq('/admin/trust-safety/fraud/rules', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Admin & User Legal / Consent
  getLegalOverview: () => apiReq('/admin/trust-safety/legal/overview'),
  publishLegalPolicy: (payload) =>
    apiReq('/admin/trust-safety/legal/policies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPendingConsents: () => apiReq('/legal/pending-consents'),
  submitConsents: (policyIds) =>
    apiReq('/legal/consent', {
      method: 'POST',
      body: JSON.stringify({ policyIds }),
    }),

  // Customer & Admin Platform Helpdesk
  getMyHelpdeskTickets: () => apiReq('/helpdesk/my-tickets'),
  createHelpdeskTicket: (payload) =>
    apiReq('/helpdesk/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  rateHelpdeskTicket: (id, payload) =>
    apiReq(`/helpdesk/tickets/${encodeURIComponent(id)}/csat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getAdminHelpdeskOverview: () => apiReq('/admin/trust-safety/helpdesk/overview'),
  respondHelpdeskTicket: (id, payload) =>
    apiReq(`/admin/trust-safety/helpdesk/tickets/${encodeURIComponent(id)}/respond`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
