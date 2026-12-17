/**
 * Petosory Revenue Model, Tiered Commission & Unit Economics Engine
 * Implements Checkpoint 3 (EXE 101) — Section II. Price:
 *  - Base tier: 10% commission (7% Petosory Gross Net + 3% Customer Voucher Fund), 90% Partner Payout
 *  - Sponsored Plus tier: 12% commission (7% Net + 5% Web Discount), 88% Partner Payout
 *  - Sponsored VIP tier: 15% commission (7% Net + 8% Web Discount), 85% Partner Payout
 *  - Fixed Cost = 1,000,000 VND/month, Variable Cost = 8,000 VND/order -> Break-even = 77 orders/month (at 300k AOV)
 */

export const COMMISSION_TIERS = {
  standard: {
    id: 'standard',
    label: 'Tiêu chuẩn (10%)',
    shortLabel: 'Chuẩn 10%',
    commissionRate: 0.1,
    maxWebDiscountRate: 0.03,
    targetNetRate: 0.07,
    partnerRate: 0.9,
    sponsoredPin: false,
    description: 'Mức phí cơ bản 10% (7% sàn giữ + 3% quỹ voucher), đối tác nhận 90%.',
  },
  sponsored_plus: {
    id: 'sponsored_plus',
    label: 'Ghim ưu tiên Plus (12%)',
    shortLabel: 'Plus 12%',
    commissionRate: 0.12,
    maxWebDiscountRate: 0.05,
    targetNetRate: 0.07,
    partnerRate: 0.88,
    sponsoredPin: true,
    description: 'Ưu tiên hiển thị trên Pet Map, giảm web 5%, sàn giữ 7%, đối tác nhận 88%.',
  },
  sponsored_vip: {
    id: 'sponsored_vip',
    label: 'Ghim ưu tiên VIP (15%)',
    shortLabel: 'VIP 15%',
    commissionRate: 0.15,
    maxWebDiscountRate: 0.08,
    targetNetRate: 0.07,
    partnerRate: 0.85,
    sponsoredPin: true,
    description: 'Vị trí nổi bật nhất trên Pet Map, giảm web 8%, sàn giữ 7%, đối tác nhận 85%.',
  },
};

export const COMMISSION_TIER_LIST = Object.values(COMMISSION_TIERS);

export const UNIT_ECONOMICS = {
  FIXED_COST_MONTHLY: 1000000, // 350k Hosting + 300k Zalo OA/Tools + 350k Ops
  VARIABLE_COST_PER_ORDER: 8000, // ~1.2% VietQR fee + ~400 VND Zalo ZNS + promo support
  TARGET_NET_RATE: 0.07,
  BASE_AOV_VND: 300000,
  BASE_CONTRIBUTION_MARGIN: 13000, // 21,000 - 8,000
  TARGET_BREAK_EVEN_ORDERS: 77, // ceil(1,000,000 / 13,000)
  TARGET_BREAK_EVEN_GMV: 23100000,
  REGULAR_VOUCHER_MAX_PERCENT: 5,
  REGULAR_VOUCHER_MAX_VND: 20000,
};

export const getCommissionTier = (tierId = 'standard') => {
  const key = String(tierId || 'standard').trim().toLowerCase();
  return COMMISSION_TIERS[key] || COMMISSION_TIERS.standard;
};

/**
 * Calculate authoritative financial breakdown for a Spa Booking or Pet Shop Order.
 * Formulas (Checkpoint 3 — Section 2.1 & 2.4):
 *   - Full VietQR (paymentMode = 'VIETQR'):
 *       customerPays     = listedPrice - customerDiscount
 *       partnerReceives  = listedPrice * (1 - commissionRate)   [Petosory transfers to Partner]
 *       platformGrossNet = platformCommission - customerDiscount
 *   - Deposit VietQR (paymentMode = 'DEPOSIT_VIETQR'):
 *       depositRate      = commissionRate (10% Standard / 12% Plus / 15% VIP)
 *       depositAmount    = platformCommission                   [Customer pays Petosory via VietQR]
 *       payAtCounter     = listedPrice - depositAmount          [Customer pays Partner directly at Spa]
 *       platformPayout   = 0                                    [No transfer needed — Spa collects 90%/88%/85% directly]
 */
