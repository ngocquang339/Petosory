import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Users,
  Wallet,
  Receipt,
  BarChart3,
  PieChart,
  Award,
  Calendar,
  Repeat,
  PawPrint,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency, assignSpaBookingCodes, formatBookingCode } from '@/shared/utils/helpers';
import {
  getCommissionTier,
  resolveTransactionFinance,
  resolveSettlementStatus,
} from '@/shared/utils/commission';

const MONTHS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];

// Baseline realistic monthly Spa financial & customer history per year (unit: VND)
const BASELINE_YEAR_DATA = {
  2026: {
    growthVsPrev: 18.4,
    monthly: [
      { month: 1, revenue: 46500000, expense: 15800000, newCustomers: 48, returningCustomers: 82 },
      { month: 2, revenue: 58200000, expense: 18900000, newCustomers: 64, returningCustomers: 98 },
      { month: 3, revenue: 44800000, expense: 15200000, newCustomers: 44, returningCustomers: 86 },
      { month: 4, revenue: 51400000, expense: 16800000, newCustomers: 52, returningCustomers: 95 },
      { month: 5, revenue: 54900000, expense: 17600000, newCustomers: 57, returningCustomers: 102 },
      { month: 6, revenue: 61200000, expense: 19400000, newCustomers: 63, returningCustomers: 112 },
      { month: 7, revenue: 57800000, expense: 18500000, newCustomers: 58, returningCustomers: 108 },
      { month: 8, revenue: 63500000, expense: 20100000, newCustomers: 66, returningCustomers: 118 },
      { month: 9, revenue: 59400000, expense: 19000000, newCustomers: 60, returningCustomers: 115 },
      { month: 10, revenue: 66800000, expense: 20900000, newCustomers: 68, returningCustomers: 126 },
      { month: 11, revenue: 72400000, expense: 22400000, newCustomers: 74, returningCustomers: 135 },
      { month: 12, revenue: 84600000, expense: 25800000, newCustomers: 88, returningCustomers: 152 },
    ],
  },
  2025: {
    growthVsPrev: 14.2,
    monthly: [
      { month: 1, revenue: 39200000, expense: 13800000, newCustomers: 40, returningCustomers: 68 },
      { month: 2, revenue: 48600000, expense: 16100000, newCustomers: 51, returningCustomers: 80 },
      { month: 3, revenue: 38400000, expense: 13500000, newCustomers: 38, returningCustomers: 71 },
      { month: 4, revenue: 43200000, expense: 14700000, newCustomers: 44, returningCustomers: 78 },
      { month: 5, revenue: 46800000, expense: 15600000, newCustomers: 47, returningCustomers: 84 },
      { month: 6, revenue: 51200000, expense: 16900000, newCustomers: 52, returningCustomers: 91 },
      { month: 7, revenue: 49500000, expense: 16400000, newCustomers: 49, returningCustomers: 89 },
      { month: 8, revenue: 53800000, expense: 17500000, newCustomers: 55, returningCustomers: 96 },
      { month: 9, revenue: 50400000, expense: 16600000, newCustomers: 51, returningCustomers: 94 },
      { month: 10, revenue: 56900000, expense: 18400000, newCustomers: 58, returningCustomers: 103 },
      { month: 11, revenue: 61500000, expense: 19600000, newCustomers: 62, returningCustomers: 110 },
      { month: 12, revenue: 71800000, expense: 22500000, newCustomers: 73, returningCustomers: 124 },
    ],
  },
  2024: {
    growthVsPrev: 9.8,
    monthly: [
      { month: 1, revenue: 34000000, expense: 12400000, newCustomers: 36, returningCustomers: 54 },
      { month: 2, revenue: 41500000, expense: 14200000, newCustomers: 44, returningCustomers: 64 },
      { month: 3, revenue: 33200000, expense: 12100000, newCustomers: 34, returningCustomers: 58 },
      { month: 4, revenue: 37800000, expense: 13200000, newCustomers: 38, returningCustomers: 65 },
      { month: 5, revenue: 40600000, expense: 14000000, newCustomers: 42, returningCustomers: 69 },
      { month: 6, revenue: 44900000, expense: 15100000, newCustomers: 46, returningCustomers: 76 },
      { month: 7, revenue: 42800000, expense: 14600000, newCustomers: 43, returningCustomers: 74 },
      { month: 8, revenue: 46200000, expense: 15400000, newCustomers: 48, returningCustomers: 80 },
      { month: 9, revenue: 44100000, expense: 14900000, newCustomers: 45, returningCustomers: 79 },
      { month: 10, revenue: 49600000, expense: 16300000, newCustomers: 51, returningCustomers: 87 },
      { month: 11, revenue: 53400000, expense: 17400000, newCustomers: 54, returningCustomers: 93 },
      { month: 12, revenue: 62200000, expense: 19900000, newCustomers: 64, returningCustomers: 105 },
    ],
  },
};

