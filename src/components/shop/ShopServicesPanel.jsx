import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Scissors,
  CalendarClock,
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  PlusCircle,
  RefreshCw,
  ArrowRightLeft,
  AlertTriangle,
  Wallet,
  Scale,
} from 'lucide-react';
import {
  shopServicesBookingService,
  DEFAULT_SERVICE_GOV_CONFIG,
  SERVICE_CATEGORIES,
  DEFAULT_WEIGHT_TIERS,
} from '@/features/spa/services/shopServicesBookingService';
import { formatCurrency } from '@/shared/utils/helpers';

const BOOKING_STATUS_META = {
  PENDING_CONFIRM: {
    label: 'Chờ Shop xác nhận',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  CONFIRMED: {
    label: 'Đã xác nhận lịch',
    cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  RESCHEDULED: {
    label: 'Đã dời khung giờ',
    cls: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  COMPLETED: {
    label: 'Hoàn tất — Đã chốt hoa hồng',
    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  NO_SHOW: {
    label: 'Khách bom lịch — Đã giữ cọc bồi hoàn',
    cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  CANCELLED: {
    label: 'Đã hủy (Hoàn cọc khách)',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  },
};

const FACILITY_STATUS_META = {
  PENDING_REVIEW: {
    label: 'Chờ Admin thẩm định cơ sở vật chất & chứng chỉ',
    cls: 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200',
  },
  APPROVED: {
    label: 'Đã được Admin duyệt — Đang mở nhận đặt lịch công khai',
    cls: 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-700 dark:text-emerald-200',
  },
  REJECTED: {
    label: 'Admin yêu cầu bổ sung hồ sơ cơ sở vật chất / chứng chỉ',
    cls: 'bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-950/40 dark:border-rose-700 dark:text-rose-200',
  },
};

const categoryLabel = (id) =>
  SERVICE_CATEGORIES.find((c) => c.id === id)?.shortLabel || id;

const getTomorrowIso = () => {
  const d = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const ShopServicesPanel = ({
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
}) => {
  const [subTab, setSubTab] = useState('bookings'); // 'bookings' | 'catalog_slots' | 'facility'
  const [svcState, setSvcState] = useState(() => shopServicesBookingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // Reschedule slot selection per bookingId
  const [reschedTargets, setReschedTargets] = useState({});

  // Create Service Package form (weight-based pricing)
  const [pkgForm, setPkgForm] = useState({
    category: 'SPA_GROOMING',
    name: '',
    description: '',
    durationMinutes: 60,
    weightPricing: structuredClone(DEFAULT_WEIGHT_TIERS),
  });

  // Open new Time Slot form
  const [slotForm, setSlotForm] = useState({
    slotDate: getTomorrowIso(),
    startTime: '16:00',
    endTime: '17:30',
    capacity: 2,
  });

  // Facility Dossier form
  const [facDraft, setFacDraft] = useState(null);

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  };

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await shopServicesBookingService.getState();
      if (data) {
        setSvcState(data);
        const myFac = (data.facilities || []).find((f) => f.shopId === shopId);
        if (myFac) {
          setFacDraft((prev) => prev || structuredClone(myFac));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [shopId]);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:shop-services-updated', onUpd);
    return () => window.removeEventListener('petosory:shop-services-updated', onUpd);
  }, [loadState]);

  const config = svcState?.config || DEFAULT_SERVICE_GOV_CONFIG;
  const facility = useMemo(() => {
    return (
      (svcState?.facilities || []).find((f) => f.shopId === shopId) || {
        shopId,
        shopName,
        address: 'Hà Nội',
        areaSqm: 70,
        serviceTypes: ['SPA_GROOMING'],
        groomingCertNo: '',
        vetLicenseNo: '',
        hygieneNotes: '',
        approvalStatus: 'PENDING_REVIEW',
      }
    );
  }, [svcState, shopId, shopName]);

  const shopServices = useMemo(
    () => (svcState?.services || []).filter((s) => s.shopId === shopId),
    [svcState, shopId]
  );
  const shopSlots = useMemo(
    () => (svcState?.slots || []).filter((sl) => sl.shopId === shopId),
    [svcState, shopId]
  );
  const openSlots = useMemo(
    () => shopSlots.filter((sl) => sl.status === 'OPEN' && sl.bookedCount < sl.capacity),
    [shopSlots]
  );
  const shopBookings = useMemo(
    () => (svcState?.bookings || []).filter((b) => b.shopId === shopId),
    [svcState, shopId]
  );
  const settlement = svcState?.settlementSummaryByShop?.[shopId] || {
    totalBookings: 0,
    completedCount: 0,
    depositsHeldAtPlatform: 0,
    platformCommissionEarned: 0,
    shopNetEarned: 0,
  };

  const handleBookingAction = async (bookingId, action, extra = {}) => {
    setBusy(true);
    try {
      await shopServicesBookingService.performBookingAction(bookingId, {
        action,
        ...extra,
      });
      await loadState();
      const labels = {
        CONFIRM: 'Đã xác nhận lịch hẹn với khách!',
        RESCHEDULE: 'Đã dời lịch sang khung giờ mới và tự động cập nhật sức chứa!',
        COMPLETE: 'Đã hoàn tất ca dịch vụ & chốt đối soát hoa hồng!',
        NO_SHOW: 'Đã báo khách bom lịch (No-Show) & chuyển tiền cọc bồi hoàn cho Shop!',
        CANCEL: 'Đã hủy lịch hẹn và hoàn cọc cho khách.',
      };
      showToast('success', labels[action] || 'Đã cập nhật lịch hẹn.');
    } catch (err) {
      showToast('error', err?.message || 'Không thể xử lý lịch hẹn.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateService = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await shopServicesBookingService.createServicePackage({
        shopId,
        ...pkgForm,
      });
      setPkgForm({
        category: 'SPA_GROOMING',
        name: '',
        description: '',
        durationMinutes: 60,
        weightPricing: structuredClone(DEFAULT_WEIGHT_TIERS),
      });
      await loadState();
      showToast('success', 'Đã tạo gói dịch vụ định giá theo cân nặng thành công!');
    } catch (err) {
      showToast('error', err?.message || 'Không thể tạo gói dịch vụ.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSlot = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await shopServicesBookingService.createOrUpdateSlot({
        shopId,
        ...slotForm,
      });
      await loadState();
      showToast('success', 'Đã mở khung giờ trống nhận khách mới!');
    } catch (err) {
      showToast('error', err?.message || 'Không thể mở khung giờ trống.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSlotStatus = async (slot) => {
    setBusy(true);
    try {
      await shopServicesBookingService.createOrUpdateSlot({
        slotId: slot.id,
        status: slot.status === 'CLOSED' ? 'OPEN' : 'CLOSED',
      });
      await loadState();
    } catch (err) {
      showToast('error', err?.message || 'Không thể cập nhật trạng thái khung giờ.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFacility = async (e) => {
    e.preventDefault();
    if (!facDraft) return;
    setBusy(true);
    try {
      const updated = await shopServicesBookingService.submitFacilityDossier(shopId, facDraft);
      setFacDraft(structuredClone(updated));
      await loadState();
      showToast('success', 'Đã gửi hồ sơ cơ sở vật chất & chứng chỉ lên Admin để kiểm duyệt!');
    } catch (err) {
      showToast('error', err?.message || 'Không thể lưu hồ sơ cơ sở vật chất.');
    } finally {
      setBusy(false);
    }
  };

  const facMeta = FACILITY_STATUS_META[facility.approvalStatus] || FACILITY_STATUS_META.PENDING_REVIEW;
  const pendingBookingsCount = shopBookings.filter((b) => b.status === 'PENDING_CONFIRM').length;

  return (
    <div className="space-y-5 animate-fade-in" data-testid="shop-services-panel">
      {/* Facility Approval Status Banner */}
      <div
        data-testid="shop-fac-status-banner"
        className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 text-xs ${facMeta.cls}`}
      >
        <div className="flex items-start gap-2.5">
          {facility.approvalStatus === 'APPROVED' ? (
            <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-black text-sm">{facMeta.label}</p>
            <p className="opacity-85 mt-0.5">
              Chính sách sàn hiện hành: Thu cọc chống bom lịch <strong>{config.depositPercent}%</strong> • Hoa hồng Spa/Thú y{' '}
              <strong>{config.commissionRates?.SPA_GROOMING}%</strong>, Khách sạn{' '}
              <strong>{config.commissionRates?.PET_HOTEL}%</strong>.
              {facility.adminNote ? ` — Ghi chú Admin: ${facility.adminNote}` : ''}
            </p>
          </div>
        </div>
        {facility.approvalStatus !== 'APPROVED' && (
          <button
            type="button"
            onClick={() => setSubTab('facility')}
            className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer shrink-0"
          >
            Xem / Cập nhật Hồ sơ Cơ sở
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 p-2.5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            {
              id: 'bookings',
              label: '1. Quản lý Lịch hẹn Khách đặt',
              icon: CalendarClock,
              badge: pendingBookingsCount,
              badgeCls: 'bg-rose-600 text-white',
            },
            {
              id: 'catalog_slots',
              label: '2. Gói Dịch vụ theo Cân nặng & Khung giờ',
              icon: Scissors,
              badge: shopServices.length,
              badgeCls: 'bg-orange-500 text-white',
            },
            {
              id: 'facility',
              label: '3. Hồ sơ Cơ sở vật chất & Chứng chỉ',
              icon: Building2,
              badge: facility.approvalStatus === 'APPROVED' ? 0 : 1,
              badgeCls: 'bg-amber-500 text-white',
            },
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`shop-svc-sub-${t.id}`}
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {t.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : t.badgeCls
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-svc-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'error' ? <XCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            {toast.msg}
          </span>
          <button type="button" onClick={() => setToast(null)} className="underline text-[11px] cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* ===================== SUB-TAB 1: SERVICE BOOKINGS MANAGEMENT ===================== */}
      {subTab === 'bookings' && (
        <div className="space-y-4" data-testid="shop-svc-bookings-view">
          {/* Settlement Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">Tổng lượt đặt lịch</div>
              <div className="text-xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {settlement.totalBookings} lịch
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">Tiền cọc sàn giữ (Chống bom)</div>
              <div className="text-xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
                {formatCurrency(settlement.depositsHeldAtPlatform)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">Hoa hồng sàn Petosory</div>
              <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {formatCurrency(settlement.platformCommissionEarned)}
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
              <div className="text-[11px] font-bold text-slate-500">Thực nhận Shop (Dịch vụ)</div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {formatCurrency(settlement.shopNetEarned)}
              </div>
            </div>
          </div>

          {/* Bookings List */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-orange-500" />
              Danh sách Lịch hẹn Spa / Khách sạn / Thú y ({shopBookings.length})
            </h3>
            {shopBookings.length === 0 ? (
              <div className="text-xs text-slate-500 py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                Chưa có lịch hẹn dịch vụ nào. Sau khi Admin duyệt cơ sở vật chất, khách hàng có thể đặt lịch ngay từ trang Cửa hàng!
              </div>
            ) : (
              <div className="space-y-3">
                {shopBookings.map((b) => {
                  const st = BOOKING_STATUS_META[b.status] || BOOKING_STATUS_META.PENDING_CONFIRM;
                  const canOperate = ['PENDING_CONFIRM', 'CONFIRMED', 'RESCHEDULED'].includes(b.status);
                  const altSlots = openSlots.filter((sl) => sl.id !== b.slotId);
                  const chosenResched = reschedTargets[b.id] || altSlots[0]?.id || '';

                  return (
                    <div
                      key={b.id}
                      data-testid={`shop-svc-booking-${b.id}`}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-black text-orange-600 dark:text-orange-400">
                              #{b.id}
                            </span>
                            <span className="font-extrabold text-slate-900 dark:text-white">
                              {b.serviceName}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            Bé <strong>{b.petName}</strong> ({b.petSpecies} •{' '}
                            <strong>{b.petWeightKg}kg</strong> → Nấc giá:{' '}
                            <strong>{b.weightTierLabel}</strong>) • Khách:{' '}
                            <strong>{b.customerName}</strong> ({b.customerPhone})
                          </div>
                          <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>
                              Khung giờ: {b.slotDate} ({b.slotTime})
                            </span>
                          </div>
                        </div>

                        {/* Deposit & Commission Mini Box */}
                        <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-right space-y-0.5 shrink-0 min-w-[200px]">
                          <div className="text-[11px] text-slate-500">
                            Tổng dịch vụ:{' '}
                            <strong className="text-slate-900 dark:text-white tabular-nums">
                              {formatCurrency(b.totalPrice)}
                            </strong>
                          </div>
                          <div className="text-[11px] text-sky-600 dark:text-sky-400 font-bold tabular-nums">
                            Cọc chống bom ({b.depositPercent}%): {formatCurrency(b.depositAmount)}
                          </div>
                          <div className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums">
                            Hoa hồng sàn ({b.commissionPercent}%): -{formatCurrency(b.commissionAmount)}
                          </div>
                          <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 tabular-nums pt-0.5 border-t border-slate-100 dark:border-slate-700">
                            Thực nhận Shop: {formatCurrency(b.shopNetPayout)}
                          </div>
                        </div>
                      </div>

                      {(b.rescheduleHistory || []).length > 0 && (
                        <div className="p-2 rounded-lg bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-[11px] text-indigo-900 dark:text-indigo-200">
                          {b.rescheduleHistory.map((h, i) => (
                            <div key={i}>
                              ↻ Đã dời lịch từ <strong>{h.from}</strong> → <strong>{h.to}</strong> ({h.at})
                            </div>
                          ))}
                        </div>
                      )}

                      {canOperate && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                          {b.status === 'PENDING_CONFIRM' && (
                            <button
                              type="button"
                              data-testid={`shop-sbk-confirm-${b.id}`}
                              disabled={busy}
                              onClick={() => handleBookingAction(b.id, 'CONFIRM')}
                              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Xác nhận lịch</span>
                            </button>
                          )}

                          {altSlots.length > 0 && (
                            <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                              <select
                                data-testid={`shop-sbk-resched-select-${b.id}`}
                                value={chosenResched}
                                onChange={(e) =>
                                  setReschedTargets((prev) => ({ ...prev, [b.id]: e.target.value }))
                                }
                                className="px-2 py-1 text-[11px] font-bold bg-transparent text-slate-800 dark:text-white"
                              >
                                {altSlots.map((sl) => (
                                  <option key={sl.id} value={sl.id}>
                                    {sl.slotDate} ({sl.startTime}-{sl.endTime})
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                data-testid={`shop-sbk-resched-btn-${b.id}`}
                                disabled={busy || !chosenResched}
                                onClick={() =>
                                  handleBookingAction(b.id, 'RESCHEDULE', { newSlotId: chosenResched })
                                }
                                className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>Dời lịch</span>
                              </button>
                            </div>
                          )}

                          <button
                            type="button"
                            data-testid={`shop-sbk-complete-${b.id}`}
                            disabled={busy}
                            onClick={() => handleBookingAction(b.id, 'COMPLETE')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            <span>Hoàn tất ca</span>
                          </button>

                          <button
                            type="button"
                            data-testid={`shop-sbk-noshow-${b.id}`}
                            disabled={busy}
                            onClick={() => handleBookingAction(b.id, 'NO_SHOW')}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>Khách bom lịch (Giữ cọc)</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: WEIGHT-PRICED PACKAGES & OPEN TIME SLOTS ===================== */}
      {subTab === 'catalog_slots' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5" data-testid="shop-svc-catalog-view">
          {/* Left 7 cols: Weight-Based Service Packages */}
          <div className="xl:col-span-7 space-y-4">
            <form
              onSubmit={handleCreateService}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3 text-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Scissors className="w-4 h-4 text-orange-500" />
                Tạo Gói dịch vụ mới (Định giá theo Cân nặng Thú cưng)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <select
                  data-testid="shop-svc-cat"
                  value={pkgForm.category}
                  onChange={(e) => setPkgForm({ ...pkgForm, category: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {SERVICE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={15}
                  data-testid="shop-svc-duration"
                  value={pkgForm.durationMinutes}
                  onChange={(e) =>
                    setPkgForm({ ...pkgForm, durationMinutes: Number(e.target.value) || 60 })
                  }
                  placeholder="Thời lượng (phút)"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>

              <input
                type="text"
                required
                data-testid="shop-svc-name"
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                placeholder="VD: Cắt tỉa lông tạo kiểu Poodle & Chăm sóc da lông chuyên sâu"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />

              <textarea
                rows={2}
                data-testid="shop-svc-desc"
                value={pkgForm.description}
                onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                placeholder="Mô tả quy trình thực hiện, dầu gội / cơ sở vật chất sử dụng..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />

              <div className="space-y-1.5">
                <div className="font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-orange-500" />
                  <span>Bảng giá theo nấc cân nặng thú cưng (VNĐ):</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {pkgForm.weightPricing.map((tier, idx) => (
                    <div
                      key={tier.id}
                      className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1"
                    >
                      <label className="block text-[11px] font-bold text-slate-500">{tier.label}</label>
                      <input
                        type="number"
                        min={10000}
                        step={10000}
                        data-testid={`shop-svc-price-${tier.id}`}
                        value={tier.price}
                        onChange={(e) => {
                          const next = [...pkgForm.weightPricing];
                          next[idx] = { ...next[idx], price: Number(e.target.value) || 0 };
                          setPkgForm({ ...pkgForm, weightPricing: next });
                        }}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-black"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                data-testid="shop-svc-create-btn"
                disabled={busy}
                className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Lưu Gói Dịch vụ mới</span>
              </button>
            </form>

            {/* Existing Service Packages */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3 text-xs">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Gói dịch vụ hiện có ({shopServices.length})
              </h4>
              <div className="space-y-2.5" data-testid="shop-svc-packages-list">
                {shopServices.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 dark:text-white">{s.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300">
                        {categoryLabel(s.category)} • {s.durationMinutes} phút
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(s.weightPricing || []).map((t) => (
                        <div
                          key={t.id}
                          className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                        >
                          <div className="text-slate-500">{t.label}</div>
                          <div className="font-black text-orange-600 dark:text-orange-400 tabular-nums">
                            {formatCurrency(t.price)}/{s.unitLabel}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 cols: Open Time Slots Manager */}
          <div className="xl:col-span-5 space-y-4">
            <form
              onSubmit={handleCreateSlot}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-3 text-xs"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-500" />
                Mở Khung giờ trống (Time Slots)
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Ngày nhận lịch</label>
                  <input
                    type="date"
                    required
                    data-testid="shop-slot-date"
                    value={slotForm.slotDate}
                    onChange={(e) => setSlotForm({ ...slotForm, slotDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giờ bắt đầu</label>
                  <input
                    type="time"
                    required
                    data-testid="shop-slot-start"
                    value={slotForm.startTime}
                    onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giờ kết thúc</label>
                  <input
                    type="time"
                    required
                    data-testid="shop-slot-end"
                    value={slotForm.endTime}
                    onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Số thú cưng tối đa nhận trong khung giờ
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    data-testid="shop-slot-cap"
                    value={slotForm.capacity}
                    onChange={(e) => setSlotForm({ ...slotForm, capacity: Number(e.target.value) || 2 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                  />
                </div>
              </div>

              <button
                type="submit"
                data-testid="shop-slot-add-btn"
                disabled={busy}
                className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Mở Khung giờ trống</span>
              </button>
            </form>

            {/* Existing Slots List */}
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2.5 text-xs">
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                Khung giờ đã mở ({shopSlots.length})
              </h4>
              <div className="space-y-2" data-testid="shop-slots-list">
                {shopSlots.map((sl) => (
                  <div
                    key={sl.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white">
                        {sl.slotDate} • {sl.startTime} – {sl.endTime}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Đã đặt: <strong>{sl.bookedCount}/{sl.capacity}</strong> bé
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          sl.status === 'OPEN'
                            ? 'bg-emerald-100 text-emerald-700'
                            : sl.status === 'FULL'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {sl.status}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleSlotStatus(sl)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer"
                      >
                        {sl.status === 'CLOSED' ? 'Mở lại' : 'Đóng'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 3: FACILITY DOSSIER & CERTIFICATES ===================== */}
      {subTab === 'facility' && facDraft && (
        <form
          onSubmit={handleSaveFacility}
          data-testid="shop-facility-form"
          className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-4 text-xs"
        >
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-orange-500" />
              Hồ sơ Cơ sở vật chất &amp; Chứng chỉ Dịch vụ Thú cưng
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Admin thẩm định mặt bằng, tiêu chuẩn khử khuẩn và chứng chỉ hành nghề Grooming / Thú y trước khi mở nhận đặt lịch công khai.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Địa chỉ cơ sở mặt bằng</label>
              <input
                type="text"
                required
                value={facDraft.address || ''}
                onChange={(e) => setFacDraft({ ...facDraft, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Diện tích mặt bằng (m²)</label>
              <input
                type="number"
                min={10}
                value={facDraft.areaSqm || 60}
                onChange={(e) => setFacDraft({ ...facDraft, areaSqm: Number(e.target.value) || 60 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                Số Chứng chỉ Grooming / Spa chuyên nghiệp
              </label>
              <input
                type="text"
                data-testid="shop-fac-groom-cert"
                value={facDraft.groomingCertNo || ''}
                onChange={(e) => setFacDraft({ ...facDraft, groomingCertNo: e.target.value })}
                placeholder="VD: CKA-GROOM-2025-HN088"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                Số Giấy phép Hành nghề Thú y (nếu có phòng khám)
              </label>
              <input
                type="text"
                data-testid="shop-fac-vet-lic"
                value={facDraft.vetLicenseNo || ''}
                onChange={(e) => setFacDraft({ ...facDraft, vetLicenseNo: e.target.value })}
                placeholder="VD: GPHN-TY-HN-2024-119"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              Mô tả cơ sở vật chất, phòng cách ly &amp; quy trình khử khuẩn
            </label>
            <textarea
              rows={3}
              data-testid="shop-fac-hygiene"
              value={facDraft.hygieneNotes || ''}
              onChange={(e) => setFacDraft({ ...facDraft, hygieneNotes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <button
            type="submit"
            data-testid="shop-fac-submit-btn"
            disabled={busy}
            className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold cursor-pointer disabled:opacity-50"
          >
            Gửi / Cập nhật Hồ sơ Cơ sở cho Admin duyệt
          </button>
        </form>
      )}
    </div>
  );
};

export default ShopServicesPanel;
