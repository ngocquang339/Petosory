import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Scissors,
  RotateCcw,
  Store,
  CreditCard,
  Award,
  Wallet,
  Target,
  CheckCircle2,
  Sparkles,
  Filter,
  Users,
  SearchX,
  MapPin,
} from 'lucide-react';
import { formatCurrency, assignSpaBookingCodes, formatBookingCode } from '../../utils/helpers';
import {
  COMMISSION_TIER_LIST,
  UNIT_ECONOMICS,
  getCommissionTier,
  resolveTransactionFinance,
  resolveSettlementStatus,
} from '../../utils/commission';
import { spaService } from '../../services/spaService';
import AdminExecutiveBiPanel from './AdminExecutiveBiPanel';

// Historical monthly platform baselines (in VND) so the 12-month report is immediately rich,
// while the active month dynamically adds live DELIVERED shop orders & CONFIRMED spa bookings!
const MONTHLY_BASELINES = [
  { month: 'T1', shop: 48500000, spa: 31200000 },
  { month: 'T2', shop: 52100000, spa: 34800000 },
  { month: 'T3', shop: 57900000, spa: 36400000 },
  { month: 'T4', shop: 61400000, spa: 39200000 },
  { month: 'T5', shop: 66800000, spa: 42500000 },
  { month: 'T6', shop: 71200000, spa: 45100000 },
  { month: 'T7', shop: 74900000, spa: 47800000 },
  { month: 'T8', shop: 78300000, spa: 49600000 },
  { month: 'T9', shop: 83600000, spa: 52400000 },
  { month: 'T10', shop: 88200000, spa: 56100000 },
  { month: 'T11', shop: 96500000, spa: 61800000 },
  { month: 'T12', shop: 108400000, spa: 68900000 },
];

const formatShortM = (val) => {
  if (val >= 1000000000) return `${(val / 1000000000).toFixed(2)}B`;
  if (val >= 1000000) return `${(val / 1000000).toFixed(1)}M`;
  if (val >= 1000) return `${Math.round(val / 1000)}K`;
  return String(val);
};