const SERVICE_REVENUE_SHARES = [
  { id: 'bath', name: 'Tắm spa & Sục ozon', share: 0.34, color: '#f97316', bgClass: 'bg-orange-500' },
  { id: 'groom', name: 'Cắt tỉa tạo kiểu Hàn Quốc', share: 0.27, color: '#8b5cf6', bgClass: 'bg-violet-500' },
  { id: 'vet', name: 'Khám & Chăm sóc Thú y', share: 0.17, color: '#10b981', bgClass: 'bg-emerald-500' },
  { id: 'hotel', name: 'Khách sạn thú cưng', share: 0.13, color: '#0ea5e9', bgClass: 'bg-sky-500' },
  { id: 'retail', name: 'Bán lẻ hạt & Phụ kiện tại quầy', share: 0.09, color: '#f59e0b', bgClass: 'bg-amber-500' },
];

const PET_BREED_SPLIT = [
  { label: 'Chó cảnh (Poodle, Corgi, Phốc sóc...)', pct: 58, color: 'bg-orange-500' },
  { label: 'Mèo cảnh (ALN, Ba Tư, Munchkin...)', pct: 36, color: 'bg-sky-500' },
  { label: 'Thú cưng khác (Hamster, Thỏ...)', pct: 6, color: 'bg-emerald-500' },
];

const TOP_VIP_CUSTOMERS = [
  { name: 'Nguyễn Thị Hương', pet: 'Mochi • Mèo ALN', visits: 18, spent: 6450000 },
  { name: 'Trần Minh Quân', pet: 'Milo • Corgi', visits: 15, spent: 5820000 },
  { name: 'Lê Thảo Vy', pet: 'Kem • Poodle Toy', visits: 14, spent: 5240000 },
  { name: 'Phạm Đức Anh', pet: 'Bơ • Golden Retriever', visits: 11, spent: 4890000 },
  { name: 'Đỗ Ngọc Linh', pet: 'Bông • Bichon Frise', visits: 10, spent: 4120000 },
];

const formatTrieu = (vnd) => {
  const tr = vnd / 1000000;
  return `${tr.toFixed(tr >= 100 ? 0 : 1).replace('.', ',')}tr`;
};

