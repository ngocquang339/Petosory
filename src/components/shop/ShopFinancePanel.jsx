import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet,
  Clock,
  CheckCircle2,
  Lock,
  ArrowDownToLine,
  Receipt,
  FileText,
  PackageX,
  Download,
  Building2,
  AlertTriangle,
  Award,
  Send,
  History,
  RefreshCw,
} from 'lucide-react';
import {
  financeService,
  CATEGORY_LABELS,
} from '@/features/spa/services/financeService';
import { formatCurrency } from '@/shared/utils/helpers';
import Button from '@/shared/components/common/Button';
import VatInvoiceModal from './VatInvoiceModal';

const WITHDRAWAL_STATUS_META = {
  AUTO_APPROVED: {
    label: 'Đã chi tự động 24/7',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  APPROVED: {
    label: 'Kế toán đã duyệt chi',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  PENDING_APPROVAL: {
    label: 'Chờ Kế toán sàn duyệt',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  TRANSFER_FAILED: {
    label: 'Lỗi chuyển khoản NH',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  REJECTED: {
    label: 'Từ chối / Đã hoàn ví',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  },
};

const LEDGER_TYPE_LABELS = {
  ESCROW_CREDIT: 'Tạm giữ Escrow',
  ESCROW_RELEASE: 'Giải ngân Escrow',
  WITHDRAWAL_DEBIT: 'Rút tiền về NH',
  WITHDRAWAL_REFUND: 'Hoàn lệnh rút lỗi',
  SHIPPING_COMPENSATION: 'Đền bù vận chuyển',
  PENALTY_DEDUCTION: 'Khấu trừ phạt vi phạm',
};

export const ShopFinancePanel = ({
  shopProfile,
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
  activeSubAccount = null,
}) => {
  const [subTab, setSubTab] = useState('wallet'); // 'wallet' | 'statement' | 'vat' | 'claims'
  const [financeState, setFinanceState] = useState(() => financeService.getStateSync());
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState(null);

  // Withdrawal form
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState('ALL');

  // VAT Invoice viewer modal
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Shipping compensation claim form
  const [claimForm, setClaimForm] = useState({
    orderId: '',
    carrierName: 'Giao Hàng Nhanh (GHN)',
    trackingCode: '',
    claimType: 'DAMAGED_IN_TRANSIT',
    claimedAmount: '',
    evidenceFile: 'bien_ban_dong_kiem_van_chuyen.jpg',
    description: '',
  });
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const refreshFinance = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const data = await financeService.getState();
      if (data) setFinanceState(data);
    } finally {
      if (manual) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshFinance(false);
    const onFin = () => refreshFinance(false);
    window.addEventListener('petosory:finance-updated', onFin);
    return () => window.removeEventListener('petosory:finance-updated', onFin);
  }, [refreshFinance]);

  const effectiveShopId = shopProfile?.id || shopId || 'shop-flagship';
  const effectiveShopName = shopProfile?.shopName || shopName || 'Petosory Flagship Store';
  const cfg = financeState?.config || {};

  const wallet = useMemo(() => {
    const list = financeState?.wallets || [];
    return (
      list.find((w) => w.shopId === effectiveShopId) || {
        shopId: effectiveShopId,
        shopName: effectiveShopName,
        pendingBalance: 0,
        availableBalance: 0,
        totalWithdrawn: 0,
        totalPlatformFees: 0,
        isFrozen: false,
      }
    );
  }, [financeState, effectiveShopId, effectiveShopName]);

  const escrowEntries = useMemo(
    () => (financeState?.escrowEntries || []).filter((e) => e.shopId === effectiveShopId),
    [financeState, effectiveShopId]
  );

  const ledgerEntries = useMemo(() => {
    const mine = (financeState?.ledger || []).filter((l) => l.shopId === effectiveShopId);
    if (ledgerFilter === 'ALL') return mine;
    return mine.filter((l) => l.entryType === ledgerFilter);
  }, [financeState, effectiveShopId, ledgerFilter]);

  const withdrawals = useMemo(
    () => (financeState?.withdrawals || []).filter((w) => w.shopId === effectiveShopId),
    [financeState, effectiveShopId]
  );

  const vatInvoices = useMemo(
    () => (financeState?.vatInvoices || []).filter((v) => v.shopId === effectiveShopId),
    [financeState, effectiveShopId]
  );

  const shippingClaims = useMemo(
    () => (financeState?.shippingClaims || []).filter((c) => c.shopId === effectiveShopId),
    [financeState, effectiveShopId]
  );

  const bankInfo = shopProfile?.kyc?.bankInfo || null;
  const isKycApproved = shopProfile?.kyc?.status === 'APPROVED';
  const isReadOnlySubAccount = Boolean(activeSubAccount && activeSubAccount.staffRole === 'ACCOUNTANT');
  const strategicOverride = cfg.shopCommissionOverrides?.[effectiveShopId];

  const handleWithdrawSubmit = async (e) => {
    e.preventDefault();
    const numeric = Math.floor(Number(withdrawAmount) || 0);
    if (numeric < (Number(cfg.minWithdrawalVnd) || 100000)) {
      showToast(`Số tiền rút tối thiểu là ${formatCurrency(cfg.minWithdrawalVnd || 100000)}.`, 'error');
      return;
    }
    setSubmittingWithdraw(true);
    try {
      const res = await financeService.createWithdrawal({
        shopId: effectiveShopId,
        amount: numeric,
      });
      setWithdrawAmount('');
      await refreshFinance(false);
      showToast(
        res.withdrawal?.requiresAdminApproval
          ? `Đã tạo lệnh rút ${formatCurrency(numeric)} — vượt hạn mức tự động, đang chờ Kế toán Admin duyệt!`
          : `Rút tiền thành công ${formatCurrency(numeric)} (Duyệt tự động 24/7 • Mã GD: ${res.withdrawal?.bankRefCode})!`
      );
    } catch (err) {
      showToast(err.message || 'Không thể tạo lệnh rút tiền.', 'error');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  const handleExportStatementCsv = () => {
    const header = [
      'Ma Don',
      'Nganh Hang',
      'Thanh Toan',
      'Gia Tri Don (VND)',
      'Hoa Hong (%)',
      'Phi Hoa Hong',
      'Phi Thanh Toan',
      'Phi Dich Vu KM',
      'Phi Ship Chenh Lech',
      'Tien Phat',
      'Tong Phi San',
      'Thuc Nhan Shop (Net)',
      'Trang Thai Escrow',
    ];
    const rows = escrowEntries.map((e) => [
      e.orderId,
      CATEGORY_LABELS[e.category] || e.category,
      e.paymentMethod,
      e.grossAmount,
      e.commissionRate,
      e.commissionFee,
      e.paymentFee,
      e.promoServiceFee,
      e.shippingDiffFee,
      e.penaltyFee,
      e.totalFees,
      e.netPayout,
      e.status,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bang-ke-doi-soat-${effectiveShopId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống file CSV Bảng kê đối soát công nợ & chi tiết phí sàn!');
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    setSubmittingClaim(true);
    try {
      await financeService.createShippingClaim({
        ...claimForm,
        shopId: effectiveShopId,
        shopName: effectiveShopName,
        claimedAmount: Number(claimForm.claimedAmount) || 0,
      });
      setClaimForm({
        orderId: '',
        carrierName: 'Giao Hàng Nhanh (GHN)',
        trackingCode: '',
        claimType: 'DAMAGED_IN_TRANSIT',
        claimedAmount: '',
        evidenceFile: 'bien_ban_dong_kiem_van_chuyen.jpg',
        description: '',
      });
      await refreshFinance(false);
      showToast('Đã gửi hồ sơ khiếu nại đền bù vận chuyển lên Admin xử lý!');
    } catch (err) {
      showToast(err.message || 'Không thể gửi hồ sơ khiếu nại đền bù.', 'error');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const holdingCount = escrowEntries.filter((e) => e.status === 'HOLDING').length;
  const openClaimsCount = shippingClaims.filter((c) => c.status === 'OPEN' || c.status === 'REVIEWING_WITH_CARRIER').length;

  return (
    <div className="space-y-5 animate-fade-in" data-testid="shop-finance-panel">
      {/* Frozen Wallet Alert Banner */}
      {wallet.isFrozen && (
        <div
          role="alert"
          data-testid="shop-wallet-frozen-banner"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-400 dark:border-rose-700 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-3"
        >
          <Lock className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-black">
              Ví Người Bán đang bị Admin TẠM ĐÓNG BĂNG SỐ DƯ!
            </p>
            <p>
              <strong>Lý do:</strong> {wallet.frozenReason || 'Đang xác minh tranh chấp giá trị lớn.'} (Bởi {wallet.frozenBy || 'Admin'} lúc {wallet.frozenAt})
            </p>
            <p className="opacity-85">
              Tạm ngừng tạo lệnh rút tiền và giải ngân tự động cho đến khi Admin hoàn tất xác minh và mở khóa ví.
            </p>
          </div>
        </div>
      )}

      {/* 4 Wallet Balance KPI Cards (Strict Pending/Escrow vs Available split) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-amber-200/80 dark:border-amber-800/60 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
              Số dư Chờ xử lý (Escrow)
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p
            data-testid="shop-wallet-pending"
            className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums"
          >
            {formatCurrency(wallet.pendingBalance)}
          </p>
          <p className="text-[11px] text-slate-500">
            {holdingCount} đơn đã giao đang giữ bảo vệ đổi/trả ({cfg.escrowHoldDays || 7} ngày)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              Số dư Khả dụng (Rút ngay)
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p
            data-testid="shop-wallet-available"
            className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums"
          >
            {formatCurrency(wallet.availableBalance)}
          </p>
          <p className="text-[11px] text-slate-500">
            Đã hết hạn khiếu nại • Tự động duyệt ≤ {formatCurrency(cfg.autoPayoutLimitVnd || 5000000)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng tiền đã rút về NH
            </span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 flex items-center justify-center">
              <ArrowDownToLine className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(wallet.totalWithdrawn)}
          </p>
          <p className="text-[11px] text-slate-500">
            {withdrawals.filter((w) => w.status === 'APPROVED' || w.status === 'AUTO_APPROVED').length} lệnh giải ngân thành công
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng phí sàn đối soát
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(escrowEntries.reduce((s, e) => s + (Number(e.totalFees) || 0), 0))}
          </p>
          <p className="text-[11px] text-slate-500">
            {vatInvoices.length} Hóa đơn GTGT (VAT {cfg.vatRatePercent || 10}%) đã phát hành
          </p>
        </div>
      </div>

      {/* Sub-Tab Navigation */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'wallet', label: '1. Rút tiền & Sao kê ví', icon: Wallet, badge: 0 },
            { id: 'statement', label: '2. Bảng kê Đối soát & Phí sàn', icon: Receipt, badge: escrowEntries.length },
            { id: 'vat', label: '3. Hóa đơn GTGT (VAT)', icon: FileText, badge: vatInvoices.length },
            { id: 'claims', label: '4. Khiếu nại Đền bù vận chuyển', icon: PackageX, badge: openClaimsCount },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`shop-fin-sub-${t.id}`}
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
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                      active ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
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
          onClick={() => refreshFinance(true)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Làm mới số dư</span>
        </button>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-finance-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ==================== SUB-TAB 1: WITHDRAWAL & WALLET LEDGER ==================== */}
      {subTab === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Withdrawal Creation Form */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleWithdrawSubmit}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
                  <ArrowDownToLine className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Tạo lệnh Rút tiền về Ngân hàng KYC
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Hạn mức tự động: ≤ {formatCurrency(cfg.autoPayoutLimitVnd || 5000000)} • Vượt mức Kế toán Admin duyệt.
                  </p>
                </div>
              </div>

              {/* KYC Bank Card */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1">
                <p className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-orange-500" />
                  <span>Tài khoản nhận tiền đã định danh KYC</span>
                </p>
                {bankInfo?.accountNumber ? (
                  <>
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      {bankInfo.bankName} — <span className="font-mono">{bankInfo.accountNumber}</span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Chủ TK: <strong>{bankInfo.accountHolder}</strong> ({bankInfo.branch || 'Hà Nội'})
                    </p>
                  </>
                ) : (
                  <p className="text-rose-600 font-bold">
                    Chưa có tài khoản ngân hàng KYC hợp lệ. Vui lòng hoàn tất hồ sơ tại tab KYC &amp; Hồ sơ Shop.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-slate-700 dark:text-slate-200">
                  Số tiền muốn rút (VNĐ) — Khả dụng: {formatCurrency(wallet.availableBalance)}
                </label>
                <input
                  type="number"
                  min={cfg.minWithdrawalVnd || 100000}
                  step={50000}
                  required
                  data-testid="shop-withdraw-amount"
                  disabled={wallet.isFrozen || !isKycApproved || isReadOnlySubAccount}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder="VD: 2000000 hoặc 6000000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-black tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[1000000, 3000000, 6000000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={wallet.isFrozen || wallet.availableBalance < amt || isReadOnlySubAccount}
                      onClick={() => setWithdrawAmount(String(amt))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold hover:bg-orange-50 hover:text-orange-700 cursor-pointer disabled:opacity-40"
                    >
                      {formatCurrency(amt)}
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={wallet.isFrozen || wallet.availableBalance <= 0 || isReadOnlySubAccount}
                    onClick={() => setWithdrawAmount(String(wallet.availableBalance))}
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                  >
                    Rút toàn bộ khả dụng
                  </button>
                </div>
              </div>

              {Number(withdrawAmount) > (Number(cfg.autoPayoutLimitVnd) || 5000000) && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-200">
                  Số tiền vượt hạn mức duyệt tự động ({formatCurrency(cfg.autoPayoutLimitVnd || 5000000)}) — lệnh sẽ chuyển tới <strong>Kế toán Admin</strong> kiểm duyệt trước khi chuyển khoản.
                </div>
              )}

              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={ArrowDownToLine}
                data-testid="shop-withdraw-submit-btn"
                loading={submittingWithdraw}
                disabled={wallet.isFrozen || !isKycApproved || isReadOnlySubAccount}
                className="w-full"
              >
                {wallet.isFrozen
                  ? 'Ví đang bị đóng băng — Không thể rút'
                  : isReadOnlySubAccount
                  ? 'Kế toán phụ chỉ có quyền xem sao kê'
                  : 'Xác nhận Tạo lệnh Rút tiền'}
              </Button>
            </form>

            {/* Recent Withdrawals */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3 text-xs">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Lịch sử Lệnh rút tiền ({withdrawals.length})
              </h4>
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1" data-testid="shop-withdrawals-list">
                {withdrawals.map((wd) => {
                  const meta = WITHDRAWAL_STATUS_META[wd.status] || WITHDRAWAL_STATUS_META.PENDING_APPROVAL;
                  return (
                    <div
                      key={wd.id}
                      data-testid={`shop-wdl-row-${wd.id}`}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-sm text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(wd.amount)}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {wd.bankName} ••••{String(wd.accountNumber || '').slice(-4)} • {wd.createdAt}
                      </p>
                      {wd.bankRefCode && (
                        <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                          Mã tham chiếu NH: {wd.bankRefCode}
                        </p>
                      )}
                      {wd.adminNote && <p className="text-[11px] text-slate-500">{wd.adminNote}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Detailed Wallet Ledger (Sao kê biến động số dư đến từng đơn hàng) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-orange-500" />
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Sao kê Biến động Số dư chi tiết ({ledgerEntries.length} dòng)
                </h3>
              </div>
              <select
                value={ledgerFilter}
                onChange={(e) => setLedgerFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
              >
                <option value="ALL">Tất cả biến động</option>
                {Object.entries(LEDGER_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5" data-testid="shop-wallet-ledger-list">
              {ledgerEntries.length === 0 ? (
                <p className="text-center text-slate-400 py-8">Chưa có biến động số dư nào phù hợp.</p>
              ) : (
                ledgerEntries.map((item) => {
                  const isPositive = Number(item.amount) >= 0;
                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              item.bucket === 'PENDING'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            {item.bucket === 'PENDING' ? 'Ví Chờ (Escrow)' : 'Ví Khả dụng'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">
                            {LEDGER_TYPE_LABELS[item.entryType] || item.entryType}
                          </span>
                          {item.orderId && (
                            <span className="font-mono font-black text-orange-600 dark:text-amber-400">
                              #{item.orderId}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-700 dark:text-slate-200 font-medium">{item.description}</p>
                        <p className="text-[11px] text-slate-400">
                          {item.createdAt} • {item.actor}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-black tabular-nums ${
                            isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {formatCurrency(item.amount)}
                        </p>
                        <p className="text-[10.5px] text-slate-400 tabular-nums">
                          Số dư sau GD: {formatCurrency(item.balanceAfter)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: RECONCILIATION STATEMENT & PLATFORM FEES ==================== */}
      {subTab === 'statement' && (
        <div className="space-y-4 text-xs" data-testid="shop-finance-statement-panel">
          {/* Active Fee Schedule Banner */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Biểu phí sàn đang áp dụng cho Gian hàng
                </h3>
                {strategicOverride?.enabled && (
                  <span
                    data-testid="shop-strategic-commission-badge"
                    className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10.5px] font-black inline-flex items-center gap-1"
                  >
                    <Award className="w-3.5 h-3.5" />
                    Ưu đãi Đối tác chiến lược: {strategicOverride.customRatePercent}% hoa hồng
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Download}
                onClick={handleExportStatementCsv}
              >
                Xuất CSV Đối soát
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {Object.entries(cfg.categoryCommissions || {})
                .filter(([k]) => k !== 'default')
                .map(([cat, rate]) => (
                  <span
                    key={cat}
                    className="px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold"
                  >
                    {CATEGORY_LABELS[cat] || cat}: <strong>{rate}%</strong>
                  </span>
                ))}
              <span className="px-2.5 py-1 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 font-semibold">
                Phí thanh toán: VNPAY {cfg.paymentGatewayFees?.VNPAY ?? 1.8}% • MoMo {cfg.paymentGatewayFees?.MOMO ?? 1.8}% • COD {cfg.paymentGatewayFees?.COD ?? 1.0}%
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-200 font-semibold">
                Phí dịch vụ KM: {cfg.promoServiceFeePercent ?? 1.5}%
              </span>
            </div>
          </div>

          {/* Per-order Fee Breakdown Table */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
                  <th className="p-3">Đơn hàng &amp; Ngành</th>
                  <th className="p-3 text-right">Giá trị đơn</th>
                  <th className="p-3 text-right">Hoa hồng</th>
                  <th className="p-3 text-right">Phí TT</th>
                  <th className="p-3 text-right">Phí KM</th>
                  <th className="p-3 text-right">Ship chênh / Phạt</th>
                  <th className="p-3 text-right">Thực nhận (Net)</th>
                  <th className="p-3">Escrow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {escrowEntries.map((e) => (
                  <tr key={e.id} data-testid={`shop-escrow-row-${e.id}`}>
                    <td className="p-3">
                      <p className="font-mono font-black text-slate-900 dark:text-white">#{e.orderId}</p>
                      <p className="text-[11px] text-slate-500">
                        {CATEGORY_LABELS[e.category] || e.category} • {e.paymentMethod}
                      </p>
                    </td>
                    <td className="p-3 text-right font-bold tabular-nums">{formatCurrency(e.grossAmount)}</td>
                    <td className="p-3 text-right text-rose-600 tabular-nums">
                      -{formatCurrency(e.commissionFee)}
                      <span className="block text-[10px] text-slate-400">({e.commissionRate}%)</span>
                    </td>
                    <td className="p-3 text-right text-rose-600 tabular-nums">
                      -{formatCurrency(e.paymentFee)}
                      <span className="block text-[10px] text-slate-400">({e.paymentFeeRate}%)</span>
                    </td>
                    <td className="p-3 text-right text-rose-600 tabular-nums">
                      -{formatCurrency(e.promoServiceFee)}
                    </td>
                    <td className="p-3 text-right text-rose-600 tabular-nums">
                      -{formatCurrency((Number(e.shippingDiffFee) || 0) + (Number(e.penaltyFee) || 0))}
                    </td>
                    <td className="p-3 text-right font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(e.netPayout)}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          e.status === 'RELEASED'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        }`}
                      >
                        {e.status === 'RELEASED' ? 'Đã giải ngân' : 'Đang giữ Escrow'}
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {e.status === 'RELEASED'
                          ? e.releasedAt
                          : `Dự kiến: ${e.releaseAt ? new Date(e.releaseAt).toLocaleDateString('vi-VN') : '—'}`}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: MONTHLY VAT INVOICES ==================== */}
      {subTab === 'vat' && (
        <div className="space-y-3 text-xs" data-testid="shop-finance-vat-panel">
          {vatInvoices.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-100 dark:border-slate-700 text-center text-slate-400">
              Chưa có Hóa đơn GTGT (VAT) nào được Admin phát hành cho gian hàng này.
            </div>
          ) : (
            vatInvoices.map((inv) => (
              <div
                key={inv.id}
                data-testid={`shop-vat-card-${inv.id}`}
                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                      {inv.invoiceNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-[10px] font-black">
                      Kỳ {inv.billingPeriod} • {inv.orderCount} đơn
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">
                      Đã phát hành
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    Đơn vị nhận hóa đơn: <strong>{inv.legalEntityName}</strong> • MST: <strong>{inv.taxCode}</strong>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Phí trước thuế: {formatCurrency(inv.subtotalFee)} + VAT ({inv.vatRate}%): {formatCurrency(inv.vatAmount)} • Ngày xuất: {inv.issuedAt}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Tổng hóa đơn VAT</span>
                    <span className="text-base font-black text-orange-600 dark:text-amber-400 tabular-nums">
                      {formatCurrency(inv.totalInvoiceAmount)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={FileText}
                    data-testid={`shop-vat-view-${inv.id}`}
                    onClick={() => setSelectedInvoice(inv)}
                  >
                    Xem / In VAT
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== SUB-TAB 4: SHIPPING COMPENSATION CLAIMS ==================== */}
      {subTab === 'claims' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs" data-testid="shop-finance-claims-panel">
          <form
            onSubmit={handleSubmitClaim}
            className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PackageX className="w-4 h-4 text-rose-500" />
              Gửi Khiếu nại Đền bù Vận chuyển (Mất / Hư hỏng)
            </h3>
            <p className="text-[11px] text-slate-500">
              Admin tiếp nhận biên bản, làm việc với hãng vận chuyển và cộng tiền bồi thường trực tiếp vào Số dư khả dụng của Shop.
            </p>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                data-testid="shop-claim-order-id"
                value={claimForm.orderId}
                onChange={(e) => setClaimForm({ ...claimForm, orderId: e.target.value })}
                placeholder="Mã đơn hàng (VD: ORD-9120)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <select
                data-testid="shop-claim-type"
                value={claimForm.claimType}
                onChange={(e) => setClaimForm({ ...claimForm, claimType: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              >
                <option value="DAMAGED_IN_TRANSIT">Hư hỏng khi vận chuyển</option>
                <option value="LOST_PACKAGE">Thất lạc / Mất kiện hàng</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                data-testid="shop-claim-carrier"
                value={claimForm.carrierName}
                onChange={(e) => setClaimForm({ ...claimForm, carrierName: e.target.value })}
                placeholder="Hãng ĐVVC"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="number"
                required
                min={10000}
                data-testid="shop-claim-amount"
                value={claimForm.claimedAmount}
                onChange={(e) => setClaimForm({ ...claimForm, claimedAmount: e.target.value })}
                placeholder="Số tiền đề nghị bồi thường (₫)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              />
            </div>

            <input
              type="text"
              data-testid="shop-claim-evidence"
              value={claimForm.evidenceFile}
              onChange={(e) => setClaimForm({ ...claimForm, evidenceFile: e.target.value })}
              placeholder="Tên file biên bản đồng kiểm / ảnh / video"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
            />

            <textarea
              rows={3}
              required
              data-testid="shop-claim-desc"
              value={claimForm.description}
              onChange={(e) => setClaimForm({ ...claimForm, description: e.target.value })}
              placeholder="Mô tả chi tiết tình trạng thất lạc / móp vỡ kiện hàng..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Send}
              data-testid="shop-claim-submit-btn"
              loading={submittingClaim}
              className="w-full"
            >
              Gửi hồ sơ Đền bù lên Admin
            </Button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Danh sách Hồ sơ Khiếu nại Đền bù ({shippingClaims.length})
            </h4>
            <div className="space-y-2.5" data-testid="shop-claims-list">
              {shippingClaims.map((cl) => (
                <div
                  key={cl.id}
                  data-testid={`shop-claim-card-${cl.id}`}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-slate-900 dark:text-white">#{cl.orderId}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold">
                        {cl.carrierName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                        {cl.claimType === 'LOST_PACKAGE' ? 'Mất kiện hàng' : 'Hư hỏng vận chuyển'}
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        cl.status === 'APPROVED'
                          ? 'bg-emerald-100 text-emerald-700'
                          : cl.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : cl.status === 'REVIEWING_WITH_CARRIER'
                          ? 'bg-sky-100 text-sky-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {cl.status === 'APPROVED'
                        ? `Đã bồi thường ${formatCurrency(cl.approvedAmount)}`
                        : cl.status === 'REJECTED'
                        ? 'Bị từ chối'
                        : cl.status === 'REVIEWING_WITH_CARRIER'
                        ? 'Admin đang làm việc với ĐVVC'
                        : 'Chờ Admin tiếp nhận'}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{cl.description}</p>
                  <p className="text-[11px] text-slate-500">
                    Đề nghị: <strong>{formatCurrency(cl.claimedAmount)}</strong> • Bằng chứng: <span className="font-mono">{cl.evidenceFile}</span>
                  </p>
                  {cl.adminNote && (
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      Phản hồi Admin: {cl.adminNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <VatInvoiceModal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        invoice={selectedInvoice}
      />
    </div>
  );
};

export default ShopFinancePanel;