export const calculateTransactionFinance = ({
  listedPrice = 0,
  tierId = 'standard',
  applyWebDiscount = true,
  customDiscountAmount = null,
  paymentMode = 'VIETQR',
} = {}) => {
  const safeListed = Math.max(0, Math.round(Number(listedPrice) || 0));
  const tier = getCommissionTier(tierId);
  const normalizedMode =
    String(paymentMode || 'VIETQR').toUpperCase() === 'DEPOSIT_VIETQR'
      ? 'DEPOSIT_VIETQR'
      : 'VIETQR';
  const isDepositMode = normalizedMode === 'DEPOSIT_VIETQR';

  const commissionRate = tier.commissionRate;
  const maxDiscountRate = tier.maxWebDiscountRate;

  let customerDiscount = 0;
  let discountRate = 0;

  if (!isDepositMode) {
    if (customDiscountAmount !== null && customDiscountAmount !== undefined) {
      customerDiscount = Math.max(
        0,
        Math.min(safeListed, Math.round(Number(customDiscountAmount) || 0))
      );
      discountRate = safeListed > 0 ? Number((customerDiscount / safeListed).toFixed(4)) : 0;
    } else if (applyWebDiscount) {
      discountRate = maxDiscountRate;
      customerDiscount = Math.round(safeListed * discountRate);
    }
  }

  const customerPaid = Math.max(0, safeListed - customerDiscount);
  const platformCommission = Math.round(safeListed * commissionRate);
  const voucherFundAllocated = Math.round(safeListed * maxDiscountRate);
  const partnerPayout = Math.max(0, safeListed - platformCommission);
  const depositRate = isDepositMode ? commissionRate : 1;
  const depositAmount = isDepositMode ? platformCommission : 0;
  const payAtCounterAmount = isDepositMode ? partnerPayout : 0;
  const onlinePayableAmount = isDepositMode ? depositAmount : customerPaid;
  const platformPayoutToPartner = isDepositMode ? 0 : partnerPayout;
  const platformGrossNet = platformCommission - customerDiscount;
  const variableCost = safeListed > 0 ? UNIT_ECONOMICS.VARIABLE_COST_PER_ORDER : 0;
  const contributionMargin = platformGrossNet - variableCost;

  return {
    tierId: tier.id,
    tierLabel: tier.shortLabel,
    paymentMode: normalizedMode,
    listedPrice: safeListed,
    commissionRate,
    discountRate,
    customerDiscount,
    customerPaid,
    depositRate,
    depositAmount,
    payAtCounterAmount,
    onlinePayableAmount,
    platformCommission,
    voucherFundAllocated,
    platformGrossNet,
    partnerPayout,
    platformPayoutToPartner,
    variableCost,
    contributionMargin,
  };
};

/**
 * Resolve financial snapshot for any booking or order (uses saved snapshot if present,
 * otherwise derives cleanly so legacy/seeded records stay 100% consistent).
 */
export const resolveTransactionFinance = (record, fallbackTierId = 'standard') => {
  if (!record) {
    return calculateTransactionFinance({
      listedPrice: 0,
      tierId: fallbackTierId,
      applyWebDiscount: false,
    });
  }
  const isDepositBooking = record.paymentMethod === 'DEPOSIT_VIETQR';
  if (record.finance && Number(record.finance.listedPrice) > 0) {
    const f = record.finance;
    const depositAmount =
      f.depositAmount ?? (isDepositBooking ? f.platformCommission : 0);
    const payAtCounterAmount =
      f.payAtCounterAmount ?? (isDepositBooking ? f.partnerPayout : 0);
    return {
      ...f,
      paymentMode: f.paymentMode || (isDepositBooking ? 'DEPOSIT_VIETQR' : 'VIETQR'),
      depositRate: f.depositRate ?? (isDepositBooking ? f.commissionRate : 1),
      depositAmount,
      payAtCounterAmount,
      onlinePayableAmount:
        f.onlinePayableAmount ?? (isDepositBooking ? depositAmount : f.customerPaid),
      platformPayoutToPartner:
        f.platformPayoutToPartner ?? (isDepositBooking ? 0 : f.partnerPayout),
    };
  }

  // Booking vs Order amount resolution
  const isOrder = Array.isArray(record.items);
  if (isOrder) {
    const subtotal = Number(record.subtotal || record.totalAmount || 0);
    const discount = Number(record.discountAmount || 0);
    return calculateTransactionFinance({
      listedPrice: subtotal,
      tierId: record.commissionTier || fallbackTierId,
      applyWebDiscount: discount > 0,
      customDiscountAmount: discount,
      paymentMode: 'VIETQR',
    });
  }

  const listed = Number(record.listedPrice || record.price || 0);
  const applyDiscount = record.paymentMethod === 'VIETQR';
  return calculateTransactionFinance({
    listedPrice: listed,
    tierId: record.commissionTier || fallbackTierId,
    applyWebDiscount: applyDiscount,
    paymentMode: isDepositBooking ? 'DEPOSIT_VIETQR' : 'VIETQR',
  });
};

