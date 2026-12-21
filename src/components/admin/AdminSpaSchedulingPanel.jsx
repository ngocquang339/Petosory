import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  Clock,
  Ban,
  AlertTriangle,
  RefreshCw,
  Save,
  Play,
  PhoneCall,
  CheckCircle2,
  Star,
} from 'lucide-react';
import {
  spaSchedulingService,
  COMPLAINT_CATEGORIES,
  GROOMER_STATUS_META,
} from '../../services/spaSchedulingService';
import { formatCurrency } from '../../utils/helpers';

const catLabel = (id) => COMPLAINT_CATEGORIES.find((c) => c.id === id)?.label || id;

export const AdminSpaSchedulingPanel = ({ onNotify }) => {
  const [schedState, setSchedState] = useState(() => spaSchedulingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [cfgDraft, setCfgDraft] = useState({
    responseSlaHours: 2,
    allowCustomerGroomerSelection: true,
    maxComplaintsBeforeAlert: 2,
  });
  const [cmpNotes, setCmpNotes] = useState({});

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaSchedulingService.getState();
      if (data) {
        setSchedState(data);
        if (data.config) {
          setCfgDraft({
            responseSlaHours: Number(data.config.responseSlaHours) || 2,
            allowCustomerGroomerSelection: data.config.allowCustomerGroomerSelection !== false,
            maxComplaintsBeforeAlert: Number(data.config.maxComplaintsBeforeAlert) || 2,
          });
        }
      }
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

  const config = schedState?.config || {};
  const groomers = useMemo(() => schedState?.groomers || [], [schedState]);
  const complaints = useMemo(() => schedState?.complaints || [], [schedState]);
  const walkInSummary = schedState?.walkInSummary || {};

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setBusyId('cfg');
    try {
      await spaSchedulingService.updateConfig(cfgDraft);
      await loadState();
      onNotify?.(
        'success',
        `Đã lưu SLA phản hồi (${cfgDraft.responseSlaHours} giờ) & cài đặt chọn thợ Grooming toàn sàn!`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu cấu hình SLA.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEnforceSla = async () => {
    setBusyId('sla');
    try {
      const res = await spaSchedulingService.adminEnforceSla();
      await loadState();
      const cnt = res?.breachedBookings?.length || 0;
      onNotify?.(
        cnt > 0 ? 'info' : 'success',
        cnt > 0
          ? `Quét SLA hoàn tất: Đã tự hủy ${cnt} lịch quá hạn phản hồi, hoàn 100% cọc cho khách & trừ điểm vận hành Spa còn ${res.config?.operationalScore}/100!`
          : 'Tất cả lịch hẹn đang chờ đều còn trong hạn SLA phản hồi.'
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể quét SLA.');
    } finally {
      setBusyId(null);
    }
  };

  const handleComplaintAction = async (cmp, action) => {
    setBusyId(cmp.id);
    try {
      await spaSchedulingService.adminActOnComplaint(cmp.id, {
        action,
        adminActionNote: (cmpNotes[cmp.id] || '').trim(),
      });
      await loadState();
      onNotify?.(
        'info',
        action === 'SUSPEND_GROOMER'
          ? `Đã tạm đình chỉ thợ ${cmp.groomerName} khỏi danh sách nhận lịch công khai do khiếu nại làm đau/đối xử xấu với thú cưng!`
          : action === 'WARN'
          ? `Đã gửi cảnh cáo vi phạm đối với thợ ${cmp.groomerName}.`
          : `Đã đóng khiếu nại #${cmp.id}.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xử lý khiếu nại.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-spa-scheduling-panel">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ Nhân sự &amp; SLA</span>
        </button>
      </div>

      {/* SECTION 1: SLA RESPONSE ENFORCEMENT, OPS SCORE & ONLINE VS WALK-IN SPLIT */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <form
          onSubmit={handleSaveConfig}
          data-testid="admin-sla-config-form"
          className="xl:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-purple-600" />
                1. SLA Phản hồi Lịch hẹn, Điểm Vận hành &amp; Quyền chọn Thợ
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Nếu Spa vượt quá thời hạn SLA không phản hồi lịch PENDING, hệ thống tự hủy, hoàn 100% cọc cho khách và ghi lỗi trừ điểm vận hành.
              </p>
            </div>
            <button
              type="button"
              data-testid="admin-enforce-sla-btn"
              disabled={busyId === 'sla'}
              onClick={handleEnforceSla}
              className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Quét &amp; Tự hủy lịch quá SLA</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800">
              <div className="text-[10.5px] font-bold text-purple-700 dark:text-purple-300">Điểm vận hành Spa</div>
              <div
                data-testid="admin-spa-ops-score"
                className="text-xl font-black text-purple-900 dark:text-white tabular-nums mt-0.5"
              >
                {config.operationalScore ?? 100} / 100
              </div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
              <div className="text-[10.5px] font-bold text-rose-700 dark:text-rose-300">Vi phạm SLA phản hồi</div>
              <div
                data-testid="admin-sla-breach-count"
                className="text-xl font-black text-rose-700 dark:text-rose-300 tabular-nums mt-0.5"
              >
                {config.slaBreachCount || 0} ca
              </div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
              <div className="text-[10.5px] font-bold text-amber-700 dark:text-amber-300">Dời lịch sát giờ (&lt;24h)</div>
              <div className="text-xl font-black text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
                {config.lateRescheduleCount || 0} lần
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
              <div className="text-[10.5px] font-bold text-slate-500">Hủy sát giờ (&lt;24h)</div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
                {config.lateCancelCount || 0} lần
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                SLA phản hồi tối đa (giờ)
              </label>
              <input
                type="number"
                step={0.5}
                min={0.5}
                max={48}
                data-testid="admin-sla-hours-input"
                value={cfgDraft.responseSlaHours}
                onChange={(e) => setCfgDraft({ ...cfgDraft, responseSlaHours: Number(e.target.value) || 2 })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                Ngưỡng khiếu nại cảnh báo thợ
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={cfgDraft.maxComplaintsBeforeAlert}
                onChange={(e) =>
                  setCfgDraft({ ...cfgDraft, maxComplaintsBeforeAlert: Number(e.target.value) || 2 })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold cursor-pointer">
              <input
                type="checkbox"
                data-testid="admin-allow-pick-groomer-chk"
                checked={cfgDraft.allowCustomerGroomerSelection}
                onChange={(e) =>
                  setCfgDraft({ ...cfgDraft, allowCustomerGroomerSelection: e.target.checked })
                }
                className="accent-purple-600"
              />
              <span>Mở chọn thợ &amp; xem sao riêng</span>
            </label>
          </div>

          <button
            type="submit"
            data-testid="admin-sla-save-btn"
            disabled={busyId === 'cfg'}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu cấu hình SLA &amp; Vận hành</span>
          </button>
        </form>

        {/* Right 5 cols: Online vs Walk-in / Phone Booking Separation */}
        <div
          data-testid="admin-walkin-split-card"
          className="xl:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3.5"
        >
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-sky-600" />
              2. Tách nguồn Đơn Online vs. Walk-in / Điện thoại
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Đồng bộ khóa slot theo thời gian thực nhưng tách bạch doanh thu: đơn Walk-in/Điện thoại miễn hoa hồng sàn (0%, thuộc gói SaaS).
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="p-3.5 rounded-xl bg-orange-50/80 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-extrabold text-orange-900 dark:text-orange-200">Nguồn Online Petosory (Thu hoa hồng)</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {walkInSummary.onlineCount || 0} ca • Tổng GTGD: <strong>{formatCurrency(walkInSummary.onlineRevenue || 0)}</strong>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">Hoa hồng sàn</div>
                <div className="font-black text-orange-600 tabular-nums">
                  {formatCurrency(walkInSummary.onlinePlatformCommission || 0)}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 flex items-center justify-between gap-2">
              <div>
                <div className="font-extrabold text-sky-900 dark:text-sky-200">Nguồn Walk-in / Điện thoại (Đồng bộ Slot)</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-300" data-testid="admin-walkin-count-text">
                  {walkInSummary.walkInCount || 0} ca • Doanh thu tại tiệm: <strong>{formatCurrency(walkInSummary.walkInRevenue || 0)}</strong>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">Hoa hồng sàn</div>
                <div className="font-black text-emerald-600 tabular-nums">0 ₫ (SaaS)</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: GROOMER MISTREATMENT / PET PAIN COMPLAINTS MONITORING */}
      <div
        data-testid="admin-groomer-complaints-section"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
      >
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            3. Giám sát Nhân viên Grooming bị Khiếu nại (Làm đau / Đối xử không tốt với thú cưng)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tự động báo động đỏ khi thợ vượt ngưỡng {config.maxComplaintsBeforeAlert || 2} khiếu nại; Admin có quyền cảnh cáo hoặc đình chỉ quyền nhận lịch trên sàn.
          </p>
        </div>

        {/* Groomer Risk Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {groomers.map((g) => {
            const overAlert = (g.complaintCount || 0) >= (config.maxComplaintsBeforeAlert || 2);
            const st = GROOMER_STATUS_META[g.status] || GROOMER_STATUS_META.ACTIVE;
            return (
              <div
                key={g.id}
                data-testid={`admin-groomer-risk-${g.id}`}
                className={`p-3 rounded-xl border space-y-1 ${
                  overAlert || g.status === 'SUSPENDED'
                    ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-extrabold text-slate-900 dark:text-white">{g.fullName}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black border ${st.cls}`}>
                    {st.label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-0.5 text-amber-600 font-bold">
                    <Star className="w-3 h-3 fill-amber-400" /> {Number(g.rating || 5).toFixed(1)}
                  </span>
                  <span className={`font-black ${overAlert ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'}`}>
                    {overAlert ? '🚨 ' : ''}
                    {g.complaintCount || 0} khiếu nại
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Complaints Action List */}
        <div className="space-y-2.5" data-testid="admin-complaints-list">
          {complaints.map((cmp) => (
            <div
              key={cmp.id}
              data-testid={`admin-complaint-card-${cmp.id}`}
              className={`p-4 rounded-xl border space-y-2.5 ${
                cmp.status === 'OPEN'
                  ? 'border-rose-300 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-black text-slate-900 dark:text-white">Thợ: {cmp.groomerName}</span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black">
                    {catLabel(cmp.category)}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Khách báo cáo: <strong>{cmp.customerName}</strong> • {cmp.createdAt}
                  </span>
                </div>
                <span
                  data-testid={`admin-complaint-status-${cmp.id}`}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    cmp.status === 'SUSPENDED'
                      ? 'bg-rose-600 text-white'
                      : cmp.status === 'WARNED'
                      ? 'bg-amber-500 text-white'
                      : cmp.status === 'DISMISSED'
                      ? 'bg-slate-200 text-slate-600'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {cmp.status}
                </span>
              </div>

              <p className="text-slate-700 dark:text-slate-200">{cmp.description}</p>
              {cmp.adminActionNote && (
                <p className="text-[11px] text-slate-500">
                  <strong>Quyết định Admin ({cmp.reviewedBy}):</strong> {cmp.adminActionNote}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  data-testid={`admin-cmp-note-${cmp.id}`}
                  value={cmpNotes[cmp.id] || ''}
                  onChange={(e) => setCmpNotes((prev) => ({ ...prev, [cmp.id]: e.target.value }))}
                  placeholder="Ghi chú quyết định cảnh cáo / đình chỉ thợ..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
                <button
                  type="button"
                  data-testid={`admin-cmp-warn-${cmp.id}`}
                  disabled={busyId === cmp.id}
                  onClick={() => handleComplaintAction(cmp, 'WARN')}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Cảnh cáo
                </button>
                <button
                  type="button"
                  data-testid={`admin-cmp-suspend-${cmp.id}`}
                  disabled={busyId === cmp.id}
                  onClick={() => handleComplaintAction(cmp, 'SUSPEND_GROOMER')}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Đình chỉ thợ
                </button>
                <button
                  type="button"
                  disabled={busyId === cmp.id}
                  onClick={() => handleComplaintAction(cmp, 'DISMISS')}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Đóng
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminSpaSchedulingPanel;
