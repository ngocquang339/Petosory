// Self-contained service & pure engines for Admin Module 5:
// Platform-Level Finance, Payment Gateway / Bank Reconciliation & Startup P&L / Unit Economics.
// NOTE: Keep zero Vite-only imports so both Node ESM (server/checkoutServer.mjs) and Vite can import cleanly.

const API_BASE = '/api';

export const PAYMENT_GATEWAYS = [
  { id: 'VNPAY', label: 'VNPay QR / ATM', color: 'sky' },
  { id: 'MOMO', label: 'Ví MoMo', color: 'pink' },
  { id: 'ZALOPAY', label: 'ZaloPay', color: 'indigo' },
  { id: 'BANK', label: 'Ngân hàng (MB / VCB / SePay)', color: 'emerald' },
];

export const VALID_GATEWAY_IDS = new Set(PAYMENT_GATEWAYS.map((g) => g.id));

export const RECONCILE_STATUS_META = {
  MATCHED: {
    id: 'MATCHED',
    label: 'Khớp hoàn toàn',
    tone: 'emerald',
    description: 'Số tiền & trạng thái thanh toán trùng khớp giữa sao kê cổng/ngân hàng và hệ thống.',
  },
  PAID_AT_GATEWAY_ORDER_UNPAID: {
    id: 'PAID_AT_GATEWAY_ORDER_UNPAID',
    label: 'Khách đã trừ tiền • Đơn lỗi/chưa TT',
    tone: 'rose',
    description: 'Cổng thanh toán đã thu tiền nhưng đơn trên Petosory vẫn báo chưa thanh toán hoặc bị lỗi webhook.',
  },
  REFUND_STUCK: {
    id: 'REFUND_STUCK',
    label: 'Hoàn tiền bị treo',
    tone: 'amber',
    description: 'Hệ thống đã duyệt hoàn tiền nhưng chưa có bút toán chi hoàn thành công trên sao kê cổng/ngân hàng.',
  },
  DUPLICATE_CHARGE: {
    id: 'DUPLICATE_CHARGE',
    label: 'Giao dịch trừ tiền trùng lặp',
    tone: 'purple',
    description: 'Cùng một mã đơn hàng ghi nhận từ 2 bút toán thu tiền thành công trở lên trên sao kê.',
  },
  AMOUNT_MISMATCH: {
    id: 'AMOUNT_MISMATCH',
    label: 'Lệch số tiền',
    tone: 'orange',
    description: 'Số tiền thực thu trên sao kê cổng/ngân hàng không khớp với tổng thanh toán ghi nhận trên hệ thống.',
  },
  RESOLVED: {
    id: 'RESOLVED',
    label: 'Đã đối soát & xử lý',
    tone: 'slate',
    description: 'Kế toán Admin đã xử lý lệch và lưu vết kiểm toán.',
  },
};

