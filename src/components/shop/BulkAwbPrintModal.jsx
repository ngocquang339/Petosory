import React from 'react';
import { Printer, Package, MapPin, Phone, Truck, Box } from 'lucide-react';
import { formatCurrency } from '@/shared/utils/helpers';
import Modal from '@/shared/components/common/Modal';
import Button from '@/shared/components/common/Button';

export const BulkAwbPrintModal = ({
  isOpen,
  onClose,
  orders = [],
  shopName = 'Petosory Flagship Store',
  shippingConfig = null,
}) => {
  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`In phiếu giao hàng (AWB) hàng loạt — ${orders.length} vận đơn`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
          <span className="text-slate-600 dark:text-slate-300">
            Chuẩn khổ in nhiệt <strong>A6 / 100×150mm</strong> — Chủ Shop dán lên kiện hàng trước khi bàn giao cho ĐVVC/tài xế tự liên hệ.
          </span>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Printer}
            data-testid="shop-awb-print-action-btn"
            onClick={handlePrint}
          >
            In toàn bộ {orders.length} phiếu AWB
          </Button>
        </div>

        <div
          data-testid="shop-awb-labels-container"
          className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto pr-1"
        >
          {orders.map((order) => {
            const awbCode =
              order.shippingInfo?.trackingCode ||
              `AWB-PS-${String(order.id || '').replace(/[^0-9A-Z]/gi, '').slice(-6)}`;
            const carrier = order.shippingInfo?.carrier || 'Chủ Shop tự điều phối vận chuyển';
            const isCod = order.paymentMethod === 'COD';
            const codAmount = isCod ? Number(order.totalAmount) || 0 : 0;
            const dims = shippingConfig
              ? `${shippingConfig.defaultLengthCm}×${shippingConfig.defaultWidthCm}×${shippingConfig.defaultHeightCm} cm • ~${shippingConfig.defaultWeightKg} kg`
              : '40×30×25 cm • ~3.0 kg';

            return (
              <div
                key={order.id}
                data-testid={`awb-label-${order.id}`}
                className="p-4 rounded-2xl bg-white text-slate-900 border-2 border-dashed border-slate-400 space-y-3 text-xs shadow-xs"
              >
                {/* Label Header */}
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
                  <div>
                    <p className="text-sm font-black tracking-tight text-orange-600">
                      PETOSORY AWB
                    </p>
                    <p className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" />
                      {carrier}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-black text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
                      {awbCode}
                    </span>
                    <p className="text-[10px] font-mono text-slate-500 mt-1">Đơn: #{order.id}</p>
                  </div>
                </div>

                {/* Barcode Strip */}
                <div className="py-1.5 px-3 bg-slate-100 rounded-lg text-center">
                  <div className="font-mono text-base tracking-[0.25em] font-black text-slate-900 select-all">
                    |||| || ||| |||| ||| ||
                  </div>
                  <p className="text-[10px] font-mono text-slate-500">{awbCode}</p>
                </div>

                {/* Sender & Receiver */}
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
                    <span className="font-black uppercase text-[9.5px] text-slate-500">
                      Người gửi (Shop)
                    </span>
                    <p className="font-bold text-slate-900">{order.shopName || shopName}</p>
                    <p className="text-slate-600">Kho Hà Nội • Hotline: 1900 6868</p>
                  </div>
                  <div className="p-2 rounded-lg bg-orange-50/60 border border-orange-200 space-y-0.5">
                    <span className="font-black uppercase text-[9.5px] text-orange-700">
                      Người nhận (Khách)
                    </span>
                    <p className="font-bold text-slate-900">{order.receiver?.fullName || 'Khách hàng'}</p>
                    <p className="text-slate-700 flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {order.receiver?.phone || '—'}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-700 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                  <span>{order.receiver?.address || 'Hà Nội'}</span>
                </p>

                {/* Items summary */}
                <div className="border-t border-b border-slate-200 py-2 space-y-1">
                  <p className="text-[10px] font-black uppercase text-slate-500 flex items-center gap-1">
                    <Package className="w-3 h-3" /> Nội dung kiện hàng ({(order.items || []).length} SP)
                  </p>
                  {(order.items || []).map((it, idx) => (
                    <div key={idx} className="flex justify-between gap-2 text-[11px]">
                      <span className="truncate">{it.name}</span>
                      <strong className="shrink-0">×{it.quantity}</strong>
                    </div>
                  ))}
                </div>

                {/* COD + Dimensions Footer */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[10.5px] text-slate-500 flex items-center gap-1">
                    <Box className="w-3.5 h-3.5" /> {dims}
                  </span>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-slate-500 block">
                      Tiền thu hộ (COD)
                    </span>
                    <span className="text-sm font-black text-rose-600 tabular-nums">
                      {formatCurrency(codAmount)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
};

export default BulkAwbPrintModal;
