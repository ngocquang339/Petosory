import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  catalogGovernanceService,
  generateProductCsvTemplate,
  parseProductCsv,
  scanBannedKeywords,
} from '@/features/spa/services/catalogGovernanceService';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

export const BulkImportModal = ({
  isOpen,
  onClose,
  bannedKeywords = [],
  shopName = 'Petosory Flagship Store',
  onImported,
}) => {
  const [csvText, setCsvText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const parsedRows = useMemo(() => parseProductCsv(csvText), [csvText]);

  const previewRows = useMemo(
    () =>
      parsedRows.map((r) => ({
        ...r,
        _bannedHits: scanBannedKeywords(
          `${r.name || ''} ${r.description || ''} ${r.ingredients || ''} ${r.brand || ''}`,
          bannedKeywords
        ),
      })),
    [parsedRows, bannedKeywords]
  );

  const handleDownloadTemplate = () => {
    const csv = generateProductCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'petosory_mau_import_san_pham.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ''));
      setResult(null);
      setError('');
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleLoadSampleWithViolation = () => {
    const base = generateProductCsvTemplate().replace(/^\uFEFF/, '');
    const badRow =
      'SKU-BAD-99,Thuốc kích dục & kháng sinh kê đơn xách tay lậu cho chó,Unknown,health,dog,Mọi giống,adult,,199000,250000,10,5,Kháng sinh kê đơn chưa kiểm định,LOT-BAD,2027-06-01,false,,Sản phẩm thử nghiệm bộ lọc từ khóa cấm';
    setCsvText(`${base}\n${badRow}`);
    setResult(null);
    setError('');
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) {
      setError('Vui lòng tải file CSV hoặc dán dữ liệu đúng định dạng mẫu.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await catalogGovernanceService.bulkImportProducts(parsedRows, shopName);
      setResult(res);
      if (onImported) await onImported(res);
    } catch (err) {
      setError(err.message || 'Không thể import sản phẩm hàng loạt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import / Cập nhật sản phẩm hàng loạt (Excel / CSV)"
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        {/* Admin Policy Banner */}
        <div className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-200 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-sky-600" />
              Định dạng chuẩn Excel/CSV của Admin (hỗ trợ tạo mới SKU &amp; cập nhật giá/tồn kho đồng loạt)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="shop-download-csv-template-btn"
                onClick={handleDownloadTemplate}
                className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải file mẫu (.csv Excel)
              </button>
              <button
                type="button"
                data-testid="shop-bulk-load-demo-btn"
                onClick={handleLoadSampleWithViolation}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Nạp mẫu thử nghiệm
              </button>
            </div>
          </div>
          <p className="text-[11px] opacity-90">
            Hệ thống tự động quét <strong>{bannedKeywords.length} từ khóa cấm</strong> của Admin trước khi nhận dữ liệu:
            SKU sửa tồn kho/giá nhẹ cập nhật ngay; SKU mới hoặc sửa tên/danh mục/thành phần tự đẩy về hàng chờ Admin duyệt.
          </p>
        </div>

        {/* File Upload + Direct Paste */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
          <label className="md:col-span-1 flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-orange-400 cursor-pointer text-center">
            <Upload className="w-6 h-6 text-orange-500" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Chọn file .CSV (xuất từ Excel)
            </span>
            <span className="text-[11px] text-slate-400">Hỗ trợ UTF-8 có dấu tiếng Việt</span>
            <input
              type="file"
              accept=".csv,.txt,text/csv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <div className="md:col-span-2 space-y-1">
            <label
              htmlFor="shop-bulk-csv-textarea"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300"
            >
              Hoặc dán trực tiếp nội dung CSV / bảng từ Excel ({parsedRows.length} dòng dữ liệu)
            </label>
            <textarea
              id="shop-bulk-csv-textarea"
              data-testid="shop-bulk-csv-input"
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setResult(null);
              }}
              placeholder="sku,name,brand,category,petType,breed,lifeStage,healthTags,price,originalPrice,stock,safetyStock,ingredients,batchCode,expiryDate,isNearExpiryClearance,variants,description"
              className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>
        </div>

        {/* Live Preview Table with Pre-scan Keyword Alerts */}
        {previewRows.length > 0 && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900 text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span>Xem trước {previewRows.length} dòng trước khi đẩy lên hệ thống</span>
              <span>
                Phát hiện cảnh báo từ khóa cấm:{' '}
                <strong className="text-rose-600">
                  {previewRows.filter((r) => r._bannedHits.length > 0).length}
                </strong>
              </span>
            </div>
            <div className="max-h-48 overflow-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400">
                    <th className="p-2">Dòng</th>
                    <th className="p-2">SKU</th>
                    <th className="p-2">Tên sản phẩm</th>
                    <th className="p-2">Giá</th>
                    <th className="p-2">Tồn</th>
                    <th className="p-2">HSD lô</th>
                    <th className="p-2">Bộ lọc Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {previewRows.slice(0, 30).map((r) => (
                    <tr
                      key={r._rowNumber}
                      className={r._bannedHits.length > 0 ? 'bg-rose-50/70 dark:bg-rose-950/30' : ''}
                    >
                      <td className="p-2 font-mono text-slate-500">#{r._rowNumber}</td>
                      <td className="p-2 font-mono font-bold">{r.sku || 'Tự tạo'}</td>
                      <td className="p-2 font-semibold text-slate-800 dark:text-slate-100 max-w-[200px] truncate">
                        {r.name}
                      </td>
                      <td className="p-2 font-mono">{Number(r.price || 0).toLocaleString('vi-VN')}₫</td>
                      <td className="p-2 font-mono">{r.stock || 0}</td>
                      <td className="p-2 font-mono">{r.expiryDate || '—'}</td>
                      <td className="p-2">
                        {r._bannedHits.length > 0 ? (
                          <span className="text-rose-600 dark:text-rose-400 font-bold inline-flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            Chặn: {r._bannedHits.join(', ')}
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">Hợp lệ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Import Result Summary */}
        {result && (
          <div
            data-testid="shop-bulk-import-result"
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs"
          >
            <div className="flex items-center gap-2 font-black text-slate-900 dark:text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Kết quả xử lý {result.totalProcessed} dòng CSV:
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold">
                Cập nhật ngay: {result.updatedInstantCount}
              </div>
              <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-bold">
                Tạo mới chờ duyệt: {result.createdCount}
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-bold">
                Đẩy duyệt lại: {result.reapprovalCount}
              </div>
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold">
                Bị chặn vi phạm: {result.rejectedCount}
              </div>
            </div>
            {result.rejected?.length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1 text-[11px] text-rose-700 dark:text-rose-300">
                <strong className="flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" /> Các dòng bị chặn tự động:
                </strong>
                {result.rejected.map((rej) => (
                  <p key={`${rej.row}-${rej.sku}`}>
                    • Dòng #{rej.row} ({rej.sku}): {rej.reason}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        {error && <p className="text-xs font-bold text-rose-600">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Upload}
            data-testid="shop-bulk-submit-btn"
            loading={submitting}
            disabled={parsedRows.length === 0}
            onClick={handleImport}
          >
            Thực hiện Import ({parsedRows.length} dòng)
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default BulkImportModal;
