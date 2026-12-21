import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Scissors,
  CalendarOff,
  PhoneCall,
  Star,
  PlusCircle,
  Save,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  DollarSign,
  Zap,
  Image as ImageIcon,
} from 'lucide-react';
import {
  spaSchedulingService,
  WEEK_DAYS,
  SHIFT_OPTIONS,
  GROOMER_STATUS_META,
} from '../../services/spaSchedulingService';
import { formatCurrency } from '../../utils/helpers';

const getTomorrowIso = () => new Date(Date.now() + 86400000).toISOString().slice(0, 10);

export const SpaSchedulingStaffPanel = ({ accountId = 'spa-acct-1', onBookingsChanged }) => {
  const [subTab, setSubTab] = useState('portfolio'); // 'portfolio' | 'walkin' | 'autoconfirm'
  const [schedState, setSchedState] = useState(() => spaSchedulingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null); // { type: 'success'|'error'|'warning', text }

  // New/Edit Groomer Portfolio Form
  const [editingGrmId, setEditingGrmId] = useState(null);
  const [grmForm, setGrmForm] = useState({
    fullName: '',
    yearsExperience: 3,
    specialtiesText: 'Chuyên cắt tỉa Poodle, Tắm mèo không stress',
    bio: '',
    commissionRatePercent: 28,
    portfolioTitle: 'Tác phẩm cắt tỉa thực tế tại tiệm',
    portfolioUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=600&q=80',
    weeklySchedule: {
      MON: 'FULL',
      TUE: 'FULL',
      WED: 'FULL',
      THU: 'FULL',
      FRI: 'FULL',
      SAT: 'FULL',
      SUN: 'OFF',
    },
  });

  // Sudden Leave lock per groomer
  const [leaveDrafts, setLeaveDrafts] = useState({});

  // Walk-in / Phone Sync Form
  const [walkInForm, setWalkInForm] = useState({
    spaId: 'real-pethealth-tqd',
    bookingSource: 'WALK_IN',
    bookingDate: getTomorrowIso(),
    bookingTime: '14:00',
    durationMinutes: 90,
    bufferMinutes: 15,
    contactName: '',
    contactPhone: '',
    petName: '',
    petType: 'dog',
    serviceName: 'Combo Tắm sấy & Cắt tỉa tại quầy',
    price: 260000,
    preferredGroomerId: 'grm-1',
    note: '',
  });

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaSchedulingService.getState();
      if (data) setSchedState(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-scheduling-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-scheduling-updated', onUpd);
  }, [loadState]);

  const groomers = useMemo(() => schedState?.groomers || [], [schedState]);
  const config = schedState?.config || {};
  const walkInSummary = schedState?.walkInSummary || {};
  const commByGroomerId = useMemo(() => {
    const m = new Map();
    (schedState?.groomerCommissions || []).forEach((c) => m.set(c.groomerId, c));
    return m;
  }, [schedState]);

  const handleEditGroomer = (g) => {
    setEditingGrmId(g.id);
    setGrmForm({
      fullName: g.fullName,
      yearsExperience: g.yearsExperience || 2,
      specialtiesText: (g.specialties || []).join(', '),
      bio: g.bio || '',
      commissionRatePercent: g.commissionRatePercent || 25,
      portfolioTitle: g.portfolioImages?.[0]?.title || 'Tác phẩm Grooming thực tế',
      portfolioUrl: g.portfolioImages?.[0]?.url || '',
      weeklySchedule: { ...(g.weeklySchedule || {}) },
    });
  };

  const handleSaveGroomer = async (e) => {
    e.preventDefault();
    setBusy(true);
    setToast(null);
    try {
      const portfolioImages = grmForm.portfolioUrl.trim()
        ? [{ title: grmForm.portfolioTitle.trim() || 'Tác phẩm thực tế', url: grmForm.portfolioUrl.trim() }]
        : [];
      await spaSchedulingService.saveGroomer({
        id: editingGrmId || undefined,
        spaAccountId: accountId,
        fullName: grmForm.fullName,
        yearsExperience: Number(grmForm.yearsExperience) || 1,
        specialtiesText: grmForm.specialtiesText,
        bio: grmForm.bio,
        commissionRatePercent: Number(grmForm.commissionRatePercent) || 25,
        portfolioImages,
        weeklySchedule: grmForm.weeklySchedule,
      });
      await loadState();
      setToast({
        type: 'success',
        text: editingGrmId
          ? `Đã cập nhật hồ sơ Portfolio, lịch ca tuần & hoa hồng cho thợ ${grmForm.fullName}!`
          : `Đã thêm thợ Grooming "${grmForm.fullName}" vào Portfolio công khai của Spa!`,
      });
      setEditingGrmId(null);
      setGrmForm({
        fullName: '',
        yearsExperience: 3,
        specialtiesText: 'Chuyên cắt tỉa Poodle, Tắm mèo không stress',
        bio: '',
        commissionRatePercent: 28,
        portfolioTitle: 'Tác phẩm cắt tỉa thực tế tại tiệm',
        portfolioUrl: 'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=600&q=80',
        weeklySchedule: { MON: 'FULL', TUE: 'FULL', WED: 'FULL', THU: 'FULL', FRI: 'FULL', SAT: 'FULL', SUN: 'OFF' },
      });
    } catch (err) {
      setToast({ type: 'error', text: err?.message || 'Không thể lưu hồ sơ thợ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBlockSuddenLeave = async (groomer) => {
    const draft = leaveDrafts[groomer.id] || { date: getTomorrowIso(), reason: 'Nghỉ ốm đột xuất' };
    setBusy(true);
    setToast(null);
    try {
      const res = await spaSchedulingService.blockGroomerSuddenLeave(groomer.id, {
        date: draft.date,
        reason: draft.reason || 'Nghỉ đột xuất',
      });
      await loadState();
      const impacted = res?.affectedBookings?.length || 0;
      setToast({
        type: impacted > 0 ? 'warning' : 'success',
        text:
          impacted > 0
            ? `Đã khóa lịch nghỉ đột xuất cho thợ ${groomer.fullName} ngày ${draft.date}! Có ${impacted} ca đã đặt — vui lòng vào tab Lịch hẹn để gửi đề xuất đổi thợ cho khách xác nhận.`
            : `Đã khóa lịch nghỉ đột xuất cho thợ ${groomer.fullName} ngày ${draft.date}. Khách hàng sẽ không thể đặt chọn thợ này vào ngày nghỉ!`,
      });
    } catch (err) {
      setToast({ type: 'error', text: err?.message || 'Không thể khóa lịch nghỉ đột xuất.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWalkIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setToast(null);
    try {
      const res = await spaSchedulingService.createWalkInBooking(walkInForm);
      await loadState();
      await onBookingsChanged?.();
      setToast({
        type: 'success',
        text: `Đã đồng bộ lịch ${walkInForm.bookingSource === 'PHONE' ? 'đặt qua điện thoại' : 'khách vãng lai'} (#${res.booking.bookingCode}) lúc ${walkInForm.bookingTime} ngày ${walkInForm.bookingDate} — tự động khóa slot trên web & 0% hoa hồng sàn!`,
      });
      setWalkInForm((prev) => ({ ...prev, contactName: '', contactPhone: '', petName: '', note: '' }));
    } catch (err) {
      setToast({ type: 'error', text: err?.message || 'Không thể đồng bộ lịch khách vãng lai.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoConfirm = async () => {
    setBusy(true);
    setToast(null);
    try {
      const next = !config.autoConfirmOnlineBookings;
      await spaSchedulingService.updateConfig({ autoConfirmOnlineBookings: next });
      await loadState();
      setToast({
        type: 'success',
        text: next
          ? 'Đã BẬT xác nhận lịch online tự động (giúp đạt 100% SLA phản hồi tức thì)!'
          : `Đã TẮT xác nhận tự động — Chủ Spa/Lễ tân cần duyệt thủ công trong vòng ${config.responseSlaHours || 2} giờ SLA.`,
      });
    } catch (err) {
      setToast({ type: 'error', text: err?.message || 'Không thể cập nhật cài đặt.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="spa-scheduling-staff-panel">
      {/* Sub-Tabs */}
      <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="spa-sched-sub-portfolio"
            onClick={() => setSubTab('portfolio')}
            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'portfolio'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Scissors className="w-4 h-4" />
            <span>1. Hồ sơ Thợ (Portfolio), Ca tuần &amp; Hoa hồng ({groomers.length})</span>
          </button>
          <button
            type="button"
            data-testid="spa-sched-sub-walkin"
            onClick={() => setSubTab('walkin')}
            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'walkin'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>2. Đồng bộ Khách vãng lai / Điện thoại (0% phí sàn)</span>
          </button>
          <button
            type="button"
            data-testid="spa-sched-sub-autoconfirm"
            onClick={() => setSubTab('autoconfirm')}
            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'autoconfirm'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>3. Xác nhận tự động &amp; SLA ({config.operationalScore ?? 100}/100đ)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {toast && (
        <div
          data-testid={toast.type === 'error' ? 'spa-sched-error' : 'spa-sched-toast'}
          className={`p-3.5 rounded-2xl border font-bold flex items-start justify-between gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 text-rose-800 dark:text-rose-200'
              : toast.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="underline text-[11px] cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* ===================== SUB-TAB 1: GROOMER PORTFOLIO, WEEKLY SHIFTS, LEAVE LOCK & COMMISSION ===================== */}
      {subTab === 'portfolio' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Groomer Cards with Weekly Shifts, Sudden Leave Lock & Commission */}
          <div className="xl:col-span-7 space-y-4" data-testid="spa-groomers-list">
            {groomers.map((g) => {
              const comm = commByGroomerId.get(g.id);
              const st = GROOMER_STATUS_META[g.status] || GROOMER_STATUS_META.ACTIVE;
              const lvDraft = leaveDrafts[g.id] || { date: getTomorrowIso(), reason: 'Nghỉ ốm đột xuất' };

              return (
                <div
                  key={g.id}
                  data-testid={`spa-groomer-card-${g.id}`}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <img
                        src={g.avatarUrl}
                        alt={g.fullName}
                        className="w-12 h-12 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-sm font-black text-slate-900 dark:text-white">{g.fullName}</h4>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${st.cls}`}>
                            {st.label}
                          </span>
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">
                            <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                            {Number(g.rating || 5).toFixed(1)} ({g.reviewCount || 0})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {g.yearsExperience} năm kinh nghiệm • Hoa hồng thợ: <strong className="text-emerald-600">{g.commissionRatePercent}%</strong>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleEditGroomer(g)}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 font-bold text-[11px] cursor-pointer hover:border-purple-500"
                    >
                      Chỉnh sửa
                    </button>
                  </div>

                  {/* Specialties & Portfolio Real Work Thumbnails */}
                  <div className="flex flex-wrap gap-1.5">
                    {(g.specialties || []).map((sp) => (
                      <span
                        key={sp}
                        className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200 border border-purple-200 dark:border-purple-800 text-[10.5px] font-bold"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>

                  {(g.portfolioImages || []).length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {g.portfolioImages.map((img, i) => (
                        <div
                          key={i}
                          className="shrink-0 w-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                        >
                          <img src={img.url} alt={img.title} className="w-full h-16 object-cover" />
                          <div className="p-1 text-[9.5px] font-bold text-slate-600 dark:text-slate-300 truncate">
                            {img.title}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Weekly Shift Schedule Strip */}
                  <div className="grid grid-cols-7 gap-1">
                    {WEEK_DAYS.map((d) => {
                      const shiftId = g.weeklySchedule?.[d.id] || 'FULL';
                      const meta = SHIFT_OPTIONS.find((s) => s.id === shiftId) || SHIFT_OPTIONS[0];
                      return (
                        <div key={d.id} className="text-center p-1.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700">
                          <div className="text-[10px] font-black text-slate-500">{d.label}</div>
                          <div className={`mt-0.5 px-1 py-0.5 rounded text-[9.5px] font-black ${meta.cls}`}>
                            {meta.short}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Staff Commission Calculation Box */}
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200 inline-flex items-center gap-1">
                      <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                      Hoa hồng thợ ({g.commissionRatePercent}%): {comm?.assignedBookingsCount || 0} ca đã gán • Doanh số {formatCurrency(comm?.grossRevenue || 0)}
                    </span>
                    <span
                      data-testid={`spa-groomer-comm-${g.id}`}
                      className="font-black text-emerald-700 dark:text-emerald-300 tabular-nums"
                    >
                      Thực nhận: {formatCurrency(comm?.commissionEarned || 0)}
                    </span>
                  </div>

                  {/* Sudden Emergency Leave Lock */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1">
                        <CalendarOff className="w-3.5 h-3.5" />
                        Khóa nghỉ đột xuất:
                      </span>
                      <input
                        type="date"
                        data-testid={`spa-leave-date-${g.id}`}
                        value={lvDraft.date}
                        onChange={(e) =>
                          setLeaveDrafts((prev) => ({
                            ...prev,
                            [g.id]: { ...lvDraft, date: e.target.value },
                          }))
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                      />
                      <input
                        type="text"
                        data-testid={`spa-leave-reason-${g.id}`}
                        value={lvDraft.reason}
                        onChange={(e) =>
                          setLeaveDrafts((prev) => ({
                            ...prev,
                            [g.id]: { ...lvDraft, reason: e.target.value },
                          }))
                        }
                        placeholder="Lý do nghỉ đột xuất..."
                        className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        data-testid={`spa-leave-btn-${g.id}`}
                        disabled={busy}
                        onClick={() => handleBlockSuddenLeave(g)}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Khóa ngày nghỉ
                      </button>
                    </div>
                    {(g.blockedLeaves || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5" data-testid={`spa-leaves-badges-${g.id}`}>
                        {g.blockedLeaves.map((lv) => (
                          <span
                            key={lv.id || lv.date}
                            className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 text-[10px] font-bold"
                          >
                            🔒 Nghỉ {lv.date}: {lv.reason}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right 5 cols: Create / Edit Groomer Portfolio Form */}
          <form
            onSubmit={handleSaveGroomer}
            data-testid="spa-groomer-form"
            className="xl:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-3.5 h-fit shadow-xs"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-purple-600" />
              {editingGrmId ? 'Cập nhật Hồ sơ & Ca trực thợ' : 'Thêm Hồ sơ Thợ Grooming mới (Portfolio)'}
            </h3>

            <input
              type="text"
              required
              data-testid="spa-grm-name"
              value={grmForm.fullName}
              onChange={(e) => setGrmForm({ ...grmForm, fullName: e.target.value })}
              placeholder="Họ và tên thợ (VD: Vũ Thảo Linh)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Kinh nghiệm (năm)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  data-testid="spa-grm-exp"
                  value={grmForm.yearsExperience}
                  onChange={(e) => setGrmForm({ ...grmForm, yearsExperience: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Hoa hồng thợ (%)</label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  data-testid="spa-grm-comm"
                  value={grmForm.commissionRatePercent}
                  onChange={(e) =>
                    setGrmForm({ ...grmForm, commissionRatePercent: Number(e.target.value) || 25 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">
                Thế mạnh chuyên môn (ngăn cách dấu phẩy)
              </label>
              <input
                type="text"
                data-testid="spa-grm-spec"
                value={grmForm.specialtiesText}
                onChange={(e) => setGrmForm({ ...grmForm, specialtiesText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5 text-purple-600" />
                Ảnh tác phẩm thực tế (Portfolio)
              </div>
              <input
                type="text"
                value={grmForm.portfolioTitle}
                onChange={(e) => setGrmForm({ ...grmForm, portfolioTitle: e.target.value })}
                placeholder="Mô tả tác phẩm (VD: Poodle cắt form Teddy)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
              <input
                type="url"
                data-testid="spa-grm-photo"
                value={grmForm.portfolioUrl}
                onChange={(e) => setGrmForm({ ...grmForm, portfolioUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            {/* Weekly Shift Selector */}
            <div className="space-y-1.5">
              <div className="font-bold text-slate-700 dark:text-slate-200">Xếp ca trực theo tuần:</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {WEEK_DAYS.map((d) => (
                  <div key={d.id} className="space-y-0.5">
                    <span className="text-[10px] font-bold text-slate-500">{d.label}</span>
                    <select
                      value={grmForm.weeklySchedule?.[d.id] || 'FULL'}
                      onChange={(e) =>
                        setGrmForm((prev) => ({
                          ...prev,
                          weeklySchedule: { ...prev.weeklySchedule, [d.id]: e.target.value },
                        }))
                      }
                      className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[10.5px] font-bold"
                    >
                      {SHIFT_OPTIONS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.short}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              data-testid="spa-grm-save-btn"
              disabled={busy}
              className="w-full px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{editingGrmId ? 'Lưu cập nhật Hồ sơ thợ' : 'Thêm thợ vào Portfolio Spa'}</span>
            </button>
          </form>
        </div>
      )}

      {/* ===================== SUB-TAB 2: WALK-IN / PHONE BOOKING SYNC (0% COMMISSION) ===================== */}
      {subTab === 'walkin' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateWalkIn}
            data-testid="spa-walkin-form"
            className="xl:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-3.5 shadow-xs"
          >
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-sky-600" />
                Đồng bộ lịch Khách vãng lai / Đặt qua điện thoại (Walk-in Sync)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Nhập lịch khách ngoài sàn vào chung bảng lịch hệ thống để <strong>tự động khóa slot tương ứng trên web</strong> (giảm hẳn overbooking). Đơn vãng lai được tách riêng nguồn với <strong>0% hoa hồng sàn</strong>.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Nguồn lịch hẹn</label>
                <select
                  data-testid="walkin-source"
                  value={walkInForm.bookingSource}
                  onChange={(e) => setWalkInForm({ ...walkInForm, bookingSource: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="WALK_IN">Khách vãng lai đến trực tiếp (0% phí sàn)</option>
                  <option value="PHONE">Khách gọi điện thoại ngoài sàn (0% phí sàn)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Chi nhánh khóa Slot</label>
                <select
                  data-testid="walkin-spa"
                  value={walkInForm.spaId}
                  onChange={(e) => setWalkInForm({ ...walkInForm, spaId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="real-pethealth-tqd">Chi nhánh Đống Đa (55 Trần Quang Diệu)</option>
                  <option value="real-kunmiu-hqv">Chi nhánh Cầu Giấy</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Ngày hẹn</label>
                <input
                  type="date"
                  required
                  data-testid="walkin-date"
                  value={walkInForm.bookingDate}
                  onChange={(e) => setWalkInForm({ ...walkInForm, bookingDate: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Khung giờ</label>
                <select
                  data-testid="walkin-time"
                  value={walkInForm.bookingTime}
                  onChange={(e) => setWalkInForm({ ...walkInForm, bookingTime: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Thời lượng (p)</label>
                <input
                  type="number"
                  min={30}
                  max={240}
                  data-testid="walkin-dur"
                  value={walkInForm.durationMinutes}
                  onChange={(e) => setWalkInForm({ ...walkInForm, durationMinutes: Number(e.target.value) || 60 })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">Đệm (p)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={walkInForm.bufferMinutes}
                  onChange={(e) => setWalkInForm({ ...walkInForm, bufferMinutes: Number(e.target.value) || 15 })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                data-testid="walkin-customer"
                value={walkInForm.contactName}
                onChange={(e) => setWalkInForm({ ...walkInForm, contactName: e.target.value })}
                placeholder="Tên khách vãng lai"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              />
              <input
                type="text"
                required
                data-testid="walkin-phone"
                value={walkInForm.contactPhone}
                onChange={(e) => setWalkInForm({ ...walkInForm, contactPhone: e.target.value })}
                placeholder="SĐT khách"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="text"
                required
                data-testid="walkin-pet"
                value={walkInForm.petName}
                onChange={(e) => setWalkInForm({ ...walkInForm, petName: e.target.value })}
                placeholder="Tên thú cưng (VD: Cún Bơ)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={walkInForm.serviceName}
                onChange={(e) => setWalkInForm({ ...walkInForm, serviceName: e.target.value })}
                placeholder="Dịch vụ thực hiện"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <input
                type="number"
                step={10000}
                data-testid="walkin-price"
                value={walkInForm.price}
                onChange={(e) => setWalkInForm({ ...walkInForm, price: Number(e.target.value) || 0 })}
                placeholder="Giá thu tại quầy (đ)"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
              />
              <select
                data-testid="walkin-groomer"
                value={walkInForm.preferredGroomerId}
                onChange={(e) => setWalkInForm({ ...walkInForm, preferredGroomerId: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              >
                {groomers.map((g) => (
                  <option key={g.id} value={g.id}>
                    Thợ: {g.fullName}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              data-testid="walkin-submit-btn"
              disabled={busy}
              className="w-full px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Đồng bộ lịch Vãng lai &amp; Khóa Slot ngay trên web</span>
            </button>
          </form>

          {/* Right 5 cols: Online vs Walk-in Revenue & 0% Commission Split */}
          <div className="xl:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-4 h-fit shadow-xs">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Tách nguồn đơn Online vs. Vãng lai / Điện thoại
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800">
                <div className="text-[10.5px] font-bold text-orange-700 dark:text-orange-300">Đơn Online Petosory</div>
                <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {walkInSummary.onlineCount || 0} ca
                </div>
                <div className="text-[10.5px] text-slate-500 mt-1">
                  Doanh thu: <strong>{formatCurrency(walkInSummary.onlineRevenue || 0)}</strong>
                </div>
                <div className="text-[10.5px] text-orange-700 font-bold">
                  Phí sàn: {formatCurrency(walkInSummary.onlinePlatformCommission || 0)}
                </div>
              </div>
              <div
                data-testid="spa-walkin-summary-card"
                className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800"
              >
                <div className="text-[10.5px] font-bold text-sky-700 dark:text-sky-300">Đơn Vãng lai / Điện thoại</div>
                <div className="text-xl font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {walkInSummary.walkInCount || 0} ca
                </div>
                <div className="text-[10.5px] text-slate-500 mt-1">
                  Doanh thu: <strong>{formatCurrency(walkInSummary.walkInRevenue || 0)}</strong>
                </div>
                <div className="text-[10.5px] text-emerald-700 font-black">
                  Phí sàn: 0 ₫ (Miễn hoa hồng)
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 3: AUTO-CONFIRM & SLA SCORE ===================== */}
      {subTab === 'autoconfirm' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                Chế độ Xác nhận lịch tự động &amp; Quy chuẩn SLA Phản hồi
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Admin áp dụng SLA phản hồi trong vòng <strong>{config.responseSlaHours || 2} giờ làm việc</strong>. Quá hạn SLA hệ thống tự hủy lịch, hoàn 100% cọc cho khách và trừ điểm vận hành của Spa.
              </p>
            </div>
            <button
              type="button"
              data-testid="spa-autoconfirm-toggle"
              disabled={busy}
              onClick={handleToggleAutoConfirm}
              className={`px-4 py-2 rounded-xl font-extrabold cursor-pointer transition-colors ${
                config.autoConfirmOnlineBookings
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white hover:bg-purple-600 hover:text-white'
              }`}
            >
              {config.autoConfirmOnlineBookings
                ? '✓ Đang BẬT Xác nhận tự động'
                : 'Đang TẮT (Duyệt thủ công) — Bấm để BẬT'}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">
              <div className="text-[10.5px] font-bold text-purple-700 dark:text-purple-300">Điểm vận hành Spa</div>
              <div className="text-2xl font-black text-purple-900 dark:text-white mt-0.5 tabular-nums">
                {config.operationalScore ?? 100} / 100
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[10.5px] font-bold text-slate-500">Hạn mức SLA phản hồi</div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 inline-flex items-center gap-1">
                <Clock className="w-5 h-5 text-sky-500" />
                {config.responseSlaHours || 2} giờ
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <div className="text-[10.5px] font-bold text-amber-700 dark:text-amber-300">Dời/Hủy sát giờ (&lt;24h)</div>
              <div className="text-2xl font-black text-amber-800 dark:text-amber-300 mt-0.5 tabular-nums">
                {(config.lateRescheduleCount || 0) + (config.lateCancelCount || 0)} lần
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <div className="text-[10.5px] font-bold text-rose-700 dark:text-rose-300">Lỗi quá hạn SLA</div>
              <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-0.5 tabular-nums">
                {config.slaBreachCount || 0} ca
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SpaSchedulingStaffPanel;
