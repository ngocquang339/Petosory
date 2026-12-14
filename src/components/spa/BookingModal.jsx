import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  PawPrint,
  Phone,
  User,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  MapPin,
  Loader2,
} from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Input from '../common/Input';
import { useAuth } from '../../hooks/useAuth';
import { spaService, calculateBookingEstimate } from '../../services/spaService';
import { calculateDistanceNum, formatCurrency } from '../../utils/helpers';
import { isVetLocation } from '../../utils/maps';

export const PENDING_BOOKING_DRAFT_KEY = 'petosory_pending_booking_draft';
const MAX_BOOKING_RADIUS_KM = 20;
const MAX_NOTE_LENGTH = 500;

const getDefaultFutureDate = () => {
  const d = new Date(Date.now() + 2 * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const loadDraftForSpa = (spaId) => {
  try {
    const raw = sessionStorage.getItem(PENDING_BOOKING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.spa?.id === spaId) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
};

export const BookingModal = ({ isOpen, onClose, spa, userCoords = null }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isVet = isVetLocation(spa);

  const savedDraft = useMemo(() => (spa ? loadDraftForSpa(spa.id) : null), [spa?.id]);

  // Saved pet profiles from user (or demo fallback if user has pets)
  const userPets = useMemo(() => {
    if (Array.isArray(user?.pets) && user.pets.length > 0) {
      return user.pets.map((p) => ({
        ...p,
        weightKg: Number(p.weightKg ?? parseFloat(String(p.weight || '4'))) || 4,
      }));
    }
    return [];
  }, [user]);

  const [selectedService, setSelectedService] = useState(
    savedDraft?.serviceName ?? spa?.services?.[0]?.name ?? ''
  );
  const [selectedPetIds, setSelectedPetIds] = useState(() => {
    if (Array.isArray(savedDraft?.selectedPetIds)) return savedDraft.selectedPetIds;
    if (userPets.length > 0) return [userPets[0].id];
    return [];
  });
  const [customPetName, setCustomPetName] = useState(savedDraft?.customPetName || '');
  const [customPetType, setCustomPetType] = useState(savedDraft?.customPetType || 'cat');
  const [customPetWeight, setCustomPetWeight] = useState(savedDraft?.customPetWeight || '4.2');

  const [bookingDate, setBookingDate] = useState(savedDraft?.bookingDate || getDefaultFutureDate());
  const [bookingTime, setBookingTime] = useState(savedDraft?.bookingTime || '');
  const [contactName, setContactName] = useState(
    savedDraft?.contactName || user?.fullName || ''
  );
  const [contactPhone, setContactPhone] = useState(
    savedDraft?.contactPhone || user?.phone || ''
  );
  const [note, setNote] = useState(savedDraft?.note || '');

  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [spaStatusInfo, setSpaStatusInfo] = useState(null);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successBooking, setSuccessBooking] = useState(null);

  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(
    `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  // Sync user defaults when user logs in (SC03 restoration keeps draft intact!)
  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.fullName || '');
      setContactPhone((prev) => prev || user.phone || '');
      if (userPets.length > 0 && selectedPetIds.length === 0 && !savedDraft) {
        setSelectedPetIds([userPets[0].id]);
      }
    }
  }, [user, userPets.length]);

  // Regenerate idempotency key when booking intent changes (date/time/spa)
  useEffect(() => {
    idempotencyKeyRef.current = `bk-${spa?.id || 'spa'}-${bookingDate}-${bookingTime}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
  }, [spa?.id, bookingDate, bookingTime]);

  // Fetch live slot availability whenever spa or bookingDate changes (BK04)
  const loadSlots = async () => {
    if (!spa?.id || !bookingDate) return;
    setSlotsLoading(true);
    try {
      const data = await spaService.getSpaSlots(spa.id, bookingDate);
      setSlots(Array.isArray(data?.slots) ? data.slots : []);
      setSpaStatusInfo({
        isOpen: data?.isOpen !== false,
        acceptingBookings: data?.acceptingBookings !== false,
        openTime: data?.openTime || spa.openTime,
      });
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && spa?.id) {
      loadSlots();
    }
  }, [isOpen, spa?.id, bookingDate]);

  if (!spa) return null;

  const matchedService = (spa.services || []).find((s) => s.name === selectedService) || null;

  const activeSelectedPets = useMemo(() => {
    if (userPets.length > 0) {
      return userPets.filter((p) => selectedPetIds.includes(p.id));
    }
    if (customPetName.trim()) {
      return [
        {
          id: null,
          name: customPetName.trim(),
          type: customPetType,
          weightKg: Number(customPetWeight) || 4,
        },
      ];
    }
    return [];
  }, [userPets, selectedPetIds, customPetName, customPetType, customPetWeight]);

  // Dynamic price & duration calculation (BK03 + BK07)
  const estimate = useMemo(
    () =>
      matchedService
        ? calculateBookingEstimate(
            matchedService,
            activeSelectedPets.length > 0 ? activeSelectedPets : [{ type: 'cat', weightKg: 4 }]
          )
        : { price: 0, estimatedDurationMinutes: 0, breakdown: [] },
    [matchedService, activeSelectedPets]
  );

  // Distance / booking range check (BK05)
  const distanceKm = useMemo(() => {
    if (!userCoords?.lat || !userCoords?.lng || !spa.lat || !spa.lng) return null;
    return calculateDistanceNum(userCoords.lat, userCoords.lng, spa.lat, spa.lng);
  }, [userCoords?.lat, userCoords?.lng, spa.lat, spa.lng]);

  const isOutOfRange = distanceKm !== null && distanceKm > MAX_BOOKING_RADIUS_KM;

  const togglePetSelection = (petId) => {
    setFieldErrors((prev) => ({ ...prev, pet: undefined }));
    setSelectedPetIds((prev) =>
      prev.includes(petId) ? prev.filter((id) => id !== petId) : [...prev, petId]
    );
  };

  const saveDraftAndRedirectToLogin = () => {
    try {
      sessionStorage.setItem(
        PENDING_BOOKING_DRAFT_KEY,
        JSON.stringify({
          spa,
          serviceName: selectedService,
          selectedPetIds,
          customPetName,
          customPetType,
          customPetWeight,
          bookingDate,
          bookingTime,
          contactName,
          contactPhone,
          note,
        })
      );
    } catch {
      // ignore storage error
    }
    onClose();
    navigate('/login', { state: { from: '/map', reason: 'booking' } });
  };

  const validateFields = () => {
    const errors = {};
    if (!selectedService) {
      errors.service = 'Vui lòng chọn dịch vụ trước khi đặt lịch.';
    }
    if (activeSelectedPets.length === 0) {
      errors.pet = 'Vui lòng chọn ít nhất 1 thú cưng cho lịch hẹn.';
    }
    if (!bookingDate) {
      errors.date = 'Vui lòng chọn ngày hẹn.';
    }
    if (!bookingTime) {
      errors.slot = 'Vui lòng chọn một khung giờ còn trống.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    setSubmitError('');

    // BK06: Client-side inline validation (never fires request if required fields missing)
    const errors = validateFields();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    // SC03: Unauthenticated user -> preserve full selections and redirect to login
    if (!user) {
      saveDraftAndRedirectToLogin();
      return;
    }

    // BK05: Guard out-of-range booking immediately + server enforces too
    if (isOutOfRange) {
      setSubmitError(
        `Địa điểm "${spa.name}" cách bạn ${distanceKm.toFixed(
          1
        )}km, nằm ngoài phạm vi đặt lịch cho phép (${MAX_BOOKING_RADIUS_KM}km).`
      );
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const result = await spaService.bookSpaService(
        {
          spaId: spa.id,
          spaName: spa.name,
          spaAddress: spa.address,
          spaPhone: spa.phone || '1900 6868',
          serviceName: selectedService,
          petIds: activeSelectedPets.map((p) => p.id).filter(Boolean),
          pets: activeSelectedPets.map((p) => ({
            id: p.id || null,
            name: p.name,
            type: p.type,
            weightKg: p.weightKg,
          })),
          petName: activeSelectedPets.map((p) => p.name).join(', '),
          petType: activeSelectedPets[0]?.type || 'cat',
          bookingDate,
          bookingTime,
          contactName: contactName || user.fullName,
          contactPhone: contactPhone || user.phone || '0912345678',
          note: note.slice(0, MAX_NOTE_LENGTH),
          userLat: userCoords?.lat ?? null,
          userLng: userCoords?.lng ?? null,
        },
        { idempotencyKey: idempotencyKeyRef.current }
      );

      try {
        sessionStorage.removeItem(PENDING_BOOKING_DRAFT_KEY);
      } catch {
        // ignore
      }
      setSuccessBooking(result);
    } catch (err) {
      if (err?.status === 401 || err?.code === 'TOKEN_EXPIRED' || err?.code === 'UNAUTHORIZED') {
        await logout().catch(() => {});
        saveDraftAndRedirectToLogin();
        return;
      }
      if (err?.errors && typeof err.errors === 'object') {
        setFieldErrors(err.errors);
      }
      setSubmitError(err?.message || 'Không thể đặt lịch hẹn lúc này.');
      if (err?.code === 'SLOT_FULL' || err?.code === 'SPA_UNAVAILABLE' || err?.code === 'OUTSIDE_WORKING_HOURS') {
        loadSlots();
      }
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const handleClose = () => {
    try {
      sessionStorage.removeItem(PENDING_BOOKING_DRAFT_KEY);
    } catch {
      // ignore
    }
    setSuccessBooking(null);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        successBooking
          ? 'Đặt lịch thành công!'
          : `${isVet ? 'Đặt lịch khám Thú y' : 'Đặt lịch Spa'} tại ${spa.name}`
      }
      maxWidth="max-w-xl"
    >
      {successBooking ? (
        <div className="text-center py-4 space-y-4" data-testid="booking-success-view">
          <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
              Yêu cầu đặt lịch đã được ghi nhận!
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Xác nhận lịch hẹn tại <strong>{successBooking.spaName}</strong> đã được gửi thành công.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl text-left text-xs space-y-2 border border-slate-100 dark:border-slate-700">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 font-semibold">Trạng thái:</span>
              <span
                data-testid="booking-success-status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300"
              >
                <Clock className="w-3 h-3 text-amber-600" />
                {successBooking.status === 'CONFIRMED' ? 'ĐÃ XÁC NHẬN' : 'CHỜ XÁC NHẬN'}
              </span>
            </div>
            <p>
              <strong>Mã lịch hẹn:</strong>{' '}
              <span data-testid="booking-success-id" className="font-mono text-orange-600 font-bold">
                {successBooking.id}
              </span>
            </p>
            <p>
              <strong>Cơ sở tiếp đón:</strong> {successBooking.spaName}
            </p>
            <p>
              <strong>Dịch vụ:</strong> {successBooking.serviceName} (
              <strong>{formatCurrency(successBooking.price || 0)}</strong>
              {successBooking.estimatedDurationMinutes
                ? ` • ${successBooking.estimatedDurationMinutes} phút`
                : ''}
              )
            </p>
            <p data-testid="booking-success-pets">
              <strong>Thú cưng:</strong>{' '}
              {Array.isArray(successBooking.pets) && successBooking.pets.length > 0
                ? successBooking.pets
                    .map(
                      (p) =>
                        `${p.name} (${p.type === 'dog' ? 'Chó' : 'Mèo'}${
                          p.weightKg ? ` - ${p.weightKg}kg` : ''
                        })`
                    )
                    .join(', ')
                : `${successBooking.petName} (${successBooking.petType === 'cat' ? 'Mèo' : 'Chó'})`}
            </p>
            <p data-testid="booking-success-datetime">
              <strong>Ngày & Khung giờ:</strong> {successBooking.bookingTime} ngày{' '}
              {successBooking.bookingDate}
            </p>
            {successBooking.note && (
              <p data-testid="booking-success-note">
                <strong>Ghi chú / Triệu chứng:</strong> {successBooking.note}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                handleClose();
                navigate('/bookings');
              }}
              className="flex-1"
            >
              Xem lịch hẹn của tôi
            </Button>
            <Button variant="outline" size="md" onClick={handleClose} className="flex-1">
              Đóng
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Restored draft banner (SC03) */}
          {savedDraft && user && (
            <div
              data-testid="booking-draft-restored-banner"
              className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Đã khôi phục lựa chọn dịch vụ & khung giờ trước khi đăng nhập!</span>
            </div>
          )}

          {/* Out-of-range warning (BK05) */}
          {isOutOfRange && (
            <div
              data-testid="out-of-range-warning"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Cơ sở này cách vị trí của bạn <strong>{distanceKm.toFixed(1)}km</strong>, vượt quá phạm vi đặt lịch cho phép ({MAX_BOOKING_RADIUS_KM}km).
              </span>
            </div>
          )}

          {/* Submit error banner (CC01, CC03, BK05, SC01) */}
          {submitError && (
            <div
              role="alert"
              data-testid="booking-error-banner"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Selected Service */}
          <div>
            <label
              htmlFor="booking-service-select"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {isVet ? 'Chọn dịch vụ khám Thú y:' : 'Chọn dịch vụ chăm sóc Spa:'}
            </label>
            <select
              id="booking-service-select"
              data-testid="booking-service-select"
              value={selectedService}
              onChange={(e) => {
                setSelectedService(e.target.value);
                setFieldErrors((prev) => ({ ...prev, service: undefined }));
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">-- Chọn dịch vụ --</option>
              {(spa.services || []).map((srv, idx) => (
                <option key={idx} value={srv.name}>
                  {srv.name} — {formatCurrency(srv.price)} ({srv.duration})
                </option>
              ))}
            </select>
            {fieldErrors.service && (
              <p data-testid="error-service" className="mt-1 text-[11px] font-semibold text-rose-600">
                {fieldErrors.service}
              </p>
            )}
          </div>

          {/* Multi-Pet Profile Selector (BK03 + BK07) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Chọn hồ sơ thú cưng (có thể chọn nhiều bé):
            </label>
            {userPets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {userPets.map((pet) => {
                  const checked = selectedPetIds.includes(pet.id);
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      data-testid={`pet-option-${pet.id}`}
                      aria-pressed={checked}
                      onClick={() => togglePetSelection(pet.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        checked
                          ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 ring-1 ring-orange-500'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {pet.type === 'dog' ? '🐶' : '🐱'} {pet.name}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${
                            checked
                              ? 'bg-orange-500 text-white'
                              : 'border border-slate-300 text-transparent'
                          }`}
                        >
                          ✓
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {pet.type === 'dog' ? 'Chó' : 'Mèo'} • <strong>{pet.weightKg} kg</strong>
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <Input
                  label="Tên thú cưng"
                  value={customPetName}
                  onChange={(e) => {
                    setCustomPetName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, pet: undefined }));
                  }}
                  placeholder="VD: Mochi..."
                  icon={PawPrint}
                />
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Loài
                  </label>
                  <select
                    value={customPetType}
                    onChange={(e) => setCustomPetType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-semibold"
                  >
                    <option value="cat">🐱 Mèo</option>
                    <option value="dog">🐶 Chó</option>
                  </select>
                </div>
                <Input
                  label="Cân nặng (kg)"
                  type="number"
                  value={customPetWeight}
                  onChange={(e) => setCustomPetWeight(e.target.value)}
                  placeholder="4.2"
                />
              </div>
            )}
            {fieldErrors.pet && (
              <p data-testid="error-pet" className="mt-1 text-[11px] font-semibold text-rose-600">
                {fieldErrors.pet}
              </p>
            )}
          </div>

          {/* Dynamic Price & Duration Summary (BK07) */}
          {matchedService && activeSelectedPets.length > 0 && (
            <div
              data-testid="booking-estimate-box"
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="text-[11px] text-slate-500">Chi phí dự kiến ({activeSelectedPets.length} bé):</p>
                <p
                  data-testid="booking-estimated-price"
                  className="text-base font-black text-orange-600 dark:text-orange-400"
                >
                  {formatCurrency(estimate.price)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500">Thời lượng ước tính:</p>
                <p
                  data-testid="booking-estimated-duration"
                  className="text-sm font-extrabold text-slate-800 dark:text-white"
                >
                  {estimate.estimatedDurationMinutes} phút
                </p>
              </div>
            </div>
          )}

          {/* Date & Live Slot Picker (BK04) */}
          <div className="space-y-2.5">
            <Input
              label="Ngày đặt hẹn"
              data-testid="booking-date-input"
              type="date"
              value={bookingDate}
              onChange={(e) => {
                setBookingDate(e.target.value);
                setBookingTime('');
                setFieldErrors((prev) => ({ ...prev, date: undefined, slot: undefined }));
              }}
              icon={Calendar}
            />
            {fieldErrors.date && (
              <p data-testid="error-date" className="text-[11px] font-semibold text-rose-600">
                {fieldErrors.date}
              </p>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Chọn khung giờ (Slot):
                </label>
                {spaStatusInfo?.openTime && (
                  <span className="text-[10.5px] text-slate-500">
                    Giờ mở cửa: {spaStatusInfo.openTime}
                  </span>
                )}
              </div>
              {slotsLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span>Đang kiểm tra khung giờ trống...</span>
                </div>
              ) : slots.length === 0 ? (
                <p className="text-xs text-rose-600 py-2">
                  Không có khung giờ khả dụng trong ngày đã chọn.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5" data-testid="slot-picker-grid">
                  {slots.map((slot) => {
                    const isPicked = bookingTime === slot.time;
                    const disabled = !slot.available;
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        data-testid={`slot-btn-${slot.time}`}
                        data-slot-status={
                          slot.isPast ? 'past' : slot.isBooked ? 'booked' : 'available'
                        }
                        disabled={disabled}
                        onClick={() => {
                          setBookingTime(slot.time);
                          setFieldErrors((prev) => ({ ...prev, slot: undefined }));
                        }}
                        className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all flex flex-col items-center justify-center ${
                          disabled
                            ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed line-through'
                            : isPicked
                            ? 'bg-orange-500 text-white border-orange-500 shadow-sm cursor-pointer'
                            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400 cursor-pointer'
                        }`}
                      >
                        <span>{slot.time}</span>
                        <span className="text-[9px] font-semibold opacity-85 no-underline">
                          {slot.isPast ? 'Đã qua giờ' : slot.isBooked ? 'Đã kín' : 'Còn chỗ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {fieldErrors.slot && (
                <p data-testid="error-slot" className="mt-1 text-[11px] font-semibold text-rose-600">
                  {fieldErrors.slot}
                </p>
              )}
            </div>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tên chủ nuôi"
              data-testid="booking-contact-name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              icon={User}
            />
            <Input
              label="Số điện thoại"
              data-testid="booking-contact-phone"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              icon={Phone}
            />
          </div>

          {/* Note / Symptoms (BK02 + SC04) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="booking-note-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                {isVet
                  ? 'Triệu chứng / Tình trạng sức khỏe thú cưng:'
                  : 'Ghi chú thêm cho Spa (tính cách bé, yêu cầu sấy nhẹ...):'}
              </label>
              <span className="text-[10px] text-slate-400">
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="booking-note-input"
              data-testid="booking-note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isVet
                  ? 'VD: Bé bỏ ăn 2 ngày, ho nhẹ, cần kiểm tra tai và tiêm phòng...'
                  : 'VD: Bé hơi nhát nước, xin vui lòng thao tác nhẹ nhàng...'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Policy reminder (CN01/CN02) */}
          <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 text-[11px] text-orange-800 dark:text-orange-200 flex items-center gap-2">
            {isVet ? (
              <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 text-orange-600 shrink-0" />
            )}
            <span>
              <strong>Chính sách hủy/đổi lịch:</strong> Miễn phí hủy hoặc đổi lịch trước <strong>24 giờ</strong>. Hủy sát giờ (&lt; 24h) áp dụng phí hủy trễ 20%.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="md" onClick={handleClose} disabled={loading}>
              Hủy
            </Button>
            <Button
              type="submit"
              data-testid="confirm-booking-btn"
              variant="primary"
              size="md"
              loading={loading}
              disabled={loading}
            >
              {user ? 'Xác nhận đặt lịch' : 'Đăng nhập & Xác nhận đặt lịch'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
export default BookingModal;
