import React, { useState } from 'react';
import {
  FileLock2,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  Video,
  Check,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  spaCareOpsService,
  SKIN_CONDITIONS,
  COAT_CONDITIONS,
  PARASITE_STATUSES,
  LIVE_CARE_STEPS,
  getLiveStepIndex,
} from '../../services/spaCareOpsService';
import { formatCurrency } from '../../utils/helpers';
import Modal from '../common/Modal';
import CustomerTaxiCheckoutCards from './CustomerTaxiCheckoutCards';

export const CustomerCareOpsSection = ({
  booking,
  checkin = null,
  adjustments = [],
  diaryLogs = [],
  camera = null,
  petTaxiTrip = null,
  checkout = null,
  onUpdated,
  onToast,
}) => {
  const [signatureName, setSignatureName] = useState(booking?.contactName || '');
  const [waiverConsent, setWaiverConsent] = useState(false);
  const [signing, setSigning] = useState(false);
  const [busyAdjId, setBusyAdjId] = useState('');
  const [loadingCam, setLoadingCam] = useState(false);
  const [cameraModalData, setCameraModalData] = useState(null);
  const [cameraErr, setCameraErr] = useState('');

  if (!booking) return null;

  const isConfirmed = booking.status === 'CONFIRMED';
  const showStepper = isConfirmed;
  const hasAnything =
    showStepper ||
    Boolean(checkin) ||
    adjustments.length > 0 ||
    diaryLogs.length > 0 ||
    Boolean(camera) ||
    Boolean(petTaxiTrip) ||
    Boolean(checkout);

  if (!hasAnything) return null;

  const currentStepIdx =
    booking.visitStatus === 'RETURNED' ? 3 : getLiveStepIndex(booking.groomingStage);

  const handleSignWaiver = async (e) => {
    e.preventDefault();
    if (!waiverConsent || signatureName.trim().length < 2) return;
    setSigning(true);
    try {
      await spaCareOpsService.signCheckinWaiver(booking.id, {
        signatureName: signatureName.trim(),
      });
      if (onUpdated) await onUpdated();
      if (onToast) {
        onToast(
          `Đã ký xác nhận điện tử Biên bản tiếp nhận cho bé ${booking.petName} — hồ sơ đã khóa bất biến SHA-256!`
        );
      }
    } catch (err) {
      alert(err?.message || 'Không thể ký biên bản tiếp nhận.');
    } finally {
      setSigning(false);
    }
  };

  const handleRespondAdjustment = async (adj, decision) => {
    setBusyAdjId(adj.id);
    try {
      await spaCareOpsService.respondToAdjustment(adj.id, { decision });
      if (onUpdated) await onUpdated();
      if (onToast) {
        if (decision === 'ACCEPT') {
          onToast(`Bạn đã đồng ý phụ phí +${formatCurrency(adj.deltaAmount)} cho "${adj.title}".`);
        } else if (decision === 'REJECT_KEEP_BASE') {
          onToast('Bạn đã từ chối phụ phí — giữ nguyên gói cơ bản và tổng tiền ban đầu.');
        } else {
          onToast('Đã từ chối phụ phí & hủy lịch theo thỏa thuận (hoàn 100% cọc).');
        }
      }
    } catch (err) {
      alert(err?.message || 'Không thể gửi phản hồi phiếu phụ phí.');
    } finally {
      setBusyAdjId('');
    }
  };

  const handleWatchCamera = async () => {
    setLoadingCam(true);
    setCameraErr('');
    try {
      const res = await spaCareOpsService.getAuthorizedCameraStream(booking.id);
      setCameraModalData(res);
    } catch (err) {
      setCameraErr(err?.message || 'Không thể mở đường truyền Camera chuồng.');
    } finally {
      setLoadingCam(false);
    }
  };

  return (
    <div className="lg:col-span-12 space-y-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
      {/* 1. Live 4-Step Grooming Progress Bar */}
      {showStepper && (
        <div
          data-testid={`customer-live-stepper-${booking.id}`}
          className="p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-600" />
              Tiến độ chăm sóc trực tiếp (Live Status)
            </span>
            <span
              data-testid={`customer-live-stage-label-${booking.id}`}
              className="px-2.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-[11px] font-extrabold"
            >
              {booking.visitStatus === 'RETURNED'
                ? 'Đã trả bé về chủ an toàn'
                : LIVE_CARE_STEPS[currentStepIdx]?.label}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LIVE_CARE_STEPS.map((st, idx) => {
              const done = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx && booking.visitStatus !== 'RETURNED';
              return (
                <div
                  key={st.id}
                  className={`p-2 rounded-xl border text-[11px] flex items-center gap-2 ${
                    isCurrent
                      ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                      : done
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                      isCurrent
                        ? 'bg-white text-purple-700'
                        : done
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                    }`}
                  >
                    {done && !isCurrent ? <Check className="w-3 h-3" /> : st.step}
                  </span>
                  <span className="font-bold leading-tight">{st.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. Digital Check-in & E-Waiver Signing */}
      {checkin && (
        <div
          data-testid={`customer-checkin-card-${booking.id}`}
          className={`p-4 rounded-2xl border-2 space-y-3 text-xs ${
            checkin.isImmutable
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
              : 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700'
          }`}
        >
          {checkin.isImmutable ? (
            <div
              data-testid={`customer-waiver-signed-badge-${booking.id}`}
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2 font-black text-emerald-800 dark:text-emerald-200">
                <FileLock2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Đã ký Biên bản Check-in &amp; Miễn trừ điện tử bởi {checkin.customerSignatureName} (Bất biến)
                </span>
              </div>
              <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300">
                SHA-256: {String(checkin.evidenceHash || '').slice(0, 16)}…
              </span>
            </div>
          ) : (
            <form onSubmit={handleSignWaiver} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5 text-sm">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  Biên bản Tiếp nhận &amp; Miễn trừ điện tử — Vui lòng kiểm tra &amp; ký xác nhận
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-200 dark:bg-indigo-900 text-indigo-800 dark:text-indigo-200 text-[10px] font-black">
                  CHỜ BẠN KÝ ĐIỆN TỬ
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                {checkin.evidenceMedia?.[0]?.url && (
                  <img
                    src={checkin.evidenceMedia[0].url}
                    alt="Ảnh tiếp nhận bé tại tiệm"
                    className="md:col-span-3 w-full h-24 object-cover rounded-xl border border-indigo-200"
                  />
                )}
                <div className="md:col-span-9 space-y-1.5">
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800">
                      Cân thực tế: <strong>{checkin.actualWeightKg} kg</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800">
                      Da: <strong>{SKIN_CONDITIONS.find((s) => s.id === checkin.skinCondition)?.label || checkin.skinCondition}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800">
                      Lông: <strong>{COAT_CONDITIONS.find((c) => c.id === checkin.coatCondition)?.label || checkin.coatCondition}</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800">
                      Ký sinh trùng: <strong>{PARASITE_STATUSES.find((p) => p.id === checkin.parasiteStatus)?.label || checkin.parasiteStatus}</strong>
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-800 text-[11px] text-slate-700 dark:text-slate-300 space-y-0.5">
                    {(checkin.waiverClauses || []).map((cl, idx) => (
                      <p key={idx}>• {cl}</p>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-1">
                <div className="md:col-span-5">
                  <input
                    type="text"
                    required
                    data-testid={`customer-waiver-sig-${booking.id}`}
                    value={signatureName}
                    onChange={(e) => setSignatureName(e.target.value)}
                    placeholder="Nhập họ tên ký xác nhận điện tử..."
                    className="w-full rounded-xl border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                  />
                </div>
                <label className="md:col-span-4 inline-flex items-center gap-2 text-[11px] font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid={`customer-waiver-chk-${booking.id}`}
                    checked={waiverConsent}
                    onChange={(e) => setWaiverConsent(e.target.checked)}
                    className="rounded border-indigo-400 text-indigo-600"
                  />
                  <span>Tôi đồng ý biên bản &amp; miễn trừ điện tử</span>
                </label>
                <div className="md:col-span-3">
                  <button
                    type="submit"
                    data-testid={`customer-waiver-sign-btn-${booking.id}`}
                    disabled={signing || !waiverConsent || signatureName.trim().length < 2}
                    className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-45"
                  >
                    {signing ? 'Đang ký...' : '✍ Ký xác nhận điện tử'}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* 3. On-site Adjustments / Upsell Approval Banners */}
      {adjustments.map((adj) => (
        <div
          key={adj.id}
          data-testid={`customer-adj-banner-${adj.id}`}
          className={`p-4 rounded-2xl border-2 text-xs space-y-3 ${
            adj.status === 'PENDING_CUSTOMER'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700'
              : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {adj.proofImageUrl && (
                <img
                  src={adj.proofImageUrl}
                  alt="Ảnh minh họa phụ phí tại chỗ"
                  className="w-20 h-16 object-cover rounded-xl border border-amber-300 shrink-0"
                />
              )}
              <div className="space-y-1">
                <div className="font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Đề xuất phụ phí tại chỗ: {adj.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 font-black">
                    +{formatCurrency(adj.deltaAmount)}
                  </span>
                </div>
                {adj.description && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">{adj.description}</p>
                )}
                <p className="text-[11px] text-slate-700 dark:text-slate-200">
                  Giá gốc: <strong>{formatCurrency(adj.originalPrice)}</strong> → Tổng mới nếu đồng ý:{' '}
                  <strong className="text-orange-600">{formatCurrency(adj.proposedTotalPrice)}</strong>
                </p>
              </div>
            </div>

            {adj.status === 'PENDING_CUSTOMER' ? (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid={`customer-adj-accept-${adj.id}`}
                  disabled={busyAdjId === adj.id}
                  onClick={() => handleRespondAdjustment(adj, 'ACCEPT')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  ✓ Đồng ý (+{formatCurrency(adj.deltaAmount)})
                </button>
                <button
                  type="button"
                  data-testid={`customer-adj-reject-base-${adj.id}`}
                  disabled={busyAdjId === adj.id}
                  onClick={() => handleRespondAdjustment(adj, 'REJECT_KEEP_BASE')}
                  className="px-3 py-2 rounded-xl border border-sky-400 bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-300 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Từ chối (Giữ gói cơ bản)
                </button>
                <button
                  type="button"
                  data-testid={`customer-adj-reject-cancel-${adj.id}`}
                  disabled={busyAdjId === adj.id}
                  onClick={() => handleRespondAdjustment(adj, 'REJECT_CANCELLED')}
                  className="px-3 py-2 rounded-xl border border-rose-300 bg-white dark:bg-slate-900 text-rose-600 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Từ chối &amp; Hủy lịch
                </button>
              </div>
            ) : (
              <span
                data-testid={`customer-adj-status-${adj.id}`}
                className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-black shrink-0 inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {adj.status === 'ACCEPTED'
                  ? 'Bạn đã Đồng ý'
                  : adj.status === 'REJECTED_KEEP_BASE'
                  ? 'Đã từ chối (Giữ gói cơ bản)'
                  : 'Đã từ chối & Hủy lịch'}
              </span>
            )}
          </div>
        </div>
      ))}

      {/* 4. Boarding Pet Diary & Owner-Only Live Camera */}
      {(diaryLogs.length > 0 || camera) && (
        <div
          data-testid={`customer-diary-box-${booking.id}`}
          className="p-4 rounded-2xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-sky-600" />
              Nhật ký Lưu trú hằng ngày ({diaryLogs.length} cập nhật)
            </span>

            {camera && camera.canCustomerWatch ? (
              <button
                type="button"
                data-testid={`customer-watch-camera-${booking.id}`}
                disabled={loadingCam}
                onClick={handleWatchCamera}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{loadingCam ? 'Đang xác thực...' : `Xem Camera chuồng (${camera.cageLabel})`}</span>
              </button>
            ) : camera ? (
              <span className="px-2.5 py-1 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10.5px] font-bold inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Camera lưu trú đã đóng (kết thúc lưu trú / Admin thu hồi)
              </span>
            ) : null}
          </div>

          {cameraErr && (
            <p className="text-[11px] font-bold text-rose-600">{cameraErr}</p>
          )}

          {diaryLogs.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {diaryLogs.map((log) => (
                <div
                  key={log.id}
                  data-testid={`customer-diary-log-${log.id}`}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900/80 border border-sky-200/70 dark:border-sky-800/60 flex items-start gap-2.5"
                >
                  {log.mediaUrl && (
                    <img
                      src={log.mediaUrl}
                      alt="Ảnh nhật ký bé"
                      className="w-16 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
                    />
                  )}
                  <div className="space-y-0.5 text-[11px]">
                    <p className="font-black text-slate-900 dark:text-white">
                      {log.mealTime} • {log.foodIntake}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300">
                      Vệ sinh: {log.hygieneNote} • {log.walkNote}
                    </p>
                    {log.caption && (
                      <p className="italic text-sky-700 dark:text-sky-300">"{log.caption}"</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5 & 6. Pet Taxi Live Tracking + Check-out Before/After, Payment & Review */}
      <CustomerTaxiCheckoutCards
        booking={booking}
        petTaxiTrip={petTaxiTrip}
        checkout={checkout}
        onUpdated={onUpdated}
        onToast={onToast}
      />

      {/* Owner-Only Live Camera Modal */}
      {cameraModalData && (
        <Modal
          isOpen={Boolean(cameraModalData)}
          onClose={() => setCameraModalData(null)}
          title={`Camera Chuồng Trực Tiếp • ${cameraModalData.cageLabel}`}
          maxWidth="max-w-xl"
        >
          <div data-testid="customer-camera-modal" className="space-y-3 text-xs">
            <div className="relative rounded-2xl overflow-hidden border-2 border-slate-800 bg-black">
              <img
                src={cameraModalData.streamPreviewUrl}
                alt={cameraModalData.cageLabel}
                className="w-full h-64 object-cover"
              />
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[10px] font-black inline-flex items-center gap-1.5 shadow-md">
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  LIVE • CHỈ CHỦ NUÔI ĐƯỢC XEM
                </span>
              </div>
              <div className="absolute bottom-2 left-3 px-2 py-0.5 rounded bg-black/70 text-white font-bold text-[10px]">
                {cameraModalData.cageLabel}
              </div>
              <div className="absolute bottom-2 right-3 px-2 py-0.5 rounded bg-black/70 text-white font-mono text-[10px]">
                Token: {cameraModalData.sessionTokenPreview}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Đang xác thực chính chủ <strong>{cameraModalData.authorizedViewer}</strong> cho bé{' '}
                <strong>{cameraModalData.petName}</strong>. Luồng tự động ngắt ngay khi bé được trả về nhà.
              </span>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CustomerCareOpsSection;