// Parse both ISO timestamps and Vietnamese DD/MM/YYYY HH:MM order dates safely
const parseFlexibleDate = (order) => {
  const isoCandidate = order.deliveredAt || order.createdAt;
  if (isoCandidate) {
    const d = new Date(isoCandidate);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const raw = String(order.orderDate || '');
  const match = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    const [, dd, mm, yyyy] = match;
    const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
};

export const OwnerAnalytics = ({ bookings = [], orders = [], spa = null }) => {
  const [selectedYear, setSelectedYear] = useState(2026);
  const [showExpenseOverlay, setShowExpenseOverlay] = useState(true);
  const [activeMonthIdx, setActiveMonthIdx] = useState(11); // Default highlight peak month T12
  const [activeServiceId, setActiveServiceId] = useState(null);
  const [activeCustomerMonthIdx, setActiveCustomerMonthIdx] = useState(11);

  // Merge live bookings from Owner Dashboard into the selected year's monthly revenue
  const analytics = useMemo(() => {
    const yearPack = BASELINE_YEAR_DATA[selectedYear] || BASELINE_YEAR_DATA[2026];
    const monthly = yearPack.monthly.map((m) => ({
      ...m,
      liveBookingRevenue: 0,
      liveBookingCount: 0,
    }));

    let confirmedCount = 0;
    let pendingCount = 0;
    let cancelledCount = 0;

    bookings.forEach((b) => {
      if (b.status === 'CONFIRMED') confirmedCount += 1;
      else if (b.status === 'PENDING') pendingCount += 1;
      else if (b.status === 'CANCELLED') cancelledCount += 1;

      if (b.status === 'CANCELLED') return;
      const dateStr = b.bookingDate || b.createdAt;
      const parsed = dateStr ? new Date(dateStr) : null;
      if (parsed && !Number.isNaN(parsed.getTime()) && parsed.getFullYear() === selectedYear) {
        const mIdx = parsed.getMonth();
        if (monthly[mIdx]) {
          const price = Number(b.price) || 0;
          monthly[mIdx].revenue += price;
          monthly[mIdx].liveBookingRevenue += price;
          monthly[mIdx].liveBookingCount += 1;
          monthly[mIdx].returningCustomers += 1;
        }
      }
    });

    // Also include DELIVERED retail shop orders into monthly revenue & track live retail total
    let deliveredShopRevenue = 0;
    let deliveredShopCount = 0;
    orders.forEach((o) => {
      if (o.status !== 'DELIVERED') return;
      const parsed = parseFlexibleDate(o);
      if (parsed && parsed.getFullYear() === selectedYear) {
        const mIdx = parsed.getMonth();
        const amt = Number(o.totalAmount) || 0;
        if (monthly[mIdx]) {
          monthly[mIdx].revenue += amt;
          monthly[mIdx].returningCustomers += 1;
        }
        deliveredShopRevenue += amt;
        deliveredShopCount += 1;
      }
    });

    const totalRevenue = monthly.reduce((sum, m) => sum + m.revenue, 0);
    const totalExpense = monthly.reduce((sum, m) => sum + m.expense, 0);
    const totalProfit = totalRevenue - totalExpense;
    const profitMargin = totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : '0.0';

    const totalNewCustomers = monthly.reduce((sum, m) => sum + m.newCustomers, 0);
    const totalReturningCustomers = monthly.reduce((sum, m) => sum + m.returningCustomers, 0);
    const totalVisits = totalNewCustomers + totalReturningCustomers;
    const retentionRate = totalVisits > 0 ? Math.round((totalReturningCustomers / totalVisits) * 100) : 0;
    const avgOrderValue = totalVisits > 0 ? Math.round(totalRevenue / totalVisits) : 0;

    let peakMonthIdx = 0;
    monthly.forEach((m, idx) => {
      if (m.revenue > monthly[peakMonthIdx].revenue) peakMonthIdx = idx;
    });

    const maxRevenue = Math.max(...monthly.map((m) => m.revenue), 10000000);
    const yAxisCeiling = Math.ceil(maxRevenue / 20000000) * 20000000;

    const maxMonthlyCustomers = Math.max(
      ...monthly.map((m) => m.newCustomers + m.returningCustomers),
      50
    );

    const services = SERVICE_REVENUE_SHARES.map((s) => ({
      ...s,
      amount: Math.round(totalRevenue * s.share),
      percent: Math.round(s.share * 100),
    }));

    const coded = assignSpaBookingCodes(bookings);
    const tierInfo = getCommissionTier(spa?.commissionTier || 'standard');
    const settlementRows = coded
      .filter((b) => b.status !== 'CANCELLED')
      .map((b) => {
        const fin = resolveTransactionFinance(b, tierInfo.id);
        const st = resolveSettlementStatus(b, 'booking');
        return {
          booking: b,
          code: formatBookingCode(b, coded),
          fin,
          settlementStatus: st,
        };
      });

    const completedRows = settlementRows.filter(
      (r) => r.settlementStatus === 'READY_FOR_PAYOUT' || r.settlementStatus === 'SETTLED'
    );
    const settlementSummary = completedRows.reduce(
      (acc, r) => {
        acc.listedGmv += r.fin.listedPrice;
        acc.platformFee += r.fin.platformCommission;
        acc.partnerPayout += r.fin.partnerPayout;
        const isDeposit = r.booking.paymentMethod === 'DEPOSIT_VIETQR';
        if (r.settlementStatus === 'SETTLED') acc.settledAmount += r.fin.partnerPayout;
        else if (!isDeposit) acc.readyAmount += r.fin.partnerPayout;
        return acc;
      },
      { listedGmv: 0, platformFee: 0, partnerPayout: 0, readyAmount: 0, settledAmount: 0 }
    );

    return {
      monthly,
      totalRevenue,
      totalExpense,
      totalProfit,
      profitMargin,
      totalNewCustomers,
      totalReturningCustomers,
      totalVisits,
      retentionRate,
      avgOrderValue,
      peakMonthIdx,
      yAxisCeiling,
      maxMonthlyCustomers,
      growthVsPrev: yearPack.growthVsPrev,
      services,
      deliveredShopRevenue,
      deliveredShopCount,
      tierInfo,
      settlementRows,
      completedCount: completedRows.length,
      settlementSummary,
      bookingStatusCounts: {
        confirmed: confirmedCount,
        pending: pendingCount,
        cancelled: cancelledCount,
        total: bookings.length,
      },
    };
  }, [selectedYear, bookings, orders, spa?.commissionTier]);

  const focusedMonth = analytics.monthly[activeMonthIdx] || analytics.monthly[0];
  const prevMonth = activeMonthIdx > 0 ? analytics.monthly[activeMonthIdx - 1] : null;
  const momChange =
    prevMonth && prevMonth.revenue > 0
      ? (((focusedMonth.revenue - prevMonth.revenue) / prevMonth.revenue) * 100).toFixed(1)
      : null;

  const focusedCustomerMonth =
    analytics.monthly[activeCustomerMonthIdx] || analytics.monthly[0];

  const focusedService =
    analytics.services.find((s) => s.id === activeServiceId) || analytics.services[0];

  // Donut SVG geometry (radius 64, circumference ~402.12, starting at 12 o'clock)
  const donutRadius = 64;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let cumulativeShare = 0;
  const donutArcs = analytics.services.map((s) => {
    const dashLen = s.share * donutCircumference;
    const offset = -cumulativeShare * donutCircumference;
    cumulativeShare += s.share;
    return { ...s, dashLen, offset };
  });

  const yTicks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(analytics.yAxisCeiling * ratio));

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Toolbar: Year Filter & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Báo cáo Tài chính & Thống kê Khách hàng năm {selectedYear}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Tự động cộng dồn doanh thu từ lịch hẹn Spa và{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {analytics.deliveredShopCount} đơn Pet Shop đã giao (+{formatCurrency(analytics.deliveredShopRevenue)})
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
            {[2026, 2025, 2024].map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  selectedYear === yr
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Năm {yr}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4 Executive Financial & Customer KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng doanh thu năm {selectedYear}
            </span>
            <span className="w-8 h-8 rounded-xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(analytics.totalRevenue)}
          </p>
          <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>+{analytics.growthVsPrev}% so với năm {selectedYear - 1}</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Lợi nhuận ròng ước tính
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {formatCurrency(analytics.totalProfit)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Biên lợi nhuận: <strong className="text-slate-800 dark:text-slate-200">{analytics.profitMargin}%</strong> (Chi phí {formatTrieu(analytics.totalExpense)})
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng lượt khách & Quay lại
            </span>
            <span className="w-8 h-8 rounded-xl bg-sky-100 dark:bg-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {analytics.totalVisits.toLocaleString('vi-VN')} lượt
          </p>
          <p className="text-[11px] font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1">
            <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{analytics.retentionRate}% khách hàng quay lại</span>
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Chi tiêu TB / lượt (AOV)
            </span>
            <span className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Receipt className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(analytics.avgOrderValue)}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Tháng cao điểm: <strong className="text-orange-600 dark:text-orange-400">{MONTHS[analytics.peakMonthIdx]} ({formatTrieu(analytics.monthly[analytics.peakMonthIdx].revenue)})</strong>
          </p>
        </div>
      </div>

      {/* =====================================================================
          CHART 1: 12-MONTH ANNUAL REVENUE COLUMN CHART (Doanh thu vs Chi phí)
      ===================================================================== */}
      <div className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-orange-500" aria-hidden="true" />
              <span>Biểu đồ Tổng Doanh Thu Năm {selectedYear} theo từng tháng</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Di chuột hoặc chạm vào từng cột tháng (T1 – T12) để xem doanh thu, chi phí và lợi nhuận chi tiết
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
              <span className="w-3 h-3 rounded-sm bg-gradient-to-t from-orange-500 to-amber-400" />
              Doanh thu
            </span>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showExpenseOverlay}
                onChange={(e) => setShowExpenseOverlay(e.target.checked)}
                className="rounded accent-slate-600 cursor-pointer"
              />
              <span className="w-3 h-3 rounded-sm bg-slate-400/70 dark:bg-slate-500" />
              Hiện cột Chi phí
            </label>
          </div>
        </div>

        {/* Interactive Column Chart Area */}
        <div className="relative pt-4">
          <div className="flex gap-2 sm:gap-3">
            {/* Y-Axis Labels */}
            <div className="hidden sm:flex flex-col justify-between text-[11px] font-semibold text-slate-400 text-right pr-1 h-64 pb-6 select-none shrink-0 w-12">
              {yTicks.map((val, i) => (
                <span key={i}>{val === 0 ? '0₫' : formatTrieu(val)}</span>
              ))}
            </div>

            {/* Chart Grid & 12 Month Columns */}
            <div className="relative flex-1 overflow-x-auto pb-1">
              <div className="relative min-w-[520px] h-64 flex flex-col justify-end">
                {/* Horizontal Dashed Gridlines */}
                <div className="absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between pointer-events-none">
                  {yTicks.map((_, idx) => (
                    <div
                      key={idx}
                      className="w-full border-t border-dashed border-slate-200 dark:border-slate-700/80"
                    />
                  ))}
                </div>

                {/* 12 Month Column Buttons */}
                <div className="relative z-10 grid grid-cols-12 gap-1.5 sm:gap-2.5 h-full items-end pt-2">
                  {analytics.monthly.map((m, idx) => {
                    const revHeightPct = Math.max(4, (m.revenue / analytics.yAxisCeiling) * 100);
                    const expHeightPct = Math.max(3, (m.expense / analytics.yAxisCeiling) * 100);
                    const isFocused = activeMonthIdx === idx;
                    const isPeak = analytics.peakMonthIdx === idx;

                    return (
                      <button
                        key={m.month}
                        type="button"
                        onMouseEnter={() => setActiveMonthIdx(idx)}
                        onFocus={() => setActiveMonthIdx(idx)}
                        onClick={() => setActiveMonthIdx(idx)}
                        aria-label={`Tháng ${m.month}: Doanh thu ${formatCurrency(m.revenue)}`}
                        className="group h-full flex flex-col items-center justify-end gap-1.5 focus-visible:outline-2 focus-visible:outline-orange-500 rounded-xl cursor-pointer"
                      >
                        {/* Value Label Above Bar */}
                        <span
                          className={`text-[10px] font-extrabold tabular-nums transition-colors ${
                            isFocused
                              ? 'text-orange-600 dark:text-amber-400 scale-105'
                              : isPeak
                              ? 'text-orange-500 dark:text-orange-400'
                              : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                          }`}
                        >
                          {formatTrieu(m.revenue)}
                        </span>

                        {/* Bars Pair Container */}
                        <div className="w-full flex-1 flex items-end justify-center gap-0.5 sm:gap-1 px-0.5">
                          {/* Revenue Column */}
                          <div
                            style={{
                              height: `${revHeightPct}%`,
                              transition: 'height 500ms cubic-bezier(0.34, 1.4, 0.64, 1)',
                            }}
                            className={`${
                              showExpenseOverlay ? 'w-1/2 max-w-[20px]' : 'w-3/4 max-w-[30px]'
                            } rounded-t-lg transition-all ${
                              isFocused
                                ? 'bg-gradient-to-t from-orange-600 via-orange-500 to-amber-400 shadow-md shadow-orange-500/35 ring-2 ring-orange-400/50'
                                : isPeak
                                ? 'bg-gradient-to-t from-orange-500 to-amber-400'
                                : 'bg-gradient-to-t from-orange-500/80 to-amber-400/80 group-hover:from-orange-500 group-hover:to-amber-400'
                            }`}
                          />

                          {/* Optional Expense Column */}
                          {showExpenseOverlay && (
                            <div
                              style={{
                                height: `${expHeightPct}%`,
                                transition: 'height 500ms cubic-bezier(0.34, 1.4, 0.64, 1)',
                              }}
                              className={`w-1/2 max-w-[16px] rounded-t-md transition-all ${
                                isFocused
                                  ? 'bg-slate-500 dark:bg-slate-400'
                                  : 'bg-slate-300 dark:bg-slate-600/90 group-hover:bg-slate-400'
                              }`}
                            />
                          )}
                        </div>

                        {/* X-Axis Month Label */}
                        <span
                          className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md transition-colors ${
                            isFocused
                              ? 'bg-orange-500 text-white'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {MONTHS[idx]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Focused Month Live Detail Strip (accessible on both desktop & mobile tap!) */}
          <div className="mt-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-1 rounded-xl bg-orange-500 text-white text-xs font-black">
                Tháng {focusedMonth.month}/{selectedYear}
              </span>
              {momChange !== null && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${
                    Number(momChange) >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-500'
                  }`}
                >
                  {Number(momChange) >= 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {Number(momChange) >= 0 ? `+${momChange}%` : `${momChange}%`} so với T{focusedMonth.month - 1}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Doanh thu</span>
                <strong className="text-slate-900 dark:text-white font-black">
                  {formatCurrency(focusedMonth.revenue)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Chi phí</span>
                <strong className="text-slate-700 dark:text-slate-300 font-bold">
                  {formatCurrency(focusedMonth.expense)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Lợi nhuận ròng</span>
                <strong className="text-emerald-600 dark:text-emerald-400 font-black">
                  {formatCurrency(focusedMonth.revenue - focusedMonth.expense)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-bold uppercase">Lượt khách</span>
                <strong className="text-sky-600 dark:text-sky-400 font-black">
                  {focusedMonth.newCustomers + focusedMonth.returningCustomers} lượt
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 2: SERVICE REVENUE DONUT CHART + CUSTOMER RETENTION CHART
      ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* CHART 2: Revenue by Service Category (Interactive Donut + Accessible Breakdown) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PieChart className="w-4 h-4 text-violet-500" aria-hidden="true" />
              <span>Cơ cấu Doanh thu theo Dịch vụ</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tỷ trọng đóng góp của 5 nhóm dịch vụ chủ lực trong năm {selectedYear}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
            {/* SVG Donut Chart starting at 12 o'clock (-90deg) */}
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="80"
                  cy="80"
                  r={donutRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="22"
                  className="text-slate-100 dark:text-slate-700/60"
                />
                {donutArcs.map((arc) => {
                  const isActive = activeServiceId === arc.id;
                  return (
                    <circle
                      key={arc.id}
                      cx="80"
                      cy="80"
                      r={donutRadius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isActive ? 26 : 22}
                      strokeDasharray={`${arc.dashLen} ${donutCircumference}`}
                      strokeDashoffset={arc.offset}
                      onMouseEnter={() => setActiveServiceId(arc.id)}
                      onClick={() => setActiveServiceId(arc.id)}
                      className="transition-all duration-300 cursor-pointer"
                    />
                  );
                })}
              </svg>

              {/* Center Metric Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                <span className="text-2xl font-black text-slate-900 dark:text-white leading-none">
                  {focusedService.percent}%
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-tight">
                  {focusedService.name}
                </span>
              </div>
            </div>

            {/* Accessible Direct Percentage List */}
            <div className="flex-1 w-full space-y-2.5">
              {analytics.services.map((s) => {
                const isActive = focusedService.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onMouseEnter={() => setActiveServiceId(s.id)}
                    onFocus={() => setActiveServiceId(s.id)}
                    onClick={() => setActiveServiceId(s.id)}
                    className={`w-full text-left p-2 rounded-xl transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-100 dark:bg-slate-700/70'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 truncate">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${s.bgClass}`} />
                        <span className="truncate">{s.name}</span>
                      </span>
                      <span className="font-black text-slate-900 dark:text-white shrink-0">
                        {s.percent}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          style={{ width: `${s.percent}%`, backgroundColor: s.color }}
                          className="h-full rounded-full"
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                        {formatTrieu(s.amount)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* CHART 3: Monthly Customer Growth (New vs Returning Stacked Columns) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-500" aria-hidden="true" />
                <span>Tăng trưởng Khách hàng: Mới vs. Quay lại</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Theo dõi hiệu quả giữ chân khách hàng theo từng tháng trong năm {selectedYear}
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
                Khách mới ({analytics.totalNewCustomers})
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                Quay lại ({analytics.totalReturningCustomers})
              </span>
            </div>
          </div>

          {/* 12-Month Stacked Bar Chart */}
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[460px] h-52 grid grid-cols-12 gap-1.5 sm:gap-2 items-end pt-4">
              {analytics.monthly.map((m, idx) => {
                const total = m.newCustomers + m.returningCustomers;
                const totalPct = Math.max(8, (total / analytics.maxMonthlyCustomers) * 100);
                const returningShare = total > 0 ? (m.returningCustomers / total) * 100 : 50;
                const newShare = 100 - returningShare;
                const isFocused = activeCustomerMonthIdx === idx;

                return (
                  <button
                    key={m.month}
                    type="button"
                    onMouseEnter={() => setActiveCustomerMonthIdx(idx)}
                    onFocus={() => setActiveCustomerMonthIdx(idx)}
                    onClick={() => setActiveCustomerMonthIdx(idx)}
                    aria-label={`Tháng ${m.month}: ${total} lượt khách (${m.returningCustomers} quay lại, ${m.newCustomers} mới)`}
                    className="h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group focus-visible:outline-2 focus-visible:outline-sky-500 rounded-lg"
                  >
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        isFocused
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200'
                      }`}
                    >
                      {total}
                    </span>

                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${totalPct}%` }}
                        className={`w-3/4 max-w-[24px] rounded-t-lg overflow-hidden flex flex-col justify-end transition-all ${
                          isFocused ? 'ring-2 ring-sky-400 shadow-md' : 'opacity-90 group-hover:opacity-100'
                        }`}
                      >
                        <div style={{ height: `${newShare}%` }} className="w-full bg-sky-500" />
                        <div style={{ height: `${returningShare}%` }} className="w-full bg-emerald-500" />
                      </div>
                    </div>

                    <span
                      className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                        isFocused
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {MONTHS[idx]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Focused Customer Month Readout */}
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-extrabold text-slate-800 dark:text-white">
              Chi tiết Tháng {focusedCustomerMonth.month}/{selectedYear}:
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-sky-600 dark:text-sky-400 font-bold">
                Khách mới: {focusedCustomerMonth.newCustomers}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                Khách quay lại: {focusedCustomerMonth.returningCustomers}
              </span>
              <span className="text-slate-600 dark:text-slate-300 font-bold">
                Tỷ lệ giữ chân:{' '}
                {Math.round(
                  (focusedCustomerMonth.returningCustomers /
                    Math.max(1, focusedCustomerMonth.newCustomers + focusedCustomerMonth.returningCustomers)) *
                    100
                )}
                %
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: PET DEMOGRAPHICS + LIVE BOOKING STATUS + TOP VIP CUSTOMERS
      ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pet Split & Live Booking Status */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-6">
          {/* Pet Split */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PawPrint className="w-4 h-4 text-orange-500" aria-hidden="true" />
              <span>Phân bổ Thú cưng sử dụng dịch vụ</span>
            </h3>
            <div className="space-y-3">
              {PET_BREED_SPLIT.map((pet) => (
                <div key={pet.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span className="text-slate-700 dark:text-slate-200">{pet.label}</span>
                    <span className="text-slate-900 dark:text-white">{pet.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div style={{ width: `${pet.pct}%` }} className={`h-full rounded-full ${pet.color}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real-time Booking Status Breakdown */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" aria-hidden="true" />
              <span>Trạng thái Lịch hẹn thực tế ({analytics.bookingStatusCounts.total} lịch)</span>
            </h3>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/50">
                <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {analytics.bookingStatusCounts.confirmed}
                </p>
                <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Đã xác nhận</p>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/50">
                <p className="text-lg font-black text-amber-600 dark:text-amber-400">
                  {analytics.bookingStatusCounts.pending}
                </p>
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Chờ duyệt</p>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200/70 dark:border-rose-800/50">
                <p className="text-lg font-black text-rose-600 dark:text-rose-400">
                  {analytics.bookingStatusCounts.cancelled}
                </p>
                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Đã hủy</p>
              </div>
            </div>
          </div>
        </div>

        {/* Top 5 VIP Customers */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" aria-hidden="true" />
                <span>Top 5 Khách hàng thân thiết nhất năm {selectedYear}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Xếp hạng theo tổng chi tiêu dịch vụ Spa & Thú y
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/80">
            {TOP_VIP_CUSTOMERS.map((c, idx) => (
              <div key={c.name} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400 text-amber-950'
                        : idx === 1
                        ? 'bg-slate-300 text-slate-800'
                        : idx === 2
                        ? 'bg-orange-300 text-orange-950'
                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {c.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {c.pet} • {c.visits} lần ghé
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs sm:text-sm font-black text-orange-600 dark:text-amber-400 tabular-nums">
                    {formatCurrency(c.spent)}
                  </p>
                  <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    VIP Member
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* COMMISSION TRANSPARENCY & PARTNER PAYOUT SETTLEMENT (Checkpoint 3 — Section II. Price) */}
      <div
        data-testid="spa-commission-settlement-card"
        className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" aria-hidden="true" />
              <span>Đối soát Hoa hồng sàn &amp; Thực nhận Đối tác Spa</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hoa hồng chỉ tính khi ca đã <strong>Hoàn tất (Đã trả về chủ)</strong>. Ca hủy/từ chối = 0₫ phí sàn.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
            Bậc hiện tại: {analytics.tierInfo.label} • Thực nhận {Math.round(analytics.tierInfo.partnerRate * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 space-y-1">
            <p className="text-[11px] font-bold text-slate-500">Tổng giá niêm yết ca hoàn tất</p>
            <p
              data-testid="spa-settlement-gmv"
              className="text-lg font-black text-slate-900 dark:text-white tabular-nums"
            >
              {formatCurrency(analytics.settlementSummary.listedGmv)}
            </p>
            <p className="text-[11px] text-slate-400">{analytics.completedCount} ca đã trả bé về chủ</p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 space-y-1">
            <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
              Phí sàn Petosory ({Math.round(analytics.tierInfo.commissionRate * 100)}% = 7% ròng +{' '}
              {Math.round(analytics.tierInfo.maxWebDiscountRate * 100)}% quỹ voucher)
            </p>
            <p
              data-testid="spa-settlement-commission"
              className="text-lg font-black text-amber-700 dark:text-amber-400 tabular-nums"
            >
              -{formatCurrency(analytics.settlementSummary.platformFee)}
            </p>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
              Trừ tự động trên giao dịch hoàn tất
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 space-y-1">
            <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
              Chủ Spa thực nhận ({Math.round(analytics.tierInfo.partnerRate * 100)}%)
            </p>
            <p
              data-testid="spa-settlement-payout"
              className="text-lg font-black text-emerald-700 dark:text-emerald-400 tabular-nums"
            >
              {formatCurrency(analytics.settlementSummary.partnerPayout)}
            </p>
            <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 tabular-nums">
              Chờ chuyển: {formatCurrency(analytics.settlementSummary.readyAmount)} • Đã nhận:{' '}
              {formatCurrency(analytics.settlementSummary.settledAmount)}
            </p>
          </div>
        </div>

        {analytics.settlementRows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[620px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                  <th className="py-2 pr-3">Mã ca</th>
                  <th className="py-2 pr-3">Dịch vụ &amp; Thanh toán</th>
                  <th className="py-2 pr-3 text-right">Giá niêm yết</th>
                  <th className="py-2 pr-3 text-right">Phí sàn</th>
                  <th className="py-2 pr-3 text-right">Thực nhận Spa</th>
                  <th className="py-2 text-right">Đối soát</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {analytics.settlementRows.slice(0, 10).map((row) => (
                  <tr key={row.booking.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-orange-600">{row.code}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                        {row.booking.serviceName}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {row.booking.paymentMethod === 'DEPOSIT_VIETQR'
                          ? `Cọc VietQR ${Math.round(row.fin.commissionRate * 100)}% (${
                              row.booking.paymentStatus === 'PAID' ? 'Đã cọc' : 'Chờ cọc'
                            }) • Spa thu ${Math.round((1 - row.fin.commissionRate) * 100)}% tại quầy`
                          : row.booking.paymentMethod === 'VIETQR'
                          ? row.booking.paymentStatus === 'PAID'
                            ? 'VietQR 100% • Đã thanh toán'
                            : 'VietQR 100% • Chờ chuyển khoản'
                          : 'Thanh toán tại cơ sở'}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {formatCurrency(row.fin.listedPrice)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-amber-600 font-semibold">
                      -{formatCurrency(row.fin.platformCommission)} ({Math.round(row.fin.commissionRate * 100)}%)
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-black">
                      {formatCurrency(row.fin.partnerPayout)}
                    </td>
                    <td className="py-2.5 text-right">
                      {row.settlementStatus === 'SETTLED' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          {row.booking.paymentMethod === 'DEPOSIT_VIETQR'
                            ? `✓ Đã thu ${Math.round((1 - row.fin.commissionRate) * 100)}% tại quầy`
                            : '✓ Đã chuyển khoản'}
                        </span>
                      ) : row.settlementStatus === 'READY_FOR_PAYOUT' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                          Sẵn sàng chi trả
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300">
                          Chờ hoàn tất ca
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default OwnerAnalytics;