export const DEFAULT_PNL_CONFIG = {
  id: 'default',
  vnpayMdrPct: 1.8,
  momoMdrPct: 2.0,
  zalopayMdrPct: 1.9,
  bankMdrPct: 0.3,
  defaultShopCommissionPct: 6.5,
  defaultSpaCommissionPct: 10.0,
  freeshipSubsidyPerOrder: 22000,
  operatingFixedCost: 12000000,
  updatedBy: 'System Seed',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

export const SEED_GATEWAY_STATEMENTS = [
  {
    id: 'stmt-seed-001',
    batchCode: 'BATCH-20261220-AM',
    gateway: 'VNPAY',
    gatewayTxnId: 'VNP20261220084511',
    orderRef: 'ORD-PF-1001',
    txType: 'COLLECTION',
    statementAmount: 770000,
    gatewayFee: 13860,
    gatewayStatus: 'SUCCESS',
    txTime: '2026-12-20T08:45:11.000Z',
    reconcileStatus: 'MATCHED',
    systemAmount: 770000,
    discrepancyReason: '',
    resolutionAction: '',
    resolutionNote: '',
    resolvedBy: '',
    resolvedAt: null,
    seedExpected: { exists: true, amount: 770000, isPaid: true, isRefunded: false },
  },
  {
    id: 'stmt-seed-002',
    batchCode: 'BATCH-20261220-AM',
    gateway: 'BANK',
    gatewayTxnId: 'FT261220994128',
    orderRef: 'ORD-PF-1002',
    txType: 'COLLECTION',
    statementAmount: 540000,
    gatewayFee: 1620,
    gatewayStatus: 'SUCCESS',
    txTime: '2026-12-20T09:12:40.000Z',
    reconcileStatus: 'MATCHED',
    systemAmount: 540000,
    discrepancyReason: '',
    resolutionAction: '',
    resolutionNote: '',
    resolvedBy: '',
    resolvedAt: null,
    seedExpected: { exists: true, amount: 540000, isPaid: true, isRefunded: false },
  },
  {
    id: 'stmt-seed-003',
    batchCode: 'BATCH-20261221-AM',
    gateway: 'MOMO',
    gatewayTxnId: 'MOMO261221102201',
    orderRef: 'ORD-PF-1003',
    txType: 'COLLECTION',
    statementAmount: 625000,
    gatewayFee: 12500,
    gatewayStatus: 'SUCCESS',
    txTime: '2026-12-21T03:22:01.000Z',
    reconcileStatus: 'PAID_AT_GATEWAY_ORDER_UNPAID',
    systemAmount: 625000,
    discrepancyReason: 'Khách đã thanh toán qua Ví MoMo (625.000đ) nhưng webhook timeout khiến đơn vẫn ở trạng thái chưa thanh toán.',
    resolutionAction: '',
    resolutionNote: '',
    resolvedBy: '',
    resolvedAt: null,
    seedExpected: { exists: true, amount: 625000, isPaid: false, isRefunded: false },
  },
  {
    id: 'stmt-seed-004',
    batchCode: 'BATCH-20261221-AM',
    gateway: 'ZALOPAY',
    gatewayTxnId: 'ZLP-REF-26122101',
    orderRef: 'ORD-PF-1004',
    txType: 'REFUND',
    statementAmount: 295000,
    gatewayFee: 0,
    gatewayStatus: 'PENDING',
    txTime: '2026-12-21T04:15:00.000Z',
    reconcileStatus: 'REFUND_STUCK',
    systemAmount: 295000,
    discrepancyReason: 'Lệnh hoàn tiền ZaloPay (295.000đ) bị treo ở trạng thái PENDING quá 24h chưa trừ vào sao kê chi hoàn.',
    resolutionAction: '',
    resolutionNote: '',
    resolvedBy: '',
    resolvedAt: null,
    seedExpected: { exists: true, amount: 295000, isPaid: true, isRefunded: true },
  },
];

export const SEED_SAAS_SUBSCRIPTIONS = [
  {
    id: 'saas-sub-001',
    partnerId: 'shop-flagship',
    partnerName: 'Petosory Flagship Store',
    partnerType: 'SHOP',
    planName: 'Shop Analytics Pro + Market Trends',
    monthlyFee: 1490000,
    billingPeriod: '2026-12',
    status: 'PAID',
    paidAt: '2026-12-02T08:00:00.000Z',
    createdBy: 'Admin Kế toán',
  },
  {
    id: 'saas-sub-002',
    partnerId: 'shop-petmart',
    partnerName: 'PetMart Cầu Giấy',
    partnerType: 'SHOP',
    planName: 'Shop Growth SaaS (Auto-ship + CRM)',
    monthlyFee: 890000,
    billingPeriod: '2026-12',
    status: 'PAID',
    paidAt: '2026-12-03T10:30:00.000Z',
    createdBy: 'Admin Kế toán',
  },
  {
    id: 'saas-sub-003',
    partnerId: 'spa-pethealth-tqd',
    partnerName: 'Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu',
    partnerType: 'SPA',
    planName: 'Spa Operations Suite (Walk-in Sync + Pet Diary)',
    monthlyFee: 1200000,
    billingPeriod: '2026-12',
    status: 'PAID',
    paidAt: '2026-12-04T09:15:00.000Z',
    createdBy: 'Admin Kế toán',
  },
];

// Historical baseline orders/bookings metrics fallback ONLY when live map is empty (or combined cleanly with live records)
const isOrderPaidFlag = (order) => {
  if (!order) return false;
  const ps = String(order.paymentStatus || '').toUpperCase();
  if (ps === 'PAID' || ps.includes('ĐÃ THANH TOÁN') || ps.includes('DA THANH TOAN')) return true;
  if (ps === 'UNPAID' || ps === 'PENDING_PAYMENT' || ps.includes('CHƯA THANH TOÁN')) return false;
  return order.status === 'DELIVERED' || order.status === 'COMPLETED';
};

const isOrderRefundPending = (order) => {
  if (!order) return false;
  const st = String(order.status || '').toUpperCase();
  const rSt = String(order.refundInfo?.status || '').toUpperCase();
  if (rSt === 'COMPLETED' || rSt === 'DISBURSED' || rSt === 'RECONCILED') return false;
  return (
    st === 'REFUNDED' ||
    st === 'REFUND_PENDING' ||
    rSt === 'PENDING' ||
    rSt === 'PROCESSING' ||
    rSt === 'APPROVED'
  );
};

const isBookingPaidFlag = (booking) => {
  if (!booking) return false;
  const ps = String(booking.paymentStatus || '').toUpperCase();
  return ps === 'PAID' || ps.includes('ĐÃ THANH TOÁN') || ps === 'DEPOSIT_PAID';
};

export function normalizeGatewayId(raw) {
  const up = String(raw || '').trim().toUpperCase();
  if (up.includes('VNPAY') || up.includes('VN_PAY')) return 'VNPAY';
  if (up.includes('MOMO')) return 'MOMO';
  if (up.includes('ZALO')) return 'ZALOPAY';
  if (up.includes('BANK') || up.includes('SEPAY') || up.includes('VIETQR') || up.includes('MB') || up.includes('VCB')) {
    return 'BANK';
  }
  return VALID_GATEWAY_IDS.has(up) ? up : 'BANK';
}

/**
 * Parse CSV bank/gateway statement text.
 * Supported columns (header optional):
 * gateway,gatewayTxnId,orderRef,txType,amount,gatewayFee,gatewayStatus,txTime
 */
export function parseGatewayStatementCsv(csvText = '') {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = [];
  const errors = [];

  lines.forEach((line, idx) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (idx === 0 && /gateway/i.test(cols[0] || '') && /txn|order/i.test(cols[1] || '')) {
      return; // skip header
    }
    if (cols.length < 5) {
      errors.push(`Dòng ${idx + 1}: thiếu cột (cần tối thiểu gateway,gatewayTxnId,orderRef,txType,amount).`);
      return;
    }
    const gateway = normalizeGatewayId(cols[0]);
    const gatewayTxnId = cols[1];
    const orderRef = cols[2];
    const rawType = String(cols[3] || 'COLLECTION').toUpperCase();
    const txType = rawType === 'REFUND' ? 'REFUND' : 'COLLECTION';
    const statementAmount = Math.round(Number(cols[4]));
    const gatewayFee = cols[5] !== undefined && cols[5] !== '' ? Math.max(0, Math.round(Number(cols[5]) || 0)) : 0;
    const rawSt = String(cols[6] || 'SUCCESS').toUpperCase();
    const gatewayStatus = ['SUCCESS', 'PENDING', 'FAILED'].includes(rawSt) ? rawSt : 'SUCCESS';
    const txTime = cols[7] && !Number.isNaN(Date.parse(cols[7])) ? new Date(cols[7]).toISOString() : new Date().toISOString();

    if (!gatewayTxnId || !orderRef) {
      errors.push(`Dòng ${idx + 1}: thiếu mã giao dịch cổng (gatewayTxnId) hoặc mã đơn (orderRef).`);
      return;
    }
    if (!Number.isFinite(statementAmount) || statementAmount < 0) {
      errors.push(`Dòng ${idx + 1}: số tiền sao kê không hợp lệ.`);
      return;
    }

    rows.push({
      gateway,
      gatewayTxnId,
      orderRef,
      txType,
      statementAmount,
      gatewayFee,
      gatewayStatus,
      txTime,
    });
  });

  return { rows, errors };
}

/**
 * Pure Payment Gateway & Bank Statement Auto-Reconciliation Engine.
 * Matches gateway statements against live orders & bookings and flags:
 *  - MATCHED
 *  - PAID_AT_GATEWAY_ORDER_UNPAID
 *  - REFUND_STUCK
 *  - DUPLICATE_CHARGE
 *  - AMOUNT_MISMATCH
 */
