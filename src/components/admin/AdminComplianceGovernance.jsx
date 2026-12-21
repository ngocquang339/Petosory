import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  Scale,
  LifeBuoy,
  Flame,
  PlusCircle,
  Save,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  Lock,
  Unlock,
  Send,
  Radar,
  FileSignature,
  Headphones,
} from 'lucide-react';
import {
  complianceService,
  DEFAULT_COMPLIANCE_CONFIG,
  PENALTY_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_CATEGORIES,
} from '../../services/complianceService';
import { formatCurrency } from '../../utils/helpers';
import AdminAntiFraudPanel from './AdminAntiFraudPanel';
import AdminLegalConsentPanel from './AdminLegalConsentPanel';
import AdminPlatformHelpdeskPanel from './AdminPlatformHelpdeskPanel';
import { trustLegalHelpdeskService } from '../../services/trustLegalHelpdeskService';

const priorityRank = (id) =>
  TICKET_PRIORITIES.find((p) => p.id === id)?.rank ?? 9;

const priorityBadgeCls = (id) =>
  TICKET_PRIORITIES.find((p) => p.id === id)?.badgeCls || 'bg-slate-600 text-white';

const ticketCatLabel = (id) =>
  TICKET_CATEGORIES.find((c) => c.id === id)?.label || id;

