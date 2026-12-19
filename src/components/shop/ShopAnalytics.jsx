import React, { useMemo, useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Boxes,
  Eye,
  Repeat,
  Percent,
  Award,
  Wallet,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Lock,
  Sparkles,
  LifeBuoy,
  Scale,
  Send,
  Clock,
  Flame,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '@/shared/utils/helpers';
import { resolveTransactionFinance, resolveSettlementStatus } from '@/shared/utils/commission';
import {
  complianceService,
  DEFAULT_COMPLIANCE_CONFIG,
  PENALTY_TIERS_META,
  PENALTY_CATEGORIES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  computeBusinessInsights,
  evaluateShopHealth,
} from '@/features/spa/services/complianceService';

const formatShortM = (v) =>
  v >= 1000000 ? `${(v / 1000000).toFixed(1)}tr` : `${Math.round(v / 1000)}k`;

const penaltyCategoryLabel = (id) =>
  PENALTY_CATEGORIES.find((c) => c.id === id)?.label || id;

const ticketCategoryLabel = (id) =>
  TICKET_CATEGORIES.find((c) => c.id === id)?.label || id;

const ticketPriorityMeta = (id) =>
  TICKET_PRIORITIES.find((p) => p.id === id) || TICKET_PRIORITIES[2];

const APPEAL_STATUS_META = {
  PENDING: {
    label: 'Chờ Admin thẩm định',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  APPROVED: {
    label: 'Đã chấp thuận — Gỡ phạt / Khôi phục',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  REJECTED: {
    label: 'Admin từ chối kháng nghị',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

const TICKET_STATUS_META = {
  OPEN: { label: 'Mới mở', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  IN_PROGRESS: { label: 'Admin đang xử lý', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  RESOLVED: { label: 'Đã giải quyết', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  CLOSED: { label: 'Đã đóng', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300' },
};

const COMPETITION_BADGE = {
  LOW: { label: 'Cạnh tranh thấp', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
  MEDIUM: { label: 'Trung bình', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  HIGH: { label: 'Cạnh tranh cao', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
};

export const ShopAnalytics = ({
  orders = [],
  products = [],
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  onProductsChanged,
}) => {
  const [subTab, setSubTab] = useState('insights'); // 'insights' | 'health' | 'support'
  const [timeframe, setTimeframe] = useState('month'); // 'day' | 'week' | 'month'
  const [hoveredBar, setHoveredBar] = useState(null);
  const [complianceState, setComplianceState] = useState(() => complianceService.getStateSync());
  const [loadingComp, setLoadingComp] = useState(false);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // Appeal form state
  const [appealType, setAppealType] = useState('PENALTY_APPEAL');
  const [appealPenaltyId, setAppealPenaltyId] = useState('');
  const [appealProductId, setAppealProductId] = useState('');
  const [appealReason, setAppealReason] = useState('');
  const [appealEvidence, setAppealEvidence] = useState('');
  const [appealUrl, setAppealUrl] = useState('');

  // Support ticket form state
  const [ticketForm, setTicketForm] = useState({
    category: 'TECHNICAL',
    priority: 'HIGH',
    subject: '',
    description: '',
  });
  const [ticketReplies, setTicketReplies] = useState({});

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const loadCompliance = useCallback(async () => {
    setLoadingComp(true);
    try {
      const data = await complianceService.getState();
      if (data) setComplianceState(data);
    } finally {
      setLoadingComp(false);
    }
  }, []);

  useEffect(() => {
    loadCompliance();
    const onUpd = () => {
      loadCompliance();
      onProductsChanged?.();
    };
    window.addEventListener('petosory:compliance-updated', onUpd);
    return () => window.removeEventListener('petosory:compliance-updated', onUpd);
  }, [loadCompliance, onProductsChanged]);

  const config = complianceState?.config || DEFAULT_COMPLIANCE_CONFIG;
  const shopPenalties = useMemo(
    () => (complianceState?.penalties || []).filter((p) => p.shopId === shopId),
    [complianceState, shopId]
  );
  const activeAppealablePenalties = useMemo(
    () => shopPenalties.filter((p) => p.status === 'ACTIVE' || p.status === 'APPEALED'),
    [shopPenalties]
  );
  const removedProducts = useMemo(
    () =>
      (complianceState?.removedProducts || []).filter(
        (p) => (p.shopId || 'shop-flagship') === shopId
      ),
    [complianceState, shopId]
  );
  const shopAppeals = useMemo(
    () => (complianceState?.appeals || []).filter((a) => a.shopId === shopId),
    [complianceState, shopId]
  );
  const shopTickets = useMemo(
    () => (complianceState?.tickets || []).filter((t) => t.shopId === shopId),
    [complianceState, shopId]
  );
  const marketTrends = useMemo(() => complianceState?.marketTrends || [], [complianceState]);

  const membership = useMemo(() => {
    return (
      (complianceState?.memberships || []).find((m) => m.shopId === shopId) || {
        shopId,
        shopName,
        tier: 'FREE',
        monthlyFee: config.proTrendsMonthlyFee || 499000,
      }
    );
  }, [complianceState, shopId, shopName, config.proTrendsMonthlyFee]);

  const isProTrends = membership.tier === 'PRO_TRENDS';

  const shopHealth = useMemo(() => {
    return (
      complianceState?.shopHealthByShop?.[shopId] ||
      evaluateShopHealth({
        shopId,
        shopName,
        orders,
        penalties: shopPenalties,
        config,
      })
    );
  }, [complianceState, shopId, shopName, orders, shopPenalties, config]);

  // Keep default appeal selection synced when penalties/removed products change
  const selectedPenaltyId =
    appealPenaltyId && activeAppealablePenalties.some((p) => p.id === appealPenaltyId)
      ? appealPenaltyId
      : activeAppealablePenalties[0]?.id || '';
  const selectedProductId =
    appealProductId && removedProducts.some((p) => p.id === appealProductId)
      ? appealProductId
      : removedProducts[0]?.id || '';

  const insights = useMemo(
    () => computeBusinessInsights({ orders, products, timeframe }),
    [orders, products, timeframe]
  );

  const inventoryStats = useMemo(() => {
    const delivered = orders.filter((o) => o.status === 'DELIVERED');
    const inventoryValue = products.reduce(
      (sum, p) => sum + (Number(p.price) || 0) * (Number(p.stock) || 0),
      0
    );
    const totalStockUnits = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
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
    return { inventoryValue, totalStockUnits, shopSettlement };
  }, [orders, products]);

  const handleUpgradeTrends = async () => {
    setBusy(true);
    try {
      await complianceService.setTrendsMembership({ shopId, tier: 'PRO_TRENDS' });
      await loadCompliance();
      showToast('success', 'Đã mở khóa Gói thành viên Pro Insights! Dữ liệu từ khóa xu hướng thú cưng đã sẵn sàng.');
    } catch (err) {
      showToast('error', err?.message || 'Không thể nâng cấp gói Pro Insights.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await complianceService.submitAppeal({
        shopId,
        appealType,
        penaltyId: appealType === 'PENALTY_APPEAL' ? selectedPenaltyId : null,
        productId: appealType === 'PRODUCT_REMOVAL_APPEAL' ? selectedProductId : null,
        reason: appealReason.trim(),
        evidenceSummary: appealEvidence.trim(),
        evidenceUrl: appealUrl.trim(),
      });
      setAppealReason('');
      setAppealEvidence('');
      setAppealUrl('');
      await loadCompliance();
      showToast('success', 'Đã gửi yêu cầu Kháng nghị kèm bằng chứng lên hàng chờ Admin!');
    } catch (err) {
      showToast('error', err?.message || 'Không thể gửi kháng nghị.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await complianceService.createTicket({
        shopId,
        ...ticketForm,
      });
      setTicketForm({
        category: 'TECHNICAL',
        priority: 'HIGH',
        subject: '',
        description: '',
      });
      await loadCompliance();
      showToast('success', 'Đã mở Ticket hỗ trợ đối tác! Đội ngũ Petosory sẽ phản hồi đúng cam kết SLA.');
    } catch (err) {
      showToast('error', err?.message || 'Không thể tạo Ticket hỗ trợ.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyTicket = async (ticketId) => {
    const msg = (ticketReplies[ticketId] || '').trim();
    if (!msg) return;
    setBusy(true);
    try {
      await complianceService.replyTicket(ticketId, { message: msg });
      setTicketReplies((prev) => ({ ...prev, [ticketId]: '' }));
      await loadCompliance();
      showToast('success', 'Đã gửi phản hồi vào Ticket hỗ trợ.');
    } catch (err) {
      showToast('error', err?.message || 'Không thể phản hồi Ticket.');
    } finally {
      setBusy(false);
    }
  };

  const pendingAppealsCount = shopAppeals.filter((a) => a.status === 'PENDING').length;
  const openTicketsCount = shopTickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;

  return (
    <div className="space-y-5 animate-fade-in" data-testid="shop-analytics-compliance-panel">
      {/* Sub-navigation bar */}
      <div className="bg-white dark:bg-slate-800 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'insights',
              label: '1. Phân tích Kinh doanh (Insights)',
              icon: TrendingUp,
              badge: 0,
            },
            {
              id: 'health',
              label: '2. Sức khỏe Gian hàng & Điểm phạt',
              icon: ShieldAlert,
              badge: shopHealth.activePenaltyPoints,
              badgeCls: shopHealth.tier >= 3 ? 'bg-rose-600 text-white' : 'bg-amber-500 text-white',
            },
            {
              id: 'support',
              label: '3. Kháng nghị (Appeal) & Ticket Hỗ trợ',
              icon: LifeBuoy,
              badge: pendingAppealsCount + openTicketsCount,
              badgeCls: 'bg-sky-600 text-white',
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`shop-analytics-sub-${t.id}`}
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : t.badgeCls
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadCompliance}
          disabled={loadingComp}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingComp ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-compliance-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'error' ? <XCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {toast.msg}
          </span>
          <button type="button" onClick={() => setToast(null)} className="underline text-[11px] cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* ===================== SUB-TAB 1: BUSINESS INSIGHTS ===================== */}
      {subTab === 'insights' && (
        <div className="space-y-5" data-testid="shop-insights-view">
          {/* Timeframe Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Bảng điều khiển Phân tích Kinh doanh (Business Insights)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Theo dõi doanh thu, phễu chuyển đổi, AOV, tỷ lệ khách quay lại và cơ hội tối ưu từng sản phẩm.
              </p>
            </div>
            <div className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              {[
                { id: 'day', label: 'Theo Ngày (7N)' },
                { id: 'week', label: 'Theo Tuần (4T)' },
                { id: 'month', label: 'Theo Tháng (12T)' },
              ].map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  data-testid={`shop-insights-tf-${tf.id}`}
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    timeframe === tf.id
                      ? 'bg-orange-500 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {/* 6 Business Insights KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-gradient-to-br from-orange-600 to-amber-500 text-white p-5 rounded-2xl shadow-md space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-orange-100">Doanh thu kỳ chọn</span>
                <TrendingUp className="w-4 h-4 text-white" />
              </div>
              <p className="text-2xl font-black tabular-nums" data-testid="shop-insights-revenue">
                {formatCurrency(insights.totalRevenue)}
              </p>
              <p className="text-[11px] text-orange-100 tabular-nums">
                {insights.totalOrders.toLocaleString('vi-VN')} đơn hàng hoàn tất
              </p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Lượt truy cập (Views)</span>
                <Eye className="w-4 h-4 text-sky-500" />
              </div>
              <p className="text-2xl font-black text-sky-600 dark:text-sky-400 tabular-nums" data-testid="shop-insights-views">
                {insights.totalViews.toLocaleString('vi-VN')}
              </p>
              <p className="text-[11px] text-slate-500">Lượt xem gian hàng &amp; sản phẩm</p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Tỷ lệ chuyển đổi (CR)</span>
                <Percent className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums" data-testid="shop-insights-cr">
                {insights.conversionRate}%
              </p>
              <p className="text-[11px] text-slate-500">Số đơn hàng / Tổng lượt xem</p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Giá trị đơn trung bình (AOV)</span>
                <ShoppingBag className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 tabular-nums" data-testid="shop-insights-aov">
                {formatCurrency(insights.aov)}
              </p>
              <p className="text-[11px] text-slate-500">Doanh thu trung bình mỗi giỏ hàng</p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Tỷ lệ khách quay lại</span>
                <Repeat className="w-4 h-4 text-violet-500" />
              </div>
              <p className="text-2xl font-black text-violet-600 dark:text-violet-400 tabular-nums" data-testid="shop-insights-repeat">
                {insights.repeatCustomerRate}%
              </p>
              <p className="text-[11px] text-slate-500">Khách đặt từ 2 đơn trở lên (hạt / cát)</p>
            </div>

            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">Giá trị Tồn kho hiện tại</span>
                <Boxes className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(inventoryStats.inventoryValue)}
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {inventoryStats.totalStockUnits.toLocaleString('vi-VN')} đơn vị trong kho
              </p>
            </div>
          </div>

          {/* Dynamic Revenue & Views Column Chart */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Biểu đồ Doanh thu &amp; Lượt truy cập ({timeframe === 'day' ? '7 Ngày gần nhất' : timeframe === 'week' ? '4 Tuần gần nhất' : '12 Tháng năm 2026'})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Di chuột vào từng cột để xem chi tiết doanh thu, số đơn và lượt xem.
                </p>
              </div>
            </div>

            <div className="pt-4 overflow-x-auto">
              <div className="min-w-[460px] h-52 flex items-end justify-between gap-2 sm:gap-3 px-2 border-b border-slate-200 dark:border-slate-700 pb-2">
                {insights.series.map((pt) => {
                  const heightPct = Math.max(12, Math.round((pt.revenue / insights.maxRevenue) * 100));
                  const hovered = hoveredBar === pt.label;
                  return (
                    <div
                      key={pt.label}
                      onMouseEnter={() => setHoveredBar(pt.label)}
                      onMouseLeave={() => setHoveredBar(null)}
                      className="flex-1 flex flex-col items-center justify-end h-full relative group"
                    >
                      {hovered && (
                        <div className="absolute -top-2 z-20 -translate-y-full bg-slate-900 text-white text-[11px] rounded-xl px-3 py-2 shadow-xl whitespace-nowrap pointer-events-none">
                          <p className="font-black text-amber-300">{pt.label}</p>
                          <p>Doanh thu: {formatCurrency(pt.revenue)}</p>
                          <p className="text-emerald-300">Số đơn: {pt.orders} đơn</p>
                          <p className="text-sky-300">Lượt xem: {pt.views.toLocaleString('vi-VN')}</p>
                        </div>
                      )}

                      <span className="text-[10px] font-bold text-slate-400 mb-1 tabular-nums">
                        {formatShortM(pt.revenue)}
                      </span>
                      <div
                        className={`w-full max-w-[36px] rounded-t-xl bg-gradient-to-t from-orange-600 to-amber-400 transition-all ${
                          pt.isCurrent
                            ? 'ring-2 ring-emerald-500 ring-offset-2 dark:ring-offset-slate-800'
                            : 'opacity-85 group-hover:opacity-100'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="min-w-[460px] flex justify-between gap-2 sm:gap-3 px-2 pt-2">
                {insights.series.map((pt) => (
                  <span
                    key={pt.label}
                    className={`flex-1 text-center text-xs font-bold ${
                      pt.isCurrent ? 'text-orange-600 dark:text-amber-400' : 'text-slate-500'
                    }`}
                  >
                    {pt.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Product Funnel: Top Selling vs High Views Low Conversion */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Selling Products */}
            <div
              data-testid="shop-top-selling-list"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
            >
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Top Sản phẩm Bán chạy nhất
                  </h3>
                  <p className="text-[11px] text-slate-500">Xếp hạng theo doanh thu và tốc độ chốt đơn</p>
                </div>
              </div>
              <div className="space-y-2.5">
                {insights.topSellingProducts.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700"
                  >
                    <span className="w-6 h-6 rounded-lg bg-amber-500 text-white text-xs font-black flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    {p.image && (
                      <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Đã bán <strong>{p.soldQty}</strong> • {p.views} lượt xem • CR{' '}
                        <span className="text-emerald-600 font-bold">{p.conversionRate}%</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-black text-orange-600 dark:text-orange-400 tabular-nums">
                        {formatCurrency(p.revenue)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* High Views / Low Purchase Products */}
            <div
              data-testid="shop-high-views-low-buy-list"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-500" />
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Sản phẩm Nhiều lượt xem nhưng ít mua
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Cần tối ưu ảnh, giá bán hoặc gắn Deal sốc / Voucher để cải thiện chuyển đổi
                  </p>
                </div>
              </div>
              <div className="space-y-2.5">
                {insights.highViewsLowBuyProducts.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/70 dark:border-rose-900/50 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {p.name}
                      </p>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 shrink-0 tabular-nums">
                        CR {p.conversionRate}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      <strong>{p.views.toLocaleString('vi-VN')}</strong> lượt xem nhưng chỉ có{' '}
                      <strong>{p.soldQty}</strong> lượt mua ({formatCurrency(p.price)})
                    </div>
                    <p className="text-[11px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg">
                      💡 {p.optimizationTip}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Admin Paid Market Trends Package (Pro Insights) */}
          <div
            data-testid="shop-market-trends-card"
            className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      Xu hướng Thị trường &amp; Từ khóa Thú cưng Đang Hot (Admin Data)
                    </h3>
                    <span
                      data-testid="shop-trends-tier-badge"
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        isProTrends
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isProTrends ? 'Gói PRO INSIGHTS — Đã mở khóa' : 'Gói Miễn phí (Bị khóa)'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Tổng hợp từ dữ liệu tìm kiếm toàn sàn Petosory giúp Shop chọn đúng mặt hàng nhập kho &amp; đấu thầu quảng cáo CPC.
                  </p>
                </div>
              </div>

              {!isProTrends && (
                <button
                  type="button"
                  data-testid="shop-upgrade-trends-btn"
                  disabled={busy}
                  onClick={handleUpgradeTrends}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    Mở khóa Pro Insights ({formatCurrency(membership.monthlyFee || 499000)}/tháng)
                  </span>
                </button>
              )}
            </div>

            {!isProTrends ? (
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-dashed border-violet-300 dark:border-violet-800 text-center space-y-2">
                <Lock className="w-8 h-8 text-violet-500 mx-auto" />
                <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  Dữ liệu {marketTrends.length} từ khóa thú cưng tăng trưởng mạnh nhất 30 ngày qua đang dành riêng cho Gói Thành viên Pro Insights
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
                  Nâng cấp ngay hoặc liên hệ Quản trị viên sàn để xem chính xác lượng tìm kiếm, tốc độ tăng trưởng % và mức cạnh tranh theo từng ngành hàng.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto" data-testid="shop-market-trends-table">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                      <th className="py-2 pr-3">Từ khóa đang hot</th>
                      <th className="py-2 px-3">Ngành hàng</th>
                      <th className="py-2 px-3 text-right">Tìm kiếm / 30N</th>
                      <th className="py-2 px-3 text-right">Tăng trưởng</th>
                      <th className="py-2 px-3 text-right">Giá TB</th>
                      <th className="py-2 pl-3">Cạnh tranh &amp; Gợi ý</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {marketTrends.map((tr) => {
                      const comp = COMPETITION_BADGE[tr.competitionLevel] || COMPETITION_BADGE.MEDIUM;
                      return (
                        <tr key={tr.id}>
                          <td className="py-2.5 pr-3 font-extrabold text-slate-900 dark:text-white">
                            “{tr.keyword}”
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{tr.category}</td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                            {Number(tr.searchVolume30d || 0).toLocaleString('vi-VN')}
                          </td>
                          <td className="py-2.5 px-3 text-right font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                            +{tr.growthPct}%
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                            {formatCurrency(tr.avgPrice)}
                          </td>
                          <td className="py-2.5 pl-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${comp.cls}`}>
                                {comp.label}
                              </span>
                              {tr.demandTag && (
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {tr.demandTag}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Preserved Shop Commission (10%) & Net Partner Payout (90%) */}
          <div
            data-testid="shop-commission-settlement-card"
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              <span>Đối soát Hoa hồng sàn (10%) &amp; Thực nhận Pet Shop (90%)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700">
                <p className="text-[11px] font-bold text-slate-500">Tổng đơn DELIVERED</p>
                <p className="text-base font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {formatCurrency(inventoryStats.shopSettlement.listedGmv)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50">
                <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300">Phí sàn Petosory (10%)</p>
                <p className="text-base font-black text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
                  {formatCurrency(inventoryStats.shopSettlement.platformFee)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50">
                <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">Thực nhận Shop (90%)</p>
                <p className="text-base font-black text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                  {formatCurrency(inventoryStats.shopSettlement.shopPayout)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: SHOP HEALTH & 5-TIER PENALTY LADDER ===================== */}
      {subTab === 'health' && (
        <div className="space-y-5" data-testid="shop-health-view">
          {/* Health Overview & Active Penalty Tier Banner */}
          <div
            data-testid="shop-health-tier-banner"
            className="bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4">
              <div
                className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 font-black ${
                  shopHealth.healthScore >= 85
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : shopHealth.healthScore >= 60
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                <span className="text-2xl leading-none tabular-nums">{shopHealth.healthScore}</span>
                <span className="text-[10px] font-bold opacity-80">/ 100 điểm</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-black text-slate-900 dark:text-white">
                    Sức khỏe Gian hàng: {shopName}
                  </h2>
                  <span
                    data-testid="shop-health-tier-badge"
                    className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${shopHealth.tierMeta?.badgeCls}`}
                  >
                    {shopHealth.tierMeta?.label}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {shopHealth.tierMeta?.restriction}
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Điểm phạt đang hiệu lực:{' '}
                    <strong className="text-rose-600 dark:text-rose-400 text-sm tabular-nums" data-testid="shop-active-penalty-points">
                      {shopHealth.activePenaltyPoints} điểm
                    </strong>
                  </span>
                  {shopHealth.restrictions?.blockedFromNewProducts && (
                    <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold">
                      Đang bị khóa đăng sản phẩm mới!
                    </span>
                  )}
                  {shopHealth.restrictions?.bannedFromPromotions && !shopHealth.restrictions?.blockedFromNewProducts && (
                    <span className="px-2 py-0.5 rounded-md bg-orange-600 text-white text-[11px] font-extrabold">
                      Đang bị cấm tạo khuyến mãi &amp; Campaign!
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubTab('support')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Scale className="w-4 h-4" />
              <span>Gửi Kháng nghị / Mở Ticket</span>
            </button>
          </div>

          {/* 4 Operational Metrics vs Platform Benchmark */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5" data-testid="shop-health-benchmarks">
            {(shopHealth.benchmarks || []).map((b) => (
              <div
                key={b.key}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">{b.label}</span>
                  {b.passed ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                </div>
                <div className="flex items-baseline justify-between">
                  <span
                    className={`text-2xl font-black tabular-nums ${
                      b.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {b.actual}
                    {b.unit}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    Chuẩn sàn: {b.comparator === '<=' ? '≤' : '≥'} {b.target}
                    {b.unit}
                  </span>
                </div>
                <div
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md inline-block ${
                    b.passed
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                  }`}
                >
                  {b.passed ? 'Đạt chuẩn Petosory' : 'Vượt ngưỡng — Nguy cơ cộng điểm phạt'}
                </div>
              </div>
            ))}
          </div>

          {/* Visual 5-Tier Escalating Penalty Ladder */}
          <div
            data-testid="shop-penalty-ladder"
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Khung xử phạt tự động theo 5 bậc của Admin Petosory
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hệ thống tự động kích hoạt chế tài ngay khi điểm phạt đạt ngưỡng tương ứng và tự gỡ chế tài khi kháng nghị được duyệt.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {PENALTY_TIERS_META.slice(1).map((t) => {
                const threshold = config.tierThresholds?.[`tier${t.tier}`] ?? t.tier * 3;
                const reached = shopHealth.tier >= t.tier;
                const isCurrent = shopHealth.tier === t.tier;
                return (
                  <div
                    key={t.tier}
                    className={`p-3 rounded-xl border space-y-1.5 ${
                      isCurrent
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/35 ring-2 ring-rose-500/20'
                        : reached
                        ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-black text-slate-900 dark:text-white">
                        Bậc {t.tier}: {t.shortLabel}
                      </span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-900 text-white dark:bg-slate-700 tabular-nums">
                        ≥ {threshold}đ
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {t.restriction}
                    </p>
                    {isCurrent && (
                      <div className="text-[10px] font-black text-rose-600 dark:text-rose-400 uppercase">
                        ● Mức hiện tại của Shop
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Penalty History Ledger */}
          <div
            data-testid="shop-penalties-list"
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Lịch sử Điểm vi phạm chính sách &amp; vận hành ({shopPenalties.length})
            </h3>
            {shopPenalties.length === 0 ? (
              <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-xl font-bold">
                Tuyệt vời! Gian hàng chưa có điểm vi phạm nào.
              </div>
            ) : (
              <div className="space-y-2.5">
                {shopPenalties.map((p) => (
                  <div
                    key={p.id}
                    data-testid={`shop-penalty-row-${p.id}`}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded-full font-black bg-rose-600 text-white tabular-nums">
                          +{p.points} điểm phạt
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {penaltyCategoryLabel(p.category)}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.status === 'REMOVED_BY_APPEAL'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : p.status === 'APPEALED'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {p.status === 'REMOVED_BY_APPEAL'
                            ? 'Đã gỡ sau kháng nghị'
                            : p.status === 'APPEALED'
                            ? 'Đang chờ Admin duyệt kháng nghị'
                            : 'Đang hiệu lực'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">{p.reason}</p>
                      <div className="text-[11px] text-slate-400">
                        Ghi nhận bởi: {p.issuedBy} • {p.createdAt}
                        {p.relatedOrderId ? ` • Đơn: #${p.relatedOrderId}` : ''}
                      </div>
                    </div>

                    {p.status === 'ACTIVE' && (
                      <button
                        type="button"
                        data-testid={`shop-appeal-penalty-btn-${p.id}`}
                        onClick={() => {
                          setAppealType('PENALTY_APPEAL');
                          setAppealPenaltyId(p.id);
                          setSubTab('support');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shrink-0 cursor-pointer"
                      >
                        Gửi Kháng nghị
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 3: APPEALS & PARTNER SUPPORT TICKETS ===================== */}
      {subTab === 'support' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5" data-testid="shop-support-view">
          {/* Left 6 cols: Appeals */}
          <div className="xl:col-span-6 space-y-4">
            <form
              onSubmit={handleSubmitAppeal}
              data-testid="shop-appeal-form"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3.5"
            >
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Scale className="w-4 h-4 text-orange-500" />
                  Gửi Yêu cầu Kháng nghị (Appeal) kèm Bằng chứng
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Dùng khi bị cộng điểm phạt giao trễ do lỗi hãng vận chuyển hoặc sản phẩm bị hệ thống gỡ nhầm.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="shop-appeal-type-penalty"
                  onClick={() => setAppealType('PENALTY_APPEAL')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    appealType === 'PENALTY_APPEAL'
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Kháng nghị Điểm phạt ({activeAppealablePenalties.length})
                </button>
                <button
                  type="button"
                  data-testid="shop-appeal-type-product"
                  onClick={() => setAppealType('PRODUCT_REMOVAL_APPEAL')}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    appealType === 'PRODUCT_REMOVAL_APPEAL'
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Kháng nghị SP bị gỡ ({removedProducts.length})
                </button>
              </div>

              {appealType === 'PENALTY_APPEAL' ? (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Chọn khoản điểm phạt cần kháng nghị
                  </label>
                  <select
                    data-testid="shop-appeal-penalty-select"
                    value={selectedPenaltyId}
                    onChange={(e) => setAppealPenaltyId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {activeAppealablePenalties.length === 0 ? (
                      <option value="">Không có khoản phạt đang hiệu lực</option>
                    ) : (
                      activeAppealablePenalties.map((p) => (
                        <option key={p.id} value={p.id}>
                          [+{p.points}đ] {penaltyCategoryLabel(p.category)} — {p.reason.slice(0, 55)}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Chọn sản phẩm bị gỡ / ẩn cần khôi phục
                  </label>
                  <select
                    data-testid="shop-appeal-product-select"
                    value={selectedProductId}
                    onChange={(e) => setAppealProductId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                  >
                    {removedProducts.length === 0 ? (
                      <option value="">Không có sản phẩm nào đang bị gỡ</option>
                    ) : (
                      removedProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.moderationStatus})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <textarea
                rows={3}
                required
                data-testid="shop-appeal-reason"
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Trình bày rõ lý do kháng nghị (VD: Shop đã bàn giao đúng giờ, hãng vận chuyển cập nhật chậm / sản phẩm có đầy đủ giấy công bố)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />

              <input
                type="text"
                data-testid="shop-appeal-evidence"
                value={appealEvidence}
                onChange={(e) => setAppealEvidence(e.target.value)}
                placeholder="Mô tả bằng chứng (VD: Biên bản bàn giao bưu cục có dấu mộc ngày 14/12, Giấy phép lưu hành...)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />

              <input
                type="text"
                data-testid="shop-appeal-url"
                value={appealUrl}
                onChange={(e) => setAppealUrl(e.target.value)}
                placeholder="Link ảnh / file PDF bằng chứng (tùy chọn, VD: https://drive.google.com/...)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />

              <button
                type="submit"
                data-testid="shop-appeal-submit-btn"
                disabled={
                  busy ||
                  (appealType === 'PENALTY_APPEAL' && !selectedPenaltyId) ||
                  (appealType === 'PRODUCT_REMOVAL_APPEAL' && !selectedProductId)
                }
                className="w-full px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Gửi Đơn Kháng nghị lên Admin</span>
              </button>
            </form>

            {/* Submitted Appeals List */}
            <div
              data-testid="shop-appeals-list"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Đơn Kháng nghị đã gửi ({shopAppeals.length})
              </h4>
              {shopAppeals.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">Chưa có đơn kháng nghị nào.</p>
              ) : (
                <div className="space-y-2.5">
                  {shopAppeals.map((a) => {
                    const st = APPEAL_STATUS_META[a.status] || APPEAL_STATUS_META.PENDING;
                    return (
                      <div
                        key={a.id}
                        data-testid={`shop-appeal-card-${a.id}`}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-1.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {a.appealType === 'PRODUCT_REMOVAL_APPEAL'
                              ? `Khôi phục SP: ${a.productName}`
                              : `Gỡ điểm phạt (#${a.penaltyId})`}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-200">{a.reason}</p>
                        {a.evidenceSummary && (
                          <p className="text-[11px] text-slate-500">Bằng chứng: {a.evidenceSummary}</p>
                        )}
                        {a.adminDecisionNote && (
                          <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200">
                            <strong>Phản hồi Admin ({a.reviewedBy}):</strong> {a.adminDecisionNote}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 6 cols: Partner Support Tickets */}
          <div className="xl:col-span-6 space-y-4">
            <form
              onSubmit={handleCreateTicket}
              data-testid="shop-ticket-form"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3.5"
            >
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <LifeBuoy className="w-4 h-4 text-sky-500" />
                  Mở Ticket Hỗ trợ Kỹ thuật &amp; Vận hành Đối tác
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Admin phân loại và xử lý theo đúng cam kết thời hạn SLA tương ứng mức độ ưu tiên.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  data-testid="shop-ticket-category"
                  value={ticketForm.category}
                  onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                >
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>

                <select
                  data-testid="shop-ticket-priority"
                  value={ticketForm.priority}
                  onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                >
                  {TICKET_PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                required
                data-testid="shop-ticket-subject"
                value={ticketForm.subject}
                onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                placeholder="Tiêu đề vấn đề cần hỗ trợ..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />

              <textarea
                rows={3}
                required
                data-testid="shop-ticket-desc"
                value={ticketForm.description}
                onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                placeholder="Mô tả chi tiết lỗi kỹ thuật, mã đơn hoặc sự cố cần đội hỗ trợ kiểm tra..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
              />

              <button
                type="submit"
                data-testid="shop-ticket-submit-btn"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>Tạo Ticket Hỗ trợ Đối tác</span>
              </button>
            </form>

            {/* Support Tickets List */}
            <div
              data-testid="shop-tickets-list"
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Danh sách Ticket của Shop ({shopTickets.length})
              </h4>
              <div className="space-y-3">
                {shopTickets.map((t) => {
                  const pMeta = ticketPriorityMeta(t.priority);
                  const sMeta = TICKET_STATUS_META[t.status] || TICKET_STATUS_META.OPEN;
                  return (
                    <div
                      key={t.id}
                      data-testid={`shop-ticket-card-${t.id}`}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${pMeta.badgeCls}`}>
                            {t.priority} • SLA {t.slaHours}h
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sMeta.cls}`}>
                            {sMeta.label}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {t.createdAt}
                        </span>
                      </div>

                      <div>
                        <p className="font-extrabold text-slate-900 dark:text-white">{t.subject}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Nhóm: {ticketCategoryLabel(t.category)} — {t.description}
                        </p>
                      </div>

                      {(t.replies || []).length > 0 && (
                        <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                          {t.replies.map((rep) => (
                            <div
                              key={rep.id}
                              className={`p-2 rounded-lg text-[11px] ${
                                rep.senderRole === 'ADMIN'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <div className="font-bold flex items-center justify-between gap-2">
                                <span>{rep.senderName}</span>
                                <span className="opacity-65">{rep.createdAt}</span>
                              </div>
                              <p className="mt-0.5">{rep.message}</p>
                            </div>
                          ))}
                        </div>
                      )}

                      {t.status !== 'CLOSED' && (
                        <div className="flex gap-2 pt-1">
                          <input
                            type="text"
                            value={ticketReplies[t.id] || ''}
                            onChange={(e) =>
                              setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            placeholder="Bổ sung thông tin cho đội hỗ trợ..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleReplyTicket(t.id)}
                            className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                          >
                            Gửi
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopAnalytics;
