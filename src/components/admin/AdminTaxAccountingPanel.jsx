import React, { useCallback, useEffect, useState } from 'react';
import {
  Landmark,
  FileSpreadsheet,
  Download,
  Code2,
  Save,
  CheckCircle2,
  RefreshCw,
  Receipt,
} from 'lucide-react';
import {
  DEFAULT_TAX_POLICY,
  platformFinanceService,
} from '../../services/platformFinanceService';
import { formatCurrency } from '../../utils/helpers';

export const AdminTaxAccountingPanel = ({ onNotify }) => {
  const [period, setPeriod] = useState('2026-12');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [exportingFmt, setExportingFmt] = useState('');
  const [erpPreview, setErpPreview] = useState(null);

  const [policyDraft, setPolicyDraft] = useState(DEFAULT_TAX_POLICY);

  const loadData = useCallback(
    async (targetPeriod = period) => {
      setLoading(true);
      try {
        const res = await platformFinanceService.getLoyaltyAndTaxOverview(targetPeriod);
        setData(res);
        if (res?.taxPolicy) setPolicyDraft(res.taxPolicy);
      } catch (err) {
        onNotify?.('error', err.message || 'Không thể tải chính sách thuế & dữ liệu kế toán');
      } finally {
        setLoading(false);
      }
    },
    [onNotify, period]
  );

  useEffect(() => {
    loadData(period);
  }, [loadData, period]);

  const ledger = data?.accountingLedger || null;
  const exportLogs = data?.exportLogs || [];

  const handleRateChange = (groupCode, field, value) => {
    setPolicyDraft((prev) => ({
      ...prev,
      serviceTaxRates: (prev.serviceTaxRates || []).map((r) =>
        r.groupCode === groupCode ? { ...r, [field]: value } : r
      ),
    }));
  };

  const handleSaveTaxPolicy = async (e) => {
    e.preventDefault();
    setSavingPolicy(true);
    try {
      const res = await platformFinanceService.saveTaxPolicy({
        ...policyDraft,
        period,
      });
      setData(res);
      if (res?.taxPolicy) setPolicyDraft(res.taxPolicy);
      onNotify?.('success', 'Đã lưu Chính sách thuế VAT theo nhóm dịch vụ & cấu hình kết nối kế toán!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu chính sách thuế');
    } finally {
      setSavingPolicy(false);
    }
  };

  const triggerDownload = (content, filename, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExport = async (format) => {
    setExportingFmt(format);
    try {
      const res = await platformFinanceService.exportAccountingData({ format, period });
      setData((prev) => ({
        ...(prev || {}),
        accountingLedger: res.accountingLedger || prev?.accountingLedger,
        exportLogs: res.exportLogs || prev?.exportLogs,
      }));
      if (format === 'CSV' && res.csvContent) {
        triggerDownload(res.csvContent, `petosory-chung-tu-ke-toan-${period}.csv`, 'text/csv;charset=utf-8;');
        onNotify?.('success', `Đã xuất file CSV chuẩn kế toán (${res.exportLog?.recordCount || 0} bút toán) kỳ ${period}!`);
      } else if (format === 'EXCEL_XLS' && res.excelXmlContent) {
        triggerDownload(
          res.excelXmlContent,
          `petosory-quyet-toan-thue-${period}.xls`,
          'application/vnd.ms-excel;charset=utf-8;'
        );
        onNotify?.('success', `Đã xuất Workbook Excel (.xls — 2 sheet Thuế VAT & Sổ Nhật ký chung) kỳ ${period}!`);
      } else {
        setErpPreview(res.apiPayload);
        onNotify?.('success', `Đã đồng bộ & tạo payload JSON API chuẩn ${policyDraft.erpProvider} kỳ ${period}!`);
      }
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể xuất chứng từ kế toán');
    } finally {
      setExportingFmt('');
    }
  };

  if (loading && !ledger) {
    return (
      <div className="bg-white dark:bg-slate-800 p-10 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-xs font-bold text-slate-500">
        Đang tải bảng quyết toán thuế VAT &amp; chứng từ kế toán...
      </div>
    );
  }

  const summary = ledger?.summary || {};
  const taxGroups = ledger?.taxGroups || [];

  return (
    <div className="space-y-5 text-xs" data-testid="admin-tax-accounting-panel">
      {/* Header & 3 Standard Export Actions */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Landmark className="w-5 h-5 text-rose-500 shrink-0" />
              Chính sách Thuế VAT &amp; Xuất Chứng từ Kế toán Quyết toán (TT200/TT133)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cấu hình thuế suất VAT mặc định theo từng nhóm dịch vụ / phí sàn và xuất dữ liệu hạch toán chuẩn CSV, Excel (.xls) hoặc API JSON kết nối MISA AMIS / Fast Accounting / Bravo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              type="month"
              data-testid="admin-tax-period-input"
              value={period}
              onChange={(e) => setPeriod(e.target.value || '2026-12')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold text-xs"
            />
            <button
              type="button"
              data-testid="admin-tax-export-csv-btn"
              disabled={Boolean(exportingFmt)}
              onClick={() => handleExport('CSV')}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exportingFmt === 'CSV' ? 'Đang xuất...' : 'Xuất CSV Kế toán'}</span>
            </button>
            <button
              type="button"
              data-testid="admin-tax-export-xls-btn"
              disabled={Boolean(exportingFmt)}
              onClick={() => handleExport('EXCEL_XLS')}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportingFmt === 'EXCEL_XLS' ? 'Đang xuất...' : 'Xuất Excel (.xls)'}</span>
            </button>
            <button
              type="button"
              data-testid="admin-tax-export-erp-btn"
              disabled={Boolean(exportingFmt)}
              onClick={() => handleExport('ERP_API_JSON')}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{exportingFmt === 'ERP_API_JSON' ? 'Đang đồng bộ...' : 'Xuất & Đồng bộ API ERP'}</span>
            </button>
          </div>
        </div>

        {/* 4 Tax Settlement Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="text-[11px] font-bold text-slate-500">Tổng Doanh thu tính thuế ({period})</div>
            <div className="text-base font-black text-slate-900 dark:text-white mt-1" data-testid="admin-tax-total-taxable">
              {formatCurrency(summary.totalTaxableVnd || 0)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">{summary.voucherCount || 0} nhóm chứng từ định khoản</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
            <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">Thuế VAT Đầu ra phải nộp (TK 33311)</div>
            <div className="text-base font-black text-rose-800 dark:text-rose-200 mt-1" data-testid="admin-tax-total-vat">
              {formatCurrency(summary.totalVatVnd || 0)}
            </div>
            <div className="text-[11px] text-rose-700/90 dark:text-rose-300 mt-0.5">
              Thuế suất bình quân: {summary.effectiveVatRatePct || 0}%
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
            <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Tổng giá trị sau thuế (TK 131)</div>
            <div className="text-base font-black text-emerald-900 dark:text-emerald-100 mt-1" data-testid="admin-tax-total-gross">
              {formatCurrency(summary.totalGrossVnd || 0)}
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300 mt-0.5">
              Chế độ {policyDraft.accountingStandard} • Kê khai {policyDraft.filingFrequency === 'MONTHLY' ? 'Tháng' : 'Quý'}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
            <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Kết nối Phần mềm Kế toán</div>
            <div className="text-base font-black text-indigo-900 dark:text-indigo-100 mt-1">
              {policyDraft.erpProvider}
            </div>
            <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300 mt-0.5">
              MST: {policyDraft.taxCode} • {exportLogs.length} lần xuất sổ
            </div>
          </div>
        </div>
      </div>

      {/* Policy Config Form (Left) + Live Tax Ledger & Export History (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: VAT Matrix & Legal Entity Config */}
        <form
          onSubmit={handleSaveTaxPolicy}
          className="xl:col-span-6 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Cấu hình Thuế suất VAT mặc định theo nhóm dịch vụ / phí sàn
            </h4>
            <button
              type="button"
              onClick={() => loadData(period)}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Tải lại
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Tên pháp nhân quyết toán thuế</label>
              <input
                type="text"
                data-testid="admin-tax-entity-name"
                value={policyDraft.legalEntityName || ''}
                onChange={(e) => setPolicyDraft((p) => ({ ...p, legalEntityName: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Mã số thuế (MST)</label>
              <input
                type="text"
                data-testid="admin-tax-code-input"
                value={policyDraft.taxCode || ''}
                onChange={(e) => setPolicyDraft((p) => ({ ...p, taxCode: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Chế độ kế toán</label>
                <select
                  value={policyDraft.accountingStandard || 'TT200'}
                  onChange={(e) => setPolicyDraft((p) => ({ ...p, accountingStandard: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                >
                  <option value="TT200">Thông tư 200</option>
                  <option value="TT133">Thông tư 133</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Phần mềm ERP</label>
                <select
                  value={policyDraft.erpProvider || 'MISA_AMIS'}
                  onChange={(e) => setPolicyDraft((p) => ({ ...p, erpProvider: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                >
                  <option value="MISA_AMIS">MISA AMIS</option>
                  <option value="FAST_ACCOUNTING">Fast Accounting</option>
                  <option value="BRAVO">BRAVO ERP</option>
                  <option value="CUSTOM_API">Custom API</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {(policyDraft.serviceTaxRates || []).map((rule) => (
              <div
                key={rule.groupCode}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex-1">
                  <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{rule.label}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono text-[10px]">
                      TK {rule.revenueAccount}/{rule.vatAccount}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{rule.taxBasisNote}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="text-[11px] font-bold text-slate-500">VAT (%):</label>
                  <input
                    type="number"
                    min="0"
                    max="20"
                    step="0.5"
                    data-testid={`admin-tax-rate-${rule.groupCode}`}
                    value={rule.vatRatePct}
                    onChange={(e) => handleRateChange(rule.groupCode, 'vatRatePct', e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-black text-right tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            data-testid="admin-tax-save-policy-btn"
            disabled={savingPolicy}
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingPolicy ? 'Đang lưu...' : 'Lưu Chính sách Thuế VAT & Tính lại Chứng từ'}</span>
          </button>
        </form>

        {/* Right: Tax Settlement Table + ERP JSON Preview + Export Audit History */}
        <div className="xl:col-span-6 space-y-5">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-emerald-500" />
              Bảng tính Thuế VAT Đầu ra &amp; Bút toán Định khoản kỳ {period}
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px] tabular-nums">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2 pr-2 font-extrabold">Số CT / Nhóm dịch vụ</th>
                    <th className="py-2 px-2 font-extrabold text-right">DT chịu thuế</th>
                    <th className="py-2 px-2 font-extrabold text-right">VAT %</th>
                    <th className="py-2 pl-2 font-extrabold text-right">Tiền thuế VAT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {taxGroups.map((g) => (
                    <tr key={g.groupCode} data-testid={`admin-tax-ledger-row-${g.groupCode}`}>
                      <td className="py-2 pr-2">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{g.docNumber}</div>
                        <div className="text-slate-500">{g.label}</div>
                      </td>
                      <td className="py-2 px-2 text-right font-bold text-slate-900 dark:text-white">
                        {formatCurrency(g.taxableAmountVnd)}
                      </td>
                      <td className="py-2 px-2 text-right font-black text-indigo-600 dark:text-indigo-400">
                        {g.vatRatePct}%
                      </td>
                      <td className="py-2 pl-2 text-right font-black text-rose-600 dark:text-rose-400">
                        {formatCurrency(g.vatAmountVnd)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 dark:bg-slate-900/50 font-black text-slate-900 dark:text-white">
                    <td className="py-2.5 pr-2">TỔNG CỘNG KỲ {period}</td>
                    <td className="py-2.5 px-2 text-right">{formatCurrency(summary.totalTaxableVnd || 0)}</td>
                    <td className="py-2.5 px-2 text-right">{summary.effectiveVatRatePct || 0}%</td>
                    <td className="py-2.5 pl-2 text-right text-rose-600 dark:text-rose-400">
                      {formatCurrency(summary.totalVatVnd || 0)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {erpPreview && (
            <div
              data-testid="admin-tax-erp-json-preview"
              className="bg-slate-900 text-emerald-300 p-4 rounded-2xl border border-slate-700 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                <span>API Payload chuẩn kết nối {erpPreview.provider} (`GET /api/admin/platform-finance/accounting-export?format=json&amp;period={period}`)</span>
                <button
                  type="button"
                  onClick={() => setErpPreview(null)}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  Ẩn
                </button>
              </div>
              <pre className="text-[10px] font-mono overflow-x-auto max-h-48 leading-relaxed">
                {JSON.stringify(erpPreview, null, 2)}
              </pre>
            </div>
          )}

          {/* Export History Audit Trail */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Lịch sử Xuất chứng từ &amp; Đồng bộ Phần mềm Kế toán ({exportLogs.length})
            </h4>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 tabular-nums">
              {exportLogs.map((log) => (
                <div
                  key={log.id}
                  data-testid={`admin-tax-export-log-${log.id}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Kỳ {log.billingPeriod} • {log.format}</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                        {log.erpStatus}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {log.recordCount} chứng từ • Bởi {log.exportedBy}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-slate-900 dark:text-white">
                      VAT: {formatCurrency(log.totalVatVnd || 0)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      DT: {formatCurrency(log.totalTaxableVnd || 0)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminTaxAccountingPanel;
