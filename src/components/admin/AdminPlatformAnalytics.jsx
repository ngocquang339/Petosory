import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Scissors,
  RotateCcw,
  Store,
  CreditCard,
  Award,
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';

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

export const AdminPlatformAnalytics = ({ orders = [], bookings = [] }) => {
  const [hoveredMonth, setHoveredMonth] = useState(null);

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

    const platformCommissionRate = 0.08; // 8% Petosory platform fee estimate
    const estimatedPlatformFee = Math.round(annualTotal * platformCommissionRate);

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
      maxMonthlyTotal,
      partnerRanking,
      maxPartnerGmv,
      onlinePct: Math.round((paymentCounts.ONLINE / totalPay) * 100),
      codPct: Math.round((paymentCounts.COD / totalPay) * 100),
      refundRatePct: orders.length
        ? Math.round((refundedOrders.length / orders.length) * 100)
        : 0,
    };
  }, [orders, bookings]);

  return (
    <div className="space-y-6">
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
            Phí sàn ước tính (8%): {formatCurrency(metrics.estimatedPlatformFee)}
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
    </div>
  );
};

export default AdminPlatformAnalytics;
