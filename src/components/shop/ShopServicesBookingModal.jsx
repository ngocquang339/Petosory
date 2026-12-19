import React, { useState, useMemo } from 'react';
import {
  X,
  CalendarClock,
  ShieldCheck,
  Scale,
  CheckCircle2,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  shopServicesBookingService,
  resolveWeightTierPrice,
  calculateServiceBookingFinance,
} from '@/features/spa/services/shopServicesBookingService';
import { formatCurrency } from '@/shared/utils/helpers';

export const ShopServicesBookingModal = ({
  isOpen,
  onClose,
  service,
  slots = [],
  config,
  user,
  onBooked,
}) => {
  const openSlots = useMemo(
    () =>
      slots.filter(
        (sl) =>
          sl.shopId === service?.shopId &&
          sl.status === 'OPEN' &&
          Number(sl.bookedCount) < Number(sl.capacity)
      ),
    [slots, service]
  );

  const [petName, setPetName] = useState('Mochi');
  const [petSpecies, setPetSpecies] = useState('Chó');
  const [petWeightKg, setPetWeightKg] = useState('8.5');
  const [qty, setQty] = useState(1);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookedResult, setBookedResult] = useState(null);

  if (!isOpen || !service) return null;

  const activeSlotId =
    selectedSlotId && openSlots.some((s) => s.id === selectedSlotId)
      ? selectedSlotId
      : openSlots[0]?.id || '';

  const weightTier = resolveWeightTierPrice(service, Number(petWeightKg) || 5);
  const totalPrice = weightTier.unitPrice * Math.max(1, Number(qty) || 1);
  const fin = calculateServiceBookingFinance({
    totalPrice,
    category: service.category,
    config,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeSlotId) {
      setErrorMsg('Hiện chưa có khung giờ trống cho cơ sở này.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const booking = await shopServicesBookingService.createBooking({
        serviceId: service.id,
        slotId: activeSlotId,
        petName: petName.trim(),
        petSpecies,
        petWeightKg: Number(petWeightKg) || 5,
        qty: Math.max(1, Number(qty) || 1),
        customerName: user?.fullName || 'Khách hàng Petosory',
        customerPhone: user?.phone || '0912345678',
        notes: notes.trim(),
      });
      setBookedResult(booking);
      onBooked?.(booking);
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể đặt lịch dịch vụ lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4 pt-20"
      role="dialog"
      aria-modal="true"
      data-testid="cust-shop-service-booking-modal"
    >
      <div className="w-full max-w-xl max-h-[84vh] bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-teal-100 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{service.shopName} • Cơ sở đã được Admin thẩm định</span>
            </div>
            <h3 className="text-sm sm:text-base font-black truncate mt-0.5">{service.name}</h3>
          </div>
          <button
            type="button"
            data-testid="cust-sbk-close-btn"
            onClick={() => {
              setBookedResult(null);
              setErrorMsg('');
              onClose();
            }}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {bookedResult ? (
            <div
              data-testid="cust-sbk-success-card"
              className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center space-y-3"
            >
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <div>
                <h4 className="text-base font-black text-emerald-900 dark:text-emerald-100">
                  Đặt lịch thành công • Mã #{bookedResult.id}
                </h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                  Sàn Petosory đã ghi nhận tiền cọc giữ chỗ{' '}
                  <strong>{formatCurrency(bookedResult.depositAmount)} ({bookedResult.depositPercent}%)</strong>{' '}
                  cho bé <strong>{bookedResult.petName}</strong> ({bookedResult.petWeightKg}kg — {bookedResult.weightTierLabel}).
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-left space-y-1">
                <div>
                  <strong>Khung giờ:</strong> {bookedResult.slotDate} ({bookedResult.slotTime})
                </div>
                <div>
                  <strong>Tổng giá dịch vụ:</strong> {formatCurrency(bookedResult.totalPrice)}
                </div>
                <div>
                  <strong>Còn lại thanh toán tại cơ sở:</strong>{' '}
                  {formatCurrency(bookedResult.totalPrice - bookedResult.depositAmount)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBookedResult(null);
                  onClose();
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
              >
                Hoàn tất &amp; Đóng
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Weight Pricing Strip */}
              <div className="space-y-1.5">
                <div className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-teal-600" />
                  <span>Bảng giá tự động theo cân nặng bé cưng:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(service.weightPricing || []).map((t) => {
                    const matched = t.label === weightTier.label;
                    return (
                      <div
                        key={t.id}
                        className={`p-2 rounded-xl border text-center ${
                          matched
                            ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/50 ring-2 ring-teal-500/20'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {t.label}
                        </div>
                        <div className="text-xs font-black text-teal-700 dark:text-teal-300 tabular-nums">
                          {formatCurrency(t.price)}/{service.unitLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pet Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Tên thú cưng
                  </label>
                  <input
                    type="text"
                    required
                    data-testid="cust-sbk-pet-name"
                    value={petName}
                    onChange={(e) => setPetName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Loài</label>
                  <select
                    data-testid="cust-sbk-pet-species"
                    value={petSpecies}
                    onChange={(e) => setPetSpecies(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  >
                    <option value="Chó">Chó</option>
                    <option value="Mèo">Mèo</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Cân nặng bé (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="80"
                    required
                    data-testid="cust-sbk-pet-weight"
                    value={petWeightKg}
                    onChange={(e) => setPetWeightKg(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-black"
                  />
                </div>
              </div>

              {service.category === 'PET_HOTEL' && (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Số đêm lưu trú
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    data-testid="cust-sbk-qty"
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value) || 1)}
                    className="w-32 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-black"
                  />
                </div>
              )}

              {/* Open Time Slot Picker */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-teal-600" />
                  <span>Chọn khung giờ trống của cơ sở ({openSlots.length} khung giờ mở):</span>
                </label>
                <select
                  data-testid="cust-sbk-slot-select"
                  value={activeSlotId}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                >
                  {openSlots.length === 0 ? (
                    <option value="">Tạm hết khung giờ trống</option>
                  ) : (
                    openSlots.map((sl) => (
                      <option key={sl.id} value={sl.id}>
                        {sl.slotDate} • {sl.startTime} – {sl.endTime} (Còn {sl.capacity - sl.bookedCount}/{sl.capacity} chỗ)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú sức khỏe / tính cách bé (VD: hơi nhát nước, dị ứng sữa tắm hương liệu)..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />

              {/* Anti-No-Show Deposit Financial Breakdown */}
              <div
                data-testid="cust-sbk-price-summary"
                className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5"
              >
                <div className="flex justify-between">
                  <span className="text-slate-500">Nấc cân nặng áp dụng:</span>
                  <strong className="text-slate-900 dark:text-white">{weightTier.label}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tổng phí dịch vụ:</span>
                  <strong className="text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(fin.gross)}
                  </strong>
                </div>
                <div className="flex justify-between text-teal-700 dark:text-teal-300 font-black pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span>Đặt cọc giữ lịch qua sàn ({fin.depositPercent}%):</span>
                  <span className="tabular-nums">{formatCurrency(fin.depositAmount)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Thanh toán phần còn lại tại Shop sau ca:</span>
                  <span className="tabular-nums">{formatCurrency(fin.remainingAtShop)}</span>
                </div>
                <p className="text-[10.5px] text-amber-700 dark:text-amber-300 flex items-center gap-1 pt-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>
                    Tiền cọc được sàn Petosory giữ an toàn để tránh bom lịch; cấn trừ trực tiếp vào hóa đơn khi hoàn tất ca.
                  </span>
                </p>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 font-bold border border-rose-200">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                data-testid="cust-sbk-submit-btn"
                disabled={submitting || !activeSlotId}
                className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CalendarClock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Đang giữ lịch & xác nhận cọc...'
                    : `Đặt lịch & Đặt cọc ${formatCurrency(fin.depositAmount)}`}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShopServicesBookingModal;
