import React, { useState } from 'react';
import {
  Car,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  ShieldCheck,
  Star,
  Timer,
  Check,
} from 'lucide-react';
import {
  spaCareOpsService,
  PET_TAXI_STEPS,
  getPetTaxiStepIndex,
} from '../../services/spaCareOpsService';
import { formatCurrency } from '../../utils/helpers';

export const CustomerTaxiCheckoutCards = ({
  booking,
  petTaxiTrip = null,
  checkout = null,
  onUpdated,
  onToast,
}) => {
  const [busyAction, setBusyAction] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  if (!booking || (!petTaxiTrip && !checkout)) return null;

  const handleConfirmTaxi = async (leg) => {
    setBusyAction(`taxi-${leg}`);
    try {
      await spaCareOpsService.confirmPetTaxiLeg(booking.id, { leg });
      if (onUpdated) await onUpdated();
      onToast?.(
        leg === 'PICKUP'
          ? `Bạn đã xác nhận giao bé ${booking.petName} an toàn cho nhân viên Pet Taxi!`
          : `Bạn đã xác nhận nhận bé ${booking.petName} về nhà an toàn!`
      );
    } catch (err) {
      alert(err?.message || 'Không thể gửi xác nhận Pet Taxi.');
    } finally {
      setBusyAction('');
    }
  };

  const handleCheckoutAction = async (payload, toastText) => {
    setBusyAction('checkout');
    try {
      await spaCareOpsService.customerConfirmCheckout(booking.id, payload);
      if (onUpdated) await onUpdated();
      if (toastText) onToast?.(toastText);
    } catch (err) {
      alert(err?.message || 'Không thể thực hiện thao tác Check-out.');
    } finally {
      setBusyAction('');
    }
  };

  const taxiStepIdx = petTaxiTrip ? getPetTaxiStepIndex(petTaxiTrip.status) : 0;

  return (
    <div className="space-y-3.5">
      {/* 1. Customer Pet Taxi Live Tracking & Safe Handover Confirmations */}
      {petTaxiTrip && (
        <div
          data-testid={`customer-taxi-card-${booking.id}`}
          className="p-4 rounded-2xl bg-sky-50/80 dark:bg-sky-950/30 border-2 border-sky-300 dark:border-sky-800 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5 text-sm">
              <Car className="w-4 h-4 text-sky-600" />
              <span>Đưa đón Thú cưng tận nhà (Pet Taxi)</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10.5px] font-black">
              {PET_TAXI_STEPS[taxiStepIdx]?.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300">
            <span>
              Tài xế: <strong className="text-slate-900 dark:text-white">{petTaxiTrip.driverName}</strong> ({petTaxiTrip.driverPhone})
            </span>
            <span>•</span>
            <span>{petTaxiTrip.vehicleInfo}</span>
            <span>•</span>
            <span>Địa chỉ: {petTaxiTrip.pickupAddress}</span>
          </div>

          {/* Compact 6-step progress strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {PET_TAXI_STEPS.map((st, idx) => {
              const done = idx <= taxiStepIdx;
              const current = idx === taxiStepIdx;
              return (
                <div
                  key={st.id}
                  className={`p-2 rounded-xl border text-[10.5px] flex items-center gap-1.5 ${
                    current
                      ? 'bg-sky-600 text-white border-sky-600 font-extrabold'
                      : done
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-black/10 flex items-center justify-center shrink-0 text-[9px] font-black">
                    {done && !current ? <Check className="w-2.5 h-2.5" /> : st.step}
                  </span>
                  <span className="leading-tight">{st.label}</span>
                </div>
              );
            })}
          </div>

          {/* Doorstep Pickup & Dropoff Photos + Customer Confirmation Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {petTaxiTrip.pickupPhotoUrl && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 flex items-start gap-3">
                <img
                  src={petTaxiTrip.pickupPhotoUrl}
                  alt="Ảnh nhận bé tại cửa nhà"
                  className="w-20 h-16 object-cover rounded-lg border border-slate-200 shrink-0"
                />
                <div className="space-y-1.5 flex-1 text-[11px]">
                  <p className="font-black text-slate-800 dark:text-white">
                    Chiều đón tại cửa nhà ({petTaxiTrip.pickedUpAt || petTaxiTrip.updatedAt})
                  </p>
                  {petTaxiTrip.pickupNote && (
                    <p className="text-slate-500">{petTaxiTrip.pickupNote}</p>
                  )}
                  {petTaxiTrip.customerConfirmedPickup ? (
                    <span
                      data-testid={`customer-taxi-pickup-confirmed-${booking.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10.5px]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Bạn đã xác nhận giao bé an toàn ({petTaxiTrip.customerPickupConfirmedAt})
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`customer-taxi-confirm-pickup-${booking.id}`}
                      disabled={busyAction === 'taxi-PICKUP'}
                      onClick={() => handleConfirmTaxi('PICKUP')}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      ✓ Xác nhận đã giao bé cho Pet Taxi
                    </button>
                  )}
                </div>
              </div>
            )}

            {petTaxiTrip.dropoffPhotoUrl && (
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
                <img
                  src={petTaxiTrip.dropoffPhotoUrl}
                  alt="Ảnh trả bé tại cửa nhà"
                  className="w-20 h-16 object-cover rounded-lg border border-slate-200 shrink-0"
                />
                <div className="space-y-1.5 flex-1 text-[11px]">
                  <p className="font-black text-slate-800 dark:text-white">
                    Chiều trả bé tại cửa nhà ({petTaxiTrip.droppedOffAt || petTaxiTrip.updatedAt})
                  </p>
                  {petTaxiTrip.dropoffNote && (
                    <p className="text-slate-500">{petTaxiTrip.dropoffNote}</p>
                  )}
                  {petTaxiTrip.customerConfirmedDropoff ? (
                    <span
                      data-testid={`customer-taxi-dropoff-confirmed-${booking.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10.5px]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Bạn đã xác nhận nhận bé về nhà an toàn ({petTaxiTrip.customerDropoffConfirmedAt})
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid={`customer-taxi-confirm-dropoff-${booking.id}`}
                      disabled={busyAction === 'taxi-DROPOFF'}
                      onClick={() => handleConfirmTaxi('DROPOFF')}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      ✓ Xác nhận đã nhận bé về nhà an toàn
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Customer Check-out Before/After, Safe Pickup Confirm, Remaining Payment & Review */}
      {checkout && (
        <div
          data-testid={`customer-checkout-card-${booking.id}`}
          className="p-4 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/25 border-2 border-emerald-400 dark:border-emerald-700 space-y-3.5 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5 text-sm">
              <FileCheck2 className="w-4 h-4 text-emerald-600" />
              Bàn giao Thành phẩm (Check-out Before / After &amp; Hóa đơn cuối cùng)
            </span>
            {checkout.customerConfirmedSafe ? (
              <span
                data-testid={`customer-co-safe-badge-${booking.id}`}
                className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10.5px] font-black inline-flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Đã đón bé an toàn • Ký quỹ {checkout.escrowHoldHours}h
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 text-[10.5px] font-black">
                CHỜ BẠN KIỂM TRA &amp; XÁC NHẬN ĐÓN BÉ
              </span>
            )}
          </div>

          {/* Before / After Side-by-Side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] font-black uppercase text-slate-500">BEFORE (Trước chăm sóc)</span>
              <img
                src={checkout.beforePhotoUrl}
                alt="Before"
                className="w-full h-32 object-cover rounded-lg mt-1"
              />
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700">
              <span className="text-[10px] font-black uppercase text-emerald-600">AFTER (Thành phẩm bàn giao)</span>
              <img
                src={checkout.afterPhotoUrl}
                alt="After"
                className="w-full h-32 object-cover rounded-lg mt-1"
              />
            </div>
          </div>

          {checkout.handoverNotes && (
            <p className="text-[11px] text-slate-700 dark:text-slate-300 bg-white/80 dark:bg-slate-900/70 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
              <strong>Dặn dò từ Spa:</strong> {checkout.handoverNotes}
            </p>
          )}

          {/* Final Invoice & Actions */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-0.5 text-[11.5px]">
              <p>
                Tổng hóa đơn chốt cuối cùng:{' '}
                <strong className="text-orange-600 text-sm">{formatCurrency(checkout.finalInvoiceTotal)}</strong>{' '}
                {checkout.petTaxiFee > 0 && (
                  <span className="text-slate-500">(gồm Pet Taxi {formatCurrency(checkout.petTaxiFee)})</span>
                )}
              </p>
              <p className="text-slate-600 dark:text-slate-300">
                Đã cọc: <strong>{formatCurrency(checkout.depositPaidAmount)}</strong> • Còn lại cần thanh toán:{' '}
                <strong className={checkout.remainingPaid ? 'text-emerald-600' : 'text-rose-600'}>
                  {formatCurrency(checkout.remainingDueAmount)} {checkout.remainingPaid ? '(✓ Đã thanh toán)' : ''}
                </strong>
              </p>
              {checkout.customerConfirmedSafe && checkout.escrowReleaseAt && (
                <p className="text-[10.5px] text-sky-700 dark:text-sky-300 flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5" />
                  Đếm ngược bảo vệ ký quỹ tới {new Date(checkout.escrowReleaseAt).toLocaleString('vi-VN')} (khiếu nại nếu phát sinh vấn đề hậu khám)
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!checkout.customerConfirmedSafe && (
                <button
                  type="button"
                  data-testid={`customer-co-confirm-safe-${booking.id}`}
                  disabled={busyAction === 'checkout'}
                  onClick={() =>
                    handleCheckoutAction(
                      { confirmSafe: true },
                      `Đã xác nhận đón bé ${booking.petName} an toàn — Admin đã khởi động đồng hồ giữ tiền ký quỹ ${checkout.escrowHoldHours}h!`
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  ✓ Xác nhận đã đón bé an toàn
                </button>
              )}

              {checkout.remainingDueAmount > 0 && !checkout.remainingPaid && (
                <button
                  type="button"
                  data-testid={`customer-co-pay-remaining-${booking.id}`}
                  disabled={busyAction === 'checkout'}
                  onClick={() =>
                    handleCheckoutAction(
                      { payRemaining: true, paymentMethod: 'VIETQR' },
                      `Đã thanh toán phần còn lại ${formatCurrency(checkout.remainingDueAmount)} thành công!`
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Thanh toán phần còn lại ({formatCurrency(checkout.remainingDueAmount)})</span>
                </button>
              )}
            </div>
          </div>

          {/* Customer Review Form / Submitted Review */}
          {checkout.customerReviewRating ? (
            <div
              data-testid={`customer-co-review-done-${booking.id}`}
              className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            >
              <div>
                <span className="font-black text-amber-700 dark:text-amber-300">
                  Đánh giá của bạn: {'★'.repeat(checkout.customerReviewRating)} ({checkout.customerReviewRating}/5)
                </span>
                {checkout.customerReviewComment && (
                  <p className="italic text-slate-700 dark:text-slate-300 mt-0.5">
                    "{checkout.customerReviewComment}"
                  </p>
                )}
              </div>
              <span className="text-[10px] text-slate-500">Đã gửi lúc {checkout.customerReviewedAt}</span>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckoutAction(
                  {
                    confirmSafe: true,
                    rating: reviewRating,
                    reviewComment: reviewComment.trim() || 'Dịch vụ rất hài lòng, bé thơm sạch và vui vẻ!',
                  },
                  `Cảm ơn bạn đã đánh giá ${reviewRating} sao cho dịch vụ Spa!`
                );
              }}
              className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  Viết đánh giá trải nghiệm chăm sóc bé
                </span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      data-testid={`customer-co-star-${booking.id}-${s}`}
                      onClick={() => setReviewRating(s)}
                      className="p-0.5 cursor-pointer"
                      aria-label={`Đánh giá ${s} sao`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          s <= reviewRating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  data-testid={`customer-co-review-input-${booking.id}`}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Chia sẻ cảm nhận về thành phẩm cắt tỉa, thái độ nhân viên, Pet Taxi..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  data-testid={`customer-co-review-submit-${booking.id}`}
                  disabled={busyAction === 'checkout'}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Gửi đánh giá
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

export default CustomerTaxiCheckoutCards;