export const AdminPlatformAnalytics = ({
  orders = [],
  bookings = [],
  spas = [],
  onRefreshData,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('revenue'); // 'revenue' | 'funnel' | 'retention' | 'search_gap' | 'heatmap'
  const [hoveredMonth, setHoveredMonth] = useState(null);
  const [updatingSpaId, setUpdatingSpaId] = useState(null);
  const [settlingKey, setSettlingKey] = useState(null);

  const handleChangeSpaTier = async (spa, nextTierId) => {
    setUpdatingSpaId(spa.id);
    try {
      await spaService.updateSpaCommissionTier(spa.id, nextTierId);
      const tier = getCommissionTier(nextTierId);
      if (onNotify) {
        onNotify(
          `Đã cập nhật bậc hoa hồng "${spa.name}" sang ${tier.label} (Thực nhận ${Math.round(
            tier.partnerRate * 100
          )}%).`
        );
      }
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      alert(err?.message || 'Không thể cập nhật bậc hoa hồng cơ sở');
    } finally {
      setUpdatingSpaId(null);
    }
  };

  const handleSettlePayout = async (row) => {
    const key = `${row.type}-${row.id}`;
    setSettlingKey(key);
    try {
      const res = await spaService.settlePartnerPayout({
        type: row.type,
        id: row.id,
      });
      const ref = res?.record?.settlementRef || '';
      if (onNotify) {
        onNotify(
          `Đã xác nhận chuyển khoản đối soát ${formatCurrency(row.fin.partnerPayout)} cho ${row.partnerName}${
            ref ? ` (Mã: ${ref})` : ''
          }!`
        );
      }
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      alert(err?.message || 'Không thể xác nhận đối soát chi trả');
    } finally {
      setSettlingKey(null);
    }
  };

  const metrics = useMemo(() => {
    const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
    const refundedOrders = orders.filter((o) => o.status === 'REFUNDED' || o.refundInfo?.amount > 0);
    const cancelledOrders = orders.filter((o) => o.status === 'CANCELLED');

    const liveShopRevenue = deliveredOrders.reduce(
      (sum, o) => sum + (Number(o.totalAmount) || 0),
      0
    );
    const liveRefundTotal = refundedOrders.reduce(
      (sum, o) => sum + (Number(o.refundInfo?.amount) || 0),
      0
    );

    const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
    const liveSpaRevenue = confirmedBookings.reduce(
      (sum, b) => sum + (Number(b.price) || 0),
      0
    );

    const currentMonthIdx = new Date().getMonth();
    const monthlySeries = MONTHLY_BASELINES.map((m, idx) => {
      const shop = idx === currentMonthIdx ? m.shop + liveShopRevenue : m.shop;
      const spa = idx === currentMonthIdx ? m.spa + liveSpaRevenue : m.spa;
      return {
        ...m,
        shop,
        spa,
        total: shop + spa,
        isCurrentMonth: idx === currentMonthIdx,
      };
    });

    const annualShop = monthlySeries.reduce((s, m) => s + m.shop, 0);
    const annualSpa = monthlySeries.reduce((s, m) => s + m.spa, 0);
    const annualTotal = annualShop + annualSpa;
    const maxMonthlyTotal = Math.max(...monthlySeries.map((m) => m.total), 1);

    // Shop / Partner leaderboard from real orders
    const shopMap = new Map();
    orders.forEach((o) => {
      const name = o.shopName || 'Petosory Flagship Store';
      const entry = shopMap.get(name) || {
        name,
        orderCount: 0,
        deliveredCount: 0,
        refundCount: 0,
        gmv: 0,
      };
      entry.orderCount += 1;
      if (o.status === 'DELIVERED') {
        entry.deliveredCount += 1;
        entry.gmv += Number(o.totalAmount) || 0;
      } else if (o.status !== 'CANCELLED' && o.status !== 'REFUNDED') {
        entry.gmv += Number(o.totalAmount) || 0;
      }
      if (o.status === 'REFUNDED' || o.refundInfo?.amount > 0) {
        entry.refundCount += 1;
      }
      shopMap.set(name, entry);
    });
    const partnerRanking = Array.from(shopMap.values()).sort((a, b) => b.gmv - a.gmv);
    const maxPartnerGmv = Math.max(...partnerRanking.map((p) => p.gmv), 1);

    // Payment method distribution
    const paymentCounts = { COD: 0, ONLINE: 0 };
    orders.forEach((o) => {
      if (o.paymentMethod === 'COD') paymentCounts.COD += 1;
      else paymentCounts.ONLINE += 1;
    });
    const totalPay = Math.max(orders.length, 1);

    const platformCommissionRate = 0.1; // 10% base commission (7% Petosory net + 3% Voucher fund)
    const estimatedPlatformFee = Math.round(annualTotal * platformCommissionRate);
    const estimatedPlatformNet = Math.round(annualTotal * UNIT_ECONOMICS.TARGET_NET_RATE);

    // Real-time Unit Economics & Partner Settlement Ledger (Checkpoint 3 — Section 2.1 - 2.5)
    const spaById = new Map((spas || []).map((s) => [s.id, s]));
    const codedBookings = assignSpaBookingCodes(bookings);
    const ledgerRows = [];

    codedBookings.forEach((b) => {
      const st = resolveSettlementStatus(b, 'booking');
      if (st !== 'READY_FOR_PAYOUT' && st !== 'SETTLED') return;
      const spaInfo = spaById.get(b.spaId);
      const fin = resolveTransactionFinance(b, spaInfo?.commissionTier || 'standard');
      const isDeposit = b.paymentMethod === 'DEPOSIT_VIETQR';
      const depPct = Math.round((fin.commissionRate || 0.1) * 100);
      const counterPct = Math.round((1 - (fin.commissionRate || 0.1)) * 100);
      ledgerRows.push({
        type: 'booking',
        id: b.id,
        displayCode: formatBookingCode(b, codedBookings),
        partnerName: b.spaName || 'Cơ sở Spa đối tác',
        detail: `${b.serviceName} • Bé ${b.petName}`,
        isDeposit,
        paymentLabel: isDeposit
          ? `Cọc VietQR ${depPct}% (${b.paymentStatus === 'PAID' ? 'Đã thu' : 'Chờ cọc'}) • ${counterPct}% tại Spa`
          : b.paymentMethod === 'VIETQR'
          ? b.paymentStatus === 'PAID'
            ? 'VietQR 100% (Đã thu)'
            : 'VietQR 100% (Chờ thu)'
          : 'Tại cơ sở',
        fin,
        settlementStatus: st,
        settlementRef: b.settlementRef || (isDeposit && st === 'SETTLED' ? 'AUTO-DEPOSIT' : null),
        completedAt: b.returnedAt || b.createdAt,
      });
    });

    deliveredOrders.forEach((o) => {
      const st = resolveSettlementStatus(o, 'order');
      const fin = resolveTransactionFinance(o, 'standard');
      ledgerRows.push({
        type: 'order',
        id: o.id,
        displayCode: o.id,
        partnerName: o.shopName || 'Petosory Flagship Store',
        detail: `${(o.items || []).length || 1} sản phẩm Pet Shop`,
        paymentLabel: o.paymentMethod === 'COD' ? 'COD' : 'VietQR / Online',
        fin,
        settlementStatus: st,
        settlementRef: o.settlementRef || null,
        completedAt: o.deliveredAt || o.createdAt,
      });
    });

    const unitEcon = ledgerRows.reduce(
      (acc, r) => {
        acc.completedTxCount += 1;
        acc.listedGmv += r.fin.listedPrice;
        acc.totalCommission += r.fin.platformCommission;
        acc.voucherFundUsed += r.fin.customerDiscount;
        acc.platformGrossNet += r.fin.platformGrossNet;
        acc.partnerPayoutTotal += r.fin.partnerPayout;
        acc.variableCostTotal += r.fin.variableCost;
        const platformOwed = r.fin.platformPayoutToPartner ?? r.fin.partnerPayout;
        if (r.settlementStatus === 'SETTLED') acc.partnerSettled += r.fin.partnerPayout;
        else acc.partnerPending += platformOwed;
        return acc;
      },
      {
        completedTxCount: 0,
        listedGmv: 0,
        totalCommission: 0,
        voucherFundUsed: 0,
        platformGrossNet: 0,
        partnerPayoutTotal: 0,
        partnerPending: 0,
        partnerSettled: 0,
        variableCostTotal: 0,
      }
    );

    const contributionMarginTotal = unitEcon.platformGrossNet - unitEcon.variableCostTotal;
    const netProfitAfterFixed = contributionMarginTotal - UNIT_ECONOMICS.FIXED_COST_MONTHLY;
    const breakEvenPct = Math.min(
      100,
      Math.round((unitEcon.completedTxCount / UNIT_ECONOMICS.TARGET_BREAK_EVEN_ORDERS) * 100)
    );

    return {
      liveShopRevenue,
      liveSpaRevenue,
      liveRefundTotal,
      deliveredCount: deliveredOrders.length,
      confirmedBookingsCount: confirmedBookings.length,
      refundedCount: refundedOrders.length,
      cancelledCount: cancelledOrders.length,
      monthlySeries,
      annualShop,
      annualSpa,
      annualTotal,
      estimatedPlatformFee,
      estimatedPlatformNet,
      maxMonthlyTotal,
      partnerRanking,
      maxPartnerGmv,
      onlinePct: Math.round((paymentCounts.ONLINE / totalPay) * 100),
      codPct: Math.round((paymentCounts.COD / totalPay) * 100),
      refundRatePct: orders.length
        ? Math.round((refundedOrders.length / orders.length) * 100)
        : 0,
      ledgerRows,
      unitEcon,
      contributionMarginTotal,
      netProfitAfterFixed,
      breakEvenPct,
    };
  }, [orders, bookings, spas]);

  return (
    <div className="space-y-6">
      {/* Executive BI & Revenue Sub-tab Navigation */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'revenue', label: '1. Doanh thu & Quyết toán', icon: TrendingUp },
          { id: 'funnel', label: '2. Phễu chuyển đổi (Funnel)', icon: Filter },
          { id: 'retention', label: '3. Cohort Retention & CAC/LTV', icon: Users },
          { id: 'search_gap', label: '4. Khoảng trống Tìm kiếm (Search Gap)', icon: SearchX },
          { id: 'heatmap', label: '5. Bản đồ nhiệt Nhu cầu (Heatmap)', icon: MapPin },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`admin-analytics-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {subTab !== 'revenue' ? (
        <AdminExecutiveBiPanel
          initialSection={subTab}
          onNotify={onNotify}
        />
      ) : (
        <>
          {/* 4 Executive Platform KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-5 rounded-2xl shadow-md space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">
              Tổng doanh thu năm 2026
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black tabular-nums">
            {formatCurrency(metrics.annualTotal)}
          </p>
          <p className="text-[11px] text-emerald-300 font-semibold tabular-nums">
            Hoa hồng (10%): {formatCurrency(metrics.estimatedPlatformFee)} • Ròng (7%):{' '}
            {formatCurrency(metrics.estimatedPlatformNet)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Doanh thu Pet Shop</span>
            <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-orange-600 dark:text-orange-400 tabular-nums">
            {formatCurrency(metrics.annualShop)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Thực thu đơn DELIVERED live: <strong>{formatCurrency(metrics.liveShopRevenue)}</strong> ({metrics.deliveredCount} đơn)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Doanh thu Dịch vụ Spa</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 flex items-center justify-center">
              <Scissors className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-purple-600 dark:text-purple-400 tabular-nums">
            {formatCurrency(metrics.annualSpa)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Lịch hẹn đã xác nhận live: <strong>{formatCurrency(metrics.liveSpaRevenue)}</strong> ({metrics.confirmedBookingsCount} lịch)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Hoàn tiền & Tỷ lệ hủy</span>
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-600 dark:text-teal-400 tabular-nums">
            {formatCurrency(metrics.liveRefundTotal)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {metrics.refundedCount} đơn hoàn ({metrics.refundRatePct}%) • {metrics.cancelledCount} đơn hủy
          </p>
        </div>
      </div>

      {/* 12-Month Platform Revenue Column Chart */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white">
              Biểu đồ Doanh thu Toàn nền tảng theo 12 Tháng (2026)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tổng hợp doanh thu bán hàng Pet Shop và đặt lịch Spa toàn hệ thống (tự động cộng đơn DELIVERED & lịch CONFIRMED thực tế vào tháng hiện tại).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <span className="w-3 h-3 rounded-sm bg-orange-500" /> Pet Shop
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
              <span className="w-3 h-3 rounded-sm bg-purple-500" /> Dịch vụ Spa
            </span>
          </div>
        </div>

        {/* Chart Area */}
        <div className="pt-4 overflow-x-auto">
          <div className="min-w-[540px] h-64 flex items-end justify-between gap-2 sm:gap-3 px-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            {metrics.monthlySeries.map((m) => {
              const totalPct = Math.max(8, Math.round((m.total / metrics.maxMonthlyTotal) * 100));
              const shopRatio = Math.round((m.shop / m.total) * 100);
              const spaRatio = 100 - shopRatio;
              const isHovered = hoveredMonth === m.month;

              return (
                <div
                  key={m.month}
                  onMouseEnter={() => setHoveredMonth(m.month)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group"
                >
                  {/* Hover Tooltip */}
                  {isHovered && (
                    <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white text-[11px] rounded-xl px-3 py-2 shadow-xl whitespace-nowrap pointer-events-none space-y-0.5">
                      <p className="font-black text-amber-300">
                        {m.month}/2026 {m.isCurrentMonth ? '(Tháng này)' : ''}
                      </p>
                      <p>Tổng: {formatCurrency(m.total)}</p>
                      <p className="text-orange-300">Shop: {formatCurrency(m.shop)}</p>
                      <p className="text-purple-300">Spa: {formatCurrency(m.spa)}</p>
                    </div>
                  )}

                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1 tabular-nums">
                    {formatShortM(m.total)}
                  </span>

                  <div
                    className={`w-full max-w-[34px] rounded-t-xl overflow-hidden flex flex-col justify-end transition-all duration-300 ${
                      m.isCurrentMonth
                        ? 'ring-2 ring-orange-500 ring-offset-2 dark:ring-offset-slate-800'
                        : 'opacity-90 group-hover:opacity-100'
                    }`}
                    style={{ height: `${totalPct}%` }}
                  >
                    <div
                      className="w-full bg-purple-500 transition-all"
                      style={{ height: `${spaRatio}%` }}
                    />
                    <div
                      className="w-full bg-gradient-to-t from-orange-600 to-orange-400 transition-all"
                      style={{ height: `${shopRatio}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="min-w-[540px] flex justify-between gap-2 sm:gap-3 px-2 pt-2">
            {metrics.monthlySeries.map((m) => (
              <span
                key={m.month}
                className={`flex-1 text-center text-xs font-bold ${
                  m.isCurrentMonth
                    ? 'text-orange-600 dark:text-orange-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {m.month}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom 2-Column Insights: Partner Ranking + Payment Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Partner / Shop Ranking */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Hiệu suất Doanh thu theo Cửa hàng / Đối tác (Live Orders)
            </h3>
            <span className="text-xs text-slate-400">
              {metrics.partnerRanking.length} cửa hàng
            </span>
          </div>

          <div className="space-y-3.5">
            {metrics.partnerRanking.map((partner, idx) => {
              const widthPct = Math.max(6, Math.round((partner.gmv / metrics.maxPartnerGmv) * 100));
              return (
                <div key={partner.name} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100">
                      <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 text-[11px] font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <Store className="w-3.5 h-3.5 text-purple-500" />
                      <span>{partner.name}</span>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span className="text-slate-400">
                        {partner.orderCount} đơn ({partner.deliveredCount} xong
                        {partner.refundCount > 0 ? `, ${partner.refundCount} hoàn` : ''})
                      </span>
                      <strong className="text-orange-600 dark:text-orange-400">
                        {formatCurrency(partner.gmv)}
                      </strong>
                    </div>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-purple-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment Method & Share Summary */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-sky-500" />
            Tỷ trọng Kênh & Thanh toán
          </h3>

          <div className="space-y-3 text-xs">
            <div className="space-y-1.5">
              <div className="flex justify-between font-bold">
                <span className="text-slate-600 dark:text-slate-300">Thanh toán Online (VNPAY/MoMo)</span>
                <span className="text-sky-600 tabular-nums">{metrics.onlinePct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-500"
                  style={{ width: `${metrics.onlinePct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between font-bold">
                <span className="text-slate-600 dark:text-slate-300">Thanh toán khi nhận hàng (COD)</span>
                <span className="text-orange-600 tabular-nums">{metrics.codPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-orange-500"
                  style={{ width: `${metrics.codPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 space-y-2 text-xs">
            <p className="font-bold text-slate-700 dark:text-slate-200">Cơ cấu doanh thu năm 2026</p>
            <div className="flex justify-between text-slate-500">
              <span>Pet Shop:</span>
              <strong className="text-orange-600">
                {Math.round((metrics.annualShop / Math.max(metrics.annualTotal, 1)) * 100)}%
              </strong>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Dịch vụ Spa & Thú y:</span>
              <strong className="text-purple-600">
                {Math.round((metrics.annualSpa / Math.max(metrics.annualTotal, 1)) * 100)}%
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* CHECKPOINT 3 — SECTION II. PRICE: UNIT ECONOMICS, BREAK-EVEN (77 ORDERS) & SETTLEMENT LEDGER */}
      <div
        data-testid="admin-unit-economics-panel"
        className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-orange-500" />
              <span>Hạch toán Hoa hồng (10% = 7% ròng + 3% voucher) &amp; Điểm hòa vốn</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chỉ ghi nhận từ các ca khám đã <strong>Trả bé về chủ</strong> và đơn Pet Shop đã{' '}
              <strong>DELIVERED</strong> • Chi phí cố định 1.000.000₫/tháng • Biến đổi 8.000₫/đơn.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
            Mốc hòa vốn: {UNIT_ECONOMICS.TARGET_BREAK_EVEN_ORDERS} đơn/tháng
          </span>
        </div>

        {/* 4 Live Unit Economics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-1">
            <p className="text-[11px] font-bold text-slate-500">GMV Giao dịch hoàn tất (Live)</p>
            <p
              data-testid="admin-live-gmv"
              className="text-xl font-black text-slate-900 dark:text-white tabular-nums"
            >
              {formatCurrency(metrics.unitEcon.listedGmv)}
            </p>
            <p className="text-[11px] text-slate-400">
              {metrics.unitEcon.completedTxCount} ca/đơn hoàn tất
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 space-y-1">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              Doanh thu ròng gộp Petosory (7%)
            </p>
            <p
              data-testid="admin-platform-gross-net"
              className="text-xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums"
            >
              {formatCurrency(metrics.unitEcon.platformGrossNet)}
            </p>
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
              Tổng hoa hồng: {formatCurrency(metrics.unitEcon.totalCommission)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-1">
            <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
              Quỹ Voucher khách đã dùng (3%–8%)
            </p>
            <p
              data-testid="admin-voucher-fund-used"
              className="text-xl font-black text-amber-700 dark:text-amber-400 tabular-nums"
            >
              {formatCurrency(metrics.unitEcon.voucherFundUsed)}
            </p>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80 tabular-nums">
              Chi phí biến đổi: {formatCurrency(metrics.unitEcon.variableCostTotal)}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-800/60 space-y-1">
            <p className="text-[11px] font-bold text-sky-800 dark:text-sky-300">
              Phải trả Đối tác Spa / Shop (90%)
            </p>
            <p
              data-testid="admin-partner-payout-total"
              className="text-xl font-black text-sky-700 dark:text-sky-400 tabular-nums"
            >
              {formatCurrency(metrics.unitEcon.partnerPayoutTotal)}
            </p>
            <p className="text-[11px] text-sky-700/80 dark:text-sky-300/80 tabular-nums">
              Chờ chi: {formatCurrency(metrics.unitEcon.partnerPending)} • Đã chi:{' '}
              {formatCurrency(metrics.unitEcon.partnerSettled)}
            </p>
          </div>
        </div>

        {/* Break-Even Progress Bar (77 orders / month) */}
        <div
          data-testid="admin-breakeven-bar"
          className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold">
              Tiến độ Điểm hòa vốn tháng (Q_BEP = {UNIT_ECONOMICS.TARGET_BREAK_EVEN_ORDERS} đơn)
            </span>
            <span className="font-mono font-bold text-orange-300 tabular-nums">
              {metrics.unitEcon.completedTxCount} / {UNIT_ECONOMICS.TARGET_BREAK_EVEN_ORDERS} đơn (
              {metrics.breakEvenPct}%)
            </span>
          </div>
          <div className="h-3 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-500"
              style={{
                width: `${Math.max(metrics.breakEvenPct, metrics.unitEcon.completedTxCount > 0 ? 4 : 0)}%`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 tabular-nums">
            <span>
              Biên đóng góp (CM):{' '}
              <strong className="text-white">{formatCurrency(metrics.contributionMarginTotal)}</strong>
            </span>
            <span>
              Chi phí cố định (FC):{' '}
              <strong className="text-white">{formatCurrency(UNIT_ECONOMICS.FIXED_COST_MONTHLY)}</strong>
            </span>
            <span>
              Lợi nhuận ròng hiện tại:{' '}
              <strong
                className={
                  metrics.netProfitAfterFixed >= 0 ? 'text-emerald-400' : 'text-amber-300'
                }
              >
                {metrics.netProfitAfterFixed >= 0 ? '+' : ''}
                {formatCurrency(metrics.netProfitAfterFixed)}
              </strong>
            </span>
          </div>
        </div>

        {/* Settlement Ledger: Admin confirms payout to Spa / Shop */}
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-700">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-sky-500" />
              <span>Sổ Đối soát &amp; Chi trả Đối tác ({metrics.ledgerRows.length} giao dịch hoàn tất)</span>
            </h4>
          </div>

          {metrics.ledgerRows.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              Chưa có ca khám hoàn tất (Đã trả bé) hoặc đơn hàng DELIVERED nào cần đối soát.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                    <th className="py-2 pr-3">Mã &amp; Đối tác</th>
                    <th className="py-2 pr-3">Kênh TT</th>
                    <th className="py-2 pr-3 text-right">Niêm yết</th>
                    <th className="py-2 pr-3 text-right">Voucher</th>
                    <th className="py-2 pr-3 text-right">Sàn giữ (7%)</th>
                    <th className="py-2 pr-3 text-right">Trả đối tác</th>
                    <th className="py-2 text-right">Đối soát</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                  {metrics.ledgerRows.map((row) => {
                    const key = `${row.type}-${row.id}`;
                    return (
                      <tr key={key} data-testid={`admin-settlement-row-${row.id}`}>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-orange-600">
                              {row.displayCode}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 font-bold text-slate-600 dark:text-slate-300">
                              {row.fin.tierLabel}
                            </span>
                          </div>
                          <div className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                            {row.partnerName}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-[11px] text-slate-500">{row.paymentLabel}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(row.fin.listedPrice)}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-amber-600">
                          -{formatCurrency(row.fin.customerDiscount)}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-600 font-bold">
                          +{formatCurrency(row.fin.platformGrossNet)}
                        </td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-sky-600 dark:text-sky-400 font-black">
                          {row.isDeposit ? (
                            <div>
                              <span>0 ₫</span>
                              <span className="block text-[9.5px] font-semibold text-slate-400">
                                Spa thu {formatCurrency(row.fin.partnerPayout)} tại quầy
                              </span>
                            </div>
                          ) : (
                            formatCurrency(row.fin.partnerPayout)
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          {row.settlementStatus === 'SETTLED' ? (
                            <span
                              data-testid={`admin-settled-badge-${row.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {row.isDeposit
                                ? 'Đã thu hoa hồng qua cọc'
                                : `Đã chi (${row.settlementRef || 'OK'})`}
                            </span>
                          ) : (
                            <button
                              type="button"
                              data-testid={`admin-settle-btn-${row.id}`}
                              disabled={settlingKey === key}
                              onClick={() => handleSettlePayout(row)}
                              className="px-2.5 py-1 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer transition-colors whitespace-nowrap"
                            >
                              {settlingKey === key ? 'Đang xử lý...' : 'Xác nhận đã chuyển khoản'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Partner Commission Tier & Sponsored Pin Management (10% / 12% / 15%) */}
        {spas.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-700">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-500" />
                <span>Cấu hình Bậc Hoa hồng &amp; Ghim ưu tiên (Sponsored Pins)</span>
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cơ sở nâng lên bậc 12% (Plus) hoặc 15% (VIP) sẽ được ưu tiên hiển thị và tặng khách mức giảm web cao hơn (5%–8%) trong khi Petosory vẫn giữ nguyên 7% doanh thu ròng.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {spas.slice(0, 6).map((spa) => {
                const currentTier = getCommissionTier(spa.commissionTier || 'standard');
                return (
                  <div
                    key={spa.id}
                    data-testid={`admin-spa-tier-card-${spa.id}`}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {spa.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Giảm web: <strong>{Math.round(currentTier.maxWebDiscountRate * 100)}%</strong> • Đối tác nhận:{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {Math.round(currentTier.partnerRate * 100)}%
                        </strong>
                      </p>
                    </div>
                    <select
                      data-testid={`admin-spa-tier-select-${spa.id}`}
                      value={currentTier.id}
                      disabled={updatingSpaId === spa.id}
                      onChange={(e) => handleChangeSpaTier(spa, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
                    >
                      {COMMISSION_TIER_LIST.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};

export default AdminPlatformAnalytics;
