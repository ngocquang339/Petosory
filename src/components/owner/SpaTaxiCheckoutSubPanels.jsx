import React, { useEffect, useState } from 'react';
import {
  Car,
  Camera,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  FileCheck2,
  Star,
  Lock,
  Timer,
} from 'lucide-react';
import {
  spaCareOpsService,
  PET_TAXI_STEPS,
  getPetTaxiStepIndex,
  ESCROW_STATUS_META,
} from '../../services/spaCareOpsService';
import { formatCurrency } from '../../utils/helpers';

const SAMPLE_TAXI_PICKUP_PHOTO =
  'https://images.unsplash.com/photo-1544568100-847a948585b9?auto=format&fit=crop&w=900&q=80';
const SAMPLE_TAXI_DROPOFF_PHOTO =
  'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=900&q=80';
const SAMPLE_BEFORE_PHOTO =
  'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=80';
const SAMPLE_AFTER_PHOTO =
  'https://images.unsplash.com/photo-1591769225440-811ad7d6eab3?auto=format&fit=crop&w=900&q=80';

export const SpaPetTaxiSubPanel = ({ booking, trip, onRefresh, onNotify }) => {
  const [driverName, setDriverName] = useState(trip?.driverName || 'Lê Văn Hùng (Pet Taxi)');
  const [driverPhone, setDriverPhone] = useState(trip?.driverPhone || '0904 555 888');
  const [vehicleInfo, setVehicleInfo] = useState(
    trip?.vehicleInfo || 'Xe Pet Taxi chuyên dụng lồng kín điều hòa (29A-868.99)'
  );
  const [pickupAddress, setPickupAddress] = useState(
    trip?.pickupAddress || 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội'
  );
  const [status, setStatus] = useState(trip?.status || 'ASSIGNED');
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState(trip?.pickupPhotoUrl || SAMPLE_TAXI_PICKUP_PHOTO);
  const [pickupNote, setPickupNote] = useState(
    trip?.pickupNote || 'Đã đón bé tại cửa nhà, lồng khóa chốt an toàn & thoáng khí.'
  );
  const [dropoffPhotoUrl, setDropoffPhotoUrl] = useState(trip?.dropoffPhotoUrl || SAMPLE_TAXI_DROPOFF_PHOTO);
  const [dropoffNote, setDropoffNote] = useState(
    trip?.dropoffNote || 'Đã đưa bé về tận cửa nhà trong tình trạng vui vẻ, sạch thơm.'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (trip) {
      setDriverName(trip.driverName || 'Lê Văn Hùng (Pet Taxi)');
      setDriverPhone(trip.driverPhone || '0904 555 888');
      setVehicleInfo(trip.vehicleInfo || 'Xe Pet Taxi chuyên dụng lồng kín điều hòa (29A-868.99)');
      setPickupAddress(trip.pickupAddress || 'Số 15 Ngõ 91 Nguyễn Chí Thanh, Đống Đa, Hà Nội');
      setStatus(trip.status || 'ASSIGNED');
      if (trip.pickupPhotoUrl) setPickupPhotoUrl(trip.pickupPhotoUrl);
      if (trip.dropoffPhotoUrl) setDropoffPhotoUrl(trip.dropoffPhotoUrl);
    }
  }, [trip?.bookingId, trip?.status]);

  const handleSave = async (e, overrideStatus = null) => {
    if (e) e.preventDefault();
    const targetStatus = overrideStatus || status;
    setSaving(true);
    try {
      await spaCareOpsService.upsertPetTaxi(booking.id, {
        driverName: driverName.trim(),
        driverPhone: driverPhone.trim(),
        vehicleInfo: vehicleInfo.trim(),
        pickupAddress: pickupAddress.trim(),
        status: targetStatus,
        pickupPhotoUrl:
          targetStatus === 'PICKED_UP_AT_DOOR' || trip?.pickupPhotoUrl ? pickupPhotoUrl.trim() : undefined,
        pickupNote: pickupNote.trim(),
        dropoffPhotoUrl:
          targetStatus === 'RETURNED_AT_DOOR' || trip?.dropoffPhotoUrl ? dropoffPhotoUrl.trim() : undefined,
        dropoffNote: dropoffNote.trim(),
      });
      setStatus(targetStatus);
      if (onRefresh) await onRefresh();
      const meta = PET_TAXI_STEPS.find((s) => s.id === targetStatus);
      onNotify?.(
        'success',
        `Đã cập nhật điều phối Pet Taxi: "${meta?.label || targetStatus}" — Lưu mốc thời gian & bằng chứng lên hệ thống Admin!`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật điều phối Pet Taxi.');
    } finally {
      setSaving(false);
    }
  };

  const currentIdx = getPetTaxiStepIndex(trip?.status || status);

  return (
    <div className="space-y-4">
      {/* Stepper preview */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Car className="w-4 h-4 text-sky-600" />
              Điều phối Đưa đón Thú cưng (Pet Taxi) — Gán tài xế &amp; Chụp ảnh bàn giao tại cửa nhà
            </h3>
            <p className="text-[11.5px] text-slate-500 mt-0.5">
              Mọi mốc thời gian và ảnh chụp lúc nhận/trả bé đều được Admin niêm phong SHA-256 làm bằng chứng nếu phát sinh khiếu nại dọc đường.
            </p>
          </div>
          {trip?.handoverHash && (
            <span className="font-mono text-[10px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              Hash: {trip.handoverHash.slice(0, 14)}…
            </span>
          )}
        </div>

        {/* 6 clickable status steps */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {PET_TAXI_STEPS.map((st, idx) => {
            const done = trip && idx <= currentIdx;
            const active = trip && idx === currentIdx;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`spa-taxi-step-${st.id}`}
                disabled={saving}
                onClick={() => handleSave(null, st.id)}
                className={`p-2.5 rounded-xl border text-left text-[11px] transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                    : done
                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-sky-400'
                }`}
              >
                <span className="font-black block">Bước {st.step}</span>
                <span className="font-bold leading-snug block mt-0.5">{st.label}</span>
              </button>
            );
          })}
        </div>

        {/* Driver & Doorstep Photos Form */}
        <form onSubmit={(e) => handleSave(e)} className="space-y-3.5 pt-2 border-t border-slate-100 dark:border-slate-700">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nhân viên đi đón / trả bé
              </label>
              <input
                type="text"
                required
                data-testid="spa-taxi-driver-name"
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                SĐT Tài xế
              </label>
              <input
                type="text"
                data-testid="spa-taxi-driver-phone"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Phương tiện / Biển số
              </label>
              <input
                type="text"
                data-testid="spa-taxi-vehicle"
                value={vehicleInfo}
                onChange={(e) => setVehicleInfo(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Địa chỉ đón / trả nhà khách
              </label>
              <input
                type="text"
                data-testid="spa-taxi-address"
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-sky-600" />
                  Ảnh nhận bé tại cửa nhà khách (Chiều đón)
                </span>
                {trip?.customerConfirmedPickup && (
                  <span
                    data-testid="spa-taxi-cust-pickup-ok"
                    className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black"
                  >
                    ✓ Khách đã xác nhận giao
                  </span>
                )}
              </div>
              <input
                type="url"
                data-testid="spa-taxi-pickup-photo"
                value={pickupPhotoUrl}
                onChange={(e) => setPickupPhotoUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <input
                type="text"
                data-testid="spa-taxi-pickup-note"
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                placeholder="Ghi chú lúc đón bé..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-emerald-600" />
                  Ảnh bàn giao bé tại cửa nhà khách (Chiều trả)
                </span>
                {trip?.customerConfirmedDropoff && (
                  <span
                    data-testid="spa-taxi-cust-dropoff-ok"
                    className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black"
                  >
                    ✓ Khách đã xác nhận nhận
                  </span>
                )}
              </div>
              <input
                type="url"
                data-testid="spa-taxi-dropoff-photo"
                value={dropoffPhotoUrl}
                onChange={(e) => setDropoffPhotoUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <input
                type="text"
                data-testid="spa-taxi-dropoff-note"
                value={dropoffNote}
                onChange={(e) => setDropoffNote(e.target.value)}
                placeholder="Ghi chú lúc bàn giao trả bé..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              data-testid="spa-taxi-status-select"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
            >
              {PET_TAXI_STEPS.map((s) => (
                <option key={s.id} value={s.id}>
                  Bước {s.step}: {s.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              data-testid="spa-taxi-save-btn"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Đang lưu...' : 'Lưu điều phối & Cập nhật mốc Pet Taxi'}
            </button>
          </div>
        </form>

        {/* Timestamped Timeline */}
        {trip?.timeline?.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-1.5 text-[11px]">
            <p className="font-black text-slate-700 dark:text-slate-300 uppercase">
              Nhật ký mốc thời gian bàn giao dọc đường ({trip.timeline.length}):
            </p>
            {trip.timeline.map((ev, idx) => (
              <div
                key={idx}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70"
              >
                <span>
                  <strong className="text-sky-700 dark:text-sky-300">{ev.status}</strong> — {ev.note} ({ev.actorName})
                </span>
                <span className="font-mono text-[10px] text-slate-500">{ev.at}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const SpaCheckoutSubPanel = ({
  booking,
  checkin,
  checkout,
  approvedUpsellsTotal = 0,
  hasPetTaxi = false,
  onRefresh,
  onNotify,
}) => {
  const [beforeUrl, setBeforeUrl] = useState(
    checkout?.beforePhotoUrl || checkin?.evidenceMedia?.[0]?.url || SAMPLE_BEFORE_PHOTO
  );
  const [afterUrl, setAfterUrl] = useState(checkout?.afterPhotoUrl || SAMPLE_AFTER_PHOTO);
  const [petConditionStable, setPetConditionStable] = useState(true);
  const [petTaxiFee, setPetTaxiFee] = useState(
    String(checkout?.petTaxiFee ?? (hasPetTaxi ? 50000 : 0))
  );
  const [handoverNotes, setHandoverNotes] = useState(
    checkout?.handoverNotes ||
      'Bé hoàn tất làm đẹp trong tình trạng ổn định, da lông sạch thơm, ăn uống bình thường. Đã hướng dẫn chủ chải lông tại nhà.'
  );
  const [submitting, setSubmitting] = useState(false);

  const depositPaid =
    booking.paymentStatus === 'PAID'
      ? Number(booking.depositAmount || booking.onlinePayableAmount || 0)
      : 0;
  const serviceSubtotal = Math.max(
    0,
    (Number(booking.price) || 0) - (Number(checkout?.petTaxiFee) || 0)
  );
  const previewTotal = serviceSubtotal + (Number(petTaxiFee) || 0);
  const previewRemaining = Math.max(0, previewTotal - depositPaid);

  const handleFinalizeCheckout = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await spaCareOpsService.finalizeSpaCheckout(booking.id, {
        beforePhotoUrl: beforeUrl.trim(),
        afterPhotoUrl: afterUrl.trim(),
        petConditionStable,
        petTaxiFee: Number(petTaxiFee) || 0,
        handoverNotes: handoverNotes.trim(),
      });
      if (onRefresh) await onRefresh();
      onNotify?.(
        'success',
        `Đã chụp ảnh Before/After & chốt hóa đơn Check-out cho bé ${booking.petName}! Chờ Khách xác nhận đón bé an toàn để Admin bắt đầu đếm ngược ký quỹ.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể chốt Check-out.');
    } finally {
      setSubmitting(false);
    }
  };

  const escrowMeta = checkout
    ? ESCROW_STATUS_META[checkout.escrowStatus] || ESCROW_STATUS_META.AWAITING_CUSTOMER_CONFIRM
    : null;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-5 shadow-xs">
      <div>
        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-emerald-600" />
          Bàn giao bé &amp; Chụp ảnh thành phẩm Before / After (Check-out &amp; Chốt hóa đơn)
        </h3>
        <p className="text-[11.5px] text-slate-500 mt-0.5">
          Trạng thái Check-out thành công (sau khi Khách xác nhận đã đón bé an toàn) là mốc bắt đầu đếm ngược thời gian giữ tiền ký quỹ trước khi Admin giải ngân cho Spa.
        </p>
      </div>

      {checkout?.customerConfirmedSafe ? (
        <div
          data-testid="spa-co-summary"
          className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border-2 border-emerald-400 dark:border-emerald-700 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              KHÁCH ĐÃ XÁC NHẬN ĐÓN BÉ AN TOÀN — CHECK-OUT HOÀN TẤT
            </span>
            <span className={`px-3 py-1 rounded-full border text-[11px] font-extrabold ${escrowMeta.cls}`}>
              {escrowMeta.label}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] font-black uppercase text-slate-500">Ảnh BEFORE (Lúc tiếp nhận)</span>
              <img
                src={checkout.beforePhotoUrl}
                alt="Before"
                className="w-full h-36 object-cover rounded-lg mt-1.5"
              />
            </div>
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700">
              <span className="text-[10px] font-black uppercase text-emerald-600">Ảnh AFTER (Thành phẩm bàn giao)</span>
              <img
                src={checkout.afterPhotoUrl}
                alt="After"
                className="w-full h-36 object-cover rounded-lg mt-1.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
              <p className="font-black text-slate-800 dark:text-white">Hóa đơn cuối cùng</p>
              <p>Tổng hóa đơn: <strong className="text-orange-600">{formatCurrency(checkout.finalInvoiceTotal)}</strong></p>
              <p>Còn phải trả: <strong>{formatCurrency(checkout.remainingDueAmount)}</strong> ({checkout.remainingPaid ? '✓ Đã thanh toán' : 'Chưa thanh toán'})</p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 space-y-1">
              <p className="font-black text-sky-800 dark:text-sky-200 flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                Đếm ngược Ký quỹ ({checkout.escrowHoldHours}h)
              </p>
              <p>Giải ngân dự kiến: <strong>{checkout.escrowReleaseAt ? new Date(checkout.escrowReleaseAt).toLocaleString('vi-VN') : '-'}</strong></p>
              <p>Thực nhận Spa (ròng): <strong className="text-emerald-600">{formatCurrency(checkout.netPayoutToSpa)}</strong></p>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 space-y-1">
              <p className="font-black text-amber-800 dark:text-amber-200 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                Đánh giá từ Khách hàng
              </p>
              {checkout.customerReviewRating ? (
                <>
                  <p className="font-black text-amber-600">{'★'.repeat(checkout.customerReviewRating)} ({checkout.customerReviewRating}/5)</p>
                  <p className="italic text-slate-600 dark:text-slate-300">"{checkout.customerReviewComment}"</p>
                </>
              ) : (
                <p className="text-slate-400">Khách chưa gửi đánh giá.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleFinalizeCheckout} className="space-y-4 text-xs">
          {checkout && (
            <div
              data-testid="spa-co-waiting-customer"
              className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Đã chốt ảnh Before/After &amp; Hóa đơn cuối cùng ({formatCurrency(checkout.finalInvoiceTotal)}). Đang chờ Khách xác nhận đón bé an toàn trên trang Lịch hẹn để bắt đầu đếm ngược ký quỹ {checkout.escrowHoldHours}h!
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                Ảnh BEFORE (Tự lấy từ Digital Check-in hoặc nhập URL)
              </label>
              <input
                type="url"
                required
                data-testid="spa-co-before-url"
                value={beforeUrl}
                onChange={(e) => setBeforeUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
              {beforeUrl && (
                <img src={beforeUrl} alt="Preview Before" className="w-full h-32 object-cover rounded-xl border border-slate-200" />
              )}
            </div>
            <div className="space-y-2">
              <label className="block font-bold text-slate-700 dark:text-slate-300">
                Ảnh AFTER (Thành phẩm sau khi làm đẹp / chăm sóc)
              </label>
              <input
                type="url"
                required
                data-testid="spa-co-after-url"
                value={afterUrl}
                onChange={(e) => setAfterUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
              {afterUrl && (
                <img src={afterUrl} alt="Preview After" className="w-full h-32 object-cover rounded-xl border border-emerald-300" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Phí đưa đón Pet Taxi (nếu có, ₫)
              </label>
              <input
                type="number"
                min="0"
                step="5000"
                data-testid="spa-co-taxi-fee"
                value={petTaxiFee}
                onChange={(e) => setPetTaxiFee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Tình trạng sức khỏe khi bàn giao &amp; Dặn dò chủ nuôi
              </label>
              <input
                type="text"
                data-testid="spa-co-notes"
                value={handoverNotes}
                onChange={(e) => setHandoverNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer">
            <input
              type="checkbox"
              required
              data-testid="spa-co-stable-chk"
              checked={petConditionStable}
              onChange={(e) => setPetConditionStable(e.target.checked)}
              className="rounded border-emerald-400 text-emerald-600"
            />
            <span>Xác nhận đã trả bé trong tình trạng ổn định, khỏe mạnh &amp; không phát sinh thương tích</span>
          </label>

          {/* Authoritative Invoice Preview */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 text-[11.5px]">
              <p>
                Giá dịch vụ + Phụ phí đã Khách ký duyệt ({formatCurrency(approvedUpsellsTotal)}):{' '}
                <strong>{formatCurrency(serviceSubtotal)}</strong>
              </p>
              <p>
                Phí Pet Taxi: <strong>+{formatCurrency(Number(petTaxiFee) || 0)}</strong> • Đã đặt cọc:{' '}
                <strong>-{formatCurrency(depositPaid)}</strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500">Tổng hóa đơn cuối cùng</p>
              <p className="text-base font-black text-orange-600">
                {formatCurrency(previewTotal)}{' '}
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  (Khách trả nốt: {formatCurrency(previewRemaining)})
                </span>
              </p>
            </div>
          </div>

          <button
            type="submit"
            data-testid="spa-co-submit-btn"
            disabled={submitting || !petConditionStable}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {submitting
                ? 'Đang chốt Check-out...'
                : 'Chụp ảnh Before/After, Xác nhận ổn định & Chốt hóa đơn Check-out'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
};
