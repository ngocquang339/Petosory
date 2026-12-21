import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  User,
  Mail,
  FileBadge2,
  Search,
  ExternalLink,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { spaService } from '../../services/spaService';
import { formatCurrency } from '../../utils/helpers';
import Button from '../common/Button';
import Modal from '../common/Modal';
import AdminSpaKycMediaPanel from './AdminSpaKycMediaPanel';
import AdminSpaPricingPanel from './AdminSpaPricingPanel';
import AdminSpaSchedulingPanel from './AdminSpaSchedulingPanel';
import AdminSpaCareOpsPanel from './AdminSpaCareOpsPanel';
import AdminSpaPetCrmPanel from './AdminSpaPetCrmPanel';
import AdminEcosystemPanel from './AdminEcosystemPanel';
import AdminSpaGrowthPanel from './AdminSpaGrowthPanel';
import AdminSpaSafetyHealthPanel from './AdminSpaSafetyHealthPanel';

const REJECT_PRESETS = [
  'Thiếu giấy phép kinh doanh / chứng chỉ hành nghề thú y hợp lệ',
  'Địa chỉ hoặc tọa độ bản đồ không chính xác / nằm ngoài Hà Nội',
  'Hình ảnh cơ sở hoặc bảng giá dịch vụ không rõ ràng',
  'Cơ sở vi phạm quy chuẩn vệ sinh / nhận nhiều phản ánh từ khách hàng',
  'Khác',
];

const getSpaStatusBadge = (status) => {
  if (status === 'PENDING') {
    return {
      label: 'Chờ kiểm duyệt',
      cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    };
  }
  if (status === 'REJECTED') {
    return {
      label: 'Từ chối / Tạm ẩn',
      cls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700',
    };
  }
  return {
    label: 'Đã duyệt (Hiển thị Map)',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
  };
};

