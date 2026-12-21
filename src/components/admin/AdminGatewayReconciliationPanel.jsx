import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  AlertTriangle,
  Copy,
  RefreshCw,
  Upload,
  Download,
  Search,
  Clock,
  ShieldCheck,
  FileSpreadsheet,
} from 'lucide-react';
import {
  PAYMENT_GATEWAYS,
  RECONCILE_STATUS_META,
  platformFinanceService,
} from '../../services/platformFinanceService';
import { formatCurrency } from '../../utils/helpers';

const SAMPLE_CSV = [
  'gateway,gatewayTxnId,orderRef,txType,amount,gatewayFee,gatewayStatus,txTime',
  'VNPAY,VNP-IMPORT-001,ORD-DEMO-901,COLLECTION,450000,8100,SUCCESS,2026-12-21T09:15:00Z',
  'MOMO,MOMO-IMPORT-002A,ORD-DEMO-902,COLLECTION,320000,6400,SUCCESS,2026-12-21T09:20:00Z',
  'MOMO,MOMO-IMPORT-002B,ORD-DEMO-902,COLLECTION,320000,6400,SUCCESS,2026-12-21T09:20:05Z',
].join('\n');

const GATEWAY_BADGE_STYLES = {
  VNPAY: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 border-sky-200 dark:border-sky-800',
  MOMO: 'bg-pink-100 text-pink-700 dark:bg-pink-900/40 dark:text-pink-300 border-pink-200 dark:border-pink-800',
  ZALOPAY: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
  BANK: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
};

const STATUS_BADGE_STYLES = {
  MATCHED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  PAID_AT_GATEWAY_ORDER_UNPAID: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200',
  REFUND_STUCK: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
  DUPLICATE_CHARGE: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200',
  AMOUNT_MISMATCH: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200',
  RESOLVED: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200',
};

const ACTION_BY_DISCREPANCY = {
  PAID_AT_GATEWAY_ORDER_UNPAID: {
    action: 'SYNC_ORDER_PAID',
    label: 'Xác nhận TT & Đồng bộ đơn',
    btnClass: 'bg-rose-600 hover:bg-rose-700 text-white',
  },
  REFUND_STUCK: {
    action: 'RETRY_REFUND',
    label: 'Đẩy lệnh chi hoàn & Xác nhận',
    btnClass: 'bg-amber-600 hover:bg-amber-700 text-white',
  },
  DUPLICATE_CHARGE: {
    action: 'REFUND_DUPLICATE',
    label: 'Hoàn khoản thu trùng',
    btnClass: 'bg-purple-600 hover:bg-purple-700 text-white',
  },
  AMOUNT_MISMATCH: {
    action: 'ADJUST_LEDGER',
    label: 'Điều chỉnh sổ kế toán',
    btnClass: 'bg-orange-600 hover:bg-orange-700 text-white',
  },
};

