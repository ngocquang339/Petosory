import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Upload,
  X,
  AlertCircle,
  Ban,
  Building2,
  Image as ImageIcon,
  Film,
  CheckCircle2,
} from 'lucide-react';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';
import { formatCurrency } from '@/shared/utils/helpers';
import {
  returnService,
  validateReturnFilesClient,
  computeReturnRefundPreview,
  MAX_RETURN_FILES,
  MAX_RETURN_DETAIL_LEN,
} from '@/features/spa/services/returnService';

const RETURN_REASONS = [
  'Sản phẩm bị lỗi / hư hỏng khi nhận',
  'Shop giao sai kích cỡ / sai hương vị / sai sản phẩm',
  'Bao bì bị rách hoặc cận hạn sử dụng',
  'Sản phẩm thiếu phụ kiện / không đúng mô tả',
  'Thú cưng không phù hợp / muốn trả hàng',
];

const readFilePreview = (file) =>
  new Promise((resolve) => {
    // Only encode small images for thumbnail preview; keep video/large metadata lightweight
    if (!file.type?.startsWith('image/') || file.size > 500 * 1024) {
      return resolve('');
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });

export const ReturnRequestModal = ({ isOpen, onClose, order, onSubmitted }) => {
  const [selectedItems, setSelectedItems] = useState({});
  const [reason, setReason] = useState('');
  const [detail, setDetail] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [bankInfo, setBankInfo] = useState({
    bankName: '',
    accountNumber: '',
    accountHolder: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Synchronous double-click lock + stable Idempotency-Key per modal open (RT17)
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef('');

  const isCodOrder = String(order?.paymentMethod || '').toUpperCase() === 'COD';

  useEffect(() => {
    if (!isOpen || !order) return;
    idempotencyKeyRef.current = `ret-idem-${order.id}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    submittingRef.current = false;

    const initialMap = {};
    let firstChecked = false;
    (order.items || []).forEach((item) => {
      const remaining =
        item.remainingReturnableQty !== undefined
          ? Number(item.remainingReturnableQty)
          : Number(item.quantity) || 1;
      const eligible = !item.nonReturnable && remaining > 0;
      const shouldAutoCheck = eligible && !firstChecked && (order.items || []).length === 1;
      if (shouldAutoCheck) firstChecked = true;
      initialMap[item.id] = {
        checked: shouldAutoCheck,
        quantity: String(Math.max(1, remaining > 0 ? 1 : 0)),
        maxQty: remaining,
      };
    });
    setSelectedItems(initialMap);
    setReason('');
    setDetail('');
    setAttachments([]);
    setBankInfo({ bankName: '', accountNumber: '', accountHolder: '' });
    setFieldErrors({});
    setSubmitError('');
    setSubmitting(false);
  }, [isOpen, order]);

  const refundPreview = useMemo(
    () => computeReturnRefundPreview(order, selectedItems),
    [order, selectedItems]
  );

  if (!order) return null;

  const toggleItem = (item) => {
    const remaining =
      item.remainingReturnableQty !== undefined ? Number(item.remainingReturnableQty) : item.quantity;
    if (item.nonReturnable || remaining <= 0) return;
    setSelectedItems((prev) => ({
      ...prev,
      [item.id]: {
        ...(prev[item.id] || { quantity: '1', maxQty: remaining }),
        checked: !prev[item.id]?.checked,
      },
    }));
    setFieldErrors((prev) => ({ ...prev, items: '' }));
  };

  const updateItemQty = (itemId, rawVal) => {
    setSelectedItems((prev) => ({
      ...prev,
      [itemId]: {
        ...(prev[itemId] || { checked: true }),
        quantity: rawVal,
      },
    }));
    setFieldErrors((prev) => ({ ...prev, items: '' }));
  };

  const handleFilesSelected = async (e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const check = validateReturnFilesClient(fileList, attachments.length);
    if (!check.valid) {
      setFieldErrors((prev) => ({ ...prev, attachments: check.error }));
      e.target.value = '';
      return;
    }

    const added = [];
    for (const file of Array.from(fileList)) {
      const previewUrl = await readFilePreview(file);
      added.push({
        id: `local-att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        type: file.type,
        size: file.size,
        url: previewUrl,
      });
    }
    setAttachments((prev) => [...prev, ...added]);
    setFieldErrors((prev) => ({ ...prev, attachments: '' }));
    e.target.value = '';
  };

  const removeAttachment = (attId) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return; // RT17: instant synchronous spam guard

    setSubmitError('');
    const errs = {};
    const itemsPayload = [];

    for (const item of order.items || []) {
      const entry = selectedItems[item.id];
      if (!entry?.checked) continue;
      if (item.nonReturnable) {
        errs.items = `Sản phẩm "${item.name}" không hỗ trợ đổi trả.`;
        break;
      }
      const rawStr = String(entry.quantity ?? '').trim();
      const qtyNum = Number(rawStr);
      const maxAllowed =
        item.remainingReturnableQty !== undefined
          ? Number(item.remainingReturnableQty)
          : Number(item.quantity);

      if (!rawStr || !/^-?\d+(\.\d+)?$/.test(rawStr) || !Number.isInteger(qtyNum) || qtyNum < 1) {
        errs.items = `Số lượng trả cho "${item.name}" phải là số nguyên lớn hơn hoặc bằng 1.`;
        break;
      }
      if (qtyNum > maxAllowed) {
        errs.items = `Số lượng trả (${qtyNum}) vượt quá số lượng có thể trả (${maxAllowed}) của "${item.name}".`;
        break;
      }
      itemsPayload.push({ productId: item.id, quantity: qtyNum });
    }

    if (!errs.items && itemsPayload.length === 0) {
      errs.items = 'Vui lòng chọn ít nhất 1 sản phẩm muốn trả hàng.';
    }

    if (!reason.trim()) {
      errs.reason = 'Vui lòng chọn lý do trả hàng.';
    }

    const trimmedDetail = detail.trim();
    if (trimmedDetail.length < 5) {
      errs.detail = 'Vui lòng mô tả chi tiết tình trạng sản phẩm (tối thiểu 5 ký tự).';
    }

    if (attachments.length === 0) {
      errs.attachments = 'Vui lòng tải lên ít nhất 1 ảnh hoặc video bằng chứng.';
    } else if (attachments.length > MAX_RETURN_FILES) {
      errs.attachments = `Chỉ được tải lên tối đa ${MAX_RETURN_FILES} tệp ảnh/video.`;
    }

    // RT10: Validate COD bank refund account
    if (isCodOrder) {
      if (bankInfo.bankName.trim().length < 2) {
        errs.bankName = 'Vui lòng nhập tên ngân hàng nhận hoàn tiền.';
      }
      const cleanAcc = bankInfo.accountNumber.replace(/\s+/g, '').trim();
      if (!/^\d{6,20}$/.test(cleanAcc)) {
        errs.accountNumber = 'Số tài khoản ngân hàng phải gồm 6–20 chữ số.';
      }
      if (bankInfo.accountHolder.trim().length < 2) {
        errs.accountHolder = 'Vui lòng nhập tên chủ tài khoản ngân hàng.';
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);

    try {
      const created = await returnService.createReturn(
        {
          orderId: order.id,
          reason,
          detail: trimmedDetail.slice(0, MAX_RETURN_DETAIL_LEN),
          items: itemsPayload,
          attachments: attachments.map(({ name, type, size, url }) => ({ name, type, size, url })),
          bankInfo: isCodOrder
            ? {
                bankName: bankInfo.bankName.trim(),
                accountNumber: bankInfo.accountNumber.replace(/\s+/g, '').trim(),
                accountHolder: bankInfo.accountHolder.trim(),
              }
            : null,
        },
        idempotencyKeyRef.current
      );
      if (onSubmitted) await onSubmitted(created);
      onClose();
    } catch (err) {
      if (err.errors && typeof err.errors === 'object') {
        setFieldErrors(err.errors);
      }
      setSubmitError(err.message || 'Không thể gửi yêu cầu trả hàng lúc này.');
      submittingRef.current = false;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose()}
      title={`Yêu cầu Trả hàng & Hoàn tiền — Đơn #${order.id}`}
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5 max-h-[75vh] overflow-y-auto pr-1">
        {/* Step 1: Select items & partial return quantities (RT02, RT05, RT06, RT08) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-wide">
              1. Chọn sản phẩm &amp; số lượng trả <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-slate-400">Hỗ trợ trả toàn bộ hoặc một phần</span>
          </div>

          <div className="space-y-2">
            {(order.items || []).map((item) => {
              const remaining =
                item.remainingReturnableQty !== undefined
                  ? Number(item.remainingReturnableQty)
                  : Number(item.quantity) || 1;
              const isNonReturnable = Boolean(item.nonReturnable);
              const isAlreadyReturned = !isNonReturnable && remaining <= 0;
              const disabled = isNonReturnable || isAlreadyReturned;
              const entry = selectedItems[item.id] || { checked: false, quantity: '1' };

              return (
                <div
                  key={item.id}
                  data-testid={`return-item-row-${item.id}`}
                  className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    disabled
                      ? 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 opacity-75'
                      : entry.checked
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/35 border-indigo-300 dark:border-indigo-700'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      data-testid={`return-item-checkbox-${item.id}`}
                      checked={Boolean(entry.checked) && !disabled}
                      disabled={disabled}
                      onChange={() => toggleItem(item)}
                      className="mt-1 w-4 h-4 rounded accent-indigo-600 disabled:cursor-not-allowed shrink-0"
                    />
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Đơn giá: <strong>{formatCurrency(item.price)}</strong> • Đã mua:{' '}
                        <strong>{item.quantity}</strong>
                        {item.alreadyRequestedQty > 0 && (
                          <span className="text-amber-600 ml-1.5">
                            (Đã yêu cầu trả: {item.alreadyRequestedQty})
                          </span>
                        )}
                      </p>
                      {isNonReturnable && (
                        <span
                          data-testid={`non-returnable-badge-${item.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[10px] font-bold"
                        >
                          <Ban className="w-3 h-3" aria-hidden="true" />
                          Không hỗ trợ trả hàng
                          {item.nonReturnableReason ? ` — ${item.nonReturnableReason}` : ''}
                        </span>
                      )}
                      {isAlreadyReturned && (
                        <span
                          data-testid={`already-returned-badge-${item.id}`}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold"
                        >
                          Đã có yêu cầu trả hàng đang xử lý
                        </span>
                      )}
                    </div>
                  </label>

                  {!disabled && (
                    <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
                      <span className="text-[11px] font-semibold text-slate-500">SL trả:</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        data-testid={`return-item-qty-${item.id}`}
                        disabled={!entry.checked}
                        value={entry.quantity}
                        onChange={(e) => updateItemQty(item.id, e.target.value)}
                        aria-label={`Số lượng trả cho ${item.name}`}
                        className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center text-xs font-bold text-slate-900 dark:text-white disabled:opacity-45"
                      />
                      <span className="text-[11px] text-slate-400">/ {remaining}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {fieldErrors.items && (
            <p data-testid="error-return-items" role="alert" className="text-xs text-rose-500 font-semibold">
              {fieldErrors.items}
            </p>
          )}
        </div>

        {/* Live Refund Estimate Breakdown (RT02, RT22) */}
        <div
          data-testid="return-refund-preview-box"
          className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1"
        >
          <div className="flex justify-between text-slate-600 dark:text-slate-300">
            <span>Giá trị hàng hóa chọn trả:</span>
            <span className="font-bold tabular-nums">{formatCurrency(refundPreview.returnedGross)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-amber-700 dark:text-amber-300">
              <span>Phân bổ mã giảm giá / Voucher theo tỷ lệ:</span>
              <span className="font-bold tabular-nums">-{formatCurrency(refundPreview.discountShare)}</span>
            </div>
          )}
          {order.shippingFee > 0 && (
            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>Phí vận chuyển đơn gốc (không hoàn):</span>
              <span className="tabular-nums">{formatCurrency(order.shippingFee)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1.5 border-t border-emerald-200 dark:border-emerald-800 items-baseline">
            <span className="font-bold text-emerald-900 dark:text-emerald-200">
              Số tiền dự kiến hoàn trả:
            </span>
            <span
              data-testid="return-estimated-refund"
              className="text-base font-black text-emerald-700 dark:text-emerald-300 tabular-nums"
            >
              {formatCurrency(refundPreview.refundAmount)}
            </span>
          </div>
        </div>

        {/* Step 2: Reason & Detail (RT07, RT11) */}
        <div className="space-y-3">
          <div>
            <label
              htmlFor="return-reason-select"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
            >
              2. Lý do trả hàng <span className="text-rose-500">*</span>
            </label>
            <select
              id="return-reason-select"
              data-testid="return-reason-select"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (fieldErrors.reason) setFieldErrors((p) => ({ ...p, reason: '' }));
              }}
              className={`w-full text-xs p-2.5 rounded-xl border bg-white dark:bg-slate-900 ${
                fieldErrors.reason
                  ? 'border-rose-400'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <option value="">-- Chọn lý do trả hàng --</option>
              {RETURN_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {fieldErrors.reason && (
              <p data-testid="error-return-reason" role="alert" className="mt-1 text-xs text-rose-500 font-semibold">
                {fieldErrors.reason}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="return-detail-input"
                className="text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                Mô tả chi tiết tình trạng sản phẩm <span className="text-rose-500">*</span>
              </label>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {Math.min(detail.length, MAX_RETURN_DETAIL_LEN)}/{MAX_RETURN_DETAIL_LEN} ký tự
              </span>
            </div>
            <textarea
              id="return-detail-input"
              data-testid="return-detail-input"
              rows={3}
              value={detail}
              onChange={(e) => {
                setDetail(e.target.value);
                if (fieldErrors.detail) setFieldErrors((p) => ({ ...p, detail: '' }));
              }}
              placeholder="Mô tả rõ tình trạng sản phẩm, lỗi phát hiện hoặc quá trình mở hộp..."
              className={`w-full text-xs p-2.5 rounded-xl border bg-white dark:bg-slate-900 ${
                fieldErrors.detail
                  ? 'border-rose-400'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
            {fieldErrors.detail && (
              <p data-testid="error-return-detail" role="alert" className="mt-1 text-xs text-rose-500 font-semibold">
                {fieldErrors.detail}
              </p>
            )}
          </div>
        </div>

        {/* Step 3: Evidence Attachments (RT07, RT09) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              3. Ảnh / Video bằng chứng <span className="text-rose-500">*</span>
            </label>
            <span className="text-[11px] text-slate-400">
              JPG, PNG, WEBP, MP4 • Tối đa 20MB/tệp • {attachments.length}/{MAX_RETURN_FILES} tệp
            </span>
          </div>

          <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-indigo-400 transition-colors cursor-pointer">
            <Upload className="w-5 h-5 text-indigo-500" aria-hidden="true" />
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Bấm để chọn ảnh hoặc video mở hộp
            </span>
            <input
              type="file"
              multiple
              data-testid="return-evidence-input"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              onChange={handleFilesSelected}
              className="sr-only"
            />
          </label>

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  data-testid="return-attachment-chip"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-800 dark:text-indigo-200"
                >
                  {att.type?.startsWith('video/') ? (
                    <Film className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="max-w-[160px] truncate font-semibold">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    aria-label={`Xóa tệp ${att.name}`}
                    className="text-indigo-500 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {fieldErrors.attachments && (
            <p
              data-testid="error-return-attachments"
              role="alert"
              className="text-xs text-rose-500 font-semibold"
            >
              {fieldErrors.attachments}
            </p>
          )}
        </div>

        {/* Step 4: COD Bank Account Refund Info (RT10) */}
        {isCodOrder && (
          <div
            data-testid="cod-bank-info-section"
            className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-black text-amber-900 dark:text-amber-200">
              <Building2 className="w-4 h-4 text-amber-600" aria-hidden="true" />
              <span>4. Thông tin tài khoản ngân hàng nhận tiền hoàn (Đơn thanh toán COD)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên ngân hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  data-testid="return-bank-name"
                  value={bankInfo.bankName}
                  onChange={(e) => {
                    setBankInfo((p) => ({ ...p, bankName: e.target.value }));
                    if (fieldErrors.bankName) setFieldErrors((p) => ({ ...p, bankName: '' }));
                  }}
                  placeholder="VD: Vietcombank"
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {fieldErrors.bankName && (
                  <p data-testid="error-return-bankName" role="alert" className="mt-1 text-[11px] text-rose-500 font-semibold">
                    {fieldErrors.bankName}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Số tài khoản <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  data-testid="return-bank-account"
                  value={bankInfo.accountNumber}
                  onChange={(e) => {
                    setBankInfo((p) => ({ ...p, accountNumber: e.target.value }));
                    if (fieldErrors.accountNumber) setFieldErrors((p) => ({ ...p, accountNumber: '' }));
                  }}
                  placeholder="VD: 0123456789"
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {fieldErrors.accountNumber && (
                  <p
                    data-testid="error-return-accountNumber"
                    role="alert"
                    className="mt-1 text-[11px] text-rose-500 font-semibold"
                  >
                    {fieldErrors.accountNumber}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên chủ tài khoản <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  data-testid="return-bank-holder"
                  value={bankInfo.accountHolder}
                  onChange={(e) => {
                    setBankInfo((p) => ({ ...p, accountHolder: e.target.value }));
                    if (fieldErrors.accountHolder) setFieldErrors((p) => ({ ...p, accountHolder: '' }));
                  }}
                  placeholder="VD: NGUYEN THI HUONG"
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                {fieldErrors.accountHolder && (
                  <p
                    data-testid="error-return-accountHolder"
                    role="alert"
                    className="mt-1 text-[11px] text-rose-500 font-semibold"
                  >
                    {fieldErrors.accountHolder}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {submitError && (
          <div
            data-testid="return-submit-error-banner"
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-600 dark:text-rose-300 font-semibold flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={submitting}
          >
            Hủy
          </Button>
          <button
            type="submit"
            data-testid="submit-return-request-btn"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <CheckCircle2 className="w-4 h-4 animate-pulse" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            <span>{submitting ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu trả hàng'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ReturnRequestModal;