export const AdminSpaModeration = ({ spas = [], onSpasChanged, onNotify }) => {
  const [spaAdminView, setSpaAdminView] = useState('kyc_review'); // 'kyc_review' | 'media_content' | 'map_spas'
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Reject / Suspend Modal
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectPreset, setRejectPreset] = useState(REJECT_PRESETS[0]);
  const [rejectDetail, setRejectDetail] = useState('');
  const [submittingReject, setSubmittingReject] = useState(false);

  const counts = useMemo(() => {
    const c = { ALL: spas.length, PENDING: 0, APPROVED: 0, REJECTED: 0 };
    spas.forEach((s) => {
      const st = s.approvalStatus || 'APPROVED';
      if (c[st] !== undefined) c[st] += 1;
    });
    return c;
  }, [spas]);

  const filteredSpas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = spas.filter((s) => {
      const st = s.approvalStatus || 'APPROVED';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!q) return true;
      const hay = [s.name, s.address, s.district, s.phone, s.ownerName, s.ownerEmail, s.businessLicense]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    // Always surface PENDING spas first so Admin sees new registrations immediately
    const priority = { PENDING: 0, REJECTED: 1, APPROVED: 2 };
    return [...list].sort(
      (a, b) => (priority[a.approvalStatus || 'APPROVED'] ?? 2) - (priority[b.approvalStatus || 'APPROVED'] ?? 2)
    );
  }, [spas, statusFilter, searchQuery]);

  const handleApprove = async (spa) => {
    setBusyId(spa.id);
    try {
      await spaService.approveSpa(spa.id);
      if (onSpasChanged) await onSpasChanged();
      if (onNotify) {
        onNotify('success', `Đã phê duyệt "${spa.name}" — cơ sở đã hiển thị trực tiếp trên Bản đồ Hà Nội!`);
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể phê duyệt cơ sở');
    } finally {
      setBusyId(null);
    }
  };

  const openRejectModal = (spa) => {
    setRejectTarget(spa);
    setRejectPreset(REJECT_PRESETS[0]);
    setRejectDetail('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason =
      rejectPreset === 'Khác'
        ? rejectDetail.trim()
        : rejectDetail.trim()
        ? `${rejectPreset} — ${rejectDetail.trim()}`
        : rejectPreset;
    if (!reason) return;

    setSubmittingReject(true);
    try {
      await spaService.rejectSpa(rejectTarget.id, reason);
      if (onSpasChanged) await onSpasChanged();
      if (onNotify) {
        onNotify('info', `Đã từ chối / ẩn cơ sở "${rejectTarget.name}" khỏi bản đồ công khai.`);
      }
      setRejectTarget(null);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể cập nhật trạng thái cơ sở');
    } finally {
      setSubmittingReject(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 6 Sub-Tabs for Complete Spa Governance */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-2.5 flex flex-wrap items-center gap-2">
        {[
          { id: 'kyc_review', label: '1. Thẩm định KYC & Nhãn Spa Xác Thực', testId: 'admin-spa-sub-kyc' },
          { id: 'media_content', label: '2. Hậu kiểm Chi nhánh & Thư viện Ảnh', testId: 'admin-spa-sub-media' },
          { id: 'map_spas', label: `3. Duyệt cơ sở lên Bản đồ (${counts.PENDING} chờ)`, testId: 'admin-spa-sub-map' },
          { id: 'capacity_gov', label: '4. Năng lực & Tự động khóa Slot', testId: 'admin-spa-sub-capacity' },
          { id: 'audit_logs', label: '5. Audit Log Nhân viên Spa', testId: 'admin-spa-sub-audit' },
          { id: 'pricing_gov', label: '6. Danh mục, Duyệt gói Y tế & Trần phụ phí', testId: 'admin-spa-sub-pricing' },
          { id: 'scheduling_gov', label: '7. Nhân sự, SLA, Khiếu nại & Walk-in', testId: 'admin-spa-sub-scheduling' },
          { id: 'care_ops_gov', label: '8. Đón-Trả, Bằng chứng & Camera', testId: 'admin-spa-sub-care-ops' },
          { id: 'pet_crm_gov', label: '9. Pet Passport, Combo Escrow & CRM', testId: 'admin-spa-sub-pet-crm' },
          { id: 'ecosystem_gov', label: '10. Hệ sinh thái Shop ↔ Spa', testId: 'admin-spa-sub-ecosystem' },
          { id: 'growth_reviews_gov', label: '11. Giờ Vàng, Ads Map, Chat & Review', testId: 'admin-spa-sub-growth' },
          { id: 'safety_health_gov', label: '12. Sự cố Khẩn, Sức khỏe & Kháng nghị', testId: 'admin-spa-sub-safety' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            data-testid={t.testId}
            onClick={() => setSpaAdminView(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              spaAdminView === t.id
                ? 'bg-slate-900 dark:bg-rose-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {spaAdminView === 'pricing_gov' ? (
        <AdminSpaPricingPanel onNotify={onNotify} />
      ) : spaAdminView === 'scheduling_gov' ? (
        <AdminSpaSchedulingPanel onNotify={onNotify} />
      ) : spaAdminView === 'care_ops_gov' ? (
        <AdminSpaCareOpsPanel onNotify={onNotify} />
      ) : spaAdminView === 'pet_crm_gov' ? (
        <AdminSpaPetCrmPanel onNotify={onNotify} />
      ) : spaAdminView === 'ecosystem_gov' ? (
        <AdminEcosystemPanel onNotify={onNotify} />
      ) : spaAdminView === 'growth_reviews_gov' ? (
        <AdminSpaGrowthPanel onNotify={onNotify} />
      ) : spaAdminView === 'safety_health_gov' ? (
        <AdminSpaSafetyHealthPanel onNotify={onNotify} />
      ) : spaAdminView !== 'map_spas' ? (
        <AdminSpaKycMediaPanel mode={spaAdminView} onNotify={onNotify} />
      ) : (
      <>
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Tổng cơ sở đối tác</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {counts.ALL}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStatusFilter('PENDING')}
          className={`text-left p-4 rounded-2xl border shadow-xs transition-all cursor-pointer ${
            counts.PENDING > 0
              ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 hover:border-amber-500'
              : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'
          }`}
        >
          <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
            Cơ sở mới chờ duyệt
          </span>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {counts.PENDING}
          </p>
        </button>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Đang mở trên Bản đồ</span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.APPROVED}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Đã từ chối / Tạm ẩn</span>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {counts.REJECTED}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PENDING', label: 'Chờ kiểm duyệt' },
            { id: 'APPROVED', label: 'Đã phê duyệt' },
            { id: 'REJECTED', label: 'Từ chối / Tạm ẩn' },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            const count = counts[tab.id] || 0;
            const isPending = tab.id === 'PENDING';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? isPending
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-900 dark:bg-orange-500 text-white'
                    : isPending && count > 0
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10 dark:bg-white/10 tabular-nums">
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên Spa, chủ cơ sở, địa chỉ, GPKD..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/40"
          />
        </div>
      </div>

      {/* Spa Moderation Cards */}
      {filteredSpas.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-12 text-center space-y-2">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không tìm thấy cơ sở Spa phù hợp
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredSpas.map((spa) => {
            const st = spa.approvalStatus || 'APPROVED';
            const badge = getSpaStatusBadge(st);
            const isPending = st === 'PENDING';
            const isApproved = st === 'APPROVED';

            return (
              <div
                key={spa.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-5 shadow-xs transition-all ${
                  isPending
                    ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-500/20'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-col lg:flex-row gap-5">
                  <img
                    src={spa.image}
                    alt={spa.name}
                    className="w-full lg:w-44 h-36 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />

                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-black text-slate-900 dark:text-white">
                            {spa.name}
                          </h3>
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
                            {badge.label}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                            {spa.category === 'vet' ? 'Phòng khám Thú y' : 'Spa & Grooming'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                          <span>{spa.address}</span>
                          {spa.lat && spa.lng && (
                            <span className="font-mono text-[11px] text-slate-400">
                              ({Number(spa.lat).toFixed(4)}, {Number(spa.lng).toFixed(4)})
                            </span>
                          )}
                        </p>
                      </div>

                      {spa.submittedAt && (
                        <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Gửi lúc: {spa.submittedAt}
                        </span>
                      )}
                    </div>

                    {/* Owner & Verification Metadata */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700/70">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                        <User className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                        <span className="truncate">
                          Chủ cơ sở: <strong>{spa.ownerName || 'Đối tác Petosory'}</strong>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{spa.phone || '—'}</span>
                        {spa.ownerEmail && (
                          <span className="text-slate-400 truncate">• {spa.ownerEmail}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <FileBadge2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="truncate">
                          Hồ sơ: <strong>{spa.businessLicense || 'Đã xác thực thực địa'}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Services Preview */}
                    {Array.isArray(spa.services) && spa.services.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {spa.services.slice(0, 3).map((srv, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-orange-50/70 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 border border-orange-100 dark:border-slate-600"
                          >
                            <Sparkles className="w-3 h-3 text-orange-500" />
                            <span>{srv.name}</span>
                            <strong className="text-orange-600 dark:text-orange-400">
                              {formatCurrency(srv.price)}
                            </strong>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Rejection Reason */}
                    {spa.rejectionReason && (
                      <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>
                          <strong>Lý do từ chối / tạm ẩn:</strong> {spa.rejectionReason}
                        </span>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isApproved && (
                          <button
                            type="button"
                            disabled={busyId === spa.id}
                            onClick={() => handleApprove(spa)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {busyId === spa.id
                                ? 'Đang duyệt...'
                                : isPending
                                ? 'Phê duyệt lên Bản đồ'
                                : 'Khôi phục hiển thị'}
                            </span>
                          </button>
                        )}

                        {st !== 'REJECTED' && (
                          <button
                            type="button"
                            disabled={busyId === spa.id}
                            onClick={() => openRejectModal(spa)}
                            className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{isPending ? 'Từ chối hồ sơ' : 'Tạm ẩn cơ sở'}</span>
                          </button>
                        )}
                      </div>

                      {isApproved && (
                        <Link
                          to={`/spa/${spa.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600"
                        >
                          <span>Xem trang cơ sở</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject / Suspend Spa Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={
          rejectTarget?.approvalStatus === 'PENDING'
            ? `Từ chối hồ sơ: ${rejectTarget?.name}`
            : `Tạm ẩn cơ sở: ${rejectTarget?.name}`
        }
      >
        {rejectTarget && (
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cơ sở này sẽ không hiển thị trên bản đồ tìm kiếm công khai cho đến khi Chủ Spa khắc phục và được Admin duyệt lại.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lý do từ chối / tạm ẩn
              </label>
              <select
                value={rejectPreset}
                onChange={(e) => setRejectPreset(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {REJECT_PRESETS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Ghi chú gửi Chủ Spa {rejectPreset === 'Khác' ? '(bắt buộc)' : '(tùy chọn)'}
              </label>
              <textarea
                rows={3}
                required={rejectPreset === 'Khác'}
                value={rejectDetail}
                onChange={(e) => setRejectDetail(e.target.value)}
                placeholder="Ghi rõ giấy tờ cần bổ sung hoặc lỗi cần chỉnh sửa..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" size="md" onClick={() => setRejectTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="danger" size="md" loading={submittingReject}>
                Xác nhận
              </Button>
            </div>
          </form>
        )}
      </Modal>
      </>
      )}
    </div>
  );
};

export default AdminSpaModeration;
