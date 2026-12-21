import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileCheck2,
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Ban,
  Award,
  RefreshCw,
  Video,
  Building2,
  ShieldAlert,
  Sliders,
  ShieldCheck,
  ClipboardList,
  Search,
  Save,
} from 'lucide-react';
import {
  spaProfileService,
  SPA_KYC_STATUS_META,
  INSPECTION_METHODS,
  BRANCH_MEDIA_CATEGORIES,
  MEDIA_REJECT_PRESETS,
  SPA_SUB_ACCOUNT_ROLES,
  computeBranchEffectiveSlotCap,
  computeTotalHotelCages,
} from '../../services/spaProfileService';

const mediaCatLabel = (id) =>
  BRANCH_MEDIA_CATEGORIES.find((c) => c.id === id)?.label || id;

export const AdminSpaKycMediaPanel = ({ mode = 'kyc_review', onNotify }) => {
  const [stateData, setStateData] = useState(() => spaProfileService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Per-profile inspection controls
  const [inspectMethods, setInspectMethods] = useState({});
  const [verifiedChecks, setVerifiedChecks] = useState({});
  const [kycNotes, setKycNotes] = useState({});

  // Per-media rejection notes
  const [mediaNotes, setMediaNotes] = useState({});

  // Admin Capacity Governance edits & Audit Log filters
  const [capOverrides, setCapOverrides] = useState({});
  const [auditRoleFilter, setAuditRoleFilter] = useState('ALL');
  const [auditQuery, setAuditQuery] = useState('');

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaProfileService.getState();
      if (data) setStateData(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-profiles-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-profiles-updated', onUpd);
  }, [loadState]);

  const profiles = useMemo(() => stateData?.profiles || [], [stateData]);
  const branches = useMemo(() => stateData?.branches || [], [stateData]);
  const media = useMemo(() => stateData?.media || [], [stateData]);
  const capacities = useMemo(() => stateData?.capacities || [], [stateData]);
  const subAccounts = useMemo(() => stateData?.subAccounts || [], [stateData]);
  const auditLogs = useMemo(() => stateData?.auditLogs || [], [stateData]);
  const slotCapacitySnapshot = useMemo(() => stateData?.slotCapacitySnapshot || {}, [stateData]);

  const capacityByBranchId = useMemo(() => {
    const m = new Map();
    capacities.forEach((c) => m.set(c.branchId, c));
    return m;
  }, [capacities]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return auditLogs.filter((log) => {
      if (auditRoleFilter !== 'ALL' && log.staffRole !== auditRoleFilter) return false;
      if (!q) return true;
      const hay = [log.actorName, log.subAccountId, log.staffRole, log.action, log.targetId, log.detail]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [auditLogs, auditRoleFilter, auditQuery]);

  const branchNameMap = useMemo(() => {
    const m = new Map();
    branches.forEach((b) => m.set(b.id, b.branchName));
    return m;
  }, [branches]);

  const sortedBranches = useMemo(() => {
    const rank = { FLAGGED_OFF_PLATFORM: 0, PENDING_REVIEW: 1, APPROVED: 2 };
    return [...branches].sort(
      (a, b) => (rank[a.contentModerationStatus] ?? 9) - (rank[b.contentModerationStatus] ?? 9)
    );
  }, [branches]);

  const sortedMedia = useMemo(() => {
    const rank = { PENDING: 0, REJECTED: 1, APPROVED: 2 };
    return [...media].sort((a, b) => {
      const r = (rank[a.moderationStatus] ?? 9) - (rank[b.moderationStatus] ?? 9);
      if (r !== 0) return r;
      return (b.violationFlags?.length || 0) - (a.violationFlags?.length || 0);
    });
  }, [media]);

  const handleReviewKyc = async (prof, decision) => {
    setBusyId(prof.id);
    try {
      const inspectionMethod = inspectMethods[prof.id] || prof.inspectionMethod || 'VIDEO_CALL';
      const verifiedBadge =
        verifiedChecks[prof.id] !== undefined ? Boolean(verifiedChecks[prof.id]) : true;
      await spaProfileService.adminReviewKyc(prof.id, {
        decision,
        inspectionMethod,
        verifiedBadge: decision === 'APPROVE' ? verifiedBadge : false,
        adminNote: (kycNotes[prof.id] || '').trim(),
      });
      await loadState();
      const msgs = {
        APPROVE: `Đã duyệt mở bán "${prof.brandName}"${verifiedBadge ? ' & gắn nhãn Spa Xác Thực' : ''}!`,
        NEEDS_REVISION: `Đã gửi yêu cầu bổ sung hồ sơ KYC cho "${prof.brandName}".`,
        REJECT: `Đã từ chối hồ sơ pháp lý của "${prof.brandName}".`,
        SUSPEND: `Đã tạm đình chỉ hoạt động "${prof.brandName}" do vi phạm điều kiện an toàn!`,
      };
      onNotify?.(decision === 'APPROVE' ? 'success' : 'info', msgs[decision] || 'Đã cập nhật KYC.');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể xử lý thẩm định KYC.');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateBranch = async (branch, decision) => {
    setBusyId(branch.id);
    try {
      await spaProfileService.adminModerateBranch(branch.id, { decision });
      await loadState();
      onNotify?.(
        decision === 'APPROVE' ? 'success' : 'info',
        decision === 'APPROVE'
          ? `Đã phê duyệt nội dung chi nhánh "${branch.branchName}".`
          : `Đã ẩn mô tả vi phạm của chi nhánh "${branch.branchName}".`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể hậu kiểm chi nhánh.');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateMedia = async (item, decision) => {
    setBusyId(item.id);
    try {
      await spaProfileService.adminModerateMedia(item.id, {
        decision,
        adminNote: (mediaNotes[item.id] || '').trim(),
      });
      await loadState();
      onNotify?.(
        decision === 'APPROVE' ? 'success' : 'info',
        decision === 'APPROVE'
          ? `Đã duyệt hiển thị ảnh "${item.title}" tới khách hàng!`
          : `Đã chặn ảnh vi phạm "${item.title}" khỏi trang hiển thị khách hàng.`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể duyệt hình ảnh cơ sở.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAdminCapacity = async (branch, baseCap) => {
    setBusyId(branch.id);
    try {
      const ov = capOverrides[branch.id] || {};
      const autoCloseFullSlots =
        ov.autoCloseFullSlots !== undefined
          ? Boolean(ov.autoCloseFullSlots)
          : baseCap?.autoCloseFullSlots !== false;
      const rawMax =
        ov.adminMaxSlotCap !== undefined
          ? ov.adminMaxSlotCap
          : baseCap?.adminMaxSlotCap ?? '';
      const adminMaxSlotCap =
        rawMax === '' || rawMax === null ? null : Math.max(1, Number(rawMax) || 1);

      const res = await spaProfileService.updateBranchCapacity(branch.id, {
        groomingTables: baseCap?.groomingTables ?? 2,
        bathTubs: baseCap?.bathTubs ?? 2,
        standardCages: baseCap?.standardCages ?? 6,
        vipGlassRooms: baseCap?.vipGlassRooms ?? 2,
        catZoneCages: baseCap?.catZoneCages ?? 2,
        openHour: baseCap?.openHour || '08:00',
        closeHour: baseCap?.closeHour || '20:30',
        autoCloseFullSlots,
        adminMaxSlotCap,
      });
      await loadState();
      onNotify?.(
        'success',
        `Đã lưu ngưỡng hệ thống cho "${branch.branchName}" (${res.effectiveSlotCap} bé/slot • Tự đóng kín chỗ: ${autoCloseFullSlots ? 'BẬT' : 'TẮT'}).`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể cập nhật ngưỡng chống quá tải.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5" data-testid={`admin-spa-panel-${mode}`}>
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ hồ sơ Spa</span>
        </button>
      </div>

      {/* ===================== MODE 1: KYC LEGAL, GROOMING CERTS & SPA XÁC THỰC ===================== */}
      {mode === 'kyc_review' && (
        <div className="space-y-4">
          {profiles.map((p) => {
            const st = SPA_KYC_STATUS_META[p.kycStatus] || SPA_KYC_STATUS_META.PENDING_REVIEW;
            const currentMethod = inspectMethods[p.id] || p.inspectionMethod || 'VIDEO_CALL';
            const checkedVerified =
              verifiedChecks[p.id] !== undefined ? Boolean(verifiedChecks[p.id]) : true;

            return (
              <div
                key={p.id}
                data-testid={`admin-spa-kyc-card-${p.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <FileCheck2 className="w-4 h-4 text-purple-600" />
                        <span>{p.brandName}</span>
                      </h3>
                      <span
                        data-testid={`admin-spa-kyc-status-${p.id}`}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${st.cls}`}
                      >
                        {st.label}
                      </span>
                      {p.verifiedBadge && (
                        <span
                          data-testid={`admin-spa-verified-badge-${p.id}`}
                          className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black inline-flex items-center gap-1"
                        >
                          <Award className="w-3 h-3" />
                          Spa Xác Thực
                        </span>
                      )}
                    </div>
                    <p className="text-slate-500 mt-0.5">
                      Chủ cơ sở: <strong>{p.ownerFullName}</strong> ({p.ownerEmail}) • Nộp lúc: {p.createdAt}
                    </p>
                  </div>
                </div>

                {/* Dossier Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-black uppercase text-slate-400">Pháp lý &amp; GPKD</div>
                    <div>
                      CCCD: <strong className="font-mono">{p.cccdNumber}</strong> ({p.cccdDocName})
                    </div>
                    <div>
                      GPKD: <strong className="font-mono">{p.businessLicenseNo}</strong> ({p.businessLicenseDocName})
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-black uppercase text-slate-400">Ngân hàng chính chủ</div>
                    <div>{p.bankName}</div>
                    <div>
                      STK: <strong className="font-mono">{p.bankAccountNo}</strong> — <strong>{p.bankAccountHolder}</strong>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10.5px] font-black uppercase text-slate-400">Chứng chỉ Grooming &amp; Vệ sinh</div>
                    <div>
                      Thợ chính: <strong>{p.leadGroomerName}</strong> • Mã: <strong className="font-mono">{p.groomingCertNo}</strong>
                    </div>
                    <div>
                      Khách sạn Pet: <strong>{p.hasPetHotel ? 'Có' : 'Không'}</strong>
                      {p.hasPetHotel && (
                        <> • VSAT: <strong className="font-mono">{p.hygieneCertNo}</strong> ({p.vaccinationLogDocName})</>
                      )}
                    </div>
                  </div>
                </div>

                {p.adminNote && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900 px-3 py-2 rounded-xl">
                    <strong>Ghi chú thẩm định ({p.reviewedBy} • {p.reviewedAt}):</strong> {p.adminNote}
                  </div>
                )}

                {/* Inspection Controls */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-purple-600 shrink-0" />
                      <select
                        data-testid={`admin-spa-inspect-${p.id}`}
                        value={currentMethod}
                        onChange={(e) =>
                          setInspectMethods((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                      >
                        {INSPECTION_METHODS.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 font-bold text-sky-900 dark:text-sky-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid={`admin-spa-verified-chk-${p.id}`}
                        checked={checkedVerified}
                        onChange={(e) =>
                          setVerifiedChecks((prev) => ({ ...prev, [p.id]: e.target.checked }))
                        }
                        className="w-4 h-4 accent-sky-600 cursor-pointer"
                      />
                      <span>Gắn nhãn uy tín “Spa Xác Thực” khi duyệt mở bán</span>
                    </label>
                  </div>

                  <input
                    type="text"
                    data-testid={`admin-spa-kyc-note-${p.id}`}
                    value={kycNotes[p.id] || ''}
                    onChange={(e) => setKycNotes((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    placeholder="Ghi chú thẩm định / lý do yêu cầu bổ sung hoặc đình chỉ..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      data-testid={`admin-spa-kyc-approve-${p.id}`}
                      disabled={busyId === p.id}
                      onClick={() => handleReviewKyc(p, 'APPROVE')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Duyệt mở bán</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-spa-kyc-revision-${p.id}`}
                      disabled={busyId === p.id}
                      onClick={() => handleReviewKyc(p, 'NEEDS_REVISION')}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      <span>Yêu cầu bổ sung</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-spa-kyc-reject-${p.id}`}
                      disabled={busyId === p.id}
                      onClick={() => handleReviewKyc(p, 'REJECT')}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Từ chối</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`admin-spa-kyc-suspend-${p.id}`}
                      disabled={busyId === p.id}
                      onClick={() => handleReviewKyc(p, 'SUSPEND')}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-red-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-4 h-4" />
                      <span>Tạm đình chỉ an toàn</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ===================== MODE 2: POST/PRE-MODERATION OF BRANCH CONTENT & SPACE GALLERY ===================== */}
      {mode === 'media_content' && (
        <div className="space-y-5 text-xs">
          {/* Branch Descriptions Anti-Off-Platform Moderation */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-rose-500" />
              Hậu kiểm Mô tả Chi nhánh (Chặn SĐT / Zalo kéo khách ngoài sàn)
            </h3>
            <div className="space-y-2.5" data-testid="admin-spa-branches-mod-list">
              {sortedBranches.map((b) => {
                const flagged = b.contentModerationStatus === 'FLAGGED_OFF_PLATFORM';
                return (
                  <div
                    key={b.id}
                    data-testid={`admin-spa-branch-row-${b.id}`}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      flagged
                        ? 'border-rose-300 dark:border-rose-700 bg-rose-50/50 dark:bg-rose-950/25'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-slate-900 dark:text-white">{b.branchName}</span>
                        <span className="ml-2 text-slate-500">({b.district})</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          flagged ? 'bg-rose-600 text-white' : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {flagged ? 'Cờ vi phạm kéo khách ngoài' : 'Đã duyệt hiển thị'}
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-200">{b.description}</p>

                    {(b.detectedViolations || []).length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Hệ thống phát hiện: {b.detectedViolations.join(' • ')}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        data-testid={`admin-spa-br-approve-${b.id}`}
                        disabled={busyId === b.id}
                        onClick={() => handleModerateBranch(b, 'APPROVE')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                      >
                        Duyệt nội dung
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-spa-br-flag-${b.id}`}
                        disabled={busyId === b.id}
                        onClick={() => handleModerateBranch(b, 'FLAG')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                      >
                        Gắn cờ ẩn mô tả
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Photo Gallery Pre/Post-Moderation */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-purple-600" />
              Kiểm duyệt Thư viện Ảnh Không gian Thực tế ({media.length} ảnh)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="admin-spa-media-mod-list">
              {sortedMedia.map((m) => (
                <div
                  key={m.id}
                  data-testid={`admin-spa-media-card-${m.id}`}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between ${
                    m.moderationStatus === 'PENDING' || (m.violationFlags || []).length > 0
                      ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                  }`}
                >
                  <div>
                    <div className="relative h-40 bg-slate-200 dark:bg-slate-800">
                      <img src={m.imageUrl} alt={m.title} className="w-full h-full object-cover" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-bold">
                        {mediaCatLabel(m.category)}
                      </span>
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-black ${
                          m.moderationStatus === 'APPROVED'
                            ? 'bg-emerald-600 text-white'
                            : m.moderationStatus === 'REJECTED'
                            ? 'bg-rose-600 text-white'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {m.moderationStatus === 'APPROVED'
                          ? 'Đã duyệt'
                          : m.moderationStatus === 'REJECTED'
                          ? 'Đã chặn'
                          : 'Chờ duyệt'}
                      </span>
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <div className="text-[11px] font-bold text-purple-700 dark:text-purple-300">
                        {branchNameMap.get(m.branchId) || m.branchId}
                      </div>
                      <div className="font-extrabold text-slate-900 dark:text-white">{m.title}</div>
                      {m.caption && <p className="text-slate-600 dark:text-slate-300">{m.caption}</p>}
                      {(m.violationFlags || []).length > 0 && (
                        <div className="p-2 rounded-lg bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200 font-bold text-[11px]">
                          ⚠ Phát hiện vi phạm: {m.violationFlags.join('; ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-2">
                    <input
                      type="text"
                      data-testid={`admin-spa-media-note-${m.id}`}
                      value={mediaNotes[m.id] || ''}
                      onChange={(e) => setMediaNotes((prev) => ({ ...prev, [m.id]: e.target.value }))}
                      placeholder={MEDIA_REJECT_PRESETS[0]}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px]"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        data-testid={`admin-spa-media-approve-${m.id}`}
                        disabled={busyId === m.id}
                        onClick={() => handleModerateMedia(m, 'APPROVE')}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Duyệt hiển thị
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-spa-media-reject-${m.id}`}
                        disabled={busyId === m.id}
                        onClick={() => handleModerateMedia(m, 'REJECT')}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Chặn ảnh giả / vi phạm
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODE 3: ADMIN CAPACITY GOVERNANCE & AUTO-CLOSE SLOTS ===================== */}
      {mode === 'capacity_gov' && (
        <div className="space-y-4 text-xs" data-testid="admin-spa-capacity-list">
          <div className="p-4 rounded-2xl bg-purple-50/80 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
              <span>
                Admin dùng dữ liệu năng lực bàn cắt, bồn tắm &amp; giờ mở cửa do Spa khai báo làm ngưỡng giới hạn tự động đóng khung giờ kín chỗ, ngăn chặn nhận quá tải.
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 font-black">
              {branches.length} chi nhánh đang giám sát
            </span>
          </div>

          {branches.map((b) => {
            const cap = capacityByBranchId.get(b.id) || {
              branchId: b.id,
              groomingTables: 2,
              bathTubs: 2,
              standardCages: 6,
              vipGlassRooms: 2,
              catZoneCages: 2,
              openHour: '08:00',
              closeHour: '20:30',
              autoCloseFullSlots: true,
              adminMaxSlotCap: null,
            };
            const ov = capOverrides[b.id] || {};
            const autoCloseVal =
              ov.autoCloseFullSlots !== undefined
                ? Boolean(ov.autoCloseFullSlots)
                : cap.autoCloseFullSlots !== false;
            const maxCapInput =
              ov.adminMaxSlotCap !== undefined
                ? ov.adminMaxSlotCap
                : cap.adminMaxSlotCap ?? '';
            const previewCapObj = {
              ...cap,
              autoCloseFullSlots: autoCloseVal,
              adminMaxSlotCap: maxCapInput === '' ? null : Number(maxCapInput) || 1,
            };
            const effectiveCap = computeBranchEffectiveSlotCap(previewCapObj);
            const totalCages = computeTotalHotelCages(cap);
            const liveSnap = slotCapacitySnapshot[b.id];

            return (
              <div
                key={b.id}
                data-testid={`admin-cap-card-${b.id}`}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-purple-600" />
                      <span>{b.branchName}</span>
                    </h3>
                    <p className="text-slate-500 mt-0.5">
                      {b.address} • Giờ hoạt động: <strong>{cap.openHour} – {cap.closeHour}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      data-testid={`admin-cap-effective-${b.id}`}
                      className="px-2.5 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 font-black"
                    >
                      Ngưỡng hệ thống: {effectiveCap} bé / slot
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 font-bold">
                      Lưu trú: {totalCages} chuồng
                    </span>
                  </div>
                </div>

                {/* Declared Physical Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-[10.5px] text-slate-400 block">Bàn cắt tỉa</span>
                    <strong className="text-sm text-slate-900 dark:text-white tabular-nums">{cap.groomingTables} bàn</strong>
                  </div>
                  <div>
                    <span className="text-[10.5px] text-slate-400 block">Bồn tắm sục</span>
                    <strong className="text-sm text-slate-900 dark:text-white tabular-nums">{cap.bathTubs} bồn</strong>
                  </div>
                  <div>
                    <span className="text-[10.5px] text-slate-400 block">Chuồng thường</span>
                    <strong className="text-sm text-slate-900 dark:text-white tabular-nums">{cap.standardCages}</strong>
                  </div>
                  <div>
                    <span className="text-[10.5px] text-slate-400 block">Phòng kính VIP</span>
                    <strong className="text-sm text-slate-900 dark:text-white tabular-nums">{cap.vipGlassRooms}</strong>
                  </div>
                  <div>
                    <span className="text-[10.5px] text-slate-400 block">Khu riêng cho Mèo</span>
                    <strong className="text-sm text-slate-900 dark:text-white tabular-nums">{cap.catZoneCages}</strong>
                  </div>
                </div>

                {/* Admin Ceiling & Auto-Close Controls */}
                <div className="flex flex-wrap items-end gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 font-bold text-emerald-900 dark:text-emerald-200 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid={`admin-cap-autoclose-${b.id}`}
                      checked={autoCloseVal}
                      onChange={(e) =>
                        setCapOverrides((prev) => ({
                          ...prev,
                          [b.id]: { ...prev[b.id], autoCloseFullSlots: e.target.checked },
                        }))
                      }
                      className="w-4 h-4 accent-emerald-600 cursor-pointer"
                    />
                    <span>Tự động đóng khung giờ đã kín chỗ</span>
                  </label>

                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-500 mb-1">
                      Trần tối đa Admin ép buộc (để trống = theo thực tế)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      data-testid={`admin-cap-override-${b.id}`}
                      value={maxCapInput}
                      onChange={(e) =>
                        setCapOverrides((prev) => ({
                          ...prev,
                          [b.id]: { ...prev[b.id], adminMaxSlotCap: e.target.value },
                        }))
                      }
                      placeholder="VD: 1"
                      className="w-44 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>

                  <button
                    type="button"
                    data-testid={`admin-cap-save-${b.id}`}
                    disabled={busyId === b.id}
                    onClick={() => handleSaveAdminCapacity(b, cap)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Áp dụng ngưỡng</span>
                  </button>
                </div>

                {/* Live Slot Occupancy Snapshot */}
                {liveSnap && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                    <div className="font-bold text-slate-600 dark:text-slate-300">
                      Trạng thái khung giờ thực tế ngày mai ({liveSnap.date}):
                    </div>
                    <div
                      data-testid={`admin-cap-slots-${b.id}`}
                      className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2"
                    >
                      {(liveSnap.slots || []).map((sl) => (
                        <div
                          key={sl.time}
                          data-testid={`admin-cap-slot-${b.id}-${sl.time.replace(':', '')}`}
                          className={`p-2 rounded-xl border text-center ${
                            sl.available
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800'
                              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700'
                          }`}
                        >
                          <div className="font-black text-slate-900 dark:text-white">{sl.time}</div>
                          <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                            {sl.bookedCount}/{sl.capacity} bé
                          </div>
                          <div
                            className={`text-[9.5px] font-black ${
                              sl.available ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {sl.available ? 'Đang mở' : 'Tự động đóng'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ===================== MODE 4: ADMIN SUB-ACCOUNT AUDIT LOG VIEWER ===================== */}
      {mode === 'audit_logs' && (
        <div className="space-y-4 text-xs" data-testid="admin-spa-audit-section">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-purple-600" />
                Nhật ký Thao tác Tài khoản Con Nội bộ Spa (Audit Log)
              </h3>
              <p className="text-slate-500 mt-0.5">
                Ghi vết đầy đủ thao tác của Chủ Spa, Lễ tân, Thợ Groomer &amp; Kế toán ({subAccounts.length} tài khoản con • {auditLogs.length} bản ghi) để đối chiếu trách nhiệm khi có sự cố/tranh chấp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                data-testid="admin-audit-role-filter"
                value={auditRoleFilter}
                onChange={(e) => setAuditRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              >
                <option value="ALL">Tất cả vai trò</option>
                <option value="RECEPTIONIST">Lễ tân (RECEPTIONIST)</option>
                <option value="GROOMER">Thợ Groomer (GROOMER)</option>
                <option value="ACCOUNTANT">Kế toán (ACCOUNTANT)</option>
                <option value="OWNER">Chủ Spa gốc (OWNER)</option>
                <option value="ADMIN">Quản trị viên (ADMIN)</option>
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  data-testid="admin-audit-search"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Tìm tên nhân viên, mã lịch, hành động..."
                  className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 w-60"
                />
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs" data-testid="admin-spa-audit-table">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 uppercase text-[10.5px]">
                    <th className="py-3 px-4 font-bold">Thời gian</th>
                    <th className="py-3 px-4 font-bold">Người thực hiện / Tài khoản con</th>
                    <th className="py-3 px-4 font-bold">Vai trò</th>
                    <th className="py-3 px-4 font-bold">Hành động</th>
                    <th className="py-3 px-4 font-bold">Đối tượng</th>
                    <th className="py-3 px-4 font-bold">Chi tiết đối chiếu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Không có bản ghi Audit Log nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => {
                      const roleMeta = SPA_SUB_ACCOUNT_ROLES[log.staffRole];
                      return (
                        <tr
                          key={log.id}
                          data-testid={`admin-audit-row-${log.id}`}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-700/40"
                        >
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {log.createdAt}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-white">
                              {log.actorName}
                            </div>
                            {log.subAccountId && (
                              <div className="text-[10px] font-mono text-purple-600 dark:text-purple-400">
                                Sub-ID: {log.subAccountId}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                roleMeta?.badgeCls ||
                                (log.staffRole === 'ADMIN'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200')
                              }`}
                            >
                              {roleMeta?.shortLabel || log.staffRole}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {log.action}
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                            {log.targetId || '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-200 min-w-[240px]">
                            {log.detail}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSpaKycMediaPanel;
