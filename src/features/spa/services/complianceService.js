import { storage } from '@/shared/utils/storage.js';

const COMPLIANCE_CACHE_KEY = 'petosory_analytics_compliance_v1';

export const DEFAULT_COMPLIANCE_CONFIG = {
  maxLateShipmentRate: 5.0,
  maxShopCancelRate: 3.0,
  maxReturnRefundRate: 4.0,
  minChatResponseRate: 85.0,
  tierThresholds: {
    tier1: 3,  // Nhắc nhở
    tier2: 6,  // Giảm hiển thị tìm kiếm
    tier3: 9,  // Cấm tham gia khuyến mãi
    tier4: 12, // Khóa đăng sản phẩm mới
    tier5: 15, // Đóng vĩnh viễn gian hàng
  },
  ticketSlaHours: {
    URGENT: 2,
    HIGH: 4,
    MEDIUM: 12,
    LOW: 24,
  },
  proTrendsMonthlyFee: 499000,
};

export const PENALTY_TIERS_META = [
  {
    tier: 0,
    key: 'GOOD',
    label: 'Bậc 0 — Gian hàng Tốt',
    shortLabel: 'Hoạt động tốt',
    restriction: 'Không có chế tài • Đủ điều kiện ưu tiên Pet Mall & Chiến dịch Sàn.',
    badgeCls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  {
    tier: 1,
    key: 'WARNING',
    label: 'Bậc 1 — Nhắc nhở vận hành',
    shortLabel: 'Nhắc nhở',
    restriction: 'Gửi cảnh báo nhắc nhở tự động. Cần cải thiện tỷ lệ vận hành trong 7 ngày.',
    badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
  },
  {
    tier: 2,
    key: 'SEARCH_DEMOTED',
    label: 'Bậc 2 — Giảm hiển thị tìm kiếm',
    shortLabel: 'Giảm hiển thị',
    restriction: 'Giảm trọng số xếp hạng tìm kiếm & sản phẩm gợi ý trên sàn trong 14 ngày.',
    badgeCls: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-300 border-orange-200 dark:border-orange-800',
  },
  {
    tier: 3,
    key: 'PROMO_BANNED',
    label: 'Bậc 3 — Cấm tham gia khuyến mãi',
    shortLabel: 'Cấm khuyến mãi',
    restriction: 'Tạm khóa tạo Voucher Shop & đăng ký Chiến dịch Mega Sale / Flash Sale toàn sàn.',
    badgeCls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  {
    tier: 4,
    key: 'PRODUCT_CREATE_BLOCKED',
    label: 'Bậc 4 — Khóa đăng sản phẩm mới',
    shortLabel: 'Khóa đăng SP mới',
    restriction: 'Chặn đăng sản phẩm mới lên sàn cho tới khi điểm phạt giảm xuống dưới ngưỡng.',
    badgeCls: 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border-red-300 dark:border-red-800',
  },
  {
    tier: 5,
    key: 'PERMANENT_CLOSURE',
    label: 'Bậc 5 — Đóng vĩnh viễn gian hàng',
    shortLabel: 'Đóng vĩnh viễn',
    restriction: 'Đình chỉ vĩnh viễn quyền bán hàng trên Petosory & giữ Escrow chờ đối soát.',
    badgeCls: 'bg-slate-900 text-white dark:bg-rose-700 border-slate-900 dark:border-rose-600',
  },
];

export const PENALTY_CATEGORIES = [
  { id: 'LATE_SHIPMENT', label: 'Giao hàng trễ SLA' },
  { id: 'SHOP_CANCELLATION', label: 'Hủy đơn do lỗi Shop / hết hàng ảo' },
  { id: 'HIGH_RETURN', label: 'Tỷ lệ hoàn trả hàng vượt chuẩn' },
  { id: 'POLICY_VIOLATION', label: 'Vi phạm chính sách niêm yết / nội dung' },
  { id: 'COUNTERFEIT', label: 'Nghi vấn hàng giả / không rõ xuất xứ' },
];

export const TICKET_CATEGORIES = [
  { id: 'TECHNICAL', label: 'Hỗ trợ kỹ thuật hệ thống' },
  { id: 'ORDER_FULFILLMENT', label: 'Sự cố đơn hàng / vận chuyển' },
  { id: 'FINANCE', label: 'Đối soát ví / rút tiền / hóa đơn VAT' },
  { id: 'POLICY', label: 'Tư vấn chính sách & kiểm duyệt sản phẩm' },
];

export const TICKET_PRIORITIES = [
  { id: 'URGENT', label: 'Khẩn cấp (SLA 2 giờ)', rank: 0, badgeCls: 'bg-rose-600 text-white' },
  { id: 'HIGH', label: 'Cao (SLA 4 giờ)', rank: 1, badgeCls: 'bg-orange-500 text-white' },
  { id: 'MEDIUM', label: 'Trung bình (SLA 12 giờ)', rank: 2, badgeCls: 'bg-sky-600 text-white' },
  { id: 'LOW', label: 'Thấp (SLA 24 giờ)', rank: 3, badgeCls: 'bg-slate-500 text-white' },
];

/**
 * Resolve escalating penalty tier (0..5) from active penalty points & Admin config.
 */
export const resolvePenaltyTier = (activePoints = 0, config = DEFAULT_COMPLIANCE_CONFIG) => {
  const pts = Math.max(0, Number(activePoints) || 0);
  const t = config?.tierThresholds || DEFAULT_COMPLIANCE_CONFIG.tierThresholds;
  let tier = 0;
  if (pts >= (Number(t.tier5) || 15)) tier = 5;
  else if (pts >= (Number(t.tier4) || 12)) tier = 4;
  else if (pts >= (Number(t.tier3) || 9)) tier = 3;
  else if (pts >= (Number(t.tier2) || 6)) tier = 2;
  else if (pts >= (Number(t.tier1) || 3)) tier = 1;

  const meta = PENALTY_TIERS_META[tier] || PENALTY_TIERS_META[0];
  return {
    tier,
    meta,
    activePoints: pts,
    restrictions: {
      warningIssued: tier >= 1,
      demotedInSearch: tier >= 2,
      bannedFromPromotions: tier >= 3,
      blockedFromNewProducts: tier >= 4,
      permanentlyClosed: tier >= 5,
    },
  };
};

/**
 * Evaluate Shop Health metrics against Admin platform benchmarks.
 */
export const evaluateShopHealth = ({
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  orders = [],
  crmThreads = [],
  crmMessages = [],
  penalties = [],
  config = DEFAULT_COMPLIANCE_CONFIG,
}) => {
  const cfg = config || DEFAULT_COMPLIANCE_CONFIG;
  const shopOrders = orders.filter((o) => (o.shopId || 'shop-flagship') === shopId);
  const totalOrders = Math.max(shopOrders.length, 24); // realistic denominator combining baseline + live orders

  const liveLate = shopOrders.filter((o) => o.slaBreached || o.shippingInfo?.isLate).length;
  const liveShopCancels = shopOrders.filter(
    (o) => o.status === 'CANCELLED' && o.cancelledBy === 'shop_owner'
  ).length;
  const liveReturns = shopOrders.filter(
    (o) => o.status === 'RETURN_REQUESTED' || o.status === 'RETURNED' || o.returnInfo
  ).length;

  // Baseline realistic operational metrics blended with live order signals
  const lateShipmentRate = Number((((liveLate + 0.6) / totalOrders) * 100).toFixed(1));
  const shopCancellationRate = Number((((liveShopCancels + 0.3) / totalOrders) * 100).toFixed(1));
  const returnRefundRate = Number((((liveReturns + 0.5) / totalOrders) * 100).toFixed(1));

  const shopThreads = crmThreads.filter((t) => t.shopId === shopId);
  let chatResponseRate = 94.5;
  if (shopThreads.length > 0) {
    const repliedThreads = shopThreads.filter((t) =>
      crmMessages.some(
        (m) =>
          m.threadId === t.id &&
          (m.senderRole === 'SHOP_OWNER' || m.senderRole === 'AUTO_REPLY')
      )
    ).length;
    chatResponseRate = Number(
      Math.min(100, 80 + (repliedThreads / shopThreads.length) * 20).toFixed(1)
    );
  }

  const shopPenalties = penalties.filter((p) => p.shopId === shopId);
  const activePenaltyPoints = shopPenalties
    .filter((p) => p.status === 'ACTIVE' || p.status === 'APPEALED')
    .reduce((sum, p) => sum + (Number(p.points) || 0), 0);

  const tierInfo = resolvePenaltyTier(activePenaltyPoints, cfg);

  // Health score out of 100
  let healthScore = 100 - activePenaltyPoints * 4;
  if (lateShipmentRate > cfg.maxLateShipmentRate) healthScore -= 8;
  if (shopCancellationRate > cfg.maxShopCancelRate) healthScore -= 8;
  if (returnRefundRate > cfg.maxReturnRefundRate) healthScore -= 6;
  if (chatResponseRate < cfg.minChatResponseRate) healthScore -= 6;
  healthScore = Math.max(0, Math.min(100, Math.round(healthScore)));

  const benchmarks = [
    {
      key: 'lateShipmentRate',
      label: 'Tỷ lệ giao hàng trễ SLA',
      actual: lateShipmentRate,
      target: cfg.maxLateShipmentRate,
      unit: '%',
      comparator: '<=',
      passed: lateShipmentRate <= cfg.maxLateShipmentRate,
    },
    {
      key: 'shopCancellationRate',
      label: 'Tỷ lệ hủy đơn do lỗi Shop',
      actual: shopCancellationRate,
      target: cfg.maxShopCancelRate,
      unit: '%',
      comparator: '<=',
      passed: shopCancellationRate <= cfg.maxShopCancelRate,
    },
    {
      key: 'returnRefundRate',
      label: 'Tỷ lệ hoàn trả hàng',
      actual: returnRefundRate,
      target: cfg.maxReturnRefundRate,
      unit: '%',
      comparator: '<=',
      passed: returnRefundRate <= cfg.maxReturnRefundRate,
    },
    {
      key: 'chatResponseRate',
      label: 'Tỷ lệ phản hồi Chat',
      actual: chatResponseRate,
      target: cfg.minChatResponseRate,
      unit: '%',
      comparator: '>=',
      passed: chatResponseRate >= cfg.minChatResponseRate,
    },
  ];

  return {
    shopId,
    shopName,
    healthScore,
    lateShipmentRate,
    shopCancellationRate,
    returnRefundRate,
    chatResponseRate,
    activePenaltyPoints,
    tier: tierInfo.tier,
    tierMeta: tierInfo.meta,
    restrictions: tierInfo.restrictions,
    benchmarks,
    activePenaltiesCount: shopPenalties.filter((p) => p.status !== 'REMOVED_BY_APPEAL').length,
  };
};

// Realistic view/purchase funnel baselines for Business Insights
const DAY_BASELINES = [
  { label: 'T2', revenue: 3150000, orders: 7, views: 218 },
  { label: 'T3', revenue: 3820000, orders: 9, views: 254 },
  { label: 'T4', revenue: 2940000, orders: 6, views: 201 },
  { label: 'T5', revenue: 4480000, orders: 11, views: 310 },
  { label: 'T6', revenue: 5120000, orders: 12, views: 342 },
  { label: 'T7', revenue: 6890000, orders: 16, views: 438 },
  { label: 'CN', revenue: 6250000, orders: 14, views: 405 },
];

const WEEK_BASELINES = [
  { label: 'Tuần 1', revenue: 15800000, orders: 36, views: 1120 },
  { label: 'Tuần 2', revenue: 18400000, orders: 42, views: 1290 },
  { label: 'Tuần 3', revenue: 17100000, orders: 39, views: 1185 },
  { label: 'Tuần 4', revenue: 20200000, orders: 48, views: 1410 },
];

const MONTH_BASELINES = [
  { label: 'T1', revenue: 32500000, orders: 74, views: 2380 },
  { label: 'T2', revenue: 36800000, orders: 86, views: 2640 },
  { label: 'T3', revenue: 34200000, orders: 79, views: 2510 },
  { label: 'T4', revenue: 39600000, orders: 91, views: 2890 },
  { label: 'T5', revenue: 43100000, orders: 98, views: 3120 },
  { label: 'T6', revenue: 46500000, orders: 108, views: 3360 },
  { label: 'T7', revenue: 44800000, orders: 102, views: 3210 },
  { label: 'T8', revenue: 49200000, orders: 115, views: 3490 },
  { label: 'T9', revenue: 52700000, orders: 121, views: 3720 },
  { label: 'T10', revenue: 56400000, orders: 130, views: 3980 },
  { label: 'T11', revenue: 63900000, orders: 148, views: 4420 },
  { label: 'T12', revenue: 71500000, orders: 165, views: 4890 },
];

/**
 * Compute Business Insights metrics for Day / Week / Month timeframes.
 */
export const computeBusinessInsights = ({ orders = [], products = [], timeframe = 'month' }) => {
  const validOrders = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED');
  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
  const liveRevenue = deliveredOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const liveOrderCount = deliveredOrders.length;

  const base =
    timeframe === 'day'
      ? DAY_BASELINES
      : timeframe === 'week'
      ? WEEK_BASELINES
      : MONTH_BASELINES;

  const currentIdx =
    timeframe === 'month' ? new Date().getMonth() : base.length - 1;

  const series = base.map((pt, idx) => {
    const isCurrent = idx === currentIdx;
    const revenue = isCurrent ? pt.revenue + liveRevenue : pt.revenue;
    const orderCount = isCurrent ? pt.orders + liveOrderCount : pt.orders;
    const views = isCurrent ? pt.views + liveOrderCount * 14 : pt.views;
    return { ...pt, revenue, orders: orderCount, views, isCurrent };
  });

  const totalRevenue = series.reduce((s, p) => s + p.revenue, 0);
  const totalOrders = series.reduce((s, p) => s + p.orders, 0);
  const totalViews = series.reduce((s, p) => s + p.views, 0);
  const conversionRate = Number(((totalOrders / Math.max(1, totalViews)) * 100).toFixed(2));
  const aov = Math.round(totalRevenue / Math.max(1, totalOrders));

  // Repeat customer rate combining baseline + live unique customers
  const buyerCounts = new Map();
  validOrders.forEach((o) => {
    const key = String(o.customerEmail || o.receiver?.phone || '').toLowerCase();
    if (key) buyerCounts.set(key, (buyerCounts.get(key) || 0) + 1);
  });
  const liveBuyers = buyerCounts.size;
  const liveRepeats = Array.from(buyerCounts.values()).filter((c) => c >= 2).length;
  const repeatCustomerRate = Number(
    (((42 + liveRepeats) / (110 + liveBuyers)) * 100).toFixed(1)
  );

  // Product funnel: Top sellers & High-views-no-buy opportunities
  const soldByProd = new Map();
  validOrders.forEach((o) => {
    (o.items || []).forEach((it) => {
      const prev = soldByProd.get(it.id) || { qty: 0, revenue: 0 };
      prev.qty += Number(it.quantity) || 1;
      prev.revenue += (Number(it.price) || 0) * (Number(it.quantity) || 1);
      soldByProd.set(it.id, prev);
    });
  });

  const activeProducts = products.filter((p) => !p.isDeleted && !p.isHidden);
  const productFunnel = activeProducts.map((p, idx) => {
    const liveSold = soldByProd.get(p.id) || { qty: 0, revenue: 0 };
    // Deterministic realistic funnel numbers per product
    const isLowConvertCandidate = idx === 2 || idx === 4 || idx === 6;
    const baseViews = isLowConvertCandidate ? 680 + idx * 75 : 420 + idx * 55;
    const baseSoldQty = isLowConvertCandidate ? Math.max(1, 3 - (idx % 3)) : 28 - idx * 2;
    const views = baseViews + liveSold.qty * 12;
    const soldQty = Math.max(0, baseSoldQty) + liveSold.qty;
    const revenue = soldQty * (Number(p.price) || 0);
    const cr = Number(((soldQty / Math.max(1, views)) * 100).toFixed(2));
    return {
      id: p.id,
      name: p.name,
      image: p.image,
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
      views,
      soldQty,
      revenue,
      conversionRate: cr,
      optimizationTip:
        cr < 1.2
          ? 'Nhiều lượt xem nhưng tỷ lệ chốt thấp — gợi ý tạo Voucher Shop 5%, thêm ảnh thực tế hoặc gói Combo mua kèm.'
          : 'Tỷ lệ chuyển đổi tốt — nên đẩy Quảng cáo từ khóa (CPC) để tăng quy mô đơn.',
    };
  });

  const topSellingProducts = [...productFunnel]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  const highViewsLowBuyProducts = [...productFunnel]
    .filter((p) => p.views >= 450 && p.conversionRate < 1.8)
    .sort((a, b) => b.views - a.views)
    .slice(0, 4);

  return {
    timeframe,
    series,
    maxRevenue: Math.max(...series.map((s) => s.revenue), 1),
    totalRevenue,
    totalOrders,
    totalViews,
    conversionRate,
    aov,
    repeatCustomerRate,
    topSellingProducts,
    highViewsLowBuyProducts,
  };
};

// ===================== SEED DATA =====================

export const SEED_INSIGHTS_MEMBERSHIPS = [
  {
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    tier: 'FREE', // Upgradeable to 'PRO_TRENDS' by Shop or Admin
    monthlyFee: 499000,
    unlockedBy: null,
    activatedAt: null,
    expiresAt: null,
  },
];

export const SEED_HEALTH_PENALTIES = [
  {
    id: 'pen-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'LATE_SHIPMENT',
    points: 3,
    reason: 'Giao trễ quá 48h SLA trên đơn #ORD-SEED-882 (nghi vấn kẹt bưu cục khu vực Đống Đa)',
    relatedOrderId: 'ORD-SEED-882',
    relatedProductId: null,
    status: 'ACTIVE',
    issuedBy: 'Hệ thống chấm điểm tự động',
    createdAt: '14/12/2026 16:30',
  },
];

export const SEED_COMPLIANCE_APPEALS = [];

export const SEED_SUPPORT_TICKETS = [
  {
    id: 'tkt-seed-1',
    shopId: 'shop-flagship',
    shopName: 'Petosory Flagship Store',
    category: 'TECHNICAL',
    priority: 'HIGH',
    subject: 'Đồng bộ tồn kho CSV báo lỗi định dạng ngày hết hạn',
    description:
      'Khi tải lên file CSV 80 mã hạt chó mèo, cột expiry_date định dạng DD/MM/YYYY chưa tự chuyển sang YYYY-MM-DD. Nhờ đội kỹ thuật hỗ trợ kiểm tra.',
    status: 'OPEN',
    slaHours: 4,
    slaDeadlineIso: new Date(Date.now() + 3 * 3600 * 1000).toISOString(),
    replies: [
      {
        id: 'rep-seed-1',
        senderRole: 'SHOP_OWNER',
        senderName: 'Petosory Flagship Store',
        message: 'Shop đã đính kèm file mẫu vừa import lúc 14h chiều nay ạ.',
        createdAt: '15/12/2026 14:15',
      },
    ],
    createdBy: 'Nguyễn Minh Khôi (Chủ Pet Shop)',
    createdAt: '15/12/2026 14:10',
    updatedAt: '15/12/2026 14:15',
  },
];

export const SEED_MARKET_TRENDS = [
  {
    id: 'trd-1',
    keyword: 'cát đậu nành không bụi mèo',
    category: 'Vệ sinh & Chăm sóc',
    searchVolume30d: 18420,
    growthPct: 46.5,
    avgPrice: 125000,
    competitionLevel: 'MEDIUM',
    demandTag: 'Tăng mạnh mùa ẩm',
    updatedAt: '15/12/2026',
  },
  {
    id: 'trd-2',
    keyword: 'hạt grain-free mèo triệt sản',
    category: 'Thức ăn cho Mèo',
    searchVolume30d: 14950,
    growthPct: 38.2,
    avgPrice: 365000,
    competitionLevel: 'HIGH',
    demandTag: 'Nhu cầu mua lặp lại cao',
    updatedAt: '15/12/2026',
  },
  {
    id: 'trd-3',
    keyword: 'men tiêu hóa chó con nhạy cảm',
    category: 'Chăm sóc Sức khỏe',
    searchVolume30d: 9840,
    growthPct: 54.0,
    avgPrice: 185000,
    competitionLevel: 'LOW',
    demandTag: 'Ngách ít cạnh tranh — Biên lãi cao',
    updatedAt: '15/12/2026',
  },
  {
    id: 'trd-4',
    keyword: 'pate tươi cá hồi chó kén ăn',
    category: 'Thức ăn cho Chó',
    searchVolume30d: 12300,
    growthPct: 29.4,
    avgPrice: 48000,
    competitionLevel: 'MEDIUM',
    demandTag: 'Phù hợp bán Combo Deal sốc',
    updatedAt: '15/12/2026',
  },
  {
    id: 'trd-5',
    keyword: 'máy lọc nước tự động không ồn cho mèo',
    category: 'Phụ kiện Thông minh',
    searchVolume30d: 8620,
    growthPct: 62.8,
    avgPrice: 540000,
    competitionLevel: 'LOW',
    demandTag: 'Xu hướng bùng nổ Q4',
    updatedAt: '15/12/2026',
  },
];

export const SEED_REMOVED_PRODUCT_FOR_APPEAL = {
  id: 'prod-removed-1',
  name: 'Viên nhai bổ sung Omega-3 & Dầu cá hồi thuần khiết cho Chó Mèo (60 viên)',
  category: 'Chăm sóc Sức khỏe',
  categoryId: 'cat-health',
  price: 295000,
  originalPrice: 340000,
  stock: 42,
  rating: 4.9,
  reviewsCount: 18,
  sold: 64,
  shopId: 'shop-flagship',
  shopName: 'Petosory Flagship Store',
  image:
    'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=600&q=80',
  description:
    'Viên nhai dinh dưỡng bổ sung Omega-3, EPA & DHA hỗ trợ mượt lông, giảm rụng lông và tăng đề kháng cho chó mèo từ 3 tháng tuổi.',
  brand: 'NutriPet Lab',
  isHidden: true,
  moderationStatus: 'VIOLATION',
  violationReason: 'Hệ thống lọc tự động gắn cờ nhầm từ khóa thực phẩm bổ sung thú y (chưa kiểm tra giấy công bố).',
  moderatedAt: '15/12/2026 11:20',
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

const notifyComplianceUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:compliance-updated'));
  }
};

const getDefaultComplianceState = () => ({
  config: structuredClone(DEFAULT_COMPLIANCE_CONFIG),
  memberships: structuredClone(SEED_INSIGHTS_MEMBERSHIPS),
  penalties: structuredClone(SEED_HEALTH_PENALTIES),
  appeals: structuredClone(SEED_COMPLIANCE_APPEALS),
  tickets: structuredClone(SEED_SUPPORT_TICKETS),
  marketTrends: structuredClone(SEED_MARKET_TRENDS),
  shopHealthByShop: {
    'shop-flagship': evaluateShopHealth({
      shopId: 'shop-flagship',
      shopName: 'Petosory Flagship Store',
      penalties: SEED_HEALTH_PENALTIES,
      config: DEFAULT_COMPLIANCE_CONFIG,
    }),
  },
  removedProducts: [structuredClone(SEED_REMOVED_PRODUCT_FOR_APPEAL)],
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

export const complianceService = {
  getStateSync() {
    const cached = storage.get(COMPLIANCE_CACHE_KEY);
    return cached && cached.config ? cached : getDefaultComplianceState();
  },

  async getState() {
    const data = await apiCall('/api/compliance/state', { method: 'GET' });
    if (data?.config) {
      storage.set(COMPLIANCE_CACHE_KEY, data);
      return data;
    }
    const local = this.getStateSync();
    storage.set(COMPLIANCE_CACHE_KEY, local);
    return local;
  },

  // Shop upgrades to PRO_TRENDS OR Admin grants/revokes tier
  async setTrendsMembership({ shopId, tier = 'PRO_TRENDS' }) {
    const data = await apiCall('/api/compliance/membership/upgrade', {
      method: 'POST',
      body: JSON.stringify({ shopId, tier }),
    });
    if (data?.membership) {
      await this.getState();
      notifyComplianceUpdated();
      return data.membership;
    }
    throw new Error('Không thể cập nhật gói Xu hướng Thị trường.');
  },

  // Admin: update health benchmarks, 5-tier thresholds & ticket SLA
  async updateConfig(payload) {
    const data = await apiCall('/api/admin/compliance/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (data?.config) {
      await this.getState();
      notifyComplianceUpdated();
      return data.config;
    }
    throw new Error('Không thể lưu cấu hình chuẩn vận hành & khung xử phạt.');
  },

  // Admin: issue a penalty point entry to a shop (recalculates tier immediately!)
  async issuePenalty(payload) {
    const data = await apiCall('/api/admin/compliance/penalties', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.penalty) {
      await this.getState();
      notifyComplianceUpdated();
      return data;
    }
    throw new Error('Không thể ghi nhận điểm phạt gian hàng.');
  },

  // Shop: submit Appeal (PENALTY_APPEAL or PRODUCT_REMOVAL_APPEAL)
  async submitAppeal(payload) {
    const data = await apiCall('/api/compliance/appeals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.appeal) {
      await this.getState();
      notifyComplianceUpdated();
      return data.appeal;
    }
    throw new Error('Không thể gửi yêu cầu kháng nghị.');
  },

  // Admin: resolve Appeal (APPROVE auto-removes penalty OR restores removed product!)
  async resolveAppeal(appealId, { decision, adminDecisionNote = '' }) {
    const data = await apiCall(`/api/admin/compliance/appeals/${encodeURIComponent(appealId)}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ decision, adminDecisionNote }),
    });
    if (data?.appeal) {
      await this.getState();
      notifyComplianceUpdated();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:products-updated'));
      }
      return data;
    }
    throw new Error('Không thể xử lý đơn kháng nghị.');
  },

  // Shop: create Support Ticket (with SLA priority)
  async createTicket(payload) {
    const data = await apiCall('/api/compliance/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.ticket) {
      await this.getState();
      notifyComplianceUpdated();
      return data.ticket;
    }
    throw new Error('Không thể tạo Ticket hỗ trợ.');
  },

  // Shop or Admin: reply to Ticket & optionally update status (Admin)
  async replyTicket(ticketId, { message, status }) {
    const data = await apiCall(`/api/compliance/tickets/${encodeURIComponent(ticketId)}/reply`, {
      method: 'POST',
      body: JSON.stringify({ message, status }),
    });
    if (data?.ticket) {
      await this.getState();
      notifyComplianceUpdated();
      return data.ticket;
    }
    throw new Error('Không thể phản hồi Ticket hỗ trợ.');
  },

  // Admin: add hot market trend keyword
  async addMarketTrend(payload) {
    const data = await apiCall('/api/admin/compliance/market-trends', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data?.trend) {
      await this.getState();
      notifyComplianceUpdated();
      return data.trend;
    }
    throw new Error('Không thể thêm từ khóa xu hướng thị trường.');
  },
};

export default complianceService;