export const AdminGatewayReconciliationPanel = ({ onNotify, onOverviewLoaded }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [resolvingId, setResolvingId] = useState(null);
  const [lastRunMsg, setLastRunMsg] = useState('');

  const [gatewayFilter, setGatewayFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'DISCREPANCY' | 'OK'
  const [searchQuery, setSearchQuery] = useState('');

  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [batchCode, setBatchCode] = useState(() => `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`);
  const [csvText, setCsvText] = useState('');
  const [resolveNotes, setResolveNotes] = useState({});

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformFinanceService.getOverview();
      setData(res);
      if (onOverviewLoaded) onOverviewLoaded(res);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tải dữ liệu đối soát cổng thanh toán');
    } finally {
      setLoading(false);
    }
  }, [onNotify, onOverviewLoaded]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const reconciliation = data?.reconciliation || { entries: [], summary: {} };
  const entries = reconciliation.entries || [];
  const summary = reconciliation.summary || {};

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (gatewayFilter !== 'ALL' && e.gateway !== gatewayFilter) return false;
      if (statusFilter === 'DISCREPANCY' && ['MATCHED', 'RESOLVED'].includes(e.reconcileStatus)) {
        return false;
      }
      if (statusFilter === 'OK' && !['MATCHED', 'RESOLVED'].includes(e.reconcileStatus)) {
        return false;
      }
      if (q) {
        const hay = `${e.orderRef} ${e.gatewayTxnId} ${e.gateway} ${e.discrepancyReason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, gatewayFilter, statusFilter, searchQuery]);

  const handleRunReconcile = async () => {
    setRunning(true);
    try {
      const res = await platformFinanceService.runAutoReconcile();
      setData((prev) => ({ ...(prev || {}), reconciliation: res.reconciliation, pnl: res.pnl || prev?.pnl }));
      if (onOverviewLoaded && res.reconciliation) {
        onOverviewLoaded({ reconciliation: res.reconciliation, pnl: res.pnl });
      }
      const s = res.reconciliation?.summary || {};
      const msg = `Đối soát hoàn tất: ${s.matchedCount || 0} khớp, ${s.openDiscrepancyCount || 0} giao dịch lệch (Đơn chưa TT: ${s.unpaidOrderCount || 0}, Hoàn tiền treo: ${s.stuckRefundCount || 0}, Trừ trùng: ${s.duplicateChargeCount || 0}, Lệch tiền: ${s.amountMismatchCount || 0}).`;
      setLastRunMsg(msg);
      onNotify?.(s.openDiscrepancyCount > 0 ? 'info' : 'success', msg);
    } catch (err) {
      onNotify?.('error', err.message || 'Lỗi chạy đối soát tự động');
    } finally {
      setRunning(false);
    }
  };

  const handleImportCsv = async (e) => {
    e.preventDefault();
    if (!csvText.trim()) {
      onNotify?.('error', 'Vui lòng dán dữ liệu sao kê CSV từ VNPay/MoMo/ZaloPay hoặc ngân hàng.');
      return;
    }
    setImporting(true);
    try {
      const res = await platformFinanceService.importStatements({
        batchCode: batchCode.trim() || undefined,
        csvText,
      });
      setData((prev) => ({ ...(prev || {}), reconciliation: res.reconciliation, pnl: res.pnl || prev?.pnl }));
      if (onOverviewLoaded && res.reconciliation) {
        onOverviewLoaded({ reconciliation: res.reconciliation, pnl: res.pnl });
      }
      setCsvText('');
      setShowCsvPanel(false);
      const s = res.reconciliation?.summary || {};
      const msg = `Đã nhập ${res.importedCount} bút toán sao kê (bỏ qua ${res.skippedCount} mã trùng) và tự động đối soát — phát hiện ${s.openDiscrepancyCount || 0} giao dịch lệch.`;
      setLastRunMsg(msg);
      onNotify?.('success', msg);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể nhập sao kê CSV');
    } finally {
      setImporting(false);
    }
  };

  const handleResolve = async (entry, action) => {
    setResolvingId(entry.id);
    try {
      const res = await platformFinanceService.resolveDiscrepancy(entry.id, {
        action,
        orderRef: entry.orderRef,
        gateway: entry.gateway,
        amount: entry.statementAmount || entry.systemAmount || 0,
        note: resolveNotes[entry.id]?.trim() || '',
      });
      setData((prev) => ({ ...(prev || {}), reconciliation: res.reconciliation, pnl: res.pnl || prev?.pnl }));
      if (onOverviewLoaded && res.reconciliation) {
        onOverviewLoaded({ reconciliation: res.reconciliation, pnl: res.pnl });
      }
      onNotify?.('success', res.message || `Đã xử lý lệch cho đơn ${entry.orderRef}.`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xử lý giao dịch lệch');
    } finally {
      setResolvingId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Batch',
      'CongThanhToan',
      'MaGiaoDichCong',
      'MaDonHang',
      'LoaiBT',
      'SoTienSaoKe',
      'SoTienHeThong',
      'ChenhLech',
      'PhiCong',
      'TrangThaiDoiSoat',
      'LyDoLech',
      'HanhDongXuLy',
      'ThoiGian',
    ];
    const rows = filteredEntries.map((e) => [
      e.id,
      e.batchCode,
      e.gateway,
      e.gatewayTxnId,
      e.orderRef,
      e.txType,
      e.statementAmount,
      e.systemAmount,
      e.diffAmount ?? (Number(e.statementAmount || 0) - Number(e.systemAmount || 0)),
      e.gatewayFee,
      e.reconcileStatus,
      `"${String(e.discrepancyReason || '').replace(/"/g, '""')}"`,
      e.resolutionAction || '',
      e.txTime || '',
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `petosory-doi-soat-cong-tt-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-gateway-reconciliation-panel">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ArrowLeftRight className="w-5 h-5 text-rose-500 shrink-0" />
              Đối soát Dòng tiền Đầu vào (VNPay / MoMo / ZaloPay / Ngân hàng)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tự động so khớp đơn hàng &amp; lệnh hoàn tiền trên hệ thống với sao kê thực tế để phát hiện khách đã trừ tiền nhưng đơn báo lỗi, hoàn tiền bị treo, trừ tiền trùng lặp hoặc lệch số tiền.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="admin-reconcile-csv-toggle"
              onClick={() => setShowCsvPanel((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Sao kê CSV</span>
            </button>
            <button
              type="button"
              data-testid="admin-reconcile-run-btn"
              disabled={running}
              onClick={handleRunReconcile}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
              <span>{running ? 'Đang so khớp...' : 'Chạy Đối soát Tự động'}</span>
            </button>
            <button
              type="button"
              data-testid="admin-reconcile-export-btn"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
        </div>

        {lastRunMsg && (
          <div
            data-testid="admin-reconcile-last-run"
            className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 font-bold flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>{lastRunMsg}</span>
          </div>
        )}

        {/* CSV Import Drawer */}
        {showCsvPanel && (
          <form
            onSubmit={handleImportCsv}
            data-testid="admin-reconcile-csv-form"
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
                Nạp Sao kê Cổng thanh toán / Ngân hàng (CSV)
              </div>
              <button
                type="button"
                data-testid="admin-reconcile-sample-btn"
                onClick={() => setCsvText(SAMPLE_CSV)}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Điền dữ liệu CSV mẫu
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Mã lô sao kê (Batch)</label>
                <input
                  type="text"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold"
                />
              </div>
              <div className="sm:col-span-2 flex items-end">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cấu trúc cột: <code className="font-mono text-slate-700 dark:text-slate-200">gateway,gatewayTxnId,orderRef,txType,amount,gatewayFee,gatewayStatus,txTime</code>
                </p>
              </div>
            </div>
            <textarea
              data-testid="admin-reconcile-csv-input"
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="VNPAY,VNP261221001,ORD-1001,COLLECTION,450000,8100,SUCCESS,2026-12-21T09:00:00Z"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-[11px]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvPanel(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                data-testid="admin-reconcile-csv-submit"
                disabled={importing}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-60"
              >
                {importing ? 'Đang nhập & so khớp...' : 'Nạp sao kê & Đối soát ngay'}
              </button>
            </div>
          </form>
        )}

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-bold text-slate-500">Tổng dòng tiền sao kê</div>
            <div className="text-base font-black text-slate-900 dark:text-white tabular-nums mt-1">
              {formatCurrency(summary.totalInflowVnd || 0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{summary.totalStatements || 0} bút toán</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Đã khớp / Đã xử lý
            </div>
            <div className="text-base font-black text-emerald-800 dark:text-emerald-200 tabular-nums mt-1" data-testid="admin-reconcile-kpi-matched">
              {(summary.matchedCount || 0) + (summary.resolvedCount || 0)}
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400 mt-0.5">
              Khớp: {summary.matchedCount || 0} • Xử lý: {summary.resolvedCount || 0}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Trừ tiền • Đơn chưa TT
            </div>
            <div className="text-base font-black text-rose-700 dark:text-rose-200 tabular-nums mt-1" data-testid="admin-reconcile-kpi-unpaid">
              {summary.unpaidOrderCount || 0}
            </div>
            <div className="text-[11px] text-rose-600/80 dark:text-rose-400 mt-0.5">Ưu tiên đồng bộ ngay</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
            <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Hoàn tiền bị treo
            </div>
            <div className="text-base font-black text-amber-800 dark:text-amber-200 tabular-nums mt-1" data-testid="admin-reconcile-kpi-stuck-refund">
              {summary.stuckRefundCount || 0}
            </div>
            <div className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-0.5">Chưa chi hoàn trên sao kê</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/60 col-span-2 lg:col-span-1">
            <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1">
              <Copy className="w-3.5 h-3.5" /> Trừ trùng / Lệch tiền
            </div>
            <div className="text-base font-black text-purple-800 dark:text-purple-200 tabular-nums mt-1" data-testid="admin-reconcile-kpi-dup-mismatch">
              {(summary.duplicateChargeCount || 0) + (summary.amountMismatchCount || 0)}
            </div>
            <div className="text-[11px] text-purple-700/80 dark:text-purple-400 mt-0.5 tabular-nums">
              Rủi ro mở: {formatCurrency(summary.atRiskDiscrepancyVnd || 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Ledger */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[{ id: 'ALL', label: 'Tất cả cổng' }, ...PAYMENT_GATEWAYS].map((gw) => (
              <button
                key={gw.id}
                type="button"
                data-testid={`admin-reconcile-gw-${gw.id}`}
                onClick={() => setGatewayFilter(gw.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold cursor-pointer transition-colors ${
                  gatewayFilter === gw.id
                    ? 'bg-slate-900 text-white dark:bg-rose-600'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                }`}
              >
                {gw.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL', label: `Tất cả (${entries.length})` },
              { id: 'DISCREPANCY', label: `Giao dịch lệch (${summary.openDiscrepancyCount || 0})` },
              { id: 'OK', label: 'Đã khớp / Đã xử lý' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`admin-reconcile-filter-${f.id}`}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${
                  statusFilter === f.id
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn / mã GD..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white text-xs w-48"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-slate-500 font-bold">Đang tải sổ đối soát cổng thanh toán...</div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-10 text-center text-slate-500 font-bold">
            Không có bút toán nào khớp bộ lọc hiện tại.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredEntries.map((entry) => {
              const meta = RECONCILE_STATUS_META[entry.reconcileStatus] || RECONCILE_STATUS_META.MATCHED;
              const actionCfg = ACTION_BY_DISCREPANCY[entry.reconcileStatus];
              const isOpenIssue = Boolean(actionCfg);

              return (
                <div
                  key={entry.id}
                  data-testid={`admin-reconcile-row-${entry.id}`}
                  data-order-ref={entry.orderRef}
                  data-reconcile-status={entry.reconcileStatus}
                  className={`p-4 rounded-2xl border transition-colors ${
                    isOpenIssue
                      ? 'border-rose-200 dark:border-rose-800/70 bg-rose-50/30 dark:bg-rose-950/15'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-black ${
                            GATEWAY_BADGE_STYLES[entry.gateway] || GATEWAY_BADGE_STYLES.BANK
                          }`}
                        >
                          {entry.gateway}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-extrabold">
                          {entry.txType === 'REFUND' ? 'CHI HOÀN' : 'THU TIỀN'}
                        </span>
                        <span className="font-mono font-black text-slate-900 dark:text-white">
                          {entry.orderRef}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          GD Cổng: {entry.gatewayTxnId}
                        </span>
                        <span
                          data-testid={`admin-reconcile-status-${entry.id}`}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            STATUS_BADGE_STYLES[entry.reconcileStatus] || STATUS_BADGE_STYLES.MATCHED
                          }`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      {entry.discrepancyReason && (
                        <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                          {entry.discrepancyReason}
                        </p>
                      )}

                      {entry.reconcileStatus === 'RESOLVED' && (
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Đã xử lý ({entry.resolutionAction}) bởi {entry.resolvedBy || 'Admin'}
                          {entry.resolutionNote ? ` — ${entry.resolutionNote}` : ''}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>
                          Sao kê cổng:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {formatCurrency(entry.statementAmount || 0)}
                          </strong>
                        </span>
                        <span>
                          Hệ thống Petosory:{' '}
                          <strong className="text-slate-900 dark:text-white">
                            {formatCurrency(entry.systemAmount || 0)}
                          </strong>
                        </span>
                        <span>
                          Phí cổng MDR:{' '}
                          <strong className="text-slate-700 dark:text-slate-200">
                            {formatCurrency(entry.gatewayFee || 0)}
                          </strong>
                        </span>
                        <span>Lô: {entry.batchCode}</span>
                      </div>
                    </div>

                    {isOpenIssue && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                        <input
                          type="text"
                          value={resolveNotes[entry.id] || ''}
                          onChange={(e) =>
                            setResolveNotes((prev) => ({ ...prev, [entry.id]: e.target.value }))
                          }
                          placeholder="Ghi chú kế toán (tùy chọn)..."
                          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs w-full sm:w-48"
                        />
                        <button
                          type="button"
                          data-testid={`admin-reconcile-resolve-${entry.id}`}
                          disabled={resolvingId === entry.id}
                          onClick={() => handleResolve(entry, actionCfg.action)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-60 whitespace-nowrap ${actionCfg.btnClass}`}
                        >
                          {resolvingId === entry.id ? 'Đang xử lý...' : actionCfg.label}
                        </button>
                      </div>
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
};

export default AdminGatewayReconciliationPanel;
