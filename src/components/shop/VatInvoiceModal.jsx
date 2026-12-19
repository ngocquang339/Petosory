import React from 'react';
import { FileText, Printer, ShieldCheck } from 'lucide-react';
import { formatCurrency } from '@/shared/utils/helpers';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

export const VatInvoiceModal = ({ isOpen, onClose, invoice }) => {
  if (!invoice) return null;

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Hóa đơn GTGT (VAT) — ${invoice.invoiceNumber}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs" data-testid="vat-invoice-modal-body">
        <div className="p-4 rounded-2xl bg-white text-slate-900 border-2 border-slate-300 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <p className="text-base font-black text-orange-600 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                HÓA ĐƠN GIÁ TRỊ GIA TĂNG (VAT)
              </p>
              <p className="text-[11px] text-slate-500">
                (Bản thể hiện hóa đơn điện tử phí dịch vụ Sàn TMĐT Petosory)
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono font-black text-slate-900">{invoice.invoiceNumber}</p>
              <p className="text-[11px] text-slate-500">Kỳ đối soát: {invoice.billingPeriod}</p>
              <p className="text-[11px] text-slate-500">Ngày phát hành: {invoice.issuedAt}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
              <p className="font-black uppercase text-[10px] text-slate-500">Đơn vị bán hàng (Sàn TMĐT)</p>
              <p className="font-bold text-slate-900">CÔNG TY CP NỀN TẢNG PETOSORY VIỆT NAM</p>
              <p>MST: 0109988776</p>
              <p>Địa chỉ: Tầng 12, Tòa nhà Petosory Tower, Q. Đống Đa, Hà Nội</p>
            </div>
            <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-200 space-y-0.5">
              <p className="font-black uppercase text-[10px] text-orange-700">Đơn vị mua hàng (Chủ Shop)</p>
              <p className="font-bold text-slate-900">{invoice.legalEntityName || invoice.shopName}</p>
              <p>Gian hàng: {invoice.shopName}</p>
              <p>MST (theo KYC): <strong>{invoice.taxCode || 'Chưa cập nhật'}</strong></p>
            </div>
          </div>

          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-600">
                <th className="p-2 text-left border border-slate-200">Nội dung phí dịch vụ sàn ({invoice.orderCount} đơn đối soát)</th>
                <th className="p-2 text-right border border-slate-200">Thành tiền (VNĐ)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-2 border border-slate-200">1. Phí hoa hồng bán hàng theo ngành hàng</td>
                <td className="p-2 text-right border border-slate-200 font-bold tabular-nums">
                  {formatCurrency(invoice.totalCommissionFee)}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-200">2. Phí xử lý cổng thanh toán (VNPAY / MoMo / Thẻ / COD)</td>
                <td className="p-2 text-right border border-slate-200 font-bold tabular-nums">
                  {formatCurrency(invoice.totalPaymentFee)}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-200">3. Phí dịch vụ chương trình khuyến mãi &amp; Voucher sàn</td>
                <td className="p-2 text-right border border-slate-200 font-bold tabular-nums">
                  {formatCurrency(invoice.totalPromoFee)}
                </td>
              </tr>
              <tr>
                <td className="p-2 border border-slate-200">4. Phí chênh lệch vận chuyển / phí vận hành khác</td>
                <td className="p-2 text-right border border-slate-200 font-bold tabular-nums">
                  {formatCurrency(invoice.totalOtherFee)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="p-2 border border-slate-200 text-right">Cộng tiền dịch vụ trước thuế:</td>
                <td className="p-2 text-right border border-slate-200 tabular-nums">
                  {formatCurrency(invoice.subtotalFee)}
                </td>
              </tr>
              <tr className="bg-slate-50 font-bold">
                <td className="p-2 border border-slate-200 text-right">Thuế suất GTGT ({invoice.vatRate}%):</td>
                <td className="p-2 text-right border border-slate-200 tabular-nums">
                  {formatCurrency(invoice.vatAmount)}
                </td>
              </tr>
              <tr className="bg-orange-50 text-orange-800 font-black text-xs">
                <td className="p-2.5 border border-slate-200 text-right">TỔNG TIỀN THANH TOÁN ĐÃ GỒM VAT:</td>
                <td className="p-2.5 text-right border border-slate-200 tabular-nums">
                  {formatCurrency(invoice.totalInvoiceAmount)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex items-center justify-between pt-2 text-[11px] text-emerald-700 font-bold">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Đã ký số điện tử bởi {invoice.issuedBy || 'Kế toán Sàn Petosory'}
            </span>
            <span className="text-slate-400">Trạng thái: Đã phát hành hợp lệ</span>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button variant="primary" size="sm" icon={Printer} onClick={handlePrint}>
            In / Lưu PDF Hóa đơn VAT
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default VatInvoiceModal;