/**
 * Determine settlement status of a booking or order:
 *  - VOID: cancelled / rejected / refunded (0 VND commission)
 *  - SETTLED: admin confirmed bank payout to partner OR deposit booking completed (Spa collected 90%/88%/85% at counter)
 *  - READY_FOR_PAYOUT: booking RETURNED to owner OR order DELIVERED
 *  - PENDING_COMPLETION: still pending / confirmed / in progress / shipping
 */
export const resolveSettlementStatus = (record, kind = 'booking') => {
  if (!record) return 'PENDING_COMPLETION';
  if (record.status === 'CANCELLED' || record.status === 'REFUNDED' || record.settlementStatus === 'VOID') {
    return 'VOID';
  }
  if (record.settlementStatus === 'SETTLED') {
    return 'SETTLED';
  }
  if (kind === 'order') {
    return record.status === 'DELIVERED' ? 'READY_FOR_PAYOUT' : 'PENDING_COMPLETION';
  }
  if (record.status === 'CONFIRMED' && record.visitStatus === 'RETURNED') {
    if (record.paymentMethod === 'DEPOSIT_VIETQR' && record.paymentStatus === 'PAID') {
      return 'SETTLED';
    }
    return 'READY_FOR_PAYOUT';
  }
  return 'PENDING_COMPLETION';
};

/**
 * Evaluate Voucher Cap Control (Section 2.6):
 * Regular web vouchers should stay within 3%-5% (max 15k-20k VND) to preserve the 7% platform net margin,
 * unless explicitly flagged as a First-Order / Customer Acquisition campaign.
 */
export const checkVoucherMarginSafety = ({
  type = 'fixed',
  value = 0,
  maxDiscount = 0,
  isAcquisitionCampaign = false,
} = {}) => {
  if (isAcquisitionCampaign) {
    return {
      safe: true,
      level: 'acquisition',
      message: 'Thuộc ngân sách Thu hút khách mới (Acquisition Budget) — không làm giảm biên lợi nhuận đối soát chuẩn.',
    };
  }
  const numVal = Number(value) || 0;
  const numMax = Number(maxDiscount) || 0;

  if (type === 'percent') {
    if (numVal > UNIT_ECONOMICS.REGULAR_VOUCHER_MAX_PERCENT) {
      return {
        safe: false,
        level: 'warning',
        message: `Cảnh báo biên lợi nhuận: Voucher thường giảm ${numVal}% vượt trần khuyến nghị 3%–5% (mục 2.6). Với hoa hồng cơ bản 10%, mức giảm > 3% sẽ ăn trực tiếp vào biên ròng 7% của Petosory.`,
      };
    }
    if (numMax > UNIT_ECONOMICS.REGULAR_VOUCHER_MAX_VND) {
      return {
        safe: false,
        level: 'warning',
        message: `Cảnh báo trần giảm tối đa: ${numMax.toLocaleString('vi-VN')}₫ vượt mức khuyến nghị 15.000₫–20.000₫/đơn cho voucher đặt web thường xuyên.`,
      };
    }
  } else if (numVal > UNIT_ECONOMICS.REGULAR_VOUCHER_MAX_VND) {
    return {
      safe: false,
      level: 'warning',
      message: `Cảnh báo biên lợi nhuận: Mức giảm cố định ${numVal.toLocaleString('vi-VN')}₫ vượt trần 20.000₫/đơn của quỹ voucher 3% (nếu là ưu đãi khách mới, hãy bật cờ "Ngân sách thu hút khách mới").`,
    };
  }

  return {
    safe: true,
    level: 'ok',
    message: 'An toàn biên lợi nhuận — nằm trong quỹ voucher 3%–5% (giữ nguyên mục tiêu 7% doanh thu ròng).',
  };
};
