import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Copy,
  Check,
  ShieldCheck,
  Smartphone,
  Clock,
  Download,
  Building2,
} from 'lucide-react';
import {
  buildVietQrPayload,
  getVietQrMerchantConfig,
  stripVietnameseAccents,
} from '@/shared/utils/vietqr';
import { formatCurrency } from '@/shared/utils/helpers';

export const VietQrPaymentBox = ({
  amount = 0,
  orderCode = '',
  compact = false,
  countdownSeconds = null,
  autoChecking = false,
}) => {
  const merchant = useMemo(() => getVietQrMerchantConfig(), []);
  const safeAmount = Math.max(0, Math.round(Number(amount) || 0));

  const transferRef = useMemo(() => {
    const cleanOrder = stripVietnameseAccents(orderCode || 'PETOSORY').replace(/\s+/g, '');
    return cleanOrder.startsWith('PETOSORY') ? cleanOrder : `PETOSORY ${cleanOrder}`;
  }, [orderCode]);

  const vietQrPayload = useMemo(() => {
    try {
      return buildVietQrPayload({
        bankBin: merchant.bankBin,
        accountNo: merchant.accountNo,
        amount: safeAmount,
        addInfo: transferRef,
      });
    } catch {
      return '';
    }
  }, [merchant.bankBin, merchant.accountNo, safeAmount, transferRef]);

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedField, setCopiedField] = useState('');

  useEffect(() => {
    let active = true;
    if (!vietQrPayload) {
      setQrDataUrl('');
      return;
    }

    QRCode.toDataURL(vietQrPayload, {
      errorCorrectionLevel: 'M',
      width: compact ? 220 : 280,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [vietQrPayload, compact]);

  const handleCopy = (field, text) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(String(text)).catch(() => {});
    }
    setCopiedField(field);
    setTimeout(() => setCopiedField(''), 1800);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `VNPAY-VietQR-${transferRef.replace(/\s+/g, '-')}-${safeAmount}VND.png`;
    link.click();
  };

  const formatCountdown = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      data-testid={compact ? 'vnpay-inline-qr-box' : 'vnpay-modal-qr-box'}
      data-qr-amount={safeAmount}
      data-qr-payload={vietQrPayload}
      className={`rounded-2xl border border-sky-200 dark:border-sky-800/80 bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/70 dark:from-sky-950/40 dark:via-slate-900 dark:to-indigo-950/30 ${
        compact ? 'p-4' : 'p-5'
      } space-y-4`}
    >
      {/* Header badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-600 to-blue-700 text-white text-[11px] font-black tracking-wide inline-flex items-center gap-1 shadow-xs">
            <QrCode className="w-3.5 h-3.5" />
            VNPAY • VietQR
          </span>
          <span className="text-[11px] font-bold text-sky-800 dark:text-sky-300">
            Tự động điền số tiền
          </span>
        </div>

        {typeof countdownSeconds === 'number' && countdownSeconds >= 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100/90 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full tabular-nums">
            <Clock className="w-3 h-3" />
            {formatCountdown(countdownSeconds)}
          </span>
        )}
      </div>

      {/* Main layout: QR image + Transfer details */}
      <div className={`grid grid-cols-1 ${compact ? 'sm:grid-cols-12' : 'sm:grid-cols-12'} gap-4 items-center`}>
        {/* Scannable Real VietQR Box */}
        <div className="sm:col-span-5 flex flex-col items-center gap-2">
          <div className="p-2.5 rounded-2xl bg-white border-2 border-sky-200 shadow-md flex flex-col items-center">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Mã VietQR thanh toán ${formatCurrency(safeAmount)}`}
                data-testid={compact ? 'vnpay-inline-qr-img' : 'vnpay-modal-qr-img'}
                className={`${compact ? 'w-40 h-40' : 'w-48 h-48'} object-contain block`}
              />
            ) : (
              <div
                className={`${compact ? 'w-40 h-40' : 'w-48 h-48'} flex items-center justify-center bg-slate-50 rounded-xl text-xs text-slate-400`}
              >
                Đang tạo mã QR...
              </div>
            )}
            <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-extrabold text-slate-600">
              <span className="text-sky-600">NAPAS 247</span>
              <span>•</span>
              <span className="text-rose-600">VietQR</span>
            </div>
          </div>

          {qrDataUrl && (
            <button
              type="button"
              onClick={handleDownloadQr}
              className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Tải ảnh QR về máy</span>
            </button>
          )}
        </div>

        {/* Exact Bank & Order Details */}
        <div className="sm:col-span-7 space-y-2.5 text-xs">
          <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-sky-500" /> Ngân hàng:
              </span>
              <strong className="text-slate-900 dark:text-white text-right">
                {merchant.bankShortName}
              </strong>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Số tài khoản:</span>
              <div className="flex items-center gap-1.5">
                <strong className="font-mono text-slate-900 dark:text-white tracking-wider">
                  {merchant.accountNo}
                </strong>
                <button
                  type="button"
                  onClick={() => handleCopy('account', merchant.accountNo)}
                  className="p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-sky-600 cursor-pointer"
                  title="Sao chép số tài khoản"
                >
                  {copiedField === 'account' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Chủ tài khoản:</span>
              <strong className="text-slate-900 dark:text-white text-right">
                {merchant.accountName}
              </strong>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">
                Số tiền thanh toán:
              </span>
              <strong
                data-testid={compact ? 'vnpay-inline-qr-amount' : 'vnpay-modal-qr-amount'}
                className="text-base font-black text-orange-600 dark:text-orange-400 tabular-nums"
              >
                {formatCurrency(safeAmount)}
              </strong>
            </div>
          </div>

          <div className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
            <span>
              Mở app <strong>Mobile Banking</strong> bất kỳ (VCB, MB, Techcombank, BIDV, MoMo, VNPAY...) → chọn <strong>Quét mã QR</strong>. Số tiền <strong>{formatCurrency(safeAmount)}</strong> và thông tin đơn đã được mã hóa sẵn trong mã QR!
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Chuẩn EMVCo / VietQR NAPAS 247 — không cần nhập tay số tiền</span>
          </div>
        </div>
      </div>

      {autoChecking && (
        <div
          data-testid="vnpay-auto-checking-banner"
          className="pt-3 border-t border-sky-200/70 dark:border-sky-800/60 flex items-center gap-2.5 text-[11px] font-semibold text-sky-800 dark:text-sky-200"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <span>
            Đang tự động chờ xác nhận tiền về <strong>{merchant.bankShortName}</strong>... Bảng QR sẽ tự đóng ngay khi giao dịch hoàn tất!
          </span>
        </div>
      )}
    </div>
  );
};

export default VietQrPaymentBox;