export function runReconciliationEngine({ statements = [], orders = [], bookings = [] }) {
  const orderMap = new Map();
  for (const o of orders) {
    if (o?.id) orderMap.set(String(o.id).toUpperCase(), o);
  }
  const bookingMap = new Map();
  for (const b of bookings) {
    if (b?.id) bookingMap.set(String(b.id).toUpperCase(), b);
    if (b?.bookingCode) bookingMap.set(String(b.bookingCode).toUpperCase(), b);
  }

  // Count successful COLLECTION statements per orderRef to catch DUPLICATE_CHARGE
  const successCollectionsByRef = new Map();
  for (const st of statements) {
    if (st.txType === 'COLLECTION' && st.gatewayStatus === 'SUCCESS') {
      const refKey = String(st.orderRef || '').toUpperCase();
      if (!successCollectionsByRef.has(refKey)) successCollectionsByRef.set(refKey, []);
      successCollectionsByRef.get(refKey).push(st);
    }
  }

  // Track successful REFUND statements per orderRef so we know which system refunds are NOT stuck
  const completedRefundRefs = new Set();
  for (const st of statements) {
    if (
      st.txType === 'REFUND' &&
      (st.gatewayStatus === 'SUCCESS' || st.reconcileStatus === 'RESOLVED')
    ) {
      completedRefundRefs.add(String(st.orderRef || '').toUpperCase());
    }
  }

  const evaluated = statements.map((st) => {
    // Preserve already resolved ledger entries
    if (st.reconcileStatus === 'RESOLVED') {
      return { ...st, diffAmount: 0 };
    }

    const refKey = String(st.orderRef || '').toUpperCase();
    const order = orderMap.get(refKey) || null;
    const booking = !order ? bookingMap.get(refKey) || null : null;
    const seedExp = !order && !booking ? st.seedExpected || null : null;

    const systemExists = Boolean(order || booking || seedExp?.exists);
    const systemAmount = order
      ? Number(order.totalAmount) || 0
      : booking
      ? Number(booking.finalPrice ?? booking.price) || 0
      : seedExp
      ? Number(seedExp.amount) || 0
      : 0;
    const systemPaid = order
      ? isOrderPaidFlag(order)
      : booking
      ? isBookingPaidFlag(booking)
      : Boolean(seedExp?.isPaid);

    const stmtAmt = Number(st.statementAmount) || 0;
    let reconcileStatus = 'MATCHED';
    let discrepancyReason = '';

    if (st.txType === 'REFUND') {
      if (st.gatewayStatus !== 'SUCCESS') {
        reconcileStatus = 'REFUND_STUCK';
        discrepancyReason = `Bút toán chi hoàn ${st.gateway} (${stmtAmt.toLocaleString('vi-VN')}đ) đang ở trạng thái ${st.gatewayStatus}, chưa giải ngân về tài khoản khách.`;
      } else if (systemExists && systemAmount > 0 && Math.abs(stmtAmt - systemAmount) > 1000) {
        reconcileStatus = 'AMOUNT_MISMATCH';
        discrepancyReason = `Số tiền hoàn trên sao kê (${stmtAmt.toLocaleString('vi-VN')}đ) lệch với giá trị hoàn hệ thống (${systemAmount.toLocaleString('vi-VN')}đ).`;
      } else {
        reconcileStatus = 'MATCHED';
      }
    } else {
      // COLLECTION
      const dupList = successCollectionsByRef.get(refKey) || [];
      if (st.gatewayStatus === 'SUCCESS' && dupList.length > 1) {
        // Flag all entries after the first (or any duplicate) clearly
        const isFirst = dupList[0]?.id === st.id;
        if (!isFirst) {
          reconcileStatus = 'DUPLICATE_CHARGE';
          discrepancyReason = `Đơn ${st.orderRef} bị trừ tiền trùng lặp (${dupList.length} bút toán thu thành công trên sao kê, cần hoàn khoản thu thừa ${stmtAmt.toLocaleString('vi-VN')}đ).`;
        } else if (!systemExists || !systemPaid) {
          reconcileStatus = 'PAID_AT_GATEWAY_ORDER_UNPAID';
          discrepancyReason = !systemExists
            ? `Cổng ${st.gateway} đã thu ${stmtAmt.toLocaleString('vi-VN')}đ nhưng không tìm thấy đơn ${st.orderRef} trên hệ thống.`
            : `Khách đã bị trừ ${stmtAmt.toLocaleString('vi-VN')}đ qua ${st.gateway} nhưng đơn ${st.orderRef} vẫn chưa xác nhận thanh toán.`;
        } else {
          reconcileStatus = 'MATCHED';
        }
      } else if (st.gatewayStatus === 'SUCCESS' && (!systemExists || !systemPaid)) {
        reconcileStatus = 'PAID_AT_GATEWAY_ORDER_UNPAID';
        discrepancyReason = !systemExists
          ? `Cổng ${st.gateway} đã thu ${stmtAmt.toLocaleString('vi-VN')}đ nhưng đơn ${st.orderRef} bị lỗi không ghi nhận trên hệ thống.`
          : `Khách đã bị trừ ${stmtAmt.toLocaleString('vi-VN')}đ qua ${st.gateway} nhưng đơn ${st.orderRef} vẫn báo chưa thanh toán.`;
      } else if (st.gatewayStatus === 'SUCCESS' && systemExists && Math.abs(stmtAmt - systemAmount) > 1000) {
        reconcileStatus = 'AMOUNT_MISMATCH';
        discrepancyReason = `Sao kê ${st.gateway} thu ${stmtAmt.toLocaleString('vi-VN')}đ nhưng hệ thống ghi nhận ${systemAmount.toLocaleString('vi-VN')}đ (chênh ${(stmtAmt - systemAmount).toLocaleString('vi-VN')}đ).`;
      } else {
        reconcileStatus = 'MATCHED';
      }
    }

    return {
      ...st,
      reconcileStatus,
      systemAmount,
      diffAmount: stmtAmt - systemAmount,
      discrepancyReason,
      linkedOrderStatus: order?.status || booking?.status || (seedExp ? (seedExp.isPaid ? 'CONFIRMED' : 'PENDING_PAYMENT') : 'NOT_FOUND'),
      linkedPaymentStatus: order?.paymentStatus || booking?.paymentStatus || (seedExp ? (seedExp.isPaid ? 'PAID' : 'UNPAID') : 'MISSING'),
    };
  });

  // Auto-detect system orders that are REFUNDED / pending refund without any completed REFUND statement on gateway/bank
  const syntheticStuckRefunds = [];
  for (const order of orders) {
    if (!isOrderRefundPending(order)) continue;
    const refKey = String(order.id).toUpperCase();
    if (completedRefundRefs.has(refKey)) continue;
    const alreadyHasRefundStmt = evaluated.some(
      (s) => String(s.orderRef || '').toUpperCase() === refKey && s.txType === 'REFUND'
    );
    if (alreadyHasRefundStmt) continue;
    const refundAmt = Number(order.refundInfo?.amount ?? order.totalAmount) || 0;
    const gw = normalizeGatewayId(order.paymentMethod || 'BANK');
    syntheticStuckRefunds.push({
      id: `stuck-refund-${order.id}`,
      batchCode: 'AUTO-SYSTEM-SCAN',
      gateway: gw,
      gatewayTxnId: `PENDING-REF-${order.id}`,
      orderRef: order.id,
      txType: 'REFUND',
      statementAmount: 0,
      gatewayFee: 0,
      gatewayStatus: 'PENDING',
      txTime: order.refundInfo?.requestedAt || order.updatedAt || order.createdAt || new Date().toISOString(),
      reconcileStatus: 'REFUND_STUCK',
      systemAmount: refundAmt,
      diffAmount: -refundAmt,
      discrepancyReason: `Đơn ${order.id} đã có quyết định hoàn ${refundAmt.toLocaleString('vi-VN')}đ trên hệ thống nhưng chưa ghi nhận bút toán chi hoàn thành công từ ${gw}.`,
      resolutionAction: '',
      resolutionNote: '',
      resolvedBy: '',
      resolvedAt: null,
      isSyntheticSystemAlert: true,
      linkedOrderStatus: order.status,
      linkedPaymentStatus: order.paymentStatus,
    });
  }

  const allEntries = [...syntheticStuckRefunds, ...evaluated].sort(
    (a, b) => new Date(b.txTime || 0).getTime() - new Date(a.txTime || 0).getTime()
  );

  const summary = {
    totalStatements: allEntries.length,
    matchedCount: allEntries.filter((e) => e.reconcileStatus === 'MATCHED').length,
    resolvedCount: allEntries.filter((e) => e.reconcileStatus === 'RESOLVED').length,
    unpaidOrderCount: allEntries.filter((e) => e.reconcileStatus === 'PAID_AT_GATEWAY_ORDER_UNPAID').length,
    stuckRefundCount: allEntries.filter((e) => e.reconcileStatus === 'REFUND_STUCK').length,
    duplicateChargeCount: allEntries.filter((e) => e.reconcileStatus === 'DUPLICATE_CHARGE').length,
    amountMismatchCount: allEntries.filter((e) => e.reconcileStatus === 'AMOUNT_MISMATCH').length,
    openDiscrepancyCount: allEntries.filter(
      (e) => !['MATCHED', 'RESOLVED'].includes(e.reconcileStatus)
    ).length,
    totalInflowVnd: allEntries
      .filter((e) => e.txType === 'COLLECTION' && e.gatewayStatus === 'SUCCESS')
      .reduce((s, e) => s + (Number(e.statementAmount) || 0), 0),
    totalGatewayFeesFromStatementsVnd: allEntries.reduce((s, e) => s + (Number(e.gatewayFee) || 0), 0),
    atRiskDiscrepancyVnd: allEntries
      .filter((e) => !['MATCHED', 'RESOLVED'].includes(e.reconcileStatus))
      .reduce((s, e) => s + Math.max(Number(e.statementAmount) || 0, Number(e.systemAmount) || 0), 0),
  };

  return { entries: allEntries, summary };
}

