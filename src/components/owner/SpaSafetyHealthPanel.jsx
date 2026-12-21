import React, { useEffect, useState } from 'react';
import {
  Siren,
  BarChart3,
  Scale,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Award,
  Phone,
  Stethoscope,
  Lock,
  Send,
  Repeat,
  Activity,
} from 'lucide-react';
import {
  spaSafetyHealthService,
  INCIDENT_TYPES,
  INCIDENT_STATUS_META,
  INSURANCE_STATUS_META,
  APPEAL_REQUEST_TYPES,
  APPEAL_STATUS_META,
  SANCTION_TIER_META,
} from '../../services/spaSafetyHealthService';
import { formatCurrency } from '../../utils/helpers';

export const SpaSafetyHealthPanel = ({ bookings = [] }) => {
  const [data, setData] = useState(() => spaSafetyHealthService.getStateSync());
  const [subTab, setSubTab] = useState('incidents'); // 'incidents' | 'health_analytics' | 'appeals'
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState('');

  // SOS Emergency Incident Report Form
  const [incidentType, setIncidentType] = useState('HEATSTROKE');
  const [incPetName, setIncPetName] = useState('Mochi');
  const [incBookingId, setIncBookingId] = useState('');
  const [incDescription, setIncDescription] = useState(
    'Bé có dấu hiệu thở dốc, thân nhiệt tăng nhẹ trong quá trình sấy lông.'
  );
  const [firstAidTaken, setFirstAidTaken] = useState(
    'Đã tắt máy sấy ngay lập tức, chuyển bé ra phòng điều hòa mát 22°C, chườm khăn ẩm vùng bẹn và cho uống nước điện giải.'
  );
  const [nearestVetName, setNearestVetName] = useState('Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu');
  const [nearestVetPhone, setNearestVetPhone] = useState('1900 299 982');
  const [nearestVetAddress, setNearestVetAddress] = useState('55 Trần Quang Diệu, Đống Đa, Hà Nội');
  const [evidenceMediaUrl, setEvidenceMediaUrl] = useState(
    'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=600&q=80'
  );

  // Appeal / Support Ticket Form
  const [requestType, setRequestType] = useState('PENALTY_APPEAL');
  const [targetPenaltyId, setTargetPenaltyId] = useState('');
  const [targetBookingId, setTargetBookingId] = useState('');
  const [appealSubject, setAppealSubject] = useState('Kháng nghị khách đến muộn 45 phút nhưng đánh giá 1 sao sai sự thật');
  const [appealDesc, setAppealDesc] = useState(
    'Biên bản Check-in điện tử và lịch sử chat chứng minh khách đến trễ 45 phút so với lịch hẹn nhưng vẫn yêu cầu ưu tiên ngay, sau đó để lại đánh giá 1 sao. Đề nghị Admin đối chiếu gỡ điểm phạt.'
  );
  const [appealEvidenceUrl, setAppealEvidenceUrl] = useState(
    'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=600&q=80'
  );

  const notify = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5500);
  };

  const loadData = async () => {
    const res = await spaSafetyHealthService.getState('real-pethealth-tqd');
    setData(res);
    if (res?.penalties?.length > 0 && !targetPenaltyId) {
      const firstActive = res.penalties.find((p) => p.status === 'ACTIVE') || res.penalties[0];
      if (firstActive) setTargetPenaltyId(firstActive.id);
    }
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('petosory:spa-safety-updated', handler);
    return () => window.removeEventListener('petosory:spa-safety-updated', handler);
  }, []);

  const handleTriggerIncident = async (e) => {
    e.preventDefault();
    setBusy('incident');
    try {
      const res = await spaSafetyHealthService.createIncident({
        spaId: 'real-pethealth-tqd',
        bookingId: incBookingId || bookings[0]?.id || null,
        petName: incPetName.trim() || 'Mochi',
        incidentType,
        description: incDescription.trim(),
        firstAidTaken: firstAidTaken.trim(),
        nearestVetName: nearestVetName.trim(),
        nearestVetPhone: nearestVetPhone.trim(),
        nearestVetAddress: nearestVetAddress.trim(),
        evidenceMediaUrl: evidenceMediaUrl.trim() || null,
      });
      await loadData();
      notify(
        'success',
        `🚨 Đã kích hoạt Báo cáo Khẩn cấp ${res.incident.incidentCode}! Khách hàng & Đội Trust & Safety Admin đã nhận thông báo ngay lập tức.`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể gửi báo cáo sự cố khẩn cấp.');
    } finally {
      setBusy('');
    }
  };

  const handleSubmitAppeal = async (e) => {
    e.preventDefault();
    setBusy('appeal');
    try {
      const res = await spaSafetyHealthService.submitAppealTicket({
        spaId: 'real-pethealth-tqd',
        requestType,
        targetPenaltyId: targetPenaltyId || null,
        targetBookingId: targetBookingId || bookings[0]?.id || null,
        subject: appealSubject.trim(),
        description: appealDesc.trim(),
        evidenceUrl: appealEvidenceUrl.trim() || null,
      });
      await loadData();
      notify(
        'success',
        `Đã gửi ${res.appeal.ticketCode} kèm bằng chứng tự động liên kết Check-in/Chat lên Admin xem xét!`
      );
    } catch (err) {
      notify('error', err?.message || 'Không thể gửi kháng nghị / Ticket.');
    } finally {
      setBusy('');
    }
  };

  const incidents = data.incidents || [];
  const penalties = data.penalties || [];
  const appeals = data.appeals || [];
  const an = data.analytics || {};
  const tierMeta = SANCTION_TIER_META[an.sanctionTier] || SANCTION_TIER_META.HEALTHY;
  const maxServiceRev = Math.max(1, ...(an.revenueByService || []).map((s) => s.revenue));
  const maxGroomerRev = Math.max(1, ...(an.revenueByGroomer || []).map((g) => g.revenue));

  return (
    <div className="space-y-5 text-xs">
      {toast && (
        <div
          data-testid="spa-safety-toast"
          className={`p-3.5 rounded-2xl border font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-300 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Safety Booking Lock Banner if Admin locked Spa */}
      {an.isBookingLocked && (
        <div
          data-testid="spa-owner-safety-lock-banner"
          className="p-4 rounded-2xl bg-rose-600 text-white font-black flex items-center gap-2.5 shadow-md"
        >
          <Lock className="w-5 h-5 shrink-0" />
          <span>
            Admin Trust &amp; Safety đang tạm đóng nhận lịch đặt mới của cơ sở để xác minh sự cố an toàn thú cưng. Vui lòng phối hợp đầy đủ y tế &amp; chứng từ để mở lại sớm nhất.
          </span>
        </div>
      )}

      {/* Header & Sub-Tabs */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Siren className="w-5 h-5 text-rose-600" />
            An toàn Khẩn cấp (Trust &amp; Safety), Hiệu suất Sức khỏe Spa &amp; Kháng nghị
          </h2>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            Kích hoạt báo cáo khẩn cấp sự cố thú cưng • Theo dõi Tỷ lệ lấp đầy, Doanh thu theo dịch vụ/thợ, Điểm uy tín &amp; Gửi Kháng nghị/Ticket
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'incidents', label: `1. Báo cáo Khẩn cấp (${incidents.length})`, icon: Siren, testId: 'spa-safety-sub-incidents' },
            { id: 'health_analytics', label: `2. Hiệu suất & Sức khỏe (${an.healthScore ?? 96}đ)`, icon: BarChart3, testId: 'spa-safety-sub-health' },
            { id: 'appeals', label: `3. Kháng nghị & Ticket (${appeals.length})`, icon: Scale, testId: 'spa-safety-sub-appeals' },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={t.testId}
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  subTab === t.id
                    ? t.id === 'incidents'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== SUB-TAB 1: EMERGENCY INCIDENT REPORT (SOS) ==================== */}
      {subTab === 'incidents' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleTriggerIncident}
            className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border-2 border-rose-200 dark:border-rose-900 p-5 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-black text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
              <Siren className="w-4 h-4 text-rose-600" />
              Kích hoạt Nút Báo cáo Sự cố An toàn Khẩn cấp (SOS)
            </h3>
            <p className="text-[11px] text-slate-500">
              Gửi thông báo khẩn cấp tức thì tới <strong>Chủ thú cưng</strong> và <strong>Đội Trust &amp; Safety Admin</strong> kèm sơ cứu &amp; thông tin thú y gần nhất.
            </p>

            {/* Quick Incident Type Pills */}
            <div className="flex flex-wrap gap-1.5">
              {INCIDENT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`spa-inc-type-${t.id}`}
                  onClick={() => setIncidentType(t.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border cursor-pointer ${
                    incidentType === t.id
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-rose-50/50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-rose-200 dark:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                data-testid="spa-inc-pet"
                value={incPetName}
                onChange={(e) => setIncPetName(e.target.value)}
                placeholder="Tên bé gặp sự cố (VD: Mochi)"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              />
              <select
                data-testid="spa-inc-booking"
                value={incBookingId}
                onChange={(e) => setIncBookingId(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
              >
                <option value="">Chọn lịch hẹn liên quan (tuỳ chọn)</option>
                {bookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bookingCode || b.id} • Bé {b.petName} ({b.contactName})
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={2}
              required
              data-testid="spa-inc-desc"
              value={incDescription}
              onChange={(e) => setIncDescription(e.target.value)}
              placeholder="Mô tả ngắn gọn tình huống xảy ra..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            <textarea
              rows={2}
              required
              data-testid="spa-inc-firstaid"
              value={firstAidTaken}
              onChange={(e) => setFirstAidTaken(e.target.value)}
              placeholder="Biện pháp sơ cứu đã thực hiện ngay lập tức..."
              className="w-full rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50/40 dark:bg-slate-900 px-3 py-2 font-semibold"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                data-testid="spa-inc-vet-name"
                value={nearestVetName}
                onChange={(e) => setNearestVetName(e.target.value)}
                placeholder="Tên phòng khám thú y gần nhất đã liên hệ"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              />
              <input
                type="text"
                data-testid="spa-inc-vet-phone"
                value={nearestVetPhone}
                onChange={(e) => setNearestVetPhone(e.target.value)}
                placeholder="Hotline phòng khám thú y"
                className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-mono font-bold"
              />
            </div>

            <input
              type="text"
              value={nearestVetAddress}
              onChange={(e) => setNearestVetAddress(e.target.value)}
              placeholder="Địa chỉ phòng khám thú y gần nhất"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            <input
              type="url"
              data-testid="spa-inc-evidence"
              value={evidenceMediaUrl}
              onChange={(e) => setEvidenceMediaUrl(e.target.value)}
              placeholder="Link ảnh / video bằng chứng hiện trường"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            <button
              type="submit"
              data-testid="spa-inc-submit-btn"
              disabled={busy === 'incident'}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              <Siren className="w-4 h-4" />
              KÍCH HOẠT BÁO CÁO SỰ CỐ KHẨN CẤP NGAY
            </button>
          </form>

          {/* Incident History */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Hồ sơ Sự cố An toàn đã kích hoạt ({incidents.length})
            </h3>
            {incidents.length === 0 ? (
              <p className="text-slate-400 py-8 text-center">Chưa có sự cố an toàn nào được ghi nhận — Rất tốt!</p>
            ) : (
              incidents.map((inc) => {
                const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.ALERT_TRIGGERED;
                const insSt = INSURANCE_STATUS_META[inc.insuranceStatus] || INSURANCE_STATUS_META.NONE;
                return (
                  <div
                    key={inc.id}
                    data-testid={`spa-inc-card-${inc.id}`}
                    className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/30 dark:bg-rose-950/20 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-black text-rose-700 dark:text-rose-300">
                        {inc.incidentCode} • Bé {inc.petName} ({inc.customerName})
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      Sơ cứu: {inc.firstAidTaken}
                    </p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <Stethoscope className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>
                        Thú y liên hệ: <strong>{inc.nearestVetName}</strong> (<Phone className="w-3 h-3 inline" /> {inc.nearestVetPhone})
                      </span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className={`px-2 py-0.5 rounded-full font-bold ${insSt.cls}`}>
                        {insSt.label}
                        {inc.insuranceClaimCode ? ` (${inc.insuranceClaimCode})` : ''}
                      </span>
                      {inc.compensationAmount > 0 && (
                        <span className="font-black text-purple-700 dark:text-purple-300">
                          Bồi thường: {formatCurrency(inc.compensationAmount)}
                        </span>
                      )}
                      {inc.spaBookingLocked && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-black">
                          🔒 Đang khóa lịch mới
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: SPA PERFORMANCE ANALYTICS & HEALTH SCORE ==================== */}
      {subTab === 'health_analytics' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-sky-600" /> Tỷ lệ lấp đầy lịch (Utilization)
              </span>
              <p data-testid="spa-kpi-utilization" className="text-2xl font-black text-sky-600 mt-1 tabular-nums">
                {an.utilizationRatePct ?? 78}%
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                <Repeat className="w-3.5 h-3.5 text-purple-600" /> Tỷ lệ khách quay lại
              </span>
              <p data-testid="spa-kpi-repeat-rate" className="text-2xl font-black text-purple-600 mt-1 tabular-nums">
                {an.repeatCustomerRatePct ?? 64}%
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1">
                <Award className="w-3.5 h-3.5 text-emerald-600" /> Điểm uy tín / Sức khỏe Spa
              </span>
              <p data-testid="spa-kpi-health-score" className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
                {an.healthScore ?? 96}/100
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Xếp hạng / Chế tài hiện tại</span>
              <div className="mt-1.5">
                <span
                  data-testid="spa-kpi-sanction-badge"
                  className={`inline-block px-2.5 py-1 rounded-xl text-[11px] font-black ${tierMeta.cls}`}
                >
                  {tierMeta.label}
                </span>
              </div>
            </div>
          </div>

          {/* Revenue by Service & Revenue by Groomer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Doanh thu theo Nhóm Dịch vụ
              </h3>
              {(an.revenueByService || []).map((s, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between font-bold text-slate-700 dark:text-slate-200">
                    <span className="truncate pr-2">{s.name}</span>
                    <span className="text-orange-600 tabular-nums shrink-0">{formatCurrency(s.revenue)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                      style={{ width: `${Math.max(8, Math.round((s.revenue / maxServiceRev) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Doanh thu đóng góp theo Thợ Groomer
              </h3>
              {(an.revenueByGroomer || []).map((g, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between font-bold text-slate-700 dark:text-slate-200">
                    <span className="truncate pr-2">{g.groomerName}</span>
                    <span className="text-purple-600 tabular-nums shrink-0">{formatCurrency(g.revenue)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-purple-600 to-indigo-400"
                      style={{ width: `${Math.max(10, Math.round((g.revenue / maxGroomerRev) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Penalty Ledger */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-2.5 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              Lịch sử Điểm phạt Vận hành ({penalties.length} bản ghi • Đang trừ: -{an.activePenaltyPoints || 0}đ)
            </h3>
            {penalties.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">Spa chưa bị ghi nhận điểm phạt nào!</p>
            ) : (
              penalties.map((p) => (
                <div
                  key={p.id}
                  data-testid={`spa-penalty-row-${p.id}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-black text-slate-900 dark:text-white">
                      [{p.category}] -{p.pointsDeducted} điểm — {p.reason}
                    </p>
                    <p className="text-[11px] text-slate-500">Ghi nhận lúc {p.createdAt} bởi {p.createdBy}</p>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      p.status === 'REVERSED_BY_APPEAL'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {p.status === 'REVERSED_BY_APPEAL' ? '✓ Đã gỡ phạt qua kháng nghị' : 'Đang hiệu lực'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: APPEALS & SUPPORT TICKETS ==================== */}
      {subTab === 'appeals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleSubmitAppeal}
            className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-purple-600" />
              Gửi Đơn Kháng nghị / Ticket Hỗ trợ lên Admin
            </h3>
            <p className="text-[11px] text-slate-500">
              Hệ thống tự động đính kèm lịch sử Check-in, Chat &amp; Biên bản điện tử của ca hẹn liên quan để Admin đối chiếu khách quan.
            </p>
            <select
              data-testid="spa-appeal-type"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            >
              {APPEAL_REQUEST_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            {penalties.filter((p) => p.status === 'ACTIVE').length > 0 && (
              <select
                data-testid="spa-appeal-penalty-select"
                value={targetPenaltyId}
                onChange={(e) => setTargetPenaltyId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
              >
                <option value="">Chọn điểm phạt muốn kháng nghị gỡ...</option>
                {penalties
                  .filter((p) => p.status === 'ACTIVE')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      -{p.pointsDeducted}đ: {p.reason}
                    </option>
                  ))}
              </select>
            )}

            <select
              data-testid="spa-appeal-booking-select"
              value={targetBookingId}
              onChange={(e) => setTargetBookingId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
            >
              <option value="">Đính kèm lịch sử Check-in/Chat của ca hẹn...</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bookingCode || b.id} • Bé {b.petName} ({b.bookingTime} {b.bookingDate})
                </option>
              ))}
            </select>

            <input
              type="text"
              required
              data-testid="spa-appeal-subject"
              value={appealSubject}
              onChange={(e) => setAppealSubject(e.target.value)}
              placeholder="Tiêu đề đơn kháng nghị / yêu cầu hỗ trợ"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
            />

            <textarea
              rows={3}
              required
              data-testid="spa-appeal-desc"
              value={appealDesc}
              onChange={(e) => setAppealDesc(e.target.value)}
              placeholder="Trình bày chi tiết bằng chứng (khách đến muộn quá giờ, biên bản đã ký...)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            <input
              type="url"
              data-testid="spa-appeal-evidence"
              value={appealEvidenceUrl}
              onChange={(e) => setAppealEvidenceUrl(e.target.value)}
              placeholder="Link ảnh chụp camera / biên bản đối chứng"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />

            <button
              type="submit"
              data-testid="spa-appeal-submit-btn"
              disabled={busy === 'appeal'}
              className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Gửi Kháng nghị / Ticket lên Admin
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              Danh sách Đơn Kháng nghị &amp; Ticket đã gửi ({appeals.length})
            </h3>
            {appeals.length === 0 ? (
              <p className="text-slate-400 py-8 text-center">Chưa có đơn kháng nghị hoặc Ticket hỗ trợ nào.</p>
            ) : (
              appeals.map((a) => {
                const st = APPEAL_STATUS_META[a.status] || APPEAL_STATUS_META.OPEN;
                return (
                  <div
                    key={a.id}
                    data-testid={`spa-appeal-row-${a.id}`}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-black text-purple-700 dark:text-purple-300">
                        {a.ticketCode} • {a.subject}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">{a.description}</p>
                    {a.adminDecisionNote && (
                      <p className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 text-emerald-800 dark:text-emerald-200 font-bold text-[11px]">
                        Kết luận Admin ({a.resolvedAt}): {a.adminDecisionNote}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SpaSafetyHealthPanel;
