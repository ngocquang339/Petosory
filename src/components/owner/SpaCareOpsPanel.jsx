import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  ShieldCheck,
  Lock,
  PlusCircle,
  Activity,
  BookOpen,
  Video,
  CheckCircle2,
  AlertTriangle,
  Camera,
  Sparkles,
  FileLock2,
  Clock,
  Check,
  Car,
  FileCheck2,
} from 'lucide-react';
import {
  spaCareOpsService,
  SKIN_CONDITIONS,
  COAT_CONDITIONS,
  PARASITE_STATUSES,
  PRE_EXISTING_RISK_OPTIONS,
  ADJUSTMENT_REASON_TYPES,
  FOOD_INTAKE_OPTIONS,
  LIVE_CARE_STEPS,
  getLiveStepIndex,
  buildWaiverClauses,
} from '../../services/spaCareOpsService';
import { spaProfileService } from '../../services/spaProfileService';
import { formatBookingCode, formatCurrency } from '../../utils/helpers';
import { SpaPetTaxiSubPanel, SpaCheckoutSubPanel } from './SpaTaxiCheckoutSubPanels';

const SAMPLE_INTAKE_IMAGE =
  'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=900&q=80';
const SAMPLE_UPSELL_PROOF =
  'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=900&q=80';
const SAMPLE_DIARY_PHOTO =
  'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=900&q=80';
const SAMPLE_CAMERA_FEED =
  'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=1000&q=80';

