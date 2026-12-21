import React, { useEffect, useState } from 'react';
import {
  Siren,
  Lock,
  Unlock,
  ShieldCheck,
  Scale,
  Award,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileSearch,
  PlusCircle,
} from 'lucide-react';
import {
  spaSafetyHealthService,
  INCIDENT_TYPES,
  INCIDENT_STATUS_META,
  INSURANCE_STATUS_META,
  APPEAL_STATUS_META,
  SANCTION_TIER_META,
} from '../../services/spaSafetyHealthService';
import { formatCurrency } from '../../utils/helpers';

export const AdminSpaSafetyHealthPanel = ({ onNotify }) => {
  const [data, setData] = useState(() => spaSafetyHealthService.getStateSync());
  const [busyId, setBusyId] = useState('');

  // Penalty assignment form (to test & operate automated tiered sanctions)
  const [penPoints, setPenPoints] = useState('15');
  const [penReason, setPenReason] = useState('Khách phản ánh trễ lịch / đánh giá 1 sao cần đối chiếu');

  // Insurance compensation input keyed by incidentId
  const [compInputs, setCompInputs] = useState({});

  const loadData = async () => {
    const res = await spaSafetyHealthService.getState('real-pethealth-tqd');
    setData(res);
  };

  useEffect(() => {
    loadData();
    const handler = () => loadData();
    window.addEventListener('petosory:spa-safety-updated', handler);
    return () => window.removeEventListener('petosory:spa-safety-updated', handler);
  }, []);

  const handleIncidentAction = async (inc, payload, successMsg) => {
    setBusyId(`inc-${inc.id}`);
    try {
      await spaSafetyHealthService.adminManageIncident(inc.id, payload);
      await loadData();
      onNotify?.('success', successMsg);
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật xử lý sự cố.');
    } finally {
      setBusyId('');
    }
  };

  const handleAddPenalty = async (e) => {
    e.preventDefault();
    setBusyId('add-pen');
    try {
      const res = await spaSafetyHealthService.adminAddPenalty({
        spaId: 'real-pethealth-tqd',
        category: 'UNFAIR_REVIEW_DISPUTE',
        pointsDeducted: Number(penPoints) || 15,
        reason: penReason.trim(),
      });
      await loadData();
      onNotify?.(
        'info',
        `Đã ghi nhận -${res.penalty.pointsDeducted}đ uy tín → Điểm Sức khỏe Spa còn ${res.analytics.healthScore}/100 (${res.analytics.sanctionTier})!`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể ghi nhận điểm phạt.');
    } finally {
      setBusyId('');
    }
  };

  const handleResolveAppeal = async (apl, decision) => {
    setBusyId(`apl-${apl.id}-${decision}`);
    try {
      const res = await spaSafetyHealthService.adminResolveAppeal(apl.id, { decision });
      await loadData();
      onNotify?.(
        'success',
        decision === 'APPROVED_REVERSED'
          ? `Đã chấp nhận kháng nghị ${apl.ticketCode}, gỡ phạt và khôi phục Điểm Sức khỏe Spa lên ${res.analytics.healthScore}/100!`
          : `Đã từ chối kháng nghị ${apl.ticketCode}.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể duyệt đơn kháng nghị.');
    } finally {
      setBusyId('');
    }
  };

  const incidents = data.incidents || [];
  const penalties = data.penalties || [];
  const appeals = data.appeals || [];
  const an = data.analytics || {};
  const tierMeta = SANCTION_TIER_META[an.sanctionTier] || SANCTION_TIER_META.HEALTHY;

  return (
    <div className="space-y-5 text-xs">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200 dark:border-rose-900 shadow-xs">
          <span className="text-[11px] font-bold text-rose-600 uppercase">Sự cố Khẩn Trust &amp; Safety</span>
          <p data-testid="admin-safety-inc-count" className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            {incidents.filter((i) => i.status !== 'RESOLVED').length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Điểm Uy tín Spa (Tự động)</span>
          <p data-testid="admin-spa-health-score" className="text-2xl font-black text-emerald-600 mt-1 tabular-nums">
            {an.healthScore ?? 96}/100
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Huy hiệu / Chế tài Bậc</span>
          <div className="mt-1">
            <span
              data-testid="admin-spa-sanction-tier"
              className={`inline-block px-2.5 py-0.5 rounded-lg text-[10.5px] font-black ${tierMeta.cls}`}
            >
              {tierMeta.label}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Kháng nghị / Ticket chờ duyệt</span>
          <p className="text-2xl font-black text-purple-600 mt-1 tabular-nums">
            {appeals.filter((a) => a.status === 'OPEN' || a.status === 'UNDER_REVIEW').length}
          </p>
        </div>
      </div>

      {/* 1. HIGH-PRIORITY TRUST & SAFETY EMERGENCY INCIDENTS */}
      <div
        data-testid="admin-trust-safety-queue"
        className="bg-white dark:bg-slate-800 rounded-2xl border-2 border-rose-200 dark:border-rose-900 p-5 space-y-3.5 shadow-xs"
      >
        <div>
          <h3 className="text-sm font-black text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <Siren className="w-4 h-4 text-rose-600" />
            Trung tâm Xử lý Sự cố Khẩn cấp Trust &amp; Safety ({incidents.length})
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tạm đóng lịch đặt mới của Spa trong thời gian xác minh • Kích hoạt đối tác Bảo hiểm Thú cưng • Kết nối pháp lý &amp; y tế giữa hai bên.
          </p>
        </div>

        {incidents.length === 0 ? (
          <p className="text-slate-400 py-5 text-center">Không có cảnh báo sự cố khẩn cấp nào.</p>
        ) : (
          incidents.map((inc) => {
            const typeObj = INCIDENT_TYPES.find((t) => t.id === inc.incidentType);
            const st = INCIDENT_STATUS_META[inc.status] || INCIDENT_STATUS_META.ALERT_TRIGGERED;
            const insSt = INSURANCE_STATUS_META[inc.insuranceStatus] || INSURANCE_STATUS_META.NONE;
            const compVal = compInputs[inc.id] ?? '3500000';
            return (
              <div
                key={inc.id}
                data-testid={`admin-inc-row-${inc.id}`}
                className="p-4 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/35 dark:bg-rose-950/20 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-black text-rose-700 dark:text-rose-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-rose-200">
                      {inc.incidentCode}
                    </span>
                    <span className="font-black text-slate-900 dark:text-white">
                      [{typeObj?.label || inc.incidentType}] {inc.spaName} • Bé {inc.petName} (Khách: {inc.customerName})
                    </span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                    {st.label}
                  </span>
                </div>

                <p className="text-[11px] text-slate-700 dark:text-slate-200">
                  <strong>Sơ cứu:</strong> {inc.firstAidTaken} • <strong>Thú y liên hệ:</strong> {inc.nearestVetName} ({inc.nearestVetPhone})
                </p>

                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className={`px-2 py-0.5 rounded-full font-bold ${insSt.cls}`}>
                    {insSt.label}
                    {inc.insuranceClaimCode ? ` • ${inc.insuranceClaimCode}` : ''}
                  </span>
                  {inc.compensationAmount > 0 && (
                    <strong className="text-purple-700 dark:text-purple-300">
                      Bồi thường: {formatCurrency(inc.compensationAmount)}
                    </strong>
                  )}
                  <span
                    data-testid={`admin-inc-lock-badge-${inc.id}`}
                    className={`px-2 py-0.5 rounded-full font-black ${
                      inc.spaBookingLocked ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {inc.spaBookingLocked ? '🔒 Đang khóa lịch đặt mới Spa' : 'Đang mở lịch đặt'}
                  </span>
                </div>

                {/* Admin Trust & Safety Action Bar */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-rose-200/70 dark:border-rose-900">
                  <button
                    type="button"
                    data-testid={`admin-inc-lock-btn-${inc.id}`}
                    disabled={busyId === `inc-${inc.id}`}
                    onClick={() =>
                      handleIncidentAction(
                        inc,
                        {
                          lockSpaBookings: !inc.spaBookingLocked,
                          status: !inc.spaBookingLocked ? 'TRUST_SAFETY_ACTIVE' : inc.status,
                        },
                        !inc.spaBookingLocked
                          ? `🔒 Đã tạm đóng lịch đặt mới của ${inc.spaName} để xác minh sự cố ${inc.incidentCode}!`
                          : `🔓 Đã mở lại quyền nhận lịch đặt mới của ${inc.spaName}!`
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                      inc.spaBookingLocked ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {inc.spaBookingLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {inc.spaBookingLocked ? 'Mở lại nhận lịch Spa' : 'Tạm đóng lịch đặt mới Spa'}
                  </button>

                  <input
                    type="number"
                    step="500000"
                    data-testid={`admin-inc-comp-input-${inc.id}`}
                    value={compVal}
                    onChange={(e) => setCompInputs((prev) => ({ ...prev, [inc.id]: e.target.value }))}
                    className="w-28 rounded-xl border border-purple-300 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold text-purple-700"
                    title="Mức bồi thường bảo hiểm dự kiến (₫)"
                  />

                  <button
                    type="button"
                    data-testid={`admin-inc-insurance-btn-${inc.id}`}
                    disabled={busyId === `inc-${inc.id}`}
                    onClick={() =>
                      handleIncidentAction(
                        inc,
                        {
                          activateInsurance: true,
                          insuranceStatus: 'APPROVED',
                          compensationAmount: Number(compVal) || 3500000,
                          customerGuidance: `Đội Trust & Safety đã kích hoạt Bảo hiểm Thú cưng (${data.config?.insurancePartnerName}) với mức dự chi ${formatCurrency(Number(compVal) || 3500000)} và kết nối trực tiếp với ${inc.nearestVetName}.`,
                        },
                        `🛡️ Đã kích hoạt đối tác Bảo hiểm Thú cưng & duyệt mức bồi thường ${formatCurrency(Number(compVal) || 3500000)}!`
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Kích hoạt Bảo hiểm &amp; Bồi thường
                  </button>

                  {inc.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      data-testid={`admin-inc-resolve-btn-${inc.id}`}
                      disabled={busyId === `inc-${inc.id}`}
                      onClick={() =>
                        handleIncidentAction(
                          inc,
                          {
                            status: 'RESOLVED',
                            adminNotes: 'Đã kết nối pháp lý/y tế giữa 2 bên, bé ổn định sức khỏe & hoàn tất chi trả bảo hiểm.',
                          },
                          `✓ Đã đóng hồ sơ sự cố ${inc.incidentCode} và mở lại lịch nhận khách an toàn!`
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Hoàn tất xử lý &amp; Mở lại Spa
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 2. AUTOMATED HEALTH SCORE, TIERED SANCTIONS & PENALTY ASSIGNMENT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleAddPenalty}
          className="lg:col-span-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-500" />
            Ghi nhận Điểm phạt &amp; Kích hoạt Chế tài theo Bậc
          </h3>
          <p className="text-[11px] text-slate-500">
            Ngưỡng tự động: ≥90đ = <strong>Top Rated Spa</strong> • &lt;80đ = Cảnh cáo Bậc 1 • &lt;65đ = Giảm hiển thị Bậc 2 • &lt;50đ = Đình chỉ Bậc 3.
          </p>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min="1"
              max="50"
              data-testid="admin-pen-points"
              value={penPoints}
              onChange={(e) => setPenPoints(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2 font-black text-rose-600 text-center"
            />
            <input
              type="text"
              required
              data-testid="admin-pen-reason"
              value={penReason}
              onChange={(e) => setPenReason(e.target.value)}
              placeholder="Lý do trừ điểm uy tín..."
              className="col-span-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 py-2"
            />
          </div>
          <button
            type="submit"
            data-testid="admin-pen-submit-btn"
            disabled={busyId === 'add-pen'}
            className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Ghi nhận điểm phạt (Tự động hạ bậc / gỡ Top Rated)
          </button>

          {penalties.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-700">
              {penalties.map((p) => (
                <div
                  key={p.id}
                  data-testid={`admin-pen-row-${p.id}`}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="truncate font-semibold">
                    -{p.pointsDeducted}đ: {p.reason}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-black shrink-0 ${
                      p.status === 'REVERSED_BY_APPEAL'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* 3. APPEALS & SUPPORT TICKETS REVIEW WITH AUTO-LINKED CHECK-IN / CHAT EVIDENCE */}
        <div
          data-testid="admin-appeals-queue"
          className="lg:col-span-7 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3 shadow-xs"
        >
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-purple-600" />
            Duyệt Đơn Kháng nghị &amp; Ticket (Đối chiếu Check-in, Chat &amp; Biên bản điện tử) ({appeals.length})
          </h3>
          {appeals.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">Chưa có đơn kháng nghị hoặc Ticket hỗ trợ nào từ Spa.</p>
          ) : (
            appeals.map((apl) => {
              const st = APPEAL_STATUS_META[apl.status] || APPEAL_STATUS_META.OPEN;
              const snap = apl.linkedEvidenceSnapshot || {};
              return (
                <div
                  key={apl.id}
                  data-testid={`admin-appeal-row-${apl.id}`}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-black text-purple-700 dark:text-purple-300">
                      {apl.ticketCode} • {apl.subject}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 dark:text-slate-200">{apl.description}</p>

                  {/* Auto-pulled Immutable Evidence Snapshot */}
                  <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-[10.5px] text-sky-900 dark:text-sky-200 flex flex-wrap items-center gap-3">
                    <span className="font-black inline-flex items-center gap-1">
                      <FileSearch className="w-3.5 h-3.5" /> Đối chiếu hệ thống:
                    </span>
                    <span>Ca hẹn: <strong>{snap.bookingCode || 'Không gắn'}</strong></span>
                    <span>Lịch chuẩn: <strong>{snap.bookingScheduledTime || '—'}</strong></span>
                    <span>Biên bản Check-in: <strong>{snap.checkinWaiverSigned ? `✓ Đã ký (${snap.checkinSignedAt})` : 'Chưa ký'}</strong></span>
                    <span>Tin nhắn Chat lưu trữ: <strong>{snap.chatMessagesCount || 0}</strong></span>
                  </div>

                  {apl.adminDecisionNote ? (
                    <p
                      data-testid={`admin-appeal-decision-${apl.id}`}
                      className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 font-black text-[11px]"
                    >
                      Phán quyết Admin ({apl.resolvedAt}): {apl.adminDecisionNote}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        data-testid={`admin-appeal-approve-${apl.id}`}
                        disabled={busyId === `apl-${apl.id}-APPROVED_REVERSED`}
                        onClick={() => handleResolveAppeal(apl, 'APPROVED_REVERSED')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Chấp nhận kháng nghị (Gỡ phạt &amp; Phục hồi điểm)
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-appeal-reject-${apl.id}`}
                        disabled={busyId === `apl-${apl.id}-REJECTED`}
                        onClick={() => handleResolveAppeal(apl, 'REJECTED')}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Từ chối kháng nghị
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminSpaSafetyHealthPanel;
