import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Lock,
  Unlock,
  Play,
  ArrowDownToLine,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Percent,
  FileText,
  PackageX,
  Save,
  RefreshCw,
  Award,
  RotateCcw,
  ArrowLeftRight,
  TrendingUp,
  Coins,
  Landmark,
} from 'lucide-react';
import {
  financeService,
  CATEGORY_LABELS,
} from '../../services/financeService';
import { formatCurrency } from '../../utils/helpers';
import VatInvoiceModal from '../shop/VatInvoiceModal';
import AdminGatewayReconciliationPanel from './AdminGatewayReconciliationPanel';
import AdminPlatformPnlPanel from './AdminPlatformPnlPanel';
import AdminLoyaltyLiabilityPanel from './AdminLoyaltyLiabilityPanel';
import AdminTaxAccountingPanel from './AdminTaxAccountingPanel';
import { platformFinanceService } from '../../services/platformFinanceService';

export const AdminFinanceGovernance = ({
  shopProfiles = [],
  onNotify,
  onFinanceUpdated,
}) => {
  const [subTab, setSubTab] = useState('escrow'); // 'escrow' | 'payouts' | 'fees' | 'claims' | 'reconcile' | 'pnl' | 'loyalty' | 'tax'
  const [openDiscrepancies, setOpenDiscrepancies] = useState(0);
  const [overdueLoyaltyLots, setOverdueLoyaltyLots] = useState(0);
  const [state, setState] = useState(() => financeService.getStateSync());
  const [busyId, setBusyId] = useState(null);
  const [releasingEscrow, setReleasingEscrow] = useState(false);
  const [lastReleaseRes, setLastReleaseRes] = useState(null);

  // Freeze reason inputs by shopId
  const [freezeReasons, setFreezeReasons] = useState({});
  // Withdrawal notes by withdrawalId
  const [wdlNotes, setWdlNotes] = useState({});
  // Fee config draft
  const [cfgDraft, setCfgDraft] = useState(() => financeService.getStateSync().config);
  const [savingCfg, setSavingCfg] = useState(false);

  // VAT issuer form
  const [vatShopId, setVatShopId] = useState('shop-flagship');
  const [vatPeriod, setVatPeriod] = useState('2026-12');
  const [issuingVat, setIssuingVat] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Shipping claims inputs
  const [claimAmounts, setClaimAmounts] = useState({});
  const [claimNotes, setClaimNotes] = useState({});

  const refreshFinance = useCallback(async () => {
    const data = await financeService.getState();
    if (data) {
      setState(data);
      setCfgDraft(data.config);
      if (onFinanceUpdated) onFinanceUpdated(data);
    }
  }, [onFinanceUpdated]);

  useEffect(() => {
    refreshFinance();
    platformFinanceService
      .getOverview()
      .then((ov) => setOpenDiscrepancies(Number(ov?.reconciliation?.summary?.openDiscrepancyCount) || 0))
      .catch(() => {});
    platformFinanceService
      .getLoyaltyAndTaxOverview('2026-12')
      .then((lt) => setOverdueLoyaltyLots(Number(lt?.loyalty?.coins?.overdueLotsCount) || 0))
      .catch(() => {});
    const onFin = () => refreshFinance();
    window.addEventListener('petosory:finance-updated', onFin);
    return () => window.removeEventListener('petosory:finance-updated', onFin);
  }, [refreshFinance]);

  const wallets = state?.wallets || [];
  const escrowEntries = state?.escrowEntries || [];
  const withdrawals = state?.withdrawals || [];
  const vatInvoices = state?.vatInvoices || [];
  const shippingClaims = state?.shippingClaims || [];

  const counts = useMemo(() => {
    const nowMs = Date.now();
    const maturedEscrow = escrowEntries.filter(
      (e) => e.status === 'HOLDING' && e.releaseAt && new Date(e.releaseAt).getTime() <= nowMs
    ).length;
    const pendingPayouts = withdrawals.filter(
      (w) => w.status === 'PENDING_APPROVAL' || w.status === 'TRANSFER_FAILED'
    ).length;
    const openClaims = shippingClaims.filter(
      (c) => c.status === 'OPEN' || c.status === 'REVIEWING_WITH_CARRIER'
    ).length;
    return { maturedEscrow, pendingPayouts, openClaims };
  }, [escrowEntries, withdrawals, shippingClaims]);

  const handleToggleFreeze = async (wallet) => {
    setBusyId(wallet.shopId);
    try {
      const nextFreeze = !wallet.isFrozen;
      await financeService.toggleWalletFreeze(wallet.shopId, {
        freeze: nextFreeze,
        reason:
          freezeReasons[wallet.shopId]?.trim() ||
          'Tạm đóng băng số dư để xác minh tranh chấp giá trị lớn / rủi ro giao dịch',
      });
      await refreshFinance();
      onNotify?.(
        nextFreeze ? 'info' : 'success',
        nextFreeze
          ? `Đã TẠM ĐÓNG BĂNG ví của ${wallet.shopName}!`
          : `Đã MỞ KHÓA đóng băng ví cho ${wallet.shopName}!`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể thay đổi trạng thái đóng băng ví');
    } finally {
      setBusyId(null);
    }
  };

  const handleReleaseEscrow = async (entryId = null) => {
    setReleasingEscrow(true);
    try {
      const res = await financeService.releaseDueEscrow(entryId);
      setLastReleaseRes(res);
      await refreshFinance();
      onNotify?.(
        res.releasedCount > 0 ? 'success' : 'info',
        res.releasedCount > 0
          ? `Đã giải ngân ${res.releasedCount} khoản Escrow từ Ví Chờ sang Số dư Khả dụng!`
          : res.skippedFrozenCount > 0
          ? `Đã bỏ qua ${res.skippedFrozenCount} khoản vì ví Shop đang bị đóng băng.`
          : 'Hiện chưa có khoản Escrow nào hết hạn giữ tiền.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi khi giải ngân Escrow');
    } finally {
      setReleasingEscrow(false);
    }
  };

  const handleReviewWithdrawal = async (wdlId, action) => {
    setBusyId(wdlId);
    try {
      await financeService.reviewWithdrawal(wdlId, {
        action,
        adminNote: wdlNotes[wdlId]?.trim() || '',
      });
      await refreshFinance();
      const labels = {
        APPROVE: 'Đã duyệt chi & chuyển khoản thành công!',
        RETRY_TRANSFER: 'Đã xử lý lỗi ngân hàng & chuyển khoản lại thành công!',
        MARK_FAILED: 'Đã đánh dấu lỗi chuyển khoản ngân hàng.',
        REJECT: 'Đã từ chối lệnh rút và hoàn lại số dư vào ví Shop.',
        REFUND_FAILED: 'Đã hoàn tiền lệnh chuyển khoản lỗi về Số dư khả dụng của Shop.',
      };
      onNotify?.('success', labels[action] || 'Đã cập nhật lệnh rút tiền.');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý lệnh rút tiền');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFeeConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await financeService.updateFeeConfig(cfgDraft);
      await refreshFinance();
      onNotify?.('success', 'Đã lưu Biểu phí hoa hồng ngành hàng, ưu đãi đối tác & cấu hình Escrow!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu biểu phí sàn');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleIssueVat = async (e) => {
    e.preventDefault();
    setIssuingVat(true);
    try {
      const inv = await financeService.issueVatInvoice({
        shopId: vatShopId,
        billingPeriod: vatPeriod,
      });
      await refreshFinance();
      onNotify?.(
        'success',
        `Đã phát hành Hóa đơn GTGT ${inv.invoiceNumber} (${formatCurrency(inv.totalInvoiceAmount)}) cho ${inv.shopName}!`
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể phát hành Hóa đơn GTGT');
    } finally {
      setIssuingVat(false);
    }
  };

  const handleResolveClaim = async (cl, decision) => {
    setBusyId(cl.id);
    try {
      const approvedAmt =
        Number(claimAmounts[cl.id]) > 0 ? Number(claimAmounts[cl.id]) : Number(cl.claimedAmount) || 0;
      await financeService.resolveShippingClaim(cl.id, {
        decision,
        approvedAmount: approvedAmt,
        adminNote: claimNotes[cl.id]?.trim() || '',
      });
      await refreshFinance();
      onNotify?.(
        'success',
        decision === 'APPROVED'
          ? `Đã duyệt bồi thường ${formatCurrency(approvedAmt)} và cộng trực tiếp vào Ví khả dụng của ${cl.shopName}!`
          : decision === 'REVIEWING_WITH_CARRIER'
          ? `Đã chuyển hồ sơ sang làm việc đối soát với ${cl.carrierName}.`
          : 'Đã từ chối hồ sơ khiếu nại đền bù.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý hồ sơ đền bù');
    } finally {
      setBusyId(null);
    }
  };

  const allShops = useMemo(() => {
    if (shopProfiles.length > 0) {
      return shopProfiles.map((s) => ({ id: s.id, shopName: s.shopName }));
    }
    return wallets.map((w) => ({ id: w.shopId, shopName: w.shopName }));
  }, [shopProfiles, wallets]);

  return (
    <div className="space-y-5" data-testid="admin-finance-governance">
      {/* 6 Sub-tabs (Partner Finance 1-4 + Platform-Level Finance 5-6) */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'escrow', label: '1. Ví Shop, Escrow & Đóng băng', icon: Wallet, badge: counts.maturedEscrow },
          { id: 'payouts', label: '2. Kế toán Duyệt Rút tiền & Xử lý lỗi', icon: ArrowDownToLine, badge: counts.pendingPayouts },
          { id: 'fees', label: '3. Biểu phí Hoa hồng & Hóa đơn VAT', icon: Percent, badge: vatInvoices.length },
          { id: 'claims', label: '4. Đền bù Vận chuyển (Mất/Hỏng)', icon: PackageX, badge: counts.openClaims },
          { id: 'reconcile', label: '5. Đối soát Cổng TT & Ngân hàng', icon: ArrowLeftRight, badge: openDiscrepancies },
          { id: 'pnl', label: '6. P&L Cấp Sàn & Unit Economics', icon: TrendingUp, badge: 0 },
          { id: 'loyalty', label: '7. Quỹ Điểm thưởng & Công nợ KM', icon: Coins, badge: overdueLoyaltyLots },
          { id: 'tax', label: '8. Chính sách Thuế & Chứng từ Kế toán', icon: Landmark, badge: 0 },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`admin-fin-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: WALLETS, ESCROW & FREEZE ==================== */}
      {subTab === 'escrow' && (
        <div className="space-y-5 text-xs" data-testid="admin-fin-escrow-panel">
          {/* Seller Wallets + Freeze Governance */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-rose-500" />
                  Giám sát Ví Người Bán &amp; Quyền Đóng băng Số dư
                </h3>
                <p className="text-xs text-slate-500">
                  Admin vận hành cơ chế giữ tiền trung gian (Escrow {state?.config?.escrowHoldDays || 7} ngày) và có quyền tạm đóng băng ví khi shop có tranh chấp lớn hoặc dấu hiệu gian lận.
                </p>
              </div>
              <button
                type="button"
                data-testid="admin-release-due-escrow-btn"
                disabled={releasingEscrow}
                onClick={() => handleReleaseEscrow(null)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Play className="w-4 h-4" />
                <span>
                  {releasingEscrow
                    ? 'Đang giải ngân...'
                    : `Chạy giải ngân Escrow đến hạn (${counts.maturedEscrow})`}
                </span>
              </button>
            </div>

            {lastReleaseRes && (
              <div
                data-testid="admin-escrow-release-result"
                className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold"
              >
                Kết quả giải ngân: Đã chuyển <strong>{lastReleaseRes.releasedCount}</strong> đơn sang Số dư khả dụng
                {lastReleaseRes.skippedFrozenCount > 0
                  ? ` (Bỏ qua ${lastReleaseRes.skippedFrozenCount} đơn thuộc ví đang đóng băng)`
                  : ''}
                .
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {wallets.map((w) => (
                <div
                  key={w.shopId}
                  data-testid={`admin-wallet-card-${w.shopId}`}
                  className={`p-4 rounded-2xl border space-y-3 ${
                    w.isFrozen
                      ? 'bg-rose-50/60 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">{w.shopName}</h4>
                    <span
                      data-testid={`admin-wallet-status-${w.shopId}`}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        w.isFrozen ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {w.isFrozen ? 'ĐANG ĐÓNG BĂNG' : 'Hoạt động bình thường'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                      <span className="text-[10px] text-amber-600 font-bold block">Chờ xử lý (Escrow)</span>
                      <span
                        data-testid={`admin-wallet-pending-${w.shopId}`}
                        className="text-sm font-black text-amber-600 tabular-nums"
                      >
                        {formatCurrency(w.pendingBalance)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                      <span className="text-[10px] text-emerald-600 font-bold block">Khả dụng</span>
                      <span
                        data-testid={`admin-wallet-available-${w.shopId}`}
                        className="text-sm font-black text-emerald-600 tabular-nums"
                      >
                        {formatCurrency(w.availableBalance)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700">
                      <span className="text-[10px] text-slate-500 font-bold block">Đã rút</span>
                      <span className="text-sm font-black text-slate-800 dark:text-white tabular-nums">
                        {formatCurrency(w.totalWithdrawn)}
                      </span>
                    </div>
                  </div>

                  {w.isFrozen && w.frozenReason && (
                    <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      Lý do đóng băng: {w.frozenReason} ({w.frozenAt})
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    {!w.isFrozen && (
                      <input
                        type="text"
                        data-testid={`admin-freeze-reason-${w.shopId}`}
                        value={freezeReasons[w.shopId] || ''}
                        onChange={(e) => setFreezeReasons({ ...freezeReasons, [w.shopId]: e.target.value })}
                        placeholder="Lý do tạm đóng băng (tranh chấp lớn / gian lận)..."
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      />
                    )}
                    <button
                      type="button"
                      data-testid={`admin-freeze-toggle-${w.shopId}`}
                      disabled={busyId === w.shopId}
                      onClick={() => handleToggleFreeze(w)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0 ${
                        w.isFrozen
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-rose-600 hover:bg-rose-700 text-white'
                      }`}
                    >
                      {w.isFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>{w.isFrozen ? 'Mở khóa đóng băng ví' : 'Tạm đóng băng số dư'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Escrow Queue Table */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Hàng chờ Đối soát &amp; Giải ngân Escrow theo Đơn hàng ({escrowEntries.length})
            </h4>
            <div className="space-y-2">
              {escrowEntries.map((e) => {
                const isHolding = e.status === 'HOLDING';
                const isMatured = isHolding && e.releaseAt && new Date(e.releaseAt).getTime() <= Date.now();
                return (
                  <div
                    key={e.id}
                    data-testid={`admin-escrow-row-${e.id}`}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-black text-slate-900 dark:text-white">#{e.orderId}</span>
                        <span className="font-bold text-slate-600 dark:text-slate-300">{e.shopName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                            !isHolding
                              ? 'bg-emerald-100 text-emerald-700'
                              : isMatured
                              ? 'bg-indigo-600 text-white'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {!isHolding
                            ? 'Đã giải ngân'
                            : isMatured
                            ? 'Hết hạn giữ — Sẵn sàng giải ngân'
                            : 'Đang giữ bảo vệ đổi/trả'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Đơn: {formatCurrency(e.grossAmount)} • Tổng phí sàn: -{formatCurrency(e.totalFees)} (HH {e.commissionRate}% + TT {e.paymentFeeRate}%) → Thực nhận Shop:{' '}
                        <strong className="text-emerald-600">{formatCurrency(e.netPayout)}</strong>
                      </p>
                    </div>
                    {isHolding && (
                      <button
                        type="button"
                        data-testid={`admin-release-escrow-${e.id}`}
                        disabled={releasingEscrow}
                        onClick={() => handleReleaseEscrow(e.id)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60 shrink-0"
                      >
                        Giải ngân đơn này
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: ACCOUNTANT PAYOUT APPROVAL & BANK ERROR HANDLING ==================== */}
      {subTab === 'payouts' && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 text-xs" data-testid="admin-fin-payouts-panel">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowDownToLine className="w-5 h-5 text-emerald-500" />
              Kế toán Sàn: Duyệt Lệnh rút tiền vượt hạn mức &amp; Xử lý Lỗi chuyển khoản
            </h3>
            <p className="text-xs text-slate-500">
              Lệnh rút vượt hạn mức tự động ({formatCurrency(state?.config?.autoPayoutLimitVnd || 5000000)}) cần Kế toán duyệt chi; các lệnh lỗi chuyển khoản ngân hàng có thể chuyển lại hoặc hoàn số dư về ví Shop.
            </p>
          </div>

          <div className="space-y-3">
            {withdrawals.map((wd) => (
              <div
                key={wd.id}
                data-testid={`admin-wdl-card-${wd.id}`}
                className={`p-4 rounded-2xl border space-y-2.5 ${
                  wd.status === 'PENDING_APPROVAL'
                    ? 'bg-amber-50/50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800'
                    : wd.status === 'TRANSFER_FAILED'
                    ? 'bg-rose-50/50 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-slate-900 dark:text-white">#{wd.id}</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">{wd.shopName}</span>
                    <span className="text-base font-black text-orange-600 dark:text-amber-400 tabular-nums">
                      {formatCurrency(wd.amount)}
                    </span>
                  </div>
                  <span
                    data-testid={`admin-wdl-status-${wd.id}`}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      wd.status === 'APPROVED' || wd.status === 'AUTO_APPROVED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : wd.status === 'TRANSFER_FAILED'
                        ? 'bg-rose-600 text-white'
                        : wd.status === 'PENDING_APPROVAL'
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-300 text-slate-700'
                    }`}
                  >
                    {wd.status === 'AUTO_APPROVED'
                      ? 'Đã chi tự động'
                      : wd.status === 'APPROVED'
                      ? 'Kế toán đã duyệt chi'
                      : wd.status === 'TRANSFER_FAILED'
                      ? 'Lỗi chuyển khoản ngân hàng'
                      : wd.status === 'PENDING_APPROVAL'
                      ? 'Chờ Kế toán duyệt'
                      : 'Từ chối / Đã hoàn ví'}
                  </span>
                </div>

                <p className="text-slate-600 dark:text-slate-300">
                  Ngân hàng KYC: <strong>{wd.bankName}</strong> • STK: <span className="font-mono font-bold">{wd.accountNumber}</span> • Chủ TK: <strong>{wd.accountHolder}</strong>
                </p>
                {wd.adminNote && <p className="text-[11px] text-slate-500">Ghi chú: {wd.adminNote}</p>}

                {(wd.status === 'PENDING_APPROVAL' || wd.status === 'TRANSFER_FAILED') && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={wdlNotes[wd.id] || ''}
                      onChange={(e) => setWdlNotes({ ...wdlNotes, [wd.id]: e.target.value })}
                      placeholder="Ghi chú kế toán / mã chứng từ ngân hàng..."
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {wd.status === 'PENDING_APPROVAL' && (
                        <>
                          <button
                            type="button"
                            data-testid={`admin-wdl-approve-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleReviewWithdrawal(wd.id, 'APPROVE')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Duyệt &amp; Chuyển khoản</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-wdl-fail-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleReviewWithdrawal(wd.id, 'MARK_FAILED')}
                            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Báo lỗi chuyển khoản NH</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-wdl-reject-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleReviewWithdrawal(wd.id, 'REJECT')}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Từ chối &amp; Hoàn ví</span>
                          </button>
                        </>
                      )}

                      {wd.status === 'TRANSFER_FAILED' && (
                        <>
                          <button
                            type="button"
                            data-testid={`admin-wdl-retry-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleReviewWithdrawal(wd.id, 'RETRY_TRANSFER')}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Xử lý lỗi &amp; Chuyển khoản lại thành công</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`admin-wdl-refund-failed-${wd.id}`}
                            disabled={busyId === wd.id}
                            onClick={() => handleReviewWithdrawal(wd.id, 'REFUND_FAILED')}
                            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Hoàn tiền về Số dư khả dụng Shop</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: FEE SCHEDULE & MONTHLY VAT INVOICES ==================== */}
      {subTab === 'fees' && (
        <div className="space-y-5 text-xs" data-testid="admin-fin-fees-panel">
          <form
            onSubmit={handleSaveFeeConfig}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Percent className="w-5 h-5 text-indigo-500" />
                  Cấu hình Biểu phí Hoa hồng Ngành hàng, Phí thanh toán &amp; Ưu đãi Đối tác
                </h3>
                <p className="text-xs text-slate-500">
                  Tùy chỉnh % hoa hồng từng danh mục (VD: Thức ăn 5%, Phụ kiện 8%), phí cổng thanh toán, thời gian giữ Escrow và mức ưu đãi riêng cho Shop chiến lược.
                </p>
              </div>
              <button
                type="submit"
                data-testid="admin-fee-save-btn"
                disabled={savingCfg}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{savingCfg ? 'Đang lưu...' : 'Lưu Biểu phí & Escrow'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giữ Escrow (ngày)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={cfgDraft?.escrowHoldDays ?? 7}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, escrowHoldDays: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Hạn mức rút tự động (₫)</label>
                <input
                  type="number"
                  step={500000}
                  value={cfgDraft?.autoPayoutLimitVnd ?? 5000000}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, autoPayoutLimitVnd: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Phí dịch vụ KM (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={cfgDraft?.promoServiceFeePercent ?? 1.5}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, promoServiceFeePercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Thuế suất VAT (%)</label>
                <input
                  type="number"
                  value={cfgDraft?.vatRatePercent ?? 10}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, vatRatePercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>

            {/* Category Commissions */}
            <div className="space-y-2">
              <p className="font-black text-slate-800 dark:text-slate-100">Biểu phí hoa hồng theo ngành hàng (%):</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {['food', 'accessories', 'hygiene', 'healthcare', 'toys'].map((cat) => (
                  <div key={cat} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      {CATEGORY_LABELS[cat]}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      data-testid={`admin-fee-cat-${cat}`}
                      value={cfgDraft?.categoryCommissions?.[cat] ?? 5}
                      onChange={(e) =>
                        setCfgDraft({
                          ...cfgDraft,
                          categoryCommissions: {
                            ...(cfgDraft?.categoryCommissions || {}),
                            [cat]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-black"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Strategic Partner Shop Commission Overrides */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-700">
              <p className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                <span>Ưu đãi hoa hồng riêng cho Shop Đối tác chiến lược:</span>
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {allShops.map((sh) => {
                  const ov = cfgDraft?.shopCommissionOverrides?.[sh.id] || {
                    enabled: false,
                    label: 'Ưu đãi đối tác chiến lược',
                    customRatePercent: 4.0,
                  };
                  return (
                    <div
                      key={sh.id}
                      className="p-3 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-3"
                    >
                      <label className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(ov.enabled)}
                          onChange={(e) =>
                            setCfgDraft({
                              ...cfgDraft,
                              shopCommissionOverrides: {
                                ...(cfgDraft?.shopCommissionOverrides || {}),
                                [sh.id]: { ...ov, enabled: e.target.checked },
                              },
                            })
                          }
                          className="accent-amber-600"
                        />
                        <span>{sh.shopName}</span>
                      </label>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-slate-500">Mức riêng (%):</span>
                        <input
                          type="number"
                          step="0.5"
                          data-testid={`admin-fee-override-rate-${sh.id}`}
                          value={ov.customRatePercent}
                          onChange={(e) =>
                            setCfgDraft({
                              ...cfgDraft,
                              shopCommissionOverrides: {
                                ...(cfgDraft?.shopCommissionOverrides || {}),
                                [sh.id]: { ...ov, customRatePercent: Number(e.target.value) },
                              },
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-black text-center"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </form>

          {/* Monthly VAT Invoice Issuer */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
            <form onSubmit={handleIssueVat} className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-orange-500" />
                  Phát hành Hóa đơn GTGT (VAT) Phí dịch vụ Sàn hàng tháng
                </h3>
                <p className="text-xs text-slate-500">
                  Tự động tổng hợp phí hoa hồng, thanh toán, khuyến mãi theo kỳ &amp; xuất hóa đơn theo MST KYC của Shop.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  data-testid="admin-vat-shop-select"
                  value={vatShopId}
                  onChange={(e) => setVatShopId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                >
                  {allShops.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.shopName}
                    </option>
                  ))}
                </select>
                <input
                  type="month"
                  data-testid="admin-vat-period-input"
                  value={vatPeriod}
                  onChange={(e) => setVatPeriod(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                />
                <button
                  type="submit"
                  data-testid="admin-vat-issue-btn"
                  disabled={issuingVat}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {issuingVat ? 'Đang xuất...' : 'Phát hành Hóa đơn VAT'}
                </button>
              </div>
            </form>

            <div className="space-y-2" data-testid="admin-vat-list">
              {vatInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-mono font-black text-slate-900 dark:text-white">
                      {inv.invoiceNumber} • {inv.shopName} (Kỳ {inv.billingPeriod})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      MST: {inv.taxCode} • Phí trước thuế: {formatCurrency(inv.subtotalFee)} + VAT ({inv.vatRate}%): {formatCurrency(inv.vatAmount)} →{' '}
                      <strong className="text-orange-600">{formatCurrency(inv.totalInvoiceAmount)}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(inv)}
                    className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Xem / In VAT
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: SHIPPING LOSS / DAMAGE COMPENSATION CLAIMS ==================== */}
      {subTab === 'claims' && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 text-xs" data-testid="admin-fin-claims-panel">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PackageX className="w-5 h-5 text-rose-500" />
              Tiếp nhận &amp; Phê duyệt Đền bù Vận chuyển (Mất hàng / Hư hỏng)
            </h3>
            <p className="text-xs text-slate-500">
              Admin làm việc với hãng vận chuyển theo biên bản đồng kiểm; khi duyệt bồi thường, tiền được cộng trực tiếp vào Số dư khả dụng của Ví Shop &amp; ghi nhận sao kê.
            </p>
          </div>

          <div className="space-y-3">
            {shippingClaims.map((cl) => {
              const isOpen = cl.status === 'OPEN' || cl.status === 'REVIEWING_WITH_CARRIER';
              return (
                <div
                  key={cl.id}
                  data-testid={`admin-claim-card-${cl.id}`}
                  className={`p-4 rounded-2xl border space-y-2.5 ${
                    isOpen
                      ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800'
                      : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-slate-900 dark:text-white">#{cl.orderId}</span>
                      <span className="font-bold text-slate-700 dark:text-slate-200">{cl.shopName}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">
                        {cl.carrierName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-black">
                        {cl.claimType === 'LOST_PACKAGE' ? 'Mất kiện hàng' : 'Hư hỏng vận chuyển'}
                      </span>
                    </div>
                    <span
                      data-testid={`admin-claim-status-${cl.id}`}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        cl.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : cl.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : cl.status === 'REVIEWING_WITH_CARRIER'
                          ? 'bg-sky-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {cl.status === 'APPROVED'
                        ? `Đã bồi thường ${formatCurrency(cl.approvedAmount)} vào ví`
                        : cl.status === 'REJECTED'
                        ? 'Đã từ chối'
                        : cl.status === 'REVIEWING_WITH_CARRIER'
                        ? 'Đang đối soát với ĐVVC'
                        : 'Chờ Admin tiếp nhận'}
                    </span>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300">{cl.description}</p>
                  <p className="text-[11px] text-slate-500">
                    Đề nghị bồi thường: <strong className="text-orange-600">{formatCurrency(cl.claimedAmount)}</strong> • Bằng chứng: <span className="font-mono">{cl.evidenceFile}</span>
                  </p>

                  {isOpen ? (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="number"
                          data-testid={`admin-claim-amount-${cl.id}`}
                          value={claimAmounts[cl.id] ?? cl.claimedAmount}
                          onChange={(e) => setClaimAmounts({ ...claimAmounts, [cl.id]: e.target.value })}
                          placeholder="Số tiền bồi thường (₫)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                        />
                        <input
                          type="text"
                          data-testid={`admin-claim-note-${cl.id}`}
                          value={claimNotes[cl.id] || ''}
                          onChange={(e) => setClaimNotes({ ...claimNotes, [cl.id]: e.target.value })}
                          placeholder="Kết quả làm việc với hãng vận chuyển..."
                          className="sm:col-span-2 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-testid={`admin-claim-review-${cl.id}`}
                          disabled={busyId === cl.id}
                          onClick={() => handleResolveClaim(cl, 'REVIEWING_WITH_CARRIER')}
                          className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Đang làm việc với ĐVVC
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-claim-approve-${cl.id}`}
                          disabled={busyId === cl.id}
                          onClick={() => handleResolveClaim(cl, 'APPROVED')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Duyệt &amp; Cộng bồi thường vào Ví Shop
                        </button>
                        <button
                          type="button"
                          data-testid={`admin-claim-reject-${cl.id}`}
                          disabled={busyId === cl.id}
                          onClick={() => handleResolveClaim(cl, 'REJECTED')}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  ) : (
                    cl.adminNote && (
                      <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Kết luận Admin ({cl.resolvedAt}): {cl.adminNote}
                      </p>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: GATEWAY & BANK RECONCILIATION ==================== */}
      {subTab === 'reconcile' && (
        <AdminGatewayReconciliationPanel
          onNotify={onNotify}
          onOverviewLoaded={(ov) =>
            setOpenDiscrepancies(Number(ov?.reconciliation?.summary?.openDiscrepancyCount) || 0)
          }
        />
      )}

      {/* ==================== TAB 6: PLATFORM P&L & UNIT ECONOMICS ==================== */}
      {subTab === 'pnl' && <AdminPlatformPnlPanel onNotify={onNotify} />}

      {/* ==================== TAB 7: LOYALTY POOL & PROMO LIABILITY ==================== */}
      {subTab === 'loyalty' && (
        <AdminLoyaltyLiabilityPanel
          onNotify={onNotify}
          onOverdueCountChange={(cnt) => setOverdueLoyaltyLots(cnt)}
        />
      )}

      {/* ==================== TAB 8: TAX POLICY & ACCOUNTING ERP EXPORT ==================== */}
      {subTab === 'tax' && <AdminTaxAccountingPanel onNotify={onNotify} />}

      <VatInvoiceModal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
      />
    </div>
  );
};

export default AdminFinanceGovernance;