const ADJ_STATUS_META = {
  PENDING_CUSTOMER: {
    label: 'Chờ Khách bấm Đồng ý',
    cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300',
  },
  ACCEPTED: {
    label: 'Khách đã Đồng ý (+tiền đã mở khóa)',
    cls: 'bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  REJECTED_KEEP_BASE: {
    label: 'Khách từ chối (Giữ gói cơ bản)',
    cls: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300',
  },
  REJECTED_CANCELLED: {
    label: 'Khách từ chối & Hủy lịch',
    cls: 'bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export const SpaCareOpsPanel = ({
  bookings = [],
  onBookingsChanged,
  onUpdateVisitStatus,
}) => {
  const [opsState, setOpsState] = useState(() => spaCareOpsService.getStateSync());
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [activeSubTab, setActiveSubTab] = useState('checkin'); // 'checkin' | 'upsell' | 'diary'
  const [feedback, setFeedback] = useState(null);
  const [busyAction, setBusyAction] = useState('');

  // Check-in form state
  const [chkWeight, setChkWeight] = useState('6.5');
  const [chkSkin, setChkSkin] = useState('NORMAL');
  const [chkCoat, setChkCoat] = useState('NORMAL');
  const [chkParasite, setChkParasite] = useState('NONE');
  const [chkVaccine, setChkVaccine] = useState(true);
  const [chkRisks, setChkRisks] = useState([]);
  const [chkMediaUrl, setChkMediaUrl] = useState(SAMPLE_INTAKE_IMAGE);
  const [chkNotes, setChkNotes] = useState('');

  // Adjustment / Upsell form state
  const [adjReasonType, setAdjReasonType] = useState('HEAVY_MATTING');
  const [adjTitle, setAdjTitle] = useState('Gỡ rối lông bết tảng chuyên sâu (mức độ nặng)');
  const [adjDelta, setAdjDelta] = useState('120000');
  const [adjProofUrl, setAdjProofUrl] = useState(SAMPLE_UPSELL_PROOF);
  const [adjDesc, setAdjDesc] = useState(
    'Phát hiện vùng lông bết tảng dày sau tai & bụng lúc kiểm tra tiếp nhận, cần gỡ rối thủ công thêm ~35 phút.'
  );

  // Pet Diary form state
  const [diaryMealTime, setDiaryMealTime] = useState('08:30');
  const [diaryIntake, setDiaryIntake] = useState(FOOD_INTAKE_OPTIONS[0]);
  const [diaryHygiene, setDiaryHygiene] = useState('Đi vệ sinh bình thường, khay sạch');
  const [diaryWalk, setDiaryWalk] = useState('Đi dạo & vận động nhẹ 20 phút ở sân cỏ');
  const [diaryMediaUrl, setDiaryMediaUrl] = useState(SAMPLE_DIARY_PHOTO);
  const [diaryCaption, setDiaryCaption] = useState('');

  // Boarding Camera form state
  const [camLabel, setCamLabel] = useState('Phòng Kính VIP #03 — Khu tách riêng yên tĩnh');
  const [camUrl, setCamUrl] = useState(SAMPLE_CAMERA_FEED);
  const [camIsLive, setCamIsLive] = useState(true);

  const notify = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadState = async () => {
    const data = await spaCareOpsService.getState();
    setOpsState(data);
  };

  useEffect(() => {
    loadState();
    const handler = () => loadState();
    window.addEventListener('petosory:spa-care-ops-updated', handler);
    return () => window.removeEventListener('petosory:spa-care-ops-updated', handler);
  }, []);

  const operableBookings = useMemo(() => {
    return [...bookings]
      .filter((b) => b.status !== 'CANCELLED')
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  }, [bookings]);

  useEffect(() => {
    if (!operableBookings.length) {
      setSelectedBookingId('');
      return;
    }
    const exists = operableBookings.some((b) => b.id === selectedBookingId);
    if (!exists) {
      setSelectedBookingId(operableBookings[0].id);
    }
  }, [operableBookings, selectedBookingId]);

  const selectedBooking = useMemo(
    () => operableBookings.find((b) => b.id === selectedBookingId) || null,
    [operableBookings, selectedBookingId]
  );

  const currentCheckin = useMemo(
    () => (opsState.checkins || []).find((c) => c.bookingId === selectedBookingId) || null,
    [opsState.checkins, selectedBookingId]
  );

  const currentAdjustments = useMemo(
    () => (opsState.adjustments || []).filter((a) => a.bookingId === selectedBookingId),
    [opsState.adjustments, selectedBookingId]
  );

  const currentDiaryLogs = useMemo(
    () => (opsState.diaryLogs || []).filter((d) => d.bookingId === selectedBookingId),
    [opsState.diaryLogs, selectedBookingId]
  );

  const currentCamera = useMemo(
    () => (opsState.cameras || []).find((c) => c.bookingId === selectedBookingId) || null,
    [opsState.cameras, selectedBookingId]
  );

  const currentTaxiTrip = useMemo(
    () => (opsState.petTaxiTrips || []).find((t) => t.bookingId === selectedBookingId) || null,
    [opsState.petTaxiTrips, selectedBookingId]
  );

  const currentCheckout = useMemo(
    () => (opsState.checkouts || []).find((c) => c.bookingId === selectedBookingId) || null,
    [opsState.checkouts, selectedBookingId]
  );

  const approvedUpsellsTotal = useMemo(
    () =>
      currentAdjustments
        .filter((a) => a.status === 'ACCEPTED')
        .reduce((s, a) => s + (Number(a.deltaAmount) || 0), 0),
    [currentAdjustments]
  );

  // Sync camera inputs when switching booking
  useEffect(() => {
    if (currentCamera) {
      setCamLabel(currentCamera.cageLabel || 'Phòng Kính VIP #03');
      setCamUrl(currentCamera.streamPreviewUrl || SAMPLE_CAMERA_FEED);
      setCamIsLive(currentCamera.isLive !== false);
    }
  }, [currentCamera?.bookingId]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayDiaryCount = useMemo(
    () =>
      currentDiaryLogs.filter((d) => String(d.logDate || '').slice(0, 10) === todayIso).length,
    [currentDiaryLogs, todayIso]
  );
  const minDailyDiary = Number(opsState.config?.minDailyDiaryUpdates || 2);

  const previewWaiverClauses = useMemo(
    () =>
      buildWaiverClauses({
        petName: selectedBooking?.petName || 'Thú cưng',
        skinCondition: chkSkin,
        coatCondition: chkCoat,
        parasiteStatus: chkParasite,
        preExistingConditions: chkRisks,
      }),
    [selectedBooking?.petName, chkSkin, chkCoat, chkParasite, chkRisks]
  );

  const toggleRiskOption = (risk) => {
    setChkRisks((prev) =>
      prev.includes(risk) ? prev.filter((item) => item !== risk) : [...prev, risk]
    );
  };

  const handleSubmitCheckin = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setBusyAction('checkin');
    try {
      const media = chkMediaUrl.trim()
        ? [{ url: chkMediaUrl.trim(), mediaType: 'image', caption: 'Ảnh kiểm tra tiếp nhận ban đầu' }]
        : [];
      await spaCareOpsService.createDigitalCheckin(selectedBooking.id, {
        actualWeightKg: Number(chkWeight) || 0,
        skinCondition: chkSkin,
        coatCondition: chkCoat,
        parasiteStatus: chkParasite,
        vaccinationVerified: chkVaccine,
        preExistingConditions: chkRisks,
        healthNotes: chkNotes.trim(),
        evidenceMedia: media,
      });
      await loadState();
      if (onBookingsChanged) await onBookingsChanged();
      notify(
        'success',
        `Đã lưu sàng lọc & gửi Biên bản miễn trừ điện tử cho bé ${selectedBooking.petName}. Khách có thể ký ngay trên điện thoại/tablet!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể lưu biên bản tiếp nhận.');
    } finally {
      setBusyAction('');
    }
  };

  const handleCreateAdjustment = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setBusyAction('upsell');
    try {
      await spaCareOpsService.createOnsiteAdjustment(selectedBooking.id, {
        reasonType: adjReasonType,
        title: adjTitle.trim(),
        description: adjDesc.trim(),
        deltaAmount: Number(adjDelta) || 0,
        proofImageUrl: adjProofUrl.trim(),
      });
      await loadState();
      notify(
        'success',
        `Đã gửi Phiếu đề xuất phụ phí (+${formatCurrency(Number(adjDelta) || 0)}) kèm ảnh minh họa tới Khách hàng. Tổng tiền vẫn khóa cho tới khi Khách bấm Đồng ý!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể tạo phiếu đề xuất phụ phí.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSetLiveStage = async (stageId) => {
    if (!selectedBooking) return;
    setBusyAction(`stage-${stageId}`);
    try {
      await spaProfileService.updateBookingAssignmentOrProgress(selectedBooking.id, {
        groomingStage: stageId,
      });
      if (onBookingsChanged) await onBookingsChanged();
      const stepObj = LIVE_CARE_STEPS.find((s) => s.id === stageId);
      notify(
        'success',
        `Đã cập nhật tiến độ trực tiếp sang "${stepObj?.label || stageId}" — Khách hàng sẽ thấy ngay trên trang Lịch hẹn!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể cập nhật tiến độ trực tiếp.');
    } finally {
      setBusyAction('');
    }
  };

  const handleMarkReturned = async () => {
    if (!selectedBooking || !onUpdateVisitStatus) return;
    setBusyAction('return-pet');
    try {
      await onUpdateVisitStatus(selectedBooking.id, 'RETURNED');
      await loadState();
      notify(
        'success',
        `Đã hoàn tất trả bé ${selectedBooking.petName} về chủ — Luồng camera lưu trú (nếu có) tự động đóng quyền truy cập!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể đánh dấu đã trả bé.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSubmitDiary = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setBusyAction('diary');
    try {
      await spaCareOpsService.addPetDiaryLog(selectedBooking.id, {
        mealTime: diaryMealTime.trim(),
        foodIntake: diaryIntake,
        hygieneNote: diaryHygiene.trim(),
        walkNote: diaryWalk.trim(),
        mediaUrl: diaryMediaUrl.trim(),
        caption: diaryCaption.trim() || `Bé ${selectedBooking.petName} ăn ngon, vui vẻ và hợp tác tốt.`,
      });
      setDiaryCaption('');
      await loadState();
      notify('success', `Đã đăng Nhật ký lưu trú cho bé ${selectedBooking.petName}!`);
    } catch (err) {
      notify('error', err?.message || 'Không thể đăng nhật ký lưu trú.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveCamera = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setBusyAction('camera');
    try {
      await spaCareOpsService.upsertBoardingCamera(selectedBooking.id, {
        cageLabel: camLabel.trim(),
        streamPreviewUrl: camUrl.trim(),
        isLive: camIsLive,
      });
      await loadState();
      notify(
        'success',
        camIsLive
          ? `Đã bật Camera "${camLabel.trim()}" — Chỉ đúng chủ bé ${selectedBooking.petName} xem được trong thời gian lưu trú!`
          : 'Đã tạm tắt luồng Camera chuồng.'
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể cấu hình Camera chuồng.');
    } finally {
      setBusyAction('');
    }
  };

  const currentStageIdx = getLiveStepIndex(selectedBooking?.groomingStage);

  return (
    <div className="space-y-5">
      {/* Feedback banner */}
      {feedback && (
        <div
          data-testid="spa-care-ops-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            feedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Booking Selector Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-purple-600" />
              Vận hành Đón – Chăm sóc – Trả (Digital Check-in → Check-out)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sàng lọc sức khỏe &amp; miễn trừ điện tử bất biến • Đề xuất phụ phí có xác nhận của Khách • Tiến độ 4 bước, Nhật ký lưu trú &amp; Camera chuồng riêng tư
            </p>
          </div>
          <div className="w-full md:w-96">
            <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">
              Chọn ca chăm sóc / lưu trú đang tiếp nhận:
            </label>
            <select
              data-testid="spa-ops-booking-select"
              value={selectedBookingId}
              onChange={(e) => setSelectedBookingId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-bold text-slate-800 dark:text-white"
            >
              {operableBookings.length === 0 && (
                <option value="">Chưa có lịch hẹn nào đang hoạt động</option>
              )}
              {operableBookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {formatBookingCode(b, bookings)} • Bé {b.petName} ({b.contactName}) — {b.serviceName} ({formatCurrency(b.price || 0)})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selected Booking Snapshot + Sub-tabs */}
        {selectedBooking && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 font-black font-mono">
                {formatBookingCode(selectedBooking, bookings)}
              </span>
              <span className="font-bold text-slate-800 dark:text-white">
                Bé {selectedBooking.petName}
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-600 dark:text-slate-300">{selectedBooking.serviceName}</span>
              <span className="text-slate-500">•</span>
              <span
                data-testid="spa-ops-selected-price"
                className="font-black text-orange-600 dark:text-orange-400"
              >
                {formatCurrency(selectedBooking.price || 0)}
              </span>
              {currentCheckin?.isImmutable && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[10.5px] font-extrabold inline-flex items-center gap-1">
                  <FileLock2 className="w-3 h-3" />
                  Đã ký Check-in bất biến
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'checkin', label: '1. Check-in & Miễn trừ', icon: ShieldCheck, testId: 'spa-ops-sub-checkin' },
                { id: 'upsell', label: `2. Phụ phí (${currentAdjustments.length})`, icon: PlusCircle, testId: 'spa-ops-sub-upsell' },
                { id: 'diary', label: '3. Tiến độ, Diary & Cam', icon: Activity, testId: 'spa-ops-sub-diary' },
                { id: 'taxi', label: '4. Pet Taxi Đưa đón', icon: Car, testId: 'spa-ops-sub-taxi' },
                { id: 'checkout', label: '5. Check-out & Before/After', icon: FileCheck2, testId: 'spa-ops-sub-checkout' },
              ].map((st) => {
                const Icon = st.icon;
                return (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={st.testId}
                    onClick={() => setActiveSubTab(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      activeSubTab === st.id
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {!selectedBooking ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-10 text-center text-xs text-slate-500">
          Chưa có lịch hẹn khả dụng để thực hiện Digital Check-in &amp; Chăm sóc.
        </div>
      ) : activeSubTab === 'checkin' ? (
        /* ==================== SUB-TAB 1: DIGITAL CHECK-IN & E-WAIVER ==================== */
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-5 shadow-xs">
          {currentCheckin?.isImmutable ? (
            <div
              data-testid="spa-chk-immutable-badge"
              className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-400 dark:border-emerald-700 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 font-black text-sm">
                  <FileLock2 className="w-5 h-5 text-emerald-600" />
                  <span>Biên bản Check-in &amp; Miễn trừ điện tử ĐÃ KÝ — KHÓA BẤT BIẾN (IMMUTABLE)</span>
                </div>
                <span className="font-mono text-[10.5px] px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900 border border-emerald-300 text-emerald-700 dark:text-emerald-300">
                  SHA-256: {String(currentCheckin.evidenceHash || '').slice(0, 18)}…
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700 dark:text-slate-200">
                <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800">
                  <p className="text-[10.5px] text-slate-500 font-bold uppercase">Chữ ký điện tử Chủ nuôi</p>
                  <p className="font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                    {currentCheckin.customerSignatureName}
                  </p>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    Ký lúc: {currentCheckin.customerSignedAt}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800 space-y-0.5">
                  <p className="text-[10.5px] text-slate-500 font-bold uppercase">Sàng lọc lúc tiếp nhận</p>
                  <p>Cân thực tế: <strong>{currentCheckin.actualWeightKg} kg</strong></p>
                  <p>
                    Da: <strong>{SKIN_CONDITIONS.find((s) => s.id === currentCheckin.skinCondition)?.label || currentCheckin.skinCondition}</strong>
                  </p>
                  <p>
                    Lông: <strong>{COAT_CONDITIONS.find((c) => c.id === currentCheckin.coatCondition)?.label || currentCheckin.coatCondition}</strong>
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800">
                  <p className="text-[10.5px] text-slate-500 font-bold uppercase mb-1">Ảnh bằng chứng tiếp nhận</p>
                  {currentCheckin.evidenceMedia?.[0]?.url ? (
                    <img
                      src={currentCheckin.evidenceMedia[0].url}
                      alt="Ảnh tiếp nhận"
                      className="w-full h-24 object-cover rounded-lg border border-slate-200"
                    />
                  ) : (
                    <span className="text-slate-400">Không có ảnh đính kèm</span>
                  )}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800 text-[11.5px] text-slate-700 dark:text-slate-300 space-y-1">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">Điều khoản miễn trừ đã xác nhận:</p>
                {(currentCheckin.waiverClauses || []).map((cl, idx) => (
                  <p key={idx}>• {cl}</p>
                ))}
              </div>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Hệ thống Admin đã khóa chỉnh sửa hồ sơ này để làm bằng chứng khách quan nếu phát sinh tranh chấp.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmitCheckin} className="space-y-4">
              {currentCheckin?.status === 'PENDING_SIGNATURE' && (
                <div
                  data-testid="spa-chk-pending-banner"
                  className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2"
                >
                  <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Đã gửi Biên bản sàng lọc cho Khách hàng ({selectedBooking.contactName}). Đang chờ Khách kiểm tra &amp; ký xác nhận điện tử trên điện thoại/tablet tại quầy!
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Cân nặng thực tế tại tiệm (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    data-testid="spa-chk-weight"
                    value={chkWeight}
                    onChange={(e) => setChkWeight(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tình trạng da ban đầu
                  </label>
                  <select
                    data-testid="spa-chk-skin"
                    value={chkSkin}
                    onChange={(e) => setChkSkin(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                  >
                    {SKIN_CONDITIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tình trạng lông &amp; độ bết
                  </label>
                  <select
                    data-testid="spa-chk-coat"
                    value={chkCoat}
                    onChange={(e) => setChkCoat(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                  >
                    {COAT_CONDITIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ve rận / ký sinh trùng
                  </label>
                  <select
                    data-testid="spa-chk-parasite"
                    value={chkParasite}
                    onChange={(e) => setChkParasite(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                  >
                    {PARASITE_STATUSES.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Yếu tố rủi ro / Bệnh nền có sẵn (Tự sinh điều khoản miễn trừ điện tử):
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRE_EXISTING_RISK_OPTIONS.map((risk, idx) => {
                    const active = chkRisks.includes(risk);
                    return (
                      <button
                        key={risk}
                        type="button"
                        data-testid={`spa-chk-risk-${idx}`}
                        onClick={() => toggleRiskOption(risk)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-rose-400'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {risk}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-purple-600" />
                    URL Ảnh / Video tiếp nhận lưu hồ sơ bất biến
                  </label>
                  <input
                    type="url"
                    data-testid="spa-chk-media-url"
                    value={chkMediaUrl}
                    onChange={(e) => setChkMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ghi chú sàng lọc (vết thương sẵn, sổ tiêm phòng...)
                  </label>
                  <input
                    type="text"
                    data-testid="spa-chk-notes"
                    value={chkNotes}
                    onChange={(e) => setChkNotes(e.target.value)}
                    placeholder="VD: Đã kiểm tra sổ tiêm 7 bệnh còn hiệu lực; có mảng viêm da nhỏ sau tai..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="spa-chk-vaccine"
                  checked={chkVaccine}
                  onChange={(e) => setChkVaccine(e.target.checked)}
                  className="rounded border-slate-300 text-purple-600"
                />
                <span>Đã kiểm tra sổ tiêm phòng định kỳ của bé hợp lệ</span>
              </label>

              {/* Auto-generated waiver clauses preview */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-[11.5px] text-slate-600 dark:text-slate-300 space-y-1">
                <p className="font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-purple-600" />
                  Nội dung Biên bản Miễn trừ điện tử sẽ gửi Khách ký:
                </p>
                {previewWaiverClauses.map((clause, i) => (
                  <p key={i}>• {clause}</p>
                ))}
              </div>

              <button
                type="submit"
                data-testid="spa-chk-submit-btn"
                disabled={busyAction === 'checkin'}
                className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>
                  {busyAction === 'checkin'
                    ? 'Đang lưu biên bản...'
                    : 'Lưu sàng lọc & Gửi biên bản ký điện tử cho Khách'}
                </span>
              </button>
            </form>
          )}
        </div>
      ) : activeSubTab === 'upsell' ? (
        /* ==================== SUB-TAB 2: ON-SITE ADJUSTMENT / UPSELL ==================== */
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-black">Cơ chế Admin Khóa tự sửa tổng tiền (Price Lock)</p>
              <p className="mt-0.5">
                Spa <strong>không được tự ý cộng thêm tiền</strong> vào đơn hàng. Nếu bé nặng cân hơn lúc đặt hoặc lông bết cần gỡ rối thêm, hãy tạo <strong>Phiếu đề xuất phụ phí kèm ảnh minh họa</strong> — hệ thống chỉ mở khóa cộng tiền sau khi Khách hàng bấm <strong>Đồng ý xác nhận điện tử</strong> trên app/web.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateAdjustment}
              className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5 shadow-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-purple-600" />
                Tạo phiếu đề xuất phụ phí phát sinh tại chỗ
              </h3>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nhóm phát sinh
                </label>
                <select
                  data-testid="spa-adj-reason"
                  value={adjReasonType}
                  onChange={(e) => setAdjReasonType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold"
                >
                  {ADJUSTMENT_REASON_TYPES.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tên hạng mục phát sinh
                  </label>
                  <input
                    type="text"
                    data-testid="spa-adj-title"
                    value={adjTitle}
                    onChange={(e) => setAdjTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Số tiền chênh lệch (+₫)
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    data-testid="spa-adj-delta"
                    value={adjDelta}
                    onChange={(e) => setAdjDelta(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-orange-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  URL ảnh minh họa tình trạng thực tế (bắt buộc)
                </label>
                <input
                  type="url"
                  data-testid="spa-adj-proof-url"
                  value={adjProofUrl}
                  onChange={(e) => setAdjProofUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mô tả chi tiết gửi Khách hàng
                </label>
                <textarea
                  rows={2}
                  data-testid="spa-adj-desc"
                  value={adjDesc}
                  onChange={(e) => setAdjDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex items-center justify-between">
                <span className="text-slate-500">
                  Giá hiện tại: <strong>{formatCurrency(selectedBooking.price || 0)}</strong>
                </span>
                <span className="font-black text-purple-700 dark:text-purple-300">
                  Dự kiến sau khi Khách đồng ý: {formatCurrency((Number(selectedBooking.price) || 0) + (Number(adjDelta) || 0))}
                </span>
              </div>

              <button
                type="submit"
                data-testid="spa-adj-submit-btn"
                disabled={busyAction === 'upsell'}
                className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'upsell'
                  ? 'Đang gửi phiếu...'
                  : 'Gửi phiếu phụ phí kèm ảnh tới Khách hàng xác nhận'}
              </button>
            </form>

            {/* Adjustments list for booking */}
            <div className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Lịch sử Phiếu điều chỉnh phụ phí ({currentAdjustments.length})
              </h3>
              {currentAdjustments.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Chưa có phiếu phụ phí phát sinh nào cho ca này.
                </p>
              ) : (
                <div className="space-y-3">
                  {currentAdjustments.map((adj) => {
                    const meta = ADJ_STATUS_META[adj.status] || ADJ_STATUS_META.PENDING_CUSTOMER;
                    return (
                      <div
                        key={adj.id}
                        data-testid={`spa-adj-item-${adj.id}`}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-black text-slate-900 dark:text-white">{adj.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{adj.description}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0 ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {adj.proofImageUrl && (
                            <img
                              src={adj.proofImageUrl}
                              alt="Ảnh minh họa phụ phí"
                              className="w-16 h-12 object-cover rounded-lg border border-slate-200 shrink-0"
                            />
                          )}
                          <div className="text-[11px] space-y-0.5">
                            <p>
                              Gốc: <strong>{formatCurrency(adj.originalPrice)}</strong> → Phụ phí:{' '}
                              <strong className="text-orange-600">+{formatCurrency(adj.deltaAmount)}</strong> → Tổng đề xuất:{' '}
                              <strong className="text-purple-700 dark:text-purple-300">{formatCurrency(adj.proposedTotalPrice)}</strong>
                            </p>
                            {adj.customerRespondedAt && (
                              <p className="text-slate-500">
                                Khách phản hồi lúc: {adj.customerRespondedAt}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeSubTab === 'taxi' ? (
        <SpaPetTaxiSubPanel
          booking={selectedBooking}
          trip={currentTaxiTrip}
          onRefresh={async () => {
            await loadState();
            if (onBookingsChanged) await onBookingsChanged();
          }}
          onNotify={notify}
        />
      ) : activeSubTab === 'checkout' ? (
        <SpaCheckoutSubPanel
          booking={selectedBooking}
          checkin={currentCheckin}
          checkout={currentCheckout}
          approvedUpsellsTotal={approvedUpsellsTotal}
          hasPetTaxi={Boolean(currentTaxiTrip)}
          onRefresh={async () => {
            await loadState();
            if (onBookingsChanged) await onBookingsChanged();
          }}
          onNotify={notify}
        />
      ) : (
        /* ==================== SUB-TAB 3: LIVE 4-STEP STATUS, PET DIARY & BOARDING CAMERA ==================== */
        <div className="space-y-5">
          {/* 3A: Live 4-Step Grooming Progress */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  Cập nhật Tiến độ Trực tiếp (Live Status 4 bước — Đồng bộ tức thì tới Khách)
                </h3>
                <p className="text-[11.5px] text-slate-500 mt-0.5">
                  Bấm chuyển bước để Khách chủ động canh giờ tới đón bé.
                </p>
              </div>
              {selectedBooking.visitStatus !== 'RETURNED' && (
                <button
                  type="button"
                  data-testid="spa-ops-mark-returned-btn"
                  disabled={busyAction === 'return-pet'}
                  onClick={handleMarkReturned}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  ✓ Trả bé về chủ (Check-out &amp; Đóng Camera)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {LIVE_CARE_STEPS.map((step, idx) => {
                const isDone = idx <= currentStageIdx;
                const isCurrent = idx === currentStageIdx;
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`spa-ops-stage-${step.id}`}
                    disabled={Boolean(busyAction)}
                    onClick={() => handleSetLiveStage(step.id)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      isCurrent
                        ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/50 shadow-sm'
                        : isDone
                        ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-purple-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center ${
                          isCurrent
                            ? 'bg-purple-600 text-white'
                            : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isDone && !isCurrent ? <Check className="w-3.5 h-3.5" /> : step.step}
                      </span>
                      {isCurrent && (
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-600 text-white">
                          Hiện tại
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-black text-slate-900 dark:text-white mt-2">
                      {step.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{step.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3B: Pet Diary & 3C: Boarding Camera */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Pet Diary */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-sky-600" />
                  Nhật ký Lưu trú hằng ngày (Pet Diary)
                </h3>
                <span
                  data-testid="spa-diary-sla-badge"
                  className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                    todayDiaryCount >= minDailyDiary
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  Hôm nay: {todayDiaryCount} / {minDailyDiary} lần (Quy định Admin)
                </span>
              </div>

              <form onSubmit={handleSubmitDiary} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Giờ ăn / cập nhật
                    </label>
                    <input
                      type="text"
                      data-testid="spa-diary-meal-time"
                      value={diaryMealTime}
                      onChange={(e) => setDiaryMealTime(e.target.value)}
                      placeholder="VD: 08:30 (Bữa sáng)"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Lượng ăn thực tế
                    </label>
                    <select
                      data-testid="spa-diary-intake"
                      value={diaryIntake}
                      onChange={(e) => setDiaryIntake(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    >
                      {FOOD_INTAKE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Tình trạng vệ sinh
                    </label>
                    <input
                      type="text"
                      data-testid="spa-diary-hygiene"
                      value={diaryHygiene}
                      onChange={(e) => setDiaryHygiene(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Đi dạo / Vận động
                    </label>
                    <input
                      type="text"
                      data-testid="spa-diary-walk"
                      value={diaryWalk}
                      onChange={(e) => setDiaryWalk(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Ảnh / Video nhật ký
                    </label>
                    <input
                      type="url"
                      data-testid="spa-diary-media-url"
                      value={diaryMediaUrl}
                      onChange={(e) => setDiaryMediaUrl(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Lời nhắn gửi chủ nuôi
                    </label>
                    <input
                      type="text"
                      data-testid="spa-diary-caption"
                      value={diaryCaption}
                      onChange={(e) => setDiaryCaption(e.target.value)}
                      placeholder="VD: Bé rất quấn người, ngủ ngoan sau bữa trưa!"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  data-testid="spa-diary-submit-btn"
                  disabled={busyAction === 'diary'}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  + Đăng Nhật ký Lưu trú cho Khách
                </button>
              </form>

              {/* Posted Diary Timeline */}
              {currentDiaryLogs.length > 0 && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  {currentDiaryLogs.map((log) => (
                    <div
                      key={log.id}
                      data-testid={`spa-diary-entry-${log.id}`}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-start gap-3 text-xs"
                    >
                      {log.mediaUrl && (
                        <img
                          src={log.mediaUrl}
                          alt="Ảnh nhật ký"
                          className="w-16 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
                        />
                      )}
                      <div className="space-y-0.5 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-slate-800 dark:text-white">
                            {log.mealTime} • {log.foodIntake}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {log.createdAt}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Vệ sinh: {log.hygieneNote} • Vận động: {log.walkNote}
                        </p>
                        {log.caption && (
                          <p className="text-[11px] italic text-sky-700 dark:text-sky-300">"{log.caption}"</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Boarding Camera Control */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-rose-500" />
                  Camera Chuồng Lưu trú (Owner-Only)
                </h3>
                {currentCamera?.adminRevoked ? (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-black">
                    ADMIN ĐÃ THU HỒI
                  </span>
                ) : currentCamera?.isLive && selectedBooking.visitStatus !== 'RETURNED' ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    ĐANG PHÁT TRỰC TIẾP
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold">
                    TẠM TẮT
                  </span>
                )}
              </div>

              <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-900 dark:text-sky-200">
                <strong>Phân quyền bảo mật Admin:</strong> Đường truyền Camera gắn chặt với tài khoản Chủ nuôi của ca <strong>{formatBookingCode(selectedBooking, bookings)}</strong>. Khách khác truy cập bị chặn (403), và luồng tự ngắt ngay khi bấm <em>Trả bé về chủ</em>.
              </div>

              <form onSubmit={handleSaveCamera} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Tên chuồng / Phòng lưu trú
                  </label>
                  <input
                    type="text"
                    data-testid="spa-cam-label"
                    value={camLabel}
                    onChange={(e) => setCamLabel(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Đường dẫn luồng Camera (Snapshot / RTSP Proxy URL)
                  </label>
                  <input
                    type="url"
                    data-testid="spa-cam-url"
                    value={camUrl}
                    onChange={(e) => setCamUrl(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    required
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="spa-cam-live-chk"
                    checked={camIsLive}
                    onChange={(e) => setCamIsLive(e.target.checked)}
                    className="rounded border-slate-300 text-rose-600"
                  />
                  <span>Bật phát Camera cho đúng chủ bé trong thời gian lưu trú</span>
                </label>

                <button
                  type="submit"
                  data-testid="spa-cam-save-btn"
                  disabled={busyAction === 'camera'}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Lưu &amp; Cấp quyền Camera cho Chủ bé
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SpaCareOpsPanel;
