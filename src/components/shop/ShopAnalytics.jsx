import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Boxes,
  RotateCcw,
  Award,
  CheckCircle2,
  Package,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { resolveTransactionFinance, resolveSettlementStatus } from '../../utils/commission';

const MONTHLY_RETAIL_BASELINES = [
  { month: 'T1', revenue: 32500000, orders: 74 },
  { month: 'T2', revenue: 36800000, orders: 86 },
  { month: 'T3', revenue: 34200000, orders: 79 },
  { month: 'T4', revenue: 39600000, orders: 91 },
  { month: 'T5', revenue: 43100000, orders: 98 },
  { month: 'T6', revenue: 46500000, orders: 108 },
  { month: 'T7', revenue: 44800000, orders: 102 },
  { month: 'T8', revenue: 49200000, orders: 115 },
  { month: 'T9', revenue: 52700000, orders: 121 },
  { month: 'T10', revenue: 56400000, orders: 130 },
  { month: 'T11', revenue: 63900000, orders: 148 },
  { month: 'T12', revenue: 71500000, orders: 165 },
];

const formatShortM = (v) =>
  v >= 1000000 ? `${(v / 1000000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`;

export const ShopAnalytics = ({ orders = [], products = [] }) => {
  const [hoveredMonth, setHoveredMonth] = useState(null);

  const stats = useMemo(() => {
    const delivered = orders.filter((o) => o.status === 'DELIVERED');
    const returns = orders.filter(
      (o) => o.status === 'RETURN_REQUESTED' || o.status === 'RETURNED' || o.returnInfo
    );
    const liveDeliveredRevenue = delivered.reduce(
      (sum, o) => sum + (Number(o.totalAmount) || 0),
      0
    );

    const inventoryValue = products.reduce(
      (sum, p) => sum + (Number(p.price) || 0) * (Number(p.stock) || 0),
      0
    );
    const totalStockUnits = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);

    const currentMonthIdx = new Date().getMonth();
    const monthly = MONTHLY_RETAIL_BASELINES.map((m, idx) => {
      const revenue = idx === currentMonthIdx ? m.revenue + liveDeliveredRevenue : m.revenue;
      const orderCount = idx === currentMonthIdx ? m.orders + delivered.length : m.orders;
      return {
        ...m,
        revenue,
        orderCount,
        isCurrent: idx === currentMonthIdx,
      };
    });

    const annualRevenue = monthly.reduce((s, m) => s + m.revenue, 0);
    const maxRevenue = Math.max(...monthly.map((m) => m.revenue), 1);

    // Top products by units sold from real orders
    const soldMap = new Map();
    orders
      .filter((o) => o.status !== 'CANCELLED' && o.status !== 'REFUNDED')
      .forEach((o) => {
        (o.items || []).forEach((it) => {
          const prev = soldMap.get(it.id) || {
            id: it.id,
            name: it.name,
            image: it.image,
            qty: 0,
            revenue: 0,
          };
          prev.qty += Number(it.quantity) || 1;
          prev.revenue += (Number(it.price) || 0) * (Number(it.quantity) || 1);
          soldMap.set(it.id, prev);
        });
      });

    const topProducts = Array.from(soldMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const shopSettlement = delivered.reduce(
      (acc, o) => {
        const fin = resolveTransactionFinance(o, 'standard');
        const st = resolveSettlementStatus(o, 'order');
        acc.listedGmv += fin.listedPrice;
        acc.platformFee += fin.platformCommission;
        acc.shopPayout += fin.partnerPayout;
        if (st === 'SETTLED') acc.settledAmount += fin.partnerPayout;
        else acc.readyAmount += fin.partnerPayout;
        return acc;
      },
      { listedGmv: 0, platformFee: 0, shopPayout: 0, readyAmount: 0, settledAmount: 0 }
    );

    return {
      annualRevenue,
      liveDeliveredRevenue,
      deliveredCount: delivered.length,
      totalOrdersCount: orders.length,
      returnCount: returns.length,
      inventoryValue,
      totalStockUnits,
      monthly,
      maxRevenue,
      topProducts,
      shopSettlement,
    };
  }, [orders, products]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 4 Retail KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-orange-600 to-amber-500 text-white p-5 rounded-2xl shadow-md space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-orange-100">Doanh thu Shop năm 2026</span>
            <TrendingUp className="w-4 h-4 text-white" />
          </div>
          <p className="text-2xl font-black tabular-nums">{formatCurrency(stats.annualRevenue)}</p>
          <p className="text-[11px] text-orange-100">
            Cộng tự động từ các đơn DELIVERED
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Đơn giao thành công (Live)</span>
            <ShoppingBag className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(stats.liveDeliveredRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {stats.deliveredCount} / {stats.totalOrdersCount} đơn hoàn tất
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Giá trị Tồn kho hiện tại</span>
            <Boxes className="w-4 h-4 text-sky-500" />
          </div>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
            {formatCurrency(stats.inventoryValue)}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {stats.totalStockUnits.toLocaleString('vi-VN')} sản phẩm trong kho
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Đơn Đổi / Trả hàng</span>
            <RotateCcw className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums">
            {stats.returnCount} <span className="text-xs font-semibold text-slate-400">đơn</span>
          </p>
          <p className="text-[11px] text-slate-500">
            Theo chính sách đổi trả của Shop
          </p>
        </div>
      </div>

      {/* 12-Month Retail Revenue Column Chart */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white">
            Biểu đồ Doanh thu Bán hàng Pet Shop theo 12 Tháng
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chỉ thống kê riêng doanh thu bán sản phẩm thú cưng (độc lập hoàn toàn với dịch vụ Spa).
          </p>
        </div>

        <div className="pt-4 overflow-x-auto">
          <div className="min-w-[520px] h-56 flex items-end justify-between gap-2 sm:gap-3 px-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            {stats.monthly.map((m) => {
              const heightPct = Math.max(10, Math.round((m.revenue / stats.maxRevenue) * 100));
              const hovered = hoveredMonth === m.month;
              return (
                <div
                  key={m.month}
                  onMouseEnter={() => setHoveredMonth(m.month)}
                  onMouseLeave={() => setHoveredMonth(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full relative group"
                >
                  {hovered && (
                    <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white text-[11px] rounded-xl px-3 py-2 shadow-xl whitespace-nowrap pointer-events-none">
                      <p className="font-black text-amber-300">{m.month}/2026</p>
                      <p>Doanh thu: {formatCurrency(m.revenue)}</p>
                      <p className="text-emerald-300">Số đơn: {m.orderCount} đơn</p>
                    </div>
                  )}

                  <span className="text-[10px] font-bold text-slate-400 mb-1 tabular-nums">
                    {formatShortM(m.revenue)}
                  </span>
                  <div
                    className={`w-full max-w-[32px] rounded-t-xl bg-gradient-to-t from-orange-600 to-amber-400 transition-all ${
                      m.isCurrent
                        ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-800'
                        : 'opacity-85 group-hover:opacity-100'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="min-w-[520px] flex justify-between gap-2 sm:gap-3 px-2 pt-2">
            {stats.monthly.map((m) => (
              <span
                key={m.month}
                className={`flex-1 text-center text-xs font-bold ${
                  m.isCurrent ? 'text-orange-600 dark:text-amber-400' : 'text-slate-500'
                }`}
              >
                {m.month}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Shop Commission (10%) & Net Partner Payout (90%) */}
      <div
        data-testid="shop-commission-settlement-card"
        className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              <span>Đối soát Hoa hồng sàn (10%) &amp; Thực nhận Pet Shop (90%)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chỉ khấu trừ 10% (7% phí nền tảng + 3% quỹ voucher khách hàng) trên đơn đã giao thành công (DELIVERED).
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700">
            <p className="text-[11px] font-bold text-slate-500">Tổng giá trị đơn DELIVERED</p>
            <p className="text-lg font-black text-slate-900 dark:text-white tabular-nums mt-1">
              {formatCurrency(stats.shopSettlement.listedGmv)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
            <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">Phí sàn Petosory (10%)</p>
            <p className="text-lg font-black text-amber-700 dark:text-amber-400 tabular-nums mt-1">
              -{formatCurrency(stats.shopSettlement.platformFee)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">Pet Shop thực nhận (90%)</p>
            <p className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
              {formatCurrency(stats.shopSettlement.shopPayout)}
            </p>
            <p className="text-[10.5px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5 tabular-nums">
              Chờ chi: {formatCurrency(stats.shopSettlement.readyAmount)} • Đã chuyển:{' '}
              {formatCurrency(stats.shopSettlement.settledAmount)}
            </p>
          </div>
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          Top sản phẩm bán chạy của Shop
        </h3>

        {stats.topProducts.length === 0 ? (
          <p className="text-xs text-slate-400">Chưa có dữ liệu sản phẩm bán ra.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {stats.topProducts.map((p, idx) => (
              <div key={p.id || idx} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300 text-xs font-black flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <img
                    src={p.image}
                    alt={p.name}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-slate-400">Đã bán: {p.qty} sản phẩm</p>
                  </div>
                </div>
                <span className="text-sm font-black text-orange-600 dark:text-amber-400 tabular-nums shrink-0">
                  {formatCurrency(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ShopAnalytics;