/**
 * Pure Platform P&L & Unit Economics Computation Engine.
 * Clearly separates GMV (pass-through marketplace volume) from actual Startup Gross Revenue
 * (Commissions + Internal Ads + Partner SaaS Subscriptions), then offsets Voucher/Freeship Burn,
 * Gateway MDR Fees, and Shipping Compensation/Refund Losses.
 */
export function computePlatformPnl({
  orders = [],
  bookings = [],
  sponsoredAds = [],
  spaHyperlocalAds = [],
  shippingClaims = [],
  subscriptions = [],
  pnlConfig = DEFAULT_PNL_CONFIG,
  statements = [],
}) {
  const cfg = { ...DEFAULT_PNL_CONFIG, ...(pnlConfig || {}) };

  const activeOrders = orders.filter((o) => !['CANCELLED'].includes(String(o?.status || '').toUpperCase()));
  const refundedOrders = orders.filter((o) =>
    ['REFUNDED', 'RETURNED'].includes(String(o?.status || '').toUpperCase())
  );
  const activeBookings = bookings.filter((b) => !['CANCELLED', 'REJECTED'].includes(String(b?.status || '').toUpperCase()));

  // Include matched seed inflows so executive P&L never shows zero when database has only historical settled statements
  const liveOrderGmv = activeOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const seedMatchedStatementGmv =
    activeOrders.length === 0
      ? statements
          .filter((st) => st.txType === 'COLLECTION' && st.gatewayStatus === 'SUCCESS')
          .reduce((s, st) => s + (Number(st.statementAmount) || 0), 0)
      : 0;

  const shopGmv = liveOrderGmv > 0 ? liveOrderGmv : seedMatchedStatementGmv;
  const spaGmv = activeBookings.reduce((s, b) => s + (Number(b.finalPrice ?? b.price) || 0), 0);
  const totalGmv = shopGmv + spaGmv;

  // 1. Startup Gross Revenue Streams (NOT GMV!)
  const shopCommissionRevenue = Math.round(shopGmv * ((Number(cfg.defaultShopCommissionPct) || 6.5) / 100));
  const spaCommissionRevenue = activeBookings.reduce((s, b) => {
    const rate = Number(b.commissionRate) || (Number(cfg.defaultSpaCommissionPct) || 10) / 100;
    const normalizedRate = rate > 1 ? rate / 100 : rate;
    return s + Math.round((Number(b.finalPrice ?? b.price) || 0) * normalizedRate);
  }, 0);
  const totalCommissionRevenue = shopCommissionRevenue + spaCommissionRevenue;

  const shopAdsRevenue = (sponsoredAds || []).reduce((s, a) => s + (Number(a.spentVnd) || 0), 0);
  const spaAdsRevenue = (spaHyperlocalAds || []).reduce((s, a) => s + (Number(a.spentVnd) || 0), 0);
  const totalAdsRevenue = shopAdsRevenue + spaAdsRevenue;

  const paidSubs = (subscriptions || []).filter((sub) => String(sub.status || 'PAID').toUpperCase() === 'PAID');
  const saasSubscriptionRevenue = paidSubs.reduce((s, sub) => s + (Number(sub.monthlyFee) || 0), 0);

  const platformGrossRevenue = totalCommissionRevenue + totalAdsRevenue + saasSubscriptionRevenue;

  // 2. Direct Costs & Subsidy Burn
  const orderVoucherCoinBurn = activeOrders.reduce(
    (s, o) => s + (Number(o.discountAmount) || 0) + (Number(o.coinDiscount) || 0),
    0
  );
  const bookingVoucherCoinBurn = activeBookings.reduce(
    (s, b) => s + (Number(b.voucherDiscount) || 0) + (Number(b.coinDiscount) || 0),
    0
  );
  const voucherAndCoinBurn = orderVoucherCoinBurn + bookingVoucherCoinBurn;

  const freeshipEligibleOrders = activeOrders.filter((o) => Number(o.shippingFee) === 0).length;
  const freeshipSubsidyCost = freeshipEligibleOrders * (Number(cfg.freeshipSubsidyPerOrder) || 0);
  const totalSubsidyBurn = voucherAndCoinBurn + freeshipSubsidyCost;

  // Payment Gateway MDR Fees by gateway
  const mdrMap = {
    VNPAY: (Number(cfg.vnpayMdrPct) || 1.8) / 100,
    MOMO: (Number(cfg.momoMdrPct) || 2.0) / 100,
    ZALOPAY: (Number(cfg.zalopayMdrPct) || 1.9) / 100,
    BANK: (Number(cfg.bankMdrPct) || 0.3) / 100,
  };
  const gatewayBreakdown = { VNPAY: 0, MOMO: 0, ZALOPAY: 0, BANK: 0 };
  let estimatedOrderGatewayFees = 0;
  for (const o of activeOrders) {
    const pm = String(o.paymentMethod || 'COD').toUpperCase();
    if (pm === 'COD') continue;
    const gw = normalizeGatewayId(pm);
    const fee = Math.round((Number(o.totalAmount) || 0) * (mdrMap[gw] ?? 0.015));
    gatewayBreakdown[gw] = (gatewayBreakdown[gw] || 0) + fee;
    estimatedOrderGatewayFees += fee;
  }
  const statementGatewayFees = statements
    .filter((s) => s.txType === 'COLLECTION' && s.gatewayStatus === 'SUCCESS')
    .reduce((sum, s) => sum + (Number(s.gatewayFee) || 0), 0);
  const paymentGatewayFees = Math.max(estimatedOrderGatewayFees, statementGatewayFees);

  const approvedShippingCompensations = (shippingClaims || [])
    .filter((c) => String(c.status || '').toUpperCase() === 'APPROVED')
    .reduce((s, c) => s + (Number(c.approvedAmount ?? c.claimedAmount) || 0), 0);
  // Platform absorbs ~10% handling/dispute cost on refunded orders if not recovered from seller
  const refundHandlingLoss = refundedOrders.reduce(
    (s, o) => s + Math.round((Number(o.refundInfo?.amount ?? o.totalAmount) || 0) * 0.05),
    0
  );
  const compensationAndRefundCost = approvedShippingCompensations + refundHandlingLoss;

  // 3. Net Revenue & Contribution Profit (Platform P&L)
  const netRevenue = platformGrossRevenue - totalSubsidyBurn;
  const totalDirectCosts = totalSubsidyBurn + paymentGatewayFees + compensationAndRefundCost;
  const contributionProfit = platformGrossRevenue - totalDirectCosts;
  const operatingFixedCost = Number(cfg.operatingFixedCost) || 0;
  const estimatedEbitda = contributionProfit - operatingFixedCost;

  // 4. Unit Economics per Transaction
  const txCount = Math.max(
    1,
    activeOrders.length + activeBookings.length ||
      statements.filter((s) => s.txType === 'COLLECTION' && s.gatewayStatus === 'SUCCESS').length ||
      1
  );
  const rawTxCount =
    activeOrders.length + activeBookings.length ||
    statements.filter((s) => s.txType === 'COLLECTION' && s.gatewayStatus === 'SUCCESS').length;

  const grossTakeRatePct = totalGmv > 0 ? Number(((platformGrossRevenue / totalGmv) * 100).toFixed(2)) : 0;
  const netTakeRatePct = totalGmv > 0 ? Number(((contributionProfit / totalGmv) * 100).toFixed(2)) : 0;
  const contributionMarginPct =
    platformGrossRevenue > 0 ? Number(((contributionProfit / platformGrossRevenue) * 100).toFixed(2)) : 0;
  const burnToGmvPct = totalGmv > 0 ? Number(((totalSubsidyBurn / totalGmv) * 100).toFixed(2)) : 0;

  return {
    gmv: {
      shopGmv,
      spaGmv,
      totalGmv,
    },
    revenue: {
      shopCommissionRevenue,
      spaCommissionRevenue,
      totalCommissionRevenue,
      shopAdsRevenue,
      spaAdsRevenue,
      totalAdsRevenue,
      saasSubscriptionRevenue,
      paidSubscriptionsCount: paidSubs.length,
      platformGrossRevenue,
      netRevenue,
    },
    costs: {
      voucherAndCoinBurn,
      freeshipSubsidyCost,
      freeshipEligibleOrders,
      totalSubsidyBurn,
      paymentGatewayFees,
      gatewayBreakdown,
      approvedShippingCompensations,
      refundHandlingLoss,
      compensationAndRefundCost,
      totalDirectCosts,
      operatingFixedCost,
    },
    profitability: {
      contributionProfit,
      estimatedEbitda,
      grossTakeRatePct,
      netTakeRatePct,
      contributionMarginPct,
      burnToGmvPct,
    },
    unitEconomics: {
      transactionCount: rawTxCount,
      aov: Math.round(totalGmv / txCount),
      grossRevenuePerOrder: Math.round(platformGrossRevenue / txCount),
      subsidyBurnPerOrder: Math.round(totalSubsidyBurn / txCount),
      gatewayAndRiskCostPerOrder: Math.round((paymentGatewayFees + compensationAndRefundCost) / txCount),
      contributionPerOrder: Math.round(contributionProfit / txCount),
    },
    config: cfg,
  };
}

