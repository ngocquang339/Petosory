import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Truck,
  Scale,
  Repeat,
  Bell,
  Play,
  Gavel,
  Video,
  Save,
  ShieldAlert,
  ShieldCheck,
  FileWarning,
  RefreshCw,
} from 'lucide-react';
import {
  fulfillmentService,
  computeOrderSlaStatus,
} from '@/features/spa/services/fulfillmentService';
import { formatCurrency } from '@/shared/utils/helpers';

export const AdminFulfillmentGovernance = ({
  view = 'sla', // 'sla' | 'carriers' | 'autoship' | 'arbitration'
  orders = [],
  fulfillmentState,
  onRefreshFulfillment,
  onRefreshOrders,
  onNotify,
}) => {
  const [slaDraft, setSlaDraft] = useState(
    fulfillmentState?.slaConfig || {
      confirmHours: 24,
      handoverHours: 48,
      latePenaltyPoints: 5,
      autoCancelEnabled: true,
      autoshipLeadDays: 3,
    }
  );
  const [carriersDraft, setCarriersDraft] = useState(fulfillmentState?.platformCarriers || []);
  const [savingConfig, setSavingConfig] = useState(false);
  const [enforcingSla, setEnforcingSla] = useState(false);
  const [lastSlaScanResult, setLastSlaScanResult] = useState(null);

  const [runningAutoship, setRunningAutoship] = useState(false);
  const [lastAutoshipRun, setLastAutoshipRun] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [wdNotes, setWdNotes] = useState({});
  const [arbNotes, setArbNotes] = useState({});

  useEffect(() => {
    if (fulfillmentState?.slaConfig) {
      setSlaDraft(fulfillmentState.slaConfig);
    }
    if (Array.isArray(fulfillmentState?.platformCarriers)) {
      setCarriersDraft(fulfillmentState.platformCarriers);
    }
  }, [fulfillmentState]);

  const overdueOrders = useMemo(() => {
    const cfg = fulfillmentState?.slaConfig || slaDraft;
    return orders
      .map((o) => ({ order: o, sla: computeOrderSlaStatus(o, cfg) }))
      .filter((x) => x.sla.applicable && x.sla.breached);
  }, [orders, fulfillmentState, slaDraft]);

  const atRiskOrders = useMemo(() => {
    const cfg = fulfillmentState?.slaConfig || slaDraft;
    return orders
      .map((o) => ({ order: o, sla: computeOrderSlaStatus(o, cfg) }))
      .filter((x) => x.sla.applicable && !x.sla.breached);
  }, [orders, fulfillmentState, slaDraft]);

  const handleSaveSlaConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await fulfillmentService.updateAdminFulfillmentConfig({
        slaConfig: {
          confirmHours: Number(slaDraft.confirmHours) || 24,
          handoverHours: Number(slaDraft.handoverHours) || 48,
          latePenaltyPoints: Number(slaDraft.latePenaltyPoints) || 5,
          autoCancelEnabled: Boolean(slaDraft.autoCancelEnabled),
          autoshipLeadDays: Number(slaDraft.autoshipLeadDays) || 3,
        },
      });
      if (onRefreshFulfillment) await onRefreshFulfillment();
      onNotify?.('success', 'Đã lưu cấu hình SLA xử lý đơn & lịch đẩy đơn Auto-ship toàn sàn!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình SLA');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleEnforceSla = async () => {
    setEnforcingSla(true);
    try {
      const res = await fulfillmentService.enforceOrderSla();
      setLastSlaScanResult(res);
      if (onRefreshOrders) await onRefreshOrders();
      if (onRefreshFulfillment) await onRefreshFulfillment();
      const count = Number(res.breachedCount) || 0;
      onNotify?.(
        count > 0 ? 'success' : 'info',
        count > 0
          ? `Đã tự động hủy ${count} đơn quá hạn SLA, hoàn tiền khách & phạt điểm vận hành Shop!`
          : 'Không có đơn nào vi phạm quá hạn SLA ở thời điểm hiện tại.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi khi chạy quét SLA tự động');
    } finally {
      setEnforcingSla(false);
    }
  };

  const handleCarrierFieldChange = (carrierId, field, value) => {
    setCarriersDraft((prev) =>
      prev.map((c) => (c.id === carrierId ? { ...c, [field]: value } : c))
    );
  };

  const handleSaveCarriers = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await fulfillmentService.updateAdminFulfillmentConfig({
        platformCarriers: carriersDraft.map((c) => ({
          ...c,
          baseFee: Number(c.baseFee) || 0,
          perKgBulkyFee: Number(c.perKgBulkyFee) || 0,
          subsidyAmount: Number(c.subsidyAmount) || 0,
          subsidyMinOrder: Number(c.subsidyMinOrder) || 0,
        })),
      });
      if (onRefreshFulfillment) await onRefreshFulfillment();
      onNotify?.('success', 'Đã cập nhật hợp đồng ĐVVC, khung giá cước & mức trợ giá vận chuyển!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật cấu hình ĐVVC');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResolveWeightDispute = async (wdId, decision) => {
    setBusyId(wdId);
    try {
      await fulfillmentService.resolveWeightDispute(wdId, {
        decision,
        adminResolutionNote:
          wdNotes[wdId]?.trim() ||
          (decision === 'REFUNDED_TO_SHOP'
            ? 'Admin đã đối soát ảnh cân thực tế của Shop với API hãng vận chuyển — hoàn lại phí chênh lệch cho Shop.'
            : 'Cân quy đổi kích thước thùng của ĐVVC đúng biểu phí hợp đồng — giữ nguyên phụ phí.'),
      });
      if (onRefreshFulfillment) await onRefreshFulfillment();
      onNotify?.(
        'success',
        decision === 'REFUNDED_TO_SHOP'
          ? 'Đã chốt đối soát: Hoàn tiền chênh lệch cân nặng cho Shop!'
          : 'Đã chốt đối soát: Giữ nguyên cước thực tế từ ĐVVC.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý đối soát cân nặng');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendAutoshipReminder = async (subId) => {
    setBusyId(subId);
    try {
      await fulfillmentService.sendAutoshipPaymentReminder(subId);
      if (onRefreshFulfillment) await onRefreshFulfillment();
      onNotify?.('success', 'Đã gửi thông báo nhắc thanh toán & gia hạn kỳ giao tới khách hàng!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể gửi nhắc thanh toán');
    } finally {
      setBusyId(null);
    }
  };

  const handleRunDueAutoships = async () => {
    setRunningAutoship(true);
    try {
      const res = await fulfillmentService.runDueAutoships();
      setLastAutoshipRun(res);
      if (onRefreshFulfillment) await onRefreshFulfillment();
      if (onRefreshOrders) await onRefreshOrders();
      const count = Number(res.dispatchedCount) || 0;
      onNotify?.(
        count > 0 ? 'success' : 'info',
        count > 0
          ? `Đã khởi tạo và đẩy ${count} đơn định kỳ về cổng Shop (trước ${res.leadDays || 3} ngày giao)!`
          : 'Chưa có gói Auto-ship nào rơi vào cửa sổ đến hạn cần đẩy đơn.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi khi chạy lịch Auto-ship tự động');
    } finally {
      setRunningAutoship(false);
    }
  };

  const handleRequestEvidence = async (caseId) => {
    setBusyId(caseId);
    try {
      await fulfillmentService.requestArbitrationEvidence(
        caseId,
        arbNotes[caseId]?.trim() ||
          'Trọng tài Admin yêu cầu cả Khách hàng (video mở hộp rõ mã vận đơn) và Shop (video đóng gói nguyên seal) bổ sung trong vòng 24 giờ.'
      );
      if (onRefreshFulfillment) await onRefreshFulfillment();
      onNotify?.('info', 'Đã gửi yêu cầu bổ sung video bằng chứng tới cả Khách hàng và Chủ Shop!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể yêu cầu bổ sung bằng chứng');
    } finally {
      setBusyId(null);
    }
  };

  const handleIssueVerdict = async (caseId, verdict) => {
    setBusyId(caseId);
    try {
      const defaultNote =
        verdict === 'REFUND_CUSTOMER'
          ? 'Sau khi kiểm tra video mở hộp và đóng gói, Trọng tài Admin phán quyết hoàn 100% tiền về cho Khách hàng.'
          : verdict === 'RELEASE_TO_SHOP'
          ? 'Video đóng gói của Shop hợp lệ, sản phẩm hoàn bị khui sử dụng — Trọng tài Admin phán quyết giải ngân cho Chủ Shop.'
          : 'Hai bên cùng chịu một phần rủi ro vận chuyển — Trọng tài Admin phán quyết chia đôi 50/50.';

      await fulfillmentService.issueArbitrationVerdict(caseId, {
        verdict,
        verdictNote: arbNotes[caseId]?.trim() || defaultNote,
      });
      if (onRefreshFulfillment) await onRefreshFulfillment();
      if (onRefreshOrders) await onRefreshOrders();
      onNotify?.('success', 'Đã ban hành phán quyết Trọng tài cuối cùng & đồng bộ trạng thái đơn!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể ban hành phán quyết');
    } finally {
      setBusyId(null);
    }
  };

  // ==================== VIEW 1: SLA POLICY & AUTO-ENFORCEMENT ====================
  if (view === 'sla') {
    return (
      <div className="space-y-5" data-testid="admin-fulfillment-sla-panel">
        <form
          onSubmit={handleSaveSlaConfig}
          className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Thiết lập SLA Xử lý Đơn hàng Toàn sàn
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quy định thời hạn Shop phải xác nhận và bàn giao vận chuyển. Quá hạn hệ thống tự hủy đơn, hoàn tiền khách &amp; trừ điểm vận hành Shop.
                </p>
              </div>
            </div>
            <button
              type="submit"
              data-testid="admin-sla-save-btn"
              disabled={savingConfig}
              className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 hover:bg-slate-800 dark:hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'Đang lưu...' : 'Lưu cấu hình SLA'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Hạn xác nhận đơn (giờ)
              </label>
              <input
                type="number"
                min={1}
                max={168}
                data-testid="admin-sla-confirm-input"
                value={slaDraft.confirmHours}
                onChange={(e) => setSlaDraft({ ...slaDraft, confirmHours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Hạn bàn giao vận chuyển (giờ)
              </label>
              <input
                type="number"
                min={2}
                max={240}
                data-testid="admin-sla-handover-input"
                value={slaDraft.handoverHours}
                onChange={(e) => setSlaDraft({ ...slaDraft, handoverHours: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Điểm phạt Shop giao trễ
              </label>
              <input
                type="number"
                min={1}
                max={30}
                data-testid="admin-sla-penalty-input"
                value={slaDraft.latePenaltyPoints}
                onChange={(e) => setSlaDraft({ ...slaDraft, latePenaltyPoints: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Đẩy đơn Auto-ship trước (ngày)
              </label>
              <input
                type="number"
                min={1}
                max={14}
                data-testid="admin-sla-autoship-lead-input"
                value={slaDraft.autoshipLeadDays}
                onChange={(e) => setSlaDraft({ ...slaDraft, autoshipLeadDays: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(slaDraft.autoCancelEnabled)}
              onChange={(e) => setSlaDraft({ ...slaDraft, autoCancelEnabled: e.target.checked })}
              className="rounded accent-rose-600"
            />
            <span>
              Bật chế độ tự động hủy đơn, hoàn tiền khách và cộng điểm phạt Shop khi vượt ngưỡng SLA
            </span>
          </label>
        </form>

        {/* Live Overdue SLA Enforcement Scanner */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-rose-200 dark:border-rose-900/60 p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-rose-500" />
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Giám sát &amp; Quét cưỡng chế Đơn quá hạn SLA ({overdueOrders.length} vi phạm)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đang theo dõi <strong>{atRiskOrders.length + overdueOrders.length}</strong> đơn ở trạng thái Chờ duyệt / Đang đóng gói.
              </p>
            </div>

            <button
              type="button"
              data-testid="admin-enforce-sla-btn"
              disabled={enforcingSla}
              onClick={handleEnforceSla}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${enforcingSla ? 'animate-spin' : ''}`} />
              <span>
                {enforcingSla
                  ? 'Đang quét & xử lý SLA...'
                  : `Quét & Tự động hủy đơn quá hạn SLA (${overdueOrders.length})`}
              </span>
            </button>
          </div>

          {lastSlaScanResult && (
            <div
              data-testid="admin-sla-scan-result"
              className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 space-y-1"
            >
              <p className="font-black flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lastSlaScanResult.breachedCount > 0
                    ? `Đã tự động hủy ${lastSlaScanResult.breachedCount} đơn quá hạn SLA, hoàn tiền khách & phạt điểm Shop!`
                    : 'Không có đơn hàng nào vi phạm quá hạn SLA.'}
                </span>
              </p>
              {lastSlaScanResult.breachedOrders?.length > 0 && (
                <p className="text-[11px] opacity-90">
                  Đơn đã tự hủy:{' '}
                  {lastSlaScanResult.breachedOrders
                    .map((o) => `#${o.orderId} (Hoàn ${formatCurrency(o.refundedAmount)} • Phạt -${o.penaltyPoints}đ Shop)`)
                    .join(' | ')}
                </p>
              )}
            </div>
          )}

          {overdueOrders.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-center text-xs text-slate-500">
              Tuyệt vời! Hiện không có đơn hàng nào vượt quá hạn SLA xác nhận ({slaDraft.confirmHours}h) hoặc bàn giao ({slaDraft.handoverHours}h).
            </div>
          ) : (
            <div className="space-y-2.5">
              {overdueOrders.map(({ order, sla }) => (
                <div
                  key={order.id}
                  data-testid={`admin-sla-overdue-${order.id}`}
                  className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-900 dark:text-white">#{order.id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black">
                        {sla.label}
                      </span>
                      <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
                        Shop: {order.shopName || 'Petosory Flagship Store'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Khách: {order.receiver?.fullName || order.customerEmail} • Thanh toán: {order.paymentMethod} ({order.paymentStatus})
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Dự kiến trừ -{slaDraft.latePenaltyPoints} điểm vận hành
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== VIEW 2: CARRIER CONTRACTS, SUBSIDY & WEIGHT DISPUTES ====================
  if (view === 'carriers') {
    const disputes = fulfillmentState?.weightDisputes || [];
    return (
      <div className="space-y-5" data-testid="admin-fulfillment-carriers-panel">
        <form
          onSubmit={handleSaveCarriers}
          className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Hợp đồng API Hãng Vận chuyển, Khung cước &amp; Trợ giá Ship
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin ký hợp đồng API &amp; khung cước sàn (GHN, GHTK, Ahamove, SPX). Chủ Shop chủ động liên hệ hãng/tài xế đã bật khi giao đơn (không tạo role Shipper nội bộ).
                </p>
              </div>
            </div>
            <button
              type="submit"
              data-testid="admin-carriers-save-btn"
              disabled={savingConfig}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'Đang lưu...' : 'Lưu khung cước & trợ giá'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">Hãng ĐVVC</th>
                  <th className="py-2 px-2">Trạng thái API</th>
                  <th className="py-2 px-2">Cước cơ bản (₫)</th>
                  <th className="py-2 px-2">Phụ phí hàng nặng (₫/kg)</th>
                  <th className="py-2 px-2">Trợ giá sàn (₫)</th>
                  <th className="py-2 px-2">Đơn tối thiểu trợ giá (₫)</th>
                  <th className="py-2 px-2">Hàng nặng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {carriersDraft.map((c) => {
                  const isActive = c.apiContractStatus !== 'SUSPENDED';
                  return (
                  <tr key={c.id} data-testid={`admin-carrier-row-${c.id}`}>
                    <td className="py-2.5 pr-3">
                      <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={(e) =>
                            handleCarrierFieldChange(
                              c.id,
                              'apiContractStatus',
                              e.target.checked
                                ? c.id === 'self_express'
                                  ? 'SELF_ARRANGED'
                                  : 'ACTIVE'
                                : 'SUSPENDED'
                            )
                          }
                          className="rounded accent-sky-600"
                        />
                        <span>{c.name}</span>
                      </label>
                      {c.supportsExpress2H && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          Hỗ trợ Hỏa tốc 2H
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          c.apiContractStatus === 'SUSPENDED'
                            ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                            : c.apiContractStatus === 'SELF_ARRANGED'
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {c.apiContractStatus || 'ACTIVE'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={c.baseFee}
                        onChange={(e) => handleCarrierFieldChange(c.id, 'baseFee', e.target.value)}
                        className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={c.perKgBulkyFee}
                        onChange={(e) => handleCarrierFieldChange(c.id, 'perKgBulkyFee', e.target.value)}
                        className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        data-testid={`admin-carrier-subsidy-${c.id}`}
                        value={c.subsidyAmount}
                        onChange={(e) => handleCarrierFieldChange(c.id, 'subsidyAmount', e.target.value)}
                        className="w-24 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        value={c.subsidyMinOrder}
                        onChange={(e) => handleCarrierFieldChange(c.id, 'subsidyMinOrder', e.target.value)}
                        className="w-28 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="checkbox"
                        checked={Boolean(c.supportsBulky)}
                        onChange={(e) => handleCarrierFieldChange(c.id, 'supportsBulky', e.target.checked)}
                        className="rounded accent-sky-600"
                      />
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </form>

        {/* Weight Discrepancy Reconciliation Queue */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <Scale className="w-5 h-5 text-amber-500" />
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                Đối soát Sai lệch Cân nặng ĐVVC ({disputes.length} hồ sơ)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Admin đứng ra đối soát khi hãng vận chuyển báo cân nặng quy đổi thực tế chênh lệch với khai báo tại kho Shop.
              </p>
            </div>
          </div>

          {disputes.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">Chưa có hồ sơ đối soát cân nặng nào.</p>
          ) : (
            <div className="space-y-3">
              {disputes.map((wd) => {
                const isOpen = wd.status === 'OPEN';
                return (
                  <div
                    key={wd.id}
                    data-testid={`admin-wd-item-${wd.id}`}
                    className={`p-4 rounded-2xl border text-xs space-y-3 ${
                      isOpen
                        ? 'bg-amber-50/50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 dark:text-white">
                          Đơn #{wd.orderId}
                        </span>
                        <span className="text-slate-500">({wd.shopName})</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px]">
                          {wd.carrierName} • {wd.trackingCode}
                        </span>
                      </div>
                      <span
                        data-testid={`admin-wd-status-${wd.id}`}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                          wd.status === 'REFUNDED_TO_SHOP'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : wd.status === 'UPHELD_CARRIER'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {wd.status === 'REFUNDED_TO_SHOP'
                          ? 'Đã hoàn chênh lệch cho Shop'
                          : wd.status === 'UPHELD_CARRIER'
                          ? 'Giữ nguyên cước ĐVVC'
                          : 'Chờ Admin đối soát'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                      <div>
                        <span className="text-[10px] text-slate-400">Shop khai báo:</span>
                        <p className="font-black text-slate-900 dark:text-white">{wd.declaredWeightKg} kg</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">ĐVVC đo quy đổi:</span>
                        <p className="font-black text-rose-600 dark:text-rose-400">{wd.carrierWeightKg} kg</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400">Phí phụ thu tranh chấp:</span>
                        <p className="font-black text-amber-600 dark:text-amber-400 tabular-nums">
                          +{formatCurrency(wd.extraFeeVnd)}
                        </p>
                      </div>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300">
                      <strong>Giải trình của Shop:</strong> {wd.shopEvidenceNote}
                    </p>

                    {isOpen ? (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          data-testid={`admin-wd-note-${wd.id}`}
                          value={wdNotes[wd.id] || ''}
                          onChange={(e) => setWdNotes({ ...wdNotes, [wd.id]: e.target.value })}
                          placeholder="Ghi chú kết quả làm việc với hãng vận chuyển..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            data-testid={`admin-wd-refund-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleResolveWeightDispute(wd.id, 'REFUNDED_TO_SHOP')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                          >
                            Hoàn chênh lệch cho Shop
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-wd-uphold-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleResolveWeightDispute(wd.id, 'UPHELD_CARRIER')}
                            className="px-3.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            Giữ nguyên cước ĐVVC
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                        Kết luận Admin: {wd.adminResolutionNote} ({wd.resolvedAt})
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== VIEW 3: AUTO-SHIP SCHEDULER ====================
  if (view === 'autoship') {
    const subs = fulfillmentState?.autoships || [];
    const leadDays = Number(fulfillmentState?.slaConfig?.autoshipLeadDays) || 3;
    const nowMs = Date.now();

    return (
      <div className="space-y-5" data-testid="admin-fulfillment-autoship-panel">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-indigo-200 dark:border-indigo-900/60 p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Repeat className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  Điều phối Đơn hàng Định kỳ Toàn sàn (Auto-ship / Subscription)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Admin quản lý lịch chạy tự động, gửi nhắc thanh toán cho khách và đẩy đơn về cổng Shop trước ngày giao <strong>{leadDays} ngày</strong> để Shop chuẩn bị sẵn tồn kho.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="admin-as-run-due-btn"
              disabled={runningAutoship}
              onClick={handleRunDueAutoships}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
            >
              <Play className="w-4 h-4" />
              <span>
                {runningAutoship
                  ? 'Đang đẩy đơn định kỳ...'
                  : `Chạy lịch & Đẩy đơn đến hạn (≤ ${leadDays} ngày) về Shop`}
              </span>
            </button>
          </div>

          {lastAutoshipRun && (
            <div
              data-testid="admin-as-run-result"
              className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 space-y-1"
            >
              <p className="font-black flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {lastAutoshipRun.dispatchedCount > 0
                    ? `Đã khởi tạo và đẩy ${lastAutoshipRun.dispatchedCount} đơn định kỳ về cổng Shop!`
                    : 'Chưa có gói Auto-ship nào rơi vào cửa sổ đến hạn.'}
                </span>
              </p>
              {lastAutoshipRun.dispatched?.length > 0 && (
                <p className="text-[11px]">
                  Đơn vừa đẩy về Shop:{' '}
                  {lastAutoshipRun.dispatched
                    .map((o) => `#${o.orderId} (${formatCurrency(o.totalAmount)})`)
                    .join(', ')}
                </p>
              )}
            </div>
          )}

          {subs.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">Chưa có gói Auto-ship nào trên sàn.</p>
          ) : (
            <div className="space-y-3">
              {subs.map((sub) => {
                const nextMs = new Date(sub.nextDeliveryDate).getTime();
                const daysLeft = Math.ceil((nextMs - nowMs) / (24 * 3600 * 1000));
                const isDueSoon = sub.status === 'ACTIVE' && daysLeft <= leadDays;
                return (
                  <div
                    key={sub.id}
                    data-testid={`admin-as-row-${sub.id}`}
                    className={`p-4 rounded-2xl border text-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                      isDueSoon
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 dark:text-white">
                          {sub.productName}
                        </span>
                        {sub.variantLabel && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">
                            {sub.variantLabel}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-black">
                          Chu kỳ {sub.intervalDays} ngày • SL: x{sub.quantity}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            sub.status === 'ACTIVE'
                              ? isDueSoon
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {sub.status === 'ACTIVE'
                            ? isDueSoon
                              ? `Đến hạn đẩy đơn (còn ${Math.max(0, daysLeft)} ngày)`
                              : `Đang chạy (còn ${daysLeft} ngày)`
                            : sub.status === 'PAUSED'
                            ? 'Khách đang tạm dừng'
                            : 'Đã hủy gói'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Khách: <strong>{sub.customerName}</strong> ({sub.customerEmail}) • Shop: {sub.shopName} • Giao dự kiến:{' '}
                        <strong>{new Date(sub.nextDeliveryDate).toLocaleDateString('vi-VN')}</strong>
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          Giá định kỳ (-{sub.discountPercent || 5}%):{' '}
                          <strong className="text-orange-600 dark:text-amber-400">
                            {formatCurrency(
                              Math.round(sub.unitPrice * sub.quantity * (1 - (sub.discountPercent || 5) / 100))
                            )}
                          </strong>
                        </span>
                        {sub.paymentReminderSentAt && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            ✓ Đã nhắc thanh toán: {sub.paymentReminderSentAt}
                          </span>
                        )}
                        {sub.lastOrderId && (
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                            Đơn gần nhất: #{sub.lastOrderId} ({sub.lastDispatchedAt})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {sub.status === 'ACTIVE' && (
                        <button
                          type="button"
                          data-testid={`admin-as-remind-${sub.id}`}
                          disabled={busyId === sub.id}
                          onClick={() => handleSendAutoshipReminder(sub.id)}
                          className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>Nhắc thanh toán</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== VIEW 4: ADMIN ARBITRATION (VIDEO EVIDENCE) ====================
  const cases = fulfillmentState?.arbitrationCases || [];
  return (
    <div className="space-y-5" data-testid="admin-fulfillment-arbitration-panel">
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-purple-200 dark:border-purple-900/60 p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Gavel className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Trọng tài Phân xử Tranh chấp Đổi/Trả &amp; Hoàn tiền ({cases.length} hồ sơ)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Khi Chủ Shop khiếu nại ngược lại yêu cầu trả hàng của Khách, Admin yêu cầu 2 bên cung cấp <strong>video mở hộp / video đóng gói</strong>, đối chiếu bằng chứng và ban hành phán quyết cuối cùng.
            </p>
          </div>
        </div>

        {cases.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">
            Chưa có hồ sơ tranh chấp nào cần Trọng tài Admin phân xử.
          </p>
        ) : (
          <div className="space-y-4">
            {cases.map((c) => {
              const isResolved = c.status === 'RESOLVED';
              return (
                <div
                  key={c.id}
                  data-testid={`admin-arb-card-${c.id}`}
                  className={`p-4 rounded-2xl border space-y-3.5 text-xs ${
                    isResolved
                      ? 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700'
                      : 'bg-purple-50/40 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-sm text-slate-900 dark:text-white">
                        Hồ sơ #{c.id} • Đơn #{c.orderId}
                      </span>
                      <span className="text-slate-500">
                        Giá trị tranh chấp: <strong className="text-orange-600 dark:text-amber-400">{formatCurrency(c.orderAmount)}</strong>
                      </span>
                    </div>
                    <span
                      data-testid={`admin-arb-status-${c.id}`}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        isResolved
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : c.status === 'EVIDENCE_REQUESTED'
                          ? 'bg-amber-500 text-white'
                          : 'bg-purple-600 text-white'
                      }`}
                    >
                      {isResolved
                        ? c.verdict === 'REFUND_CUSTOMER'
                          ? 'Phán quyết: Hoàn tiền Khách'
                          : c.verdict === 'RELEASE_TO_SHOP'
                          ? 'Phán quyết: Giải ngân Shop'
                          : 'Phán quyết: Chia 50/50'
                        : c.status === 'EVIDENCE_REQUESTED'
                        ? 'Đã yêu cầu 2 bên bổ sung video'
                        : 'Chờ Trọng tài phân xử'}
                    </span>
                  </div>

                  {/* Side-by-Side Evidence Comparison */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-rose-200/80 dark:border-rose-900/60 space-y-1.5">
                      <p className="font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                        <FileWarning className="w-4 h-4 shrink-0" />
                        <span>Phía Khách hàng ({c.customerName})</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        <strong>Khiếu nại:</strong> {c.customerClaimReason}
                      </p>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold text-[11px]">
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        <span>Video mở hộp: {c.customerUnboxingVideo || 'Chưa nộp'}</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-900/60 space-y-1.5">
                      <p className="font-black text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>Phía Chủ Shop ({c.shopName})</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        <strong>Khiếu nại ngược:</strong> {c.shopCounterReason}
                      </p>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold text-[11px]">
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        <span>Video đóng gói: {c.shopPackingVideo || 'Chưa nộp'}</span>
                      </div>
                    </div>
                  </div>

                  {c.evidenceRequestedAt && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                      <strong>Yêu cầu bổ sung bằng chứng ({c.evidenceRequestedAt}):</strong> {c.evidenceRequestNote}
                    </div>
                  )}

                  {isResolved ? (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 space-y-0.5">
                      <p className="font-black">Phán quyết cuối cùng ({c.resolvedAt} • {c.resolvedBy}):</p>
                      <p>{c.verdictNote}</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <textarea
                        rows={2}
                        data-testid={`admin-arb-note-${c.id}`}
                        value={arbNotes[c.id] || ''}
                        onChange={(e) => setArbNotes({ ...arbNotes, [c.id]: e.target.value })}
                        placeholder="Nhập lý do yêu cầu bổ sung video hoặc nội dung phán quyết Trọng tài..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          data-testid={`admin-arb-req-evidence-${c.id}`}
                          disabled={busyId === c.id}
                          onClick={() => handleRequestEvidence(c.id)}
                          className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Yêu cầu 2 bên bổ sung video</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-arb-verdict-refund-${c.id}`}
                          disabled={busyId === c.id}
                          onClick={() => handleIssueVerdict(c.id, 'REFUND_CUSTOMER')}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Phán quyết: Hoàn tiền Khách
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-arb-verdict-shop-${c.id}`}
                          disabled={busyId === c.id}
                          onClick={() => handleIssueVerdict(c.id, 'RELEASE_TO_SHOP')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Phán quyết: Giải ngân Shop
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-arb-verdict-split-${c.id}`}
                          disabled={busyId === c.id}
                          onClick={() => handleIssueVerdict(c.id, 'SPLIT_50_50')}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Chia 50/50
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminFulfillmentGovernance;