export const AdminComplianceGovernance = ({
  shopProfiles = [],
  onComplianceUpdated,
  onProductsChanged,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('health_rules'); // 'health_rules' | 'appeals_tickets' | 'market_trends' | 'antifraud' | 'legal' | 'helpdesk'
  const [openFraudAlerts, setOpenFraudAlerts] = useState(0);
  const [openHelpdeskTickets, setOpenHelpdeskTickets] = useState(0);
  const [compState, setCompState] = useState(() => complianceService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Admin config draft
  const [cfgForm, setCfgForm] = useState(() => ({
    ...DEFAULT_COMPLIANCE_CONFIG,
    ...(complianceService.getStateSync()?.config || {}),
  }));

  // Issue penalty form
  const [penForm, setPenForm] = useState({
    shopId: 'shop-flagship',
    category: 'POLICY_VIOLATION',
    points: 3,
    reason: '',
    relatedOrderId: '',
  });

  // Appeal notes & ticket reply drafts
  const [appealNotes, setAppealNotes] = useState({});
  const [ticketReplyDrafts, setTicketReplyDrafts] = useState({});
  const [ticketStatusDrafts, setTicketStatusDrafts] = useState({});

  // Market trend form
  const [trendForm, setTrendForm] = useState({
    keyword: '',
    category: 'Thức ăn cho Mèo',
    searchVolume30d: 11200,
    growthPct: 48.5,
    avgPrice: 245000,
    competitionLevel: 'LOW',
    demandTag: 'Từ khóa tăng đột biến tháng này',
  });

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await complianceService.getState();
      if (data) {
        setCompState(data);
        setCfgForm({ ...DEFAULT_COMPLIANCE_CONFIG, ...(data.config || {}) });
        onComplianceUpdated?.(data);
      }
    } finally {
      setLoading(false);
    }
  }, [onComplianceUpdated]);

  useEffect(() => {
    loadState();
    trustLegalHelpdeskService
      .getFraudOverview()
      .then((res) => setOpenFraudAlerts(Number(res?.summary?.openAlertsCount) || 0))
      .catch(() => {});
    trustLegalHelpdeskService
      .getAdminHelpdeskOverview()
      .then((res) =>
        setOpenHelpdeskTickets((res?.metrics?.openCount || 0) + (res?.metrics?.inProgressCount || 0))
      )
      .catch(() => {});
    const onUpd = () => loadState();
    window.addEventListener('petosory:compliance-updated', onUpd);
    return () => window.removeEventListener('petosory:compliance-updated', onUpd);
  }, [loadState]);

  const shopsList = useMemo(() => {
    if (shopProfiles.length > 0) return shopProfiles;
    return [{ id: 'shop-flagship', shopName: 'Petosory Flagship Store' }];
  }, [shopProfiles]);

  const shopHealthByShop = compState?.shopHealthByShop || {};
  const appeals = useMemo(() => compState?.appeals || [], [compState]);
  const tickets = useMemo(() => compState?.tickets || [], [compState]);
  const memberships = useMemo(() => compState?.memberships || [], [compState]);
  const marketTrends = useMemo(() => compState?.marketTrends || [], [compState]);

  const sortedAppeals = useMemo(() => {
    const rank = { PENDING: 0, APPROVED: 1, REJECTED: 2 };
    return [...appeals].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
  }, [appeals]);

  const sortedTickets = useMemo(() => {
    const statusRank = { OPEN: 0, IN_PROGRESS: 1, RESOLVED: 2, CLOSED: 3 };
    return [...tickets].sort((a, b) => {
      const sr = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9);
      if (sr !== 0) return sr;
      return priorityRank(a.priority) - priorityRank(b.priority);
    });
  }, [tickets]);

  const pendingAppealsCount = appeals.filter((a) => a.status === 'PENDING').length;
  const openTicketsCount = tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length;
  const highRiskShopsCount = Object.values(shopHealthByShop).filter((h) => (h.tier || 0) >= 2).length;

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await complianceService.updateConfig(cfgForm);
      await loadState();
      onNotify?.('success', 'Đã lưu Bộ chuẩn Sức khỏe Gian hàng, khung xử phạt 5 bậc và SLA Ticket!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình tuân thủ.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssuePenalty = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await complianceService.issuePenalty({
        ...penForm,
        points: Number(penForm.points) || 2,
      });
      setPenForm((prev) => ({ ...prev, reason: '', relatedOrderId: '' }));
      await loadState();
      onNotify?.(
        'success',
        `Đã cộng +${res.penalty.points} điểm phạt cho ${res.penalty.shopName} → Hiện ở ${res.shopHealth?.tierMeta?.label || 'mức mới'}.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể ghi nhận điểm phạt.');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveAppeal = async (appealId, decision) => {
    setBusy(true);
    try {
      const res = await complianceService.resolveAppeal(appealId, {
        decision,
        adminDecisionNote: (appealNotes[appealId] || '').trim(),
      });
      await loadState();
      if (res?.restoredProduct) {
        onProductsChanged?.();
      }
      onNotify?.(
        'success',
        decision === 'APPROVE'
          ? res?.restoredProduct
            ? `Đã chấp thuận kháng nghị & tự động khôi phục sản phẩm "${res.restoredProduct.name}" lên sàn!`
            : 'Đã chấp thuận kháng nghị & tự động gỡ điểm phạt / tính lại bậc gian hàng!'
          : 'Đã từ chối đơn kháng nghị và gửi ghi chú cho Chủ Shop.'
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xử lý đơn kháng nghị.');
    } finally {
      setBusy(false);
    }
  };

  const handleReplyTicket = async (ticket) => {
    const msg = (ticketReplyDrafts[ticket.id] || '').trim();
    const nextStatus = ticketStatusDrafts[ticket.id] || (ticket.status === 'OPEN' ? 'IN_PROGRESS' : ticket.status);
    if (!msg && nextStatus === ticket.status) return;
    setBusy(true);
    try {
      await complianceService.replyTicket(ticket.id, {
        message: msg,
        status: nextStatus,
      });
      setTicketReplyDrafts((prev) => ({ ...prev, [ticket.id]: '' }));
      await loadState();
      onNotify?.('success', `Đã cập nhật Ticket #${ticket.id} (${nextStatus}).`);
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật Ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTrendsMembership = async (shopId, currentTier) => {
    const nextTier = currentTier === 'PRO_TRENDS' ? 'FREE' : 'PRO_TRENDS';
    setBusy(true);
    try {
      await complianceService.setTrendsMembership({ shopId, tier: nextTier });
      await loadState();
      onNotify?.(
        'success',
        nextTier === 'PRO_TRENDS'
          ? 'Đã kích hoạt Gói Pro Insights (Xu hướng thị trường) cho Shop!'
          : 'Đã chuyển Shop về gói Miễn phí.'
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật gói thành viên.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddTrend = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await complianceService.addMarketTrend(trendForm);
      setTrendForm((prev) => ({ ...prev, keyword: '', demandTag: '' }));
      await loadState();
      onNotify?.('success', 'Đã xuất bản từ khóa xu hướng mới tới toàn bộ Shop gói Pro Insights!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể thêm từ khóa xu hướng.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-compliance-governance">
      {/* KPI Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Shop đang bị chế tài (≥ Bậc 2)
          </div>
          <div className="mt-1.5 text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {highRiskShopsCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Đơn Kháng nghị chờ duyệt
          </div>
          <div className="mt-1.5 text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums">
            {pendingAppealsCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Ticket Đối tác cần xử lý (SLA)
          </div>
          <div className="mt-1.5 text-2xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
            {openTicketsCount}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Từ khóa Xu hướng Thị trường
          </div>
          <div className="mt-1.5 text-2xl font-black text-violet-600 dark:text-violet-400 tabular-nums">
            {marketTrends.length}
          </div>
        </div>
      </div>

      {/* Sub-tab Switcher */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              id: 'health_rules',
              label: '1. Sức khỏe Shop & Khung phạt 5 bậc',
              icon: ShieldAlert,
              badge: highRiskShopsCount,
              badgeCls: 'bg-rose-600 text-white',
            },
            {
              id: 'appeals_tickets',
              label: '2. Duyệt Kháng nghị & Hàng chờ Ticket SLA',
              icon: Scale,
              badge: pendingAppealsCount + openTicketsCount,
              badgeCls: 'bg-amber-500 text-white',
            },
            {
              id: 'market_trends',
              label: '3. Gói Xu hướng Thị trường (Pro Insights)',
              icon: Flame,
              badge: marketTrends.length,
              badgeCls: 'bg-violet-600 text-white',
            },
            {
              id: 'antifraud',
              label: '4. Chống Gian lận (Anti-Fraud)',
              icon: Radar,
              badge: openFraudAlerts,
              badgeCls: 'bg-rose-600 text-white',
            },
            {
              id: 'legal',
              label: '5. Điều khoản & Nhật ký Đồng ý',
              icon: FileSignature,
              badge: 0,
              badgeCls: 'bg-indigo-600 text-white',
            },
            {
              id: 'helpdesk',
              label: '6. CSKH Cấp sàn (Helpdesk)',
              icon: Headphones,
              badge: openHelpdeskTickets,
              badgeCls: 'bg-sky-600 text-white',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-comp-sub-${tab.id}`}
                onClick={() => setSubTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : tab.badgeCls
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* ================= SUB-TAB 1: SHOP HEALTH SCOREBOARD, ISSUE PENALTY & 5-TIER RULES ================= */}
      {subTab === 'health_rules' && (
        <div className="space-y-5">
          {/* Live Shop Health Scoreboard */}
          <div
            data-testid="admin-shop-health-board"
            className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Bảng giám sát Sức khỏe Gian hàng &amp; Mức phạt hiện hành
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Gian hàng</th>
                    <th className="py-2 px-3 text-center">Điểm SK</th>
                    <th className="py-2 px-3 text-center">Giao trễ / Hủy / Hoàn</th>
                    <th className="py-2 px-3 text-center">Phản hồi Chat</th>
                    <th className="py-2 px-3 text-center">Điểm phạt</th>
                    <th className="py-2 pl-3">Bậc xử phạt hiện tại</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {shopsList.map((sp) => {
                    const h = shopHealthByShop[sp.id];
                    if (!h) return null;
                    return (
                      <tr key={sp.id} data-testid={`admin-health-row-${sp.id}`}>
                        <td className="py-3 pr-3 font-extrabold text-slate-900 dark:text-white">
                          {sp.shopName}
                        </td>
                        <td className="py-3 px-3 text-center font-black tabular-nums">
                          {h.healthScore}/100
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums text-slate-600 dark:text-slate-300">
                          {h.lateShipmentRate}% / {h.shopCancellationRate}% / {h.returnRefundRate}%
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {h.chatResponseRate}%
                        </td>
                        <td className="py-3 px-3 text-center font-black text-rose-600 dark:text-rose-400 tabular-nums">
                          {h.activePenaltyPoints}đ
                        </td>
                        <td className="py-3 pl-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border inline-block ${h.tierMeta?.badgeCls}`}
                          >
                            {h.tierMeta?.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Issue Penalty Points Form */}
            <form
              onSubmit={handleIssuePenalty}
              data-testid="admin-issue-penalty-form"
              className="xl:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 h-fit"
            >
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  Ghi nhận Điểm phạt Vi phạm Gian hàng
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Hệ thống tự động áp chế tài bậc 1→5 ngay sau khi cộng điểm (VD: ≥12đ khóa đăng sản phẩm mới).
                </p>
              </div>

              <select
                data-testid="admin-pen-shop"
                value={penForm.shopId}
                onChange={(e) => setPenForm({ ...penForm, shopId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              >
                {shopsList.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.shopName}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  data-testid="admin-pen-category"
                  value={penForm.category}
                  onChange={(e) => setPenForm({ ...penForm, category: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                >
                  {PENALTY_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={15}
                  data-testid="admin-pen-points"
                  value={penForm.points}
                  onChange={(e) => setPenForm({ ...penForm, points: Number(e.target.value) || 1 })}
                  placeholder="Số điểm phạt"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-black"
                />
              </div>

              <textarea
                rows={3}
                required
                data-testid="admin-pen-reason"
                value={penForm.reason}
                onChange={(e) => setPenForm({ ...penForm, reason: e.target.value })}
                placeholder="Mô tả lỗi vi phạm chính sách / SLA (tối thiểu 5 ký tự)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />

              <button
                type="submit"
                data-testid="admin-pen-submit-btn"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Áp dụng Điểm phạt &amp; Cập nhật Bậc xử phạt</span>
              </button>
            </form>

            {/* Benchmarks, 5-Tier Thresholds & Ticket SLA Config */}
            <form
              onSubmit={handleSaveConfig}
              data-testid="admin-compliance-config-form"
              className="xl:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
            >
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Bộ luật Chấm điểm Chuẩn sàn, Ngưỡng 5 Bậc xử phạt &amp; SLA Hỗ trợ
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tùy chỉnh chỉ tiêu vận hành và số điểm kích hoạt từng mức chế tài tự động.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Giao trễ tối đa (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={cfgForm.maxLateShipmentRate}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxLateShipmentRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Hủy lỗi Shop (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={cfgForm.maxShopCancelRate}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxShopCancelRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Hoàn trả tối đa (%)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={cfgForm.maxReturnRefundRate}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, maxReturnRefundRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Phản hồi Chat (≥%)
                  </label>
                  <input
                    type="number"
                    value={cfgForm.minChatResponseRate}
                    onChange={(e) =>
                      setCfgForm({ ...cfgForm, minChatResponseRate: Number(e.target.value) })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 mb-2">
                  Ngưỡng điểm kích hoạt 5 Bậc xử phạt:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  {[
                    { k: 'tier1', l: 'B1: Nhắc nhở' },
                    { k: 'tier2', l: 'B2: Giảm hiển thị' },
                    { k: 'tier3', l: 'B3: Cấm KM' },
                    { k: 'tier4', l: 'B4: Khóa đăng SP' },
                    { k: 'tier5', l: 'B5: Đóng Shop' },
                  ].map((item) => (
                    <div key={item.k}>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">{item.l}</label>
                      <input
                        type="number"
                        min={1}
                        value={cfgForm.tierThresholds?.[item.k] ?? 3}
                        onChange={(e) =>
                          setCfgForm({
                            ...cfgForm,
                            tierThresholds: {
                              ...(cfgForm.tierThresholds || {}),
                              [item.k]: Number(e.target.value) || 1,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                data-testid="admin-compliance-config-save-btn"
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>Lưu Bộ chuẩn &amp; Khung xử phạt</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 2: APPEALS APPROVAL & PRIORITY SLA TICKET QUEUE ================= */}
      {subTab === 'appeals_tickets' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Appeals Moderation Queue */}
          <div
            data-testid="admin-appeals-queue"
            className="xl:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5"
          >
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-500" />
                Hàng chờ Duyệt Đơn Kháng nghị ({appeals.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Chấp thuận kháng nghị sẽ tự động gỡ điểm phạt (hạ bậc xử phạt) hoặc khôi phục sản phẩm bị gỡ nhầm lên sàn.
              </p>
            </div>

            {sortedAppeals.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                Chưa có đơn kháng nghị nào từ Chủ Shop.
              </p>
            ) : (
              <div className="space-y-3">
                {sortedAppeals.map((a) => {
                  const isPending = a.status === 'PENDING';
                  return (
                    <div
                      key={a.id}
                      data-testid={`admin-appeal-card-${a.id}`}
                      className={`p-3.5 rounded-xl border space-y-2.5 text-xs ${
                        isPending
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-black text-slate-900 dark:text-white">
                            {a.shopName}
                          </span>
                          <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {a.appealType === 'PRODUCT_REMOVAL_APPEAL'
                              ? 'Khôi phục Sản phẩm bị gỡ'
                              : 'Gỡ Điểm phạt vận hành'}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            a.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-700'
                              : a.status === 'REJECTED'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          {a.status === 'APPROVED'
                            ? 'Đã chấp thuận'
                            : a.status === 'REJECTED'
                            ? 'Đã từ chối'
                            : 'Chờ duyệt'}
                        </span>
                      </div>

                      {a.productName && (
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Sản phẩm: {a.productName} ({a.productId})
                        </div>
                      )}
                      {a.penaltyId && (
                        <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          Mã khoản phạt: #{a.penaltyId}
                        </div>
                      )}

                      <p className="text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700">
                        <strong>Lý do Shop:</strong> {a.reason}
                      </p>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        <strong>Bằng chứng:</strong> {a.evidenceSummary}{' '}
                        {a.evidenceUrl && (
                          <span className="text-sky-600 underline ml-1">{a.evidenceUrl}</span>
                        )}
                      </div>

                      {isPending ? (
                        <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                          <input
                            type="text"
                            data-testid={`admin-appeal-note-${a.id}`}
                            value={appealNotes[a.id] || ''}
                            onChange={(e) =>
                              setAppealNotes((prev) => ({ ...prev, [a.id]: e.target.value }))
                            }
                            placeholder="Ghi chú thẩm định của Admin..."
                            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-testid={`admin-appeal-approve-${a.id}`}
                              disabled={busy}
                              onClick={() => handleResolveAppeal(a.id, 'APPROVE')}
                              className="flex-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {a.appealType === 'PRODUCT_REMOVAL_APPEAL'
                                  ? 'Chấp thuận & Khôi phục SP'
                                  : 'Chấp thuận & Gỡ phạt'}
                              </span>
                            </button>
                            <button
                              type="button"
                              data-testid={`admin-appeal-reject-${a.id}`}
                              disabled={busy}
                              onClick={() => handleResolveAppeal(a.id, 'REJECT')}
                              className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Từ chối</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-500">
                          <strong>Phán quyết ({a.reviewedBy} • {a.reviewedAt}):</strong> {a.adminDecisionNote}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Priority Partner Support Ticket Queue (SLA Sorted) */}
          <div
            data-testid="admin-tickets-queue"
            className="xl:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5"
          >
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <LifeBuoy className="w-4 h-4 text-sky-500" />
                Hàng chờ Ticket Hỗ trợ Đối tác theo SLA ưu tiên ({tickets.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Tự động xếp ưu tiên Khẩn cấp (SLA 2h) → Cao (4h) → Trung bình (12h) → Thấp (24h).
              </p>
            </div>

            <div className="space-y-3">
              {sortedTickets.map((t) => (
                <div
                  key={t.id}
                  data-testid={`admin-ticket-card-${t.id}`}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${priorityBadgeCls(t.priority)}`}>
                        {t.priority} • SLA {t.slaHours}h
                      </span>
                      <span className="font-extrabold text-slate-900 dark:text-white">{t.shopName}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {t.createdAt}
                    </span>
                  </div>

                  <div>
                    <p className="font-extrabold text-slate-900 dark:text-white">{t.subject}</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                      [{ticketCatLabel(t.category)}] {t.description}
                    </p>
                  </div>

                  {(t.replies || []).length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                      {t.replies.map((rep) => (
                        <div key={rep.id} className="text-[11px] text-slate-700 dark:text-slate-200">
                          <strong>{rep.senderName}:</strong> {rep.message}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                    <input
                      type="text"
                      data-testid={`admin-tkt-reply-${t.id}`}
                      value={ticketReplyDrafts[t.id] || ''}
                      onChange={(e) =>
                        setTicketReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Nhập phản hồi kỹ thuật cho Shop..."
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    />
                    <select
                      data-testid={`admin-tkt-status-${t.id}`}
                      value={ticketStatusDrafts[t.id] || t.status}
                      onChange={(e) =>
                        setTicketStatusDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                    >
                      <option value="OPEN">Mới mở</option>
                      <option value="IN_PROGRESS">Đang xử lý</option>
                      <option value="RESOLVED">Đã giải quyết</option>
                      <option value="CLOSED">Đóng Ticket</option>
                    </select>
                    <button
                      type="button"
                      data-testid={`admin-tkt-submit-${t.id}`}
                      disabled={busy}
                      onClick={() => handleReplyTicket(t)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Cập nhật</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: PRO INSIGHTS MEMBERSHIP & HOT MARKET TRENDS ================= */}
      {subTab === 'market_trends' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Shop Pro Insights Membership Access Control */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-violet-500" />
                Quản lý Gói Thành viên Pro Insights theo Shop
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cấp quyền hoặc thu hồi gói phân tích từ khóa xu hướng thú cưng cho các gian hàng đối tác.
              </p>
            </div>

            <div className="space-y-2.5">
              {shopsList.map((sp) => {
                const mem = memberships.find((m) => m.shopId === sp.id) || { tier: 'FREE' };
                const isPro = mem.tier === 'PRO_TRENDS';
                return (
                  <div
                    key={sp.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white">{sp.shopName}</div>
                      <div className="text-[11px] text-slate-500">
                        {isPro ? `Gói PRO_TRENDS (Hạn: ${mem.expiresAt || '30 ngày'})` : 'Gói Miễn phí (Bị khóa xu hướng)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid={`admin-toggle-trends-${sp.id}`}
                      disabled={busy}
                      onClick={() => handleToggleTrendsMembership(sp.id, mem.tier)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                        isPro
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          : 'bg-violet-600 hover:bg-violet-700 text-white'
                      }`}
                    >
                      {isPro ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      <span>{isPro ? 'Thu hồi về Free' : 'Mở khóa Pro'}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Publish new Market Trend Keyword */}
            <form
              onSubmit={handleAddTrend}
              className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-2.5"
            >
              <h4 className="text-xs font-black text-slate-900 dark:text-white">
                Xuất bản Từ khóa Thú cưng Đang Hot mới
              </h4>
              <input
                type="text"
                required
                data-testid="admin-trend-keyword"
                value={trendForm.keyword}
                onChange={(e) => setTrendForm({ ...trendForm, keyword: e.target.value })}
                placeholder="VD: sữa tắm khử mùi thảo dược chó poodle"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  data-testid="admin-trend-category"
                  value={trendForm.category}
                  onChange={(e) => setTrendForm({ ...trendForm, category: e.target.value })}
                  placeholder="Ngành hàng"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  data-testid="admin-trend-volume"
                  value={trendForm.searchVolume30d}
                  onChange={(e) => setTrendForm({ ...trendForm, searchVolume30d: Number(e.target.value) })}
                  placeholder="Lượt tìm / 30N"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  step="0.5"
                  data-testid="admin-trend-growth"
                  value={trendForm.growthPct}
                  onChange={(e) => setTrendForm({ ...trendForm, growthPct: Number(e.target.value) })}
                  placeholder="Tăng trưởng %"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  data-testid="admin-trend-price"
                  value={trendForm.avgPrice}
                  onChange={(e) => setTrendForm({ ...trendForm, avgPrice: Number(e.target.value) })}
                  placeholder="Giá bán TB (đ)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                />
              </div>
              <input
                type="text"
                data-testid="admin-trend-tag"
                value={trendForm.demandTag}
                onChange={(e) => setTrendForm({ ...trendForm, demandTag: e.target.value })}
                placeholder="Gợi ý kinh doanh cho Shop..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <button
                type="submit"
                data-testid="admin-trend-add-btn"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Xuất bản Từ khóa Xu hướng</span>
              </button>
            </form>
          </div>

          {/* Live Market Trends Catalog */}
          <div className="xl:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Danh mục Từ khóa Xu hướng Thị trường đang phát hành ({marketTrends.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Từ khóa</th>
                    <th className="py-2 px-3">Ngành hàng</th>
                    <th className="py-2 px-3 text-right">Tìm/30N</th>
                    <th className="py-2 px-3 text-right">Tăng trưởng</th>
                    <th className="py-2 pl-3 text-right">Giá TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {marketTrends.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2.5 pr-3 font-extrabold text-slate-900 dark:text-white">
                        “{tr.keyword}”
                        {tr.demandTag && (
                          <div className="text-[10px] font-normal text-slate-500">{tr.demandTag}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{tr.category}</td>
                      <td className="py-2.5 px-3 text-right font-bold tabular-nums">
                        {Number(tr.searchVolume30d).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black text-emerald-600 tabular-nums">
                        +{tr.growthPct}%
                      </td>
                      <td className="py-2.5 pl-3 text-right font-bold tabular-nums">
                        {formatCurrency(tr.avgPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: ANTI-FRAUD DETECTION ==================== */}
      {subTab === 'antifraud' && (
        <AdminAntiFraudPanel
          onNotify={onNotify}
          onOpenCountChange={(cnt) => setOpenFraudAlerts(cnt)}
        />
      )}

      {/* ==================== TAB 5: LEGAL & CONSENT LOG ==================== */}
      {subTab === 'legal' && <AdminLegalConsentPanel onNotify={onNotify} />}

      {/* ==================== TAB 6: PLATFORM CUSTOMER HELPDESK ==================== */}
      {subTab === 'helpdesk' && (
        <AdminPlatformHelpdeskPanel
          onNotify={onNotify}
          onOpenCountChange={(cnt) => setOpenHelpdeskTickets(cnt)}
        />
      )}
    </div>
  );
};

export default AdminComplianceGovernance;