// ============================================================================
// PART 2: Loyalty Pool & Promotional Liability + Tax Policy & Accounting Export
// ============================================================================

export const LOYALTY_SOURCE_LABELS = {
  DAILY_STREAK: 'Chuỗi đăng nhập hằng ngày',
  ORDER_CASHBACK: 'Hoàn Xu đơn hàng Shop',
  BOOKING_REWARD: 'Thưởng đặt lịch Spa / Thú y',
  CAMPAIGN_BONUS: 'Chiến dịch Marketing / Đền bù',
};

export const DEFAULT_LOYALTY_CONFIG = {
  id: 'default',
  coinValueVnd: 10, // Matches streakService.js COIN_VALUE_VND = 10đ / 1 Pet Xu
  pointExpiryDays: 180,
  voucherExpectedRedemptionPct: 35,
  breakageReservePct: 15,
  maxRedeemPctPerOrder: 20,
  updatedBy: 'System Seed',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

export const SEED_LOYALTY_POINT_LOTS = [
  {
    id: 'lot-xu-001',
    userId: 'usr-101',
    userEmail: 'customer@petosory.vn',
    userName: 'Nguyễn Thị Hương',
    source: 'ORDER_CASHBACK',
    issuedCoins: 18500,
    redeemedCoins: 6500,
    expiredCoins: 0,
    issuedAt: '2026-10-15T08:00:00.000Z',
    expiresAt: '2027-04-15T23:59:59.000Z',
    status: 'PARTIALLY_USED',
    note: 'Tích lũy hoàn xu đơn hàng thức ăn & phụ kiện Q4',
  },
  {
    id: 'lot-xu-002',
    userId: 'usr-102',
    userEmail: 'minh.tran@gmail.com',
    userName: 'Trần Quang Minh',
    source: 'DAILY_STREAK',
    issuedCoins: 12000,
    redeemedCoins: 2000,
    expiredCoins: 0,
    issuedAt: '2026-06-01T08:00:00.000Z',
    expiresAt: '2026-12-01T23:59:59.000Z', // Overdue — awaits periodic expiry sweep!
    status: 'PARTIALLY_USED',
    note: 'Xu chuỗi đăng nhập đợt Hè 2026 (đã quá hạn chờ quét định kỳ)',
  },
  {
    id: 'lot-xu-003',
    userId: 'usr-103',
    userEmail: 'linh.pham@petlover.vn',
    userName: 'Phạm Khánh Linh',
    source: 'BOOKING_REWARD',
    issuedCoins: 9500,
    redeemedCoins: 1500,
    expiredCoins: 0,
    issuedAt: '2026-07-10T09:00:00.000Z',
    expiresAt: '2027-01-10T23:59:59.000Z', // Expiring within 30 days!
    status: 'PARTIALLY_USED',
    note: 'Thưởng gói Spa & Khách sạn thú cưng (sắp hết hạn trong 30 ngày)',
  },
  {
    id: 'lot-xu-004',
    userId: 'usr-104',
    userEmail: 'hoang.le@gmail.com',
    userName: 'Lê Đức Hoàng',
    source: 'CAMPAIGN_BONUS',
    issuedCoins: 15000,
    redeemedCoins: 9000,
    expiredCoins: 6000,
    issuedAt: '2026-03-01T08:00:00.000Z',
    expiresAt: '2026-09-01T23:59:59.000Z',
    status: 'EXPIRED',
    note: 'Đã chạy quét hết hạn định kỳ Q3/2026 (hoàn nhập dự phòng breakage)',
  },
];

export const DEFAULT_TAX_POLICY = {
  id: 'default',
  legalEntityName: 'Công ty Cổ phần Công nghệ Petosory Việt Nam',
  taxCode: '0109876543',
  accountingStandard: 'TT200',
  filingFrequency: 'QUARTERLY',
  erpProvider: 'MISA_AMIS',
  erpWebhookUrl: '',
  erpSyncEnabled: false,
  serviceTaxRates: [
    {
      groupCode: 'SHOP_COMMISSION',
      label: 'Phí hoa hồng sàn TMĐT (Shop)',
      vatRatePct: 10,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Dịch vụ trung gian thương mại điện tử chịu VAT 10%',
    },
    {
      groupCode: 'SPA_COMMISSION',
      label: 'Phí hoa hồng kết nối Đặt lịch Spa / Thú y',
      vatRatePct: 10,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Phí nền tảng giới thiệu dịch vụ chăm sóc thú cưng',
    },
    {
      groupCode: 'INTERNAL_ADS',
      label: 'Dịch vụ Quảng cáo nội sàn (Sponsored / Hyper-local)',
      vatRatePct: 10,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Dịch vụ quảng cáo trực tuyến & đấu thầu hiển thị',
    },
    {
      groupCode: 'SAAS_SUBSCRIPTION',
      label: 'Gói thuê bao phần mềm quản lý đối tác (SaaS)',
      vatRatePct: 0,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Phần mềm / dịch vụ phần mềm không chịu thuế GTGT (TT219/2013)',
    },
    {
      groupCode: 'PROMO_SERVICE_FEE',
      label: 'Phí dịch vụ Chương trình Khuyến mãi / Flash Sale',
      vatRatePct: 8,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Áp dụng mức thuế GTGT ưu đãi 8% theo Nghị quyết giảm VAT',
    },
    {
      groupCode: 'PET_TAXI_LOGISTICS',
      label: 'Phí dịch vụ Vận chuyển / Điều phối Pet Taxi',
      vatRatePct: 8,
      revenueAccount: '5113',
      vatAccount: '33311',
      taxBasisNote: 'Dịch vụ vận tải hành khách/thú cưng & logistics',
    },
  ],
  updatedBy: 'System Seed',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

export const SEED_ACCOUNTING_EXPORT_LOGS = [
  {
    id: 'exp-acc-001',
    billingPeriod: '2026-11',
    format: 'EXCEL_XLS',
    recordCount: 6,
    totalTaxableVnd: 18450000,
    totalVatVnd: 1495000,
    erpStatus: 'EXPORTED',
    exportedBy: 'Kế toán trưởng Petosory',
    exportedAt: '2026-12-05T09:30:00.000Z',
  },
];

/**
 * Pure Loyalty Pool & Promotional Liability Engine (Balance-Sheet Deferred Liability — TK 3387).
 */
export function computeLoyaltyLiability({
  pointLots = [],
  vouchers = [],
  loyaltyConfig = DEFAULT_LOYALTY_CONFIG,
  nowDate = new Date(),
}) {
  const cfg = { ...DEFAULT_LOYALTY_CONFIG, ...(loyaltyConfig || {}) };
  const nowMs = nowDate instanceof Date ? nowDate.getTime() : new Date(nowDate).getTime();
  const in30DaysMs = nowMs + 30 * 86400000;
  const coinValue = Math.max(1, Number(cfg.coinValueVnd) || 10);

  let totalIssuedCoins = 0;
  let totalRedeemedCoins = 0;
  let totalExpiredCoins = 0;
  let outstandingCoins = 0;
  let overdueUnprocessedCoins = 0;
  let overdueLotsCount = 0;
  let expiring30dCoins = 0;
  let expiring30dLotsCount = 0;

  const enrichedLots = (pointLots || []).map((lot) => {
    const issued = Math.max(0, Number(lot.issuedCoins) || 0);
    const redeemed = Math.min(issued, Math.max(0, Number(lot.redeemedCoins) || 0));
    const expired = Math.min(issued - redeemed, Math.max(0, Number(lot.expiredCoins) || 0));
    const remaining = Math.max(0, issued - redeemed - expired);
    const expMs = Date.parse(lot.expiresAt || '');
    const isOverdue = remaining > 0 && Number.isFinite(expMs) && expMs <= nowMs && lot.status !== 'EXPIRED';
    const isExpiringSoon =
      remaining > 0 && Number.isFinite(expMs) && expMs > nowMs && expMs <= in30DaysMs && lot.status !== 'EXPIRED';

    totalIssuedCoins += issued;
    totalRedeemedCoins += redeemed;
    totalExpiredCoins += expired;
    outstandingCoins += remaining;

    if (isOverdue) {
      overdueUnprocessedCoins += remaining;
      overdueLotsCount += 1;
    }
    if (isExpiringSoon) {
      expiring30dCoins += remaining;
      expiring30dLotsCount += 1;
    }

    return {
      ...lot,
      remainingCoins: remaining,
      remainingValueVnd: remaining * coinValue,
      isOverdue,
      isExpiringSoon,
    };
  });

  const grossCoinLiabilityVnd = outstandingCoins * coinValue;
  const breakageReservePct = Math.max(0, Math.min(90, Number(cfg.breakageReservePct) || 0));
  const netCoinLiabilityVnd = Math.round(grossCoinLiabilityVnd * (1 - breakageReservePct / 100));
  const releasedBreakageIncomeVnd = totalExpiredCoins * coinValue;
  const actualCoinRedemptionRatePct =
    totalIssuedCoins > 0 ? Number(((totalRedeemedCoins / totalIssuedCoins) * 100).toFixed(2)) : 0;
  const coinBreakageRatePct =
    totalIssuedCoins > 0 ? Number(((totalExpiredCoins / totalIssuedCoins) * 100).toFixed(2)) : 0;

  // Voucher pool analysis from live state.vouchers
  let activeVoucherCampaigns = 0;
  let expiredVoucherCampaigns = 0;
  let totalVoucherQuota = 0;
  let totalVoucherUsed = 0;
  let unusedActiveVoucherSlots = 0;
  let maxVoucherExposureVnd = 0;
  let expiredUnusedVoucherSlots = 0;

  const voucherLiabilityRows = (vouchers || []).map((v) => {
    const limit = Math.max(0, Number(v.usageLimit) || 0);
    const used = Math.min(limit, Math.max(0, Number(v.usedCount) || 0));
    const unused = Math.max(0, limit - used);
    const unitFaceValue = Math.max(0, Number(v.maxDiscount || v.value) || 0);
    const expMs = Date.parse(v.expiresAt || '');
    const isExpired = Number.isFinite(expMs) && expMs <= nowMs;
    const isActiveLive = v.isActive !== false && !isExpired;

    totalVoucherQuota += limit;
    totalVoucherUsed += used;
    if (isActiveLive) {
      activeVoucherCampaigns += 1;
      unusedActiveVoucherSlots += unused;
      maxVoucherExposureVnd += unused * unitFaceValue;
    } else if (isExpired) {
      expiredVoucherCampaigns += 1;
      expiredUnusedVoucherSlots += unused;
    }

    return {
      code: v.code,
      title: v.title,
      category: v.voucherCategory || 'shop',
      unitFaceValue,
      usageLimit: limit,
      usedCount: used,
      unusedSlots: unused,
      maxExposureVnd: isActiveLive ? unused * unitFaceValue : 0,
      expiresAt: v.expiresAt,
      isExpired,
      isActiveLive,
    };
  });

  const voucherExpectedRedemptionPct = Math.max(
    0,
    Math.min(100, Number(cfg.voucherExpectedRedemptionPct) || 35)
  );
  const expectedVoucherLiabilityVnd = Math.round(
    maxVoucherExposureVnd * (voucherExpectedRedemptionPct / 100)
  );
  const actualVoucherRedemptionRatePct =
    totalVoucherQuota > 0 ? Number(((totalVoucherUsed / totalVoucherQuota) * 100).toFixed(2)) : 0;

  const totalDeferredLiabilityVnd = netCoinLiabilityVnd + expectedVoucherLiabilityVnd;

  return {
    config: cfg,
    coins: {
      totalIssuedCoins,
      totalRedeemedCoins,
      totalExpiredCoins,
      outstandingCoins,
      grossCoinLiabilityVnd,
      netCoinLiabilityVnd,
      releasedBreakageIncomeVnd,
      overdueUnprocessedCoins,
      overdueUnprocessedVnd: overdueUnprocessedCoins * coinValue,
      overdueLotsCount,
      expiring30dCoins,
      expiring30dVnd: expiring30dCoins * coinValue,
      expiring30dLotsCount,
      actualCoinRedemptionRatePct,
      coinBreakageRatePct,
    },
    vouchers: {
      activeVoucherCampaigns,
      expiredVoucherCampaigns,
      totalVoucherQuota,
      totalVoucherUsed,
      unusedActiveVoucherSlots,
      expiredUnusedVoucherSlots,
      maxVoucherExposureVnd,
      expectedVoucherLiabilityVnd,
      actualVoucherRedemptionRatePct,
      rows: voucherLiabilityRows,
    },
    balanceSheet: {
      deferredLiabilityAccount: '3387',
      totalDeferredLiabilityVnd,
      netCoinLiabilityVnd,
      expectedVoucherLiabilityVnd,
      releasedBreakageIncomeVnd,
    },
    lots: enrichedLots.sort((a, b) => Date.parse(a.expiresAt || 0) - Date.parse(b.expiresAt || 0)),
  };
}

/**
 * Pure Tax Policy & Double-Entry Accounting Ledger Engine (TT200 / TT133, MISA AMIS / FAST).
 */
export function computeTaxAndAccountingLedger({
  pnl,
  taxPolicy = DEFAULT_TAX_POLICY,
  billingPeriod = '2026-12',
  vatInvoices = [],
  orders = [],
}) {
  const policy = {
    ...DEFAULT_TAX_POLICY,
    ...(taxPolicy || {}),
    serviceTaxRates:
      Array.isArray(taxPolicy?.serviceTaxRates) && taxPolicy.serviceTaxRates.length > 0
        ? taxPolicy.serviceTaxRates
        : DEFAULT_TAX_POLICY.serviceTaxRates,
  };

  const rev = pnl?.revenue || {};
  const promoServiceBase = (vatInvoices || []).reduce(
    (s, inv) => s + (Number(inv.promoServiceFeeAmount) || 0),
    0
  );
  const logisticsFeeBase = (orders || [])
    .filter((o) => !['CANCELLED', 'REFUNDED'].includes(String(o?.status || '').toUpperCase()))
    .reduce((s, o) => s + (Number(o.shippingFee) || 0), 0);

  const revenueBaseByGroup = {
    SHOP_COMMISSION: Number(rev.shopCommissionRevenue) || 0,
    SPA_COMMISSION: Number(rev.spaCommissionRevenue) || 0,
    INTERNAL_ADS: Number(rev.totalAdsRevenue) || 0,
    SAAS_SUBSCRIPTION: Number(rev.saasSubscriptionRevenue) || 0,
    PROMO_SERVICE_FEE: promoServiceBase,
    PET_TAXI_LOGISTICS: logisticsFeeBase,
  };

  const periodDocDate = `${billingPeriod}-28`;
  const taxGroups = policy.serviceTaxRates.map((rule, idx) => {
    const taxableAmountVnd = Math.max(0, Math.round(revenueBaseByGroup[rule.groupCode] ?? 0));
    const vatRatePct = Math.max(0, Math.min(20, Number(rule.vatRatePct) || 0));
    const vatAmountVnd = Math.round((taxableAmountVnd * vatRatePct) / 100);
    const grossTotalVnd = taxableAmountVnd + vatAmountVnd;
    return {
      ...rule,
      docNumber: `CT-${billingPeriod.replace('-', '')}-${String(idx + 1).padStart(3, '0')}`,
      docDate: periodDocDate,
      debitAccount: '131',
      revenueAccount: rule.revenueAccount || '5113',
      vatAccount: rule.vatAccount || '33311',
      taxableAmountVnd,
      vatRatePct,
      vatAmountVnd,
      grossTotalVnd,
    };
  });

  const totalTaxableVnd = taxGroups.reduce((s, g) => s + g.taxableAmountVnd, 0);
  const totalVatVnd = taxGroups.reduce((s, g) => s + g.vatAmountVnd, 0);
  const totalGrossVnd = totalTaxableVnd + totalVatVnd;
  const effectiveVatRatePct =
    totalTaxableVnd > 0 ? Number(((totalVatVnd / totalTaxableVnd) * 100).toFixed(2)) : 0;

  // Standardized double-entry accounting vouchers for ERP import
  const journalEntries = [];
  for (const g of taxGroups) {
    journalEntries.push({
      docDate: g.docDate,
      docNumber: g.docNumber,
      description: `Ghi nhận ${g.label} kỳ ${billingPeriod}`,
      debitAccount: g.debitAccount,
      creditAccount: g.revenueAccount,
      taxableAmountVnd: g.taxableAmountVnd,
      vatRatePct: g.vatRatePct,
      vatAmountVnd: g.vatAmountVnd,
      totalAmountVnd: g.grossTotalVnd,
      serviceGroup: g.groupCode,
      counterparty: 'Tổng hợp đối tác sàn Petosory',
    });
  }

  return {
    billingPeriod,
    legalEntityName: policy.legalEntityName,
    taxCode: policy.taxCode,
    accountingStandard: policy.accountingStandard,
    filingFrequency: policy.filingFrequency,
    erpProvider: policy.erpProvider,
    summary: {
      totalTaxableVnd,
      totalVatVnd,
      totalGrossVnd,
      effectiveVatRatePct,
      voucherCount: journalEntries.length,
    },
    taxGroups,
    journalEntries,
  };
}

export function buildAccountingCsv(ledger) {
  const header = [
    'NgayChungTu',
    'SoChungTu',
    'DienGiai',
    'TKNo',
    'TKCoDoanhThu',
    'TKCoThueVAT',
    'DoanhThuTruocThue',
    'ThueSuatVAT_Pct',
    'TienThueVAT',
    'TongCongThanhToan',
    'NhomDichVu',
    'MaSoThueDN',
    'CheDoKeToan',
  ];
  const rows = (ledger?.journalEntries || []).map((j) => [
    j.docDate,
    j.docNumber,
    `"${String(j.description || '').replace(/"/g, '""')}"`,
    j.debitAccount,
    j.creditAccount,
    '33311',
    j.taxableAmountVnd,
    j.vatRatePct,
    j.vatAmountVnd,
    j.totalAmountVnd,
    j.serviceGroup,
    ledger?.taxCode || '',
    ledger?.accountingStandard || 'TT200',
  ]);
  return '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

const xmlEscape = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Generates an Excel 2003 SpreadsheetML (.xls) workbook with 2 sheets (TongHopThueVAT + SoNhatKyChung)
 * that opens cleanly in Microsoft Excel with full Vietnamese UTF-8 support and zero extra npm packages.
 */
export function buildAccountingExcelXml(ledger) {
  const summaryRows = (ledger?.taxGroups || [])
    .map(
      (g) => `<Row>
        <Cell><Data ss:Type="String">${xmlEscape(g.groupCode)}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(g.label)}</Data></Cell>
        <Cell><Data ss:Type="Number">${g.taxableAmountVnd}</Data></Cell>
        <Cell><Data ss:Type="Number">${g.vatRatePct}</Data></Cell>
        <Cell><Data ss:Type="Number">${g.vatAmountVnd}</Data></Cell>
        <Cell><Data ss:Type="Number">${g.grossTotalVnd}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(g.revenueAccount)} / ${xmlEscape(g.vatAccount)}</Data></Cell>
      </Row>`
    )
    .join('\n');

  const journalRows = (ledger?.journalEntries || [])
    .map(
      (j) => `<Row>
        <Cell><Data ss:Type="String">${xmlEscape(j.docDate)}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(j.docNumber)}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(j.description)}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(j.debitAccount)}</Data></Cell>
        <Cell><Data ss:Type="String">${xmlEscape(j.creditAccount)}</Data></Cell>
        <Cell><Data ss:Type="Number">${j.taxableAmountVnd}</Data></Cell>
        <Cell><Data ss:Type="Number">${j.vatAmountVnd}</Data></Cell>
        <Cell><Data ss:Type="Number">${j.totalAmountVnd}</Data></Cell>
      </Row>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="TongHopThueVAT">
    <Table>
      <Row>
        <Cell><Data ss:Type="String">Pháp nhân: ${xmlEscape(ledger?.legalEntityName)}</Data></Cell>
        <Cell><Data ss:Type="String">MST: ${xmlEscape(ledger?.taxCode)}</Data></Cell>
        <Cell><Data ss:Type="String">Kỳ quyết toán: ${xmlEscape(ledger?.billingPeriod)}</Data></Cell>
        <Cell><Data ss:Type="String">Chế độ: ${xmlEscape(ledger?.accountingStandard)}</Data></Cell>
      </Row>
      <Row>
        <Cell><Data ss:Type="String">MaNhomDichVu</Data></Cell>
        <Cell><Data ss:Type="String">TenNhomDichVu</Data></Cell>
        <Cell><Data ss:Type="String">DoanhThuChiuThue</Data></Cell>
        <Cell><Data ss:Type="String">ThueSuatVAT(%)</Data></Cell>
        <Cell><Data ss:Type="String">ThueVATPhaiNop</Data></Cell>
        <Cell><Data ss:Type="String">TongCong</Data></Cell>
        <Cell><Data ss:Type="String">TaiKhoanHachToan</Data></Cell>
      </Row>
      ${summaryRows}
    </Table>
  </Worksheet>
  <Worksheet ss:Name="SoNhatKyChung">
    <Table>
      <Row>
        <Cell><Data ss:Type="String">NgayCT</Data></Cell>
        <Cell><Data ss:Type="String">SoCT</Data></Cell>
        <Cell><Data ss:Type="String">DienGiai</Data></Cell>
        <Cell><Data ss:Type="String">TKNo</Data></Cell>
        <Cell><Data ss:Type="String">TKCo</Data></Cell>
        <Cell><Data ss:Type="String">SoTienTruocThue</Data></Cell>
        <Cell><Data ss:Type="String">ThueVAT</Data></Cell>
        <Cell><Data ss:Type="String">TongThanhToan</Data></Cell>
      </Row>
      ${journalRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

// ============================================================================
// Frontend REST client (uses localStorage/sessionStorage auth token matching Petosory services)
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

export const platformFinanceService = {
  getOverview: () => apiReq('/admin/platform-finance/overview'),
  importStatements: (payload) =>
    apiReq('/admin/platform-finance/statements/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runAutoReconcile: () =>
    apiReq('/admin/platform-finance/reconcile', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  resolveDiscrepancy: (id, payload) =>
    apiReq(`/admin/platform-finance/discrepancies/${encodeURIComponent(id)}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  savePnlConfig: (payload) =>
    apiReq('/admin/platform-finance/pnl-config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  addSubscription: (payload) =>
    apiReq('/admin/platform-finance/subscriptions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  // Part 2: Loyalty Liability & Tax/Accounting Export
  getLoyaltyAndTaxOverview: (period = '2026-12') =>
    apiReq(`/admin/platform-finance/loyalty-tax?period=${encodeURIComponent(period)}`),
  saveLoyaltyConfig: (payload) =>
    apiReq('/admin/platform-finance/loyalty/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  addLoyaltyPointLot: (payload) =>
    apiReq('/admin/platform-finance/loyalty/lots', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runPeriodicPointExpiry: () =>
    apiReq('/admin/platform-finance/loyalty/run-expiry', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  saveTaxPolicy: (payload) =>
    apiReq('/admin/platform-finance/tax-policy', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  exportAccountingData: (payload) =>
    apiReq('/admin/platform-finance/accounting-export', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
