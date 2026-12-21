import React, { useCallback, useEffect, useState } from 'react';
import {
  Coins,
  Ticket,
  Clock,
  ShieldAlert,
  Sparkles,
  Plus,
  Save,
  Play,
  RefreshCw,
} from 'lucide-react';
import {
  DEFAULT_LOYALTY_CONFIG,
  LOYALTY_SOURCE_LABELS,
  platformFinanceService,
} from '../../services/platformFinanceService';
import { formatCurrency } from '../../utils/helpers';

export const AdminLoyaltyLiabilityPanel = ({ onNotify, onOverdueCountChange }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sweeping, setSweeping] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);
  const [addingLot, setAddingLot] = useState(false);
  const [lastSweepMsg, setLastSweepMsg] = useState('');

  const [cfgDraft, setCfgDraft] = useState(DEFAULT_LOYALTY_CONFIG);
  const [lotForm, setLotForm] = useState({
    userName: '',
    userEmail: '',
    source: 'CAMPAIGN_BONUS',
    issuedCoins: '5000',
    expiresAt: '2027-06-30',
    note: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformFinanceService.getLoyaltyAndTaxOverview('2026-12');
      setData(res);
      if (res?.loyalty?.config) setCfgDraft(res.loyalty.config);
      if (onOverdueCountChange) {
        onOverdueCountChange(Number(res?.loyalty?.coins?.overdueLotsCount) || 0);
      }
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải dữ liệu quỹ điểm thưởng & công nợ');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onOverdueCountChange]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loyalty = data?.loyalty || null;
  const coins = loyalty?.coins || {};
  const vouchers = loyalty?.vouchers || {};
  const bs = loyalty?.balanceSheet || {};
  const lots = loyalty?.lots || [];

  const handleRunExpirySweep = async () => {
    setSweeping(true);
    try {
      const res = await platformFinanceService.runPeriodicPointExpiry();
      setData(res);
      if (onOverdueCountChange) {
        onOverdueCountChange(Number(res?.loyalty?.coins?.overdueLotsCount) || 0);
      }
      const msg =
        res.expiredLotsCount > 0
          ? `Đã quét hết hạn ${res.expiredLotsCount} lô quá hạn (${Number(res.expiredCoinsTotal || 0).toLocaleString('vi-VN')} Xu) — hoàn nhập ${formatCurrency(res.releasedLiabilityVnd || 0)} công nợ khuyến mãi!`
          : 'Không có lô Pet Xu quá hạn nào cần quét hết hạn.';
      setLastSweepMsg(msg);
      onNotify?.(res.expiredLotsCount > 0 ? 'success' : 'info', msg);
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi khi chạy quét hết hạn điểm thưởng');
    } finally {
      setSweeping(false);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      const res = await platformFinanceService.saveLoyaltyConfig({
        coinValueVnd: Number(cfgDraft.coinValueVnd),
        pointExpiryDays: Number(cfgDraft.pointExpiryDays),
        voucherExpectedRedemptionPct: Number(cfgDraft.voucherExpectedRedemptionPct),
        breakageReservePct: Number(cfgDraft.breakageReservePct),
        maxRedeemPctPerOrder: Number(cfgDraft.maxRedeemPctPerOrder),
      });
      setData(res);
      if (res?.loyalty?.config) setCfgDraft(res.loyalty.config);
      onNotify?.('success', 'Đã lưu chính sách định giá Pet Xu, dự phòng Breakage & hạn điểm!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu chính sách quỹ điểm thưởng');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleAddLot = async (e) => {
    e.preventDefault();
    if (!lotForm.userName.trim() || !lotForm.userEmail.trim() || Number(lotForm.issuedCoins) <= 0) {
      onNotify?.('error', 'Vui lòng nhập tên khách, email và số Pet Xu phát hành > 0.');
      return;
    }
    setAddingLot(true);
    try {
      const res = await platformFinanceService.addLoyaltyPointLot({
        userName: lotForm.userName.trim(),
        userEmail: lotForm.userEmail.trim(),
        source: lotForm.source,
        issuedCoins: Number(lotForm.issuedCoins),
        expiresAt: `${lotForm.expiresAt}T23:59:59.000Z`,
        note: lotForm.note.trim(),
      });
      setData(res);
      if (onOverdueCountChange) {
        onOverdueCountChange(Number(res?.loyalty?.coins?.overdueLotsCount) || 0);
      }
      setLotForm((p) => ({ ...p, userName: '', userEmail: '', issuedCoins: '5000', note: '' }));
      onNotify?.('success', `Đã ghi nhận phát hành ${Number(lotForm.issuedCoins).toLocaleString('vi-VN')} Xu vào Quỹ công nợ khuyến mãi!`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể thêm lô điểm thưởng');
    } finally {
      setAddingLot(false);
    }
  };

  if (loading && !loyalty) {
    return (
      <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500">
        Đang tính toán công nợ Quỹ điểm thưởng &amp; Voucher chưa sử dụng...
      </div>
    );
  }

  return (
    <div className="space-y-5 text-xs" data-testid="admin-loyalty-liability-panel">
      {/* Header & Periodic Expiry Sweep */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Coins className="w-5 h-5 text-amber-500 shrink-0" />
              Quản trị Quỹ Điểm thưởng (Pet Xu) &amp; Công nợ Khuyến mãi (TK 3387)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Theo dõi tổng lượng Pet Xu &amp; Voucher khách hàng đang giữ chưa sử dụng (nghĩa vụ tài chính tiềm ẩn trên Bảng cân đối kế toán), tỷ lệ quy đổi thực tế và chạy quét hết hạn điểm định kỳ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              data-testid="admin-loyalty-sweep-expiry-btn"
              disabled={sweeping}
              onClick={handleRunExpirySweep}
              className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5" />
              <span>
                {sweeping
                  ? 'Đang quét hết hạn...'
                  : `Chạy quét hết hạn điểm định kỳ (${coins.overdueLotsCount || 0})`}
              </span>
            </button>
          </div>
        </div>

        {lastSweepMsg && (
          <div
            data-testid="admin-loyalty-sweep-result"
            className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{lastSweepMsg}</span>
          </div>
        )}

        {/* 5 Balance-Sheet Liability KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 tabular-nums">
          <div className="p-4 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" /> Tổng Công nợ KM (TK {bs.deferredLiabilityAccount || '3387'})
            </div>
            <div className="text-lg font-black text-rose-900 dark:text-rose-100 mt-1.5" data-testid="admin-loyalty-total-liability">
              {formatCurrency(bs.totalDeferredLiabilityVnd || 0)}
            </div>
            <div className="text-[11px] text-rose-700/90 dark:text-rose-300 mt-1">
              Xu ròng + Dự phòng Voucher chưa dùng
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Pet Xu đang lưu hành chưa dùng
            </div>
            <div className="text-lg font-black text-amber-900 dark:text-amber-100 mt-1.5" data-testid="admin-loyalty-outstanding-coins">
              {Number(coins.outstandingCoins || 0).toLocaleString('vi-VN')} Xu
            </div>
            <div className="text-[11px] text-amber-700/90 dark:text-amber-300 mt-1">
              Gốc: {formatCurrency(coins.grossCoinLiabilityVnd || 0)} • Ròng: {formatCurrency(coins.netCoinLiabilityVnd || 0)}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1">
              <Ticket className="w-3.5 h-3.5" /> Công nợ Voucher chưa dùng
            </div>
            <div className="text-lg font-black text-indigo-900 dark:text-indigo-100 mt-1.5" data-testid="admin-loyalty-voucher-liability">
              {formatCurrency(vouchers.expectedVoucherLiabilityVnd || 0)}
            </div>
            <div className="text-[11px] text-indigo-700/90 dark:text-indigo-300 mt-1">
              {Number(vouchers.unusedActiveVoucherSlots || 0).toLocaleString('vi-VN')} lượt khả dụng ({vouchers.activeVoucherCampaigns || 0} mã)
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60">
            <div className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
              Tỷ lệ quy đổi thực tế (Redemption)
            </div>
            <div className="text-lg font-black text-sky-900 dark:text-sky-100 mt-1.5" data-testid="admin-loyalty-redemption-rate">
              {coins.actualCoinRedemptionRatePct || 0}% Xu
            </div>
            <div className="text-[11px] text-sky-700/90 dark:text-sky-300 mt-1">
              Voucher: {vouchers.actualVoucherRedemptionRatePct || 0}% • Breakage Xu: {coins.coinBreakageRatePct || 0}%
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Điểm hết hạn &amp; Hoàn nhập
            </div>
            <div className="text-lg font-black text-emerald-900 dark:text-emerald-100 mt-1.5" data-testid="admin-loyalty-expired-coins">
              {Number(coins.totalExpiredCoins || 0).toLocaleString('vi-VN')} Xu
            </div>
            <div className="text-[11px] text-emerald-700/90 dark:text-emerald-300 mt-1">
              Hoàn nhập: {formatCurrency(coins.releasedBreakageIncomeVnd || 0)} • Sắp hết hạn 30d: {Number(coins.expiring30dCoins || 0).toLocaleString('vi-VN')} Xu
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Point Lots Ledger + Policy Config & Issue Lot */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Point Lots & Expiry Tracking */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Sổ theo dõi Lô Pet Xu &amp; Lịch hết hạn định kỳ ({lots.length} lô)
              </h4>
              <p className="text-[11px] text-slate-500">
                1 Pet Xu = {formatCurrency(cfgDraft.coinValueVnd || 10)} • Quá hạn chờ quét:{' '}
                <strong className="text-amber-600">{Number(coins.overdueUnprocessedCoins || 0).toLocaleString('vi-VN')} Xu</strong>
              </p>
            </div>
          </div>

          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {lots.map((lot) => (
              <div
                key={lot.id}
                data-testid={`admin-loyalty-lot-${lot.id}`}
                data-lot-status={lot.status}
                className={`p-3.5 rounded-2xl border ${
                  lot.isOverdue
                    ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900 dark:text-white">{lot.userName}</span>
                    <span className="text-[11px] text-slate-500">{lot.userEmail}</span>
                    <span className="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                      {LOYALTY_SOURCE_LABELS[lot.source] || lot.source}
                    </span>
                    {lot.isOverdue && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                        QUÁ HẠN • CHỜ QUÉT
                      </span>
                    )}
                    {lot.isExpiringSoon && (
                      <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200 text-[10px] font-black">
                        SẮP HẾT HẠN (&lt;30 NGÀY)
                      </span>
                    )}
                    {lot.status === 'EXPIRED' && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] font-black">
                        ĐÃ HẾT HẠN / HOÀN NHẬP
                      </span>
                    )}
                  </div>
                  <div className="font-black text-slate-900 dark:text-white tabular-nums">
                    Còn: {Number(lot.remainingCoins || 0).toLocaleString('vi-VN')} Xu ({formatCurrency(lot.remainingValueVnd || 0)})
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 mt-1.5 tabular-nums">
                  <span>Phát hành: <strong>{Number(lot.issuedCoins).toLocaleString('vi-VN')}</strong></span>
                  <span>Đã tiêu: <strong>{Number(lot.redeemedCoins).toLocaleString('vi-VN')}</strong></span>
                  <span>Hết hạn: <strong>{Number(lot.expiredCoins).toLocaleString('vi-VN')}</strong></span>
                  <span>Hạn dùng: <strong>{String(lot.expiresAt || '').slice(0, 10)}</strong></span>
                </div>
                {lot.note && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{lot.note}</p>}
              </div>
            ))}
          </div>

          {/* Active Voucher Liability Snapshot */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
            <h5 className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Ticket className="w-4 h-4 text-indigo-500" />
              Danh mục Công nợ Voucher đang lưu hành ({vouchers.activeVoucherCampaigns || 0} mã đang mở)
            </h5>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-1.5 pr-2 font-extrabold">Mã Voucher</th>
                    <th className="py-1.5 px-2 font-extrabold">Loại</th>
                    <th className="py-1.5 px-2 font-extrabold text-right">Đã dùng / Hạn mức</th>
                    <th className="py-1.5 px-2 font-extrabold text-right">Mệnh giá tối đa</th>
                    <th className="py-1.5 pl-2 font-extrabold text-right">Nghĩa vụ tối đa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {(vouchers.rows || []).slice(0, 8).map((v) => (
                    <tr key={v.code} className={v.isExpired ? 'opacity-50' : ''}>
                      <td className="py-1.5 pr-2 font-mono font-bold text-slate-900 dark:text-white">{v.code}</td>
                      <td className="py-1.5 px-2">{v.category === 'booking' ? 'Đặt lịch' : 'Mua hàng'}</td>
                      <td className="py-1.5 px-2 text-right">{v.usedCount} / {v.usageLimit}</td>
                      <td className="py-1.5 px-2 text-right">{formatCurrency(v.unitFaceValue)}</td>
                      <td className="py-1.5 pl-2 text-right font-bold text-indigo-700 dark:text-indigo-300">
                        {v.isExpired ? 'Hết hạn (0₫)' : formatCurrency(v.maxExposureVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Issue Point Lot + Loyalty Liability Accounting Policy */}
        <div className="xl:col-span-5 space-y-5">
          {/* Add Lot Form */}
          <form
            onSubmit={handleAddLot}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-500" />
              Ghi nhận Phát hành Lô Pet Xu mới
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                data-testid="admin-loyalty-lot-name"
                value={lotForm.userName}
                onChange={(e) => setLotForm((p) => ({ ...p, userName: e.target.value }))}
                placeholder="Tên khách hàng..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
              />
              <input
                type="email"
                data-testid="admin-loyalty-lot-email"
                value={lotForm.userEmail}
                onChange={(e) => setLotForm((p) => ({ ...p, userEmail: e.target.value }))}
                placeholder="Email khách hàng..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
              />
              <select
                value={lotForm.source}
                onChange={(e) => setLotForm((p) => ({ ...p, source: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold"
              >
                {Object.entries(LOYALTY_SOURCE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="1"
                data-testid="admin-loyalty-lot-coins"
                value={lotForm.issuedCoins}
                onChange={(e) => setLotForm((p) => ({ ...p, issuedCoins: e.target.value }))}
                placeholder="Số Pet Xu..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold tabular-nums"
              />
              <input
                type="date"
                data-testid="admin-loyalty-lot-expiry"
                value={lotForm.expiresAt}
                onChange={(e) => setLotForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold"
              />
              <input
                type="text"
                value={lotForm.note}
                onChange={(e) => setLotForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Ghi chú nguồn phát hành..."
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs"
              />
            </div>
            <button
              type="submit"
              data-testid="admin-loyalty-lot-submit"
              disabled={addingLot}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-60"
            >
              {addingLot ? 'Đang ghi nhận...' : 'Cấp phát lô điểm vào Quỹ công nợ'}
            </button>
          </form>

          {/* Accounting Valuation Policy */}
          <form
            onSubmit={handleSaveConfig}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Chính sách Định giá Công nợ Điểm &amp; Voucher
            </h4>
            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Giá trị quy đổi 1 Xu (đ)</label>
                <input
                  type="number"
                  min="1"
                  max="10000"
                  data-testid="admin-loyalty-cfg-coinValueVnd"
                  value={cfgDraft.coinValueVnd ?? 10}
                  onChange={(e) => setCfgDraft((p) => ({ ...p, coinValueVnd: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Chu kỳ hết hạn điểm (ngày)</label>
                <input
                  type="number"
                  min="7"
                  max="1825"
                  data-testid="admin-loyalty-cfg-pointExpiryDays"
                  value={cfgDraft.pointExpiryDays ?? 180}
                  onChange={(e) => setCfgDraft((p) => ({ ...p, pointExpiryDays: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Dự phòng Breakage Xu (%)</label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  step="1"
                  data-testid="admin-loyalty-cfg-breakageReservePct"
                  value={cfgDraft.breakageReservePct ?? 15}
                  onChange={(e) => setCfgDraft((p) => ({ ...p, breakageReservePct: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Tỷ lệ dùng dự kiến Voucher (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  data-testid="admin-loyalty-cfg-voucherExpectedRedemptionPct"
                  value={cfgDraft.voucherExpectedRedemptionPct ?? 35}
                  onChange={(e) => setCfgDraft((p) => ({ ...p, voucherExpectedRedemptionPct: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                />
              </div>
            </div>
            <button
              type="submit"
              data-testid="admin-loyalty-save-cfg-btn"
              disabled={savingCfg}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingCfg ? 'Đang lưu...' : 'Lưu chính sách & Tính lại Công nợ'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default AdminLoyaltyLiabilityPanel;
