import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Tag,
  Save,
  PlusCircle,
  RefreshCw,
  Scale,
  Lock,
} from 'lucide-react';
import {
  spaPricingService,
  PACKAGE_APPROVAL_META,
  WEIGHT_BANDS,
} from '../../services/spaPricingService';
import { formatCurrency } from '../../utils/helpers';

export const AdminSpaPricingPanel = ({ onNotify }) => {
  const [stateData, setStateData] = useState(() => spaPricingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [pkgNotes, setPkgNotes] = useState({});
  const [capsDraft, setCapsDraft] = useState([]);
  const [newCat, setNewCat] = useState({ name: '', description: '', requiresVetLicense: false });

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaPricingService.getState();
      if (data) {
        setStateData(data);
        setCapsDraft(structuredClone(data.adminCaps || []));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-pricing-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-pricing-updated', onUpd);
  }, [loadState]);

  const categories = useMemo(() => stateData?.categories || [], [stateData]);
  const sortedPackages = useMemo(() => {
    const rank = { PENDING_REVIEW: 0, REJECTED: 1, APPROVED: 2 };
    return [...(stateData?.packages || [])].sort((a, b) => {
      const r = (rank[a.approvalStatus] ?? 9) - (rank[b.approvalStatus] ?? 9);
      if (r !== 0) return r;
      return (b.medicalRiskFlags?.length || 0) - (a.medicalRiskFlags?.length || 0);
    });
  }, [stateData]);

  const catNameById = useMemo(() => {
    const m = new Map();
    categories.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [categories]);

  const handleReviewPkg = async (pkg, decision) => {
    setBusyId(pkg.id);
    try {
      await spaPricingService.adminReviewPackage(pkg.id, {
        decision,
        adminNote: (pkgNotes[pkg.id] || '').trim(),
      });
      await loadState();
      onNotify?.(
        decision === 'APPROVE' ? 'success' : 'info',
        decision === 'APPROVE'
          ? `Đã phê duyệt mở bán gói "${pkg.name}" trên toàn hệ thống!`
          : `Đã chặn gói "${pkg.name}" — bảo vệ an toàn thú cưng khỏi dịch vụ y tế không phép!`
      );
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể kiểm duyệt gói dịch vụ.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCat.name.trim()) return;
    setBusyId('new-cat');
    try {
      await spaPricingService.adminSaveCategory(newCat);
      setNewCat({ name: '', description: '', requiresVetLicense: false });
      await loadState();
      onNotify?.('success', 'Đã thêm danh mục dịch vụ chuẩn mới vào bộ danh mục toàn sàn!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể thêm danh mục dịch vụ.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCaps = async (e) => {
    e.preventDefault();
    setBusyId('save-caps');
    try {
      await spaPricingService.adminUpdateSurchargeCaps(capsDraft);
      await loadState();
      onNotify?.('success', 'Đã cập nhật mức trần phụ phí & quy định niêm yết công khai toàn sàn!');
    } catch (err) {
      onNotify?.('error', err?.message || 'Không thể lưu mức trần phụ phí.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="admin-spa-pricing-panel">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ Bảng giá &amp; Phụ phí</span>
        </button>
      </div>

      {/* SECTION 1: PACKAGE MODERATION & HIGH-RISK MEDICAL INTERVENTION BLOCK */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4">
        <div>
          <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            1. Duyệt Gói dịch vụ mới &amp; Chặn Can thiệp Y tế Rủi ro cao ({sortedPackages.length} gói)
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Hệ thống tự động quét từ khóa rủi ro y tế (gây mê cạo vôi răng, tiêm thuốc, chữa bệnh da liễu nặng...) để ngăn Spa không có Giấy phép Phòng khám Thú y mở bán trái phép.
          </p>
        </div>

        <div className="space-y-3" data-testid="admin-spa-pkg-review-list">
          {sortedPackages.map((pkg) => {
            const st = PACKAGE_APPROVAL_META[pkg.approvalStatus] || PACKAGE_APPROVAL_META.APPROVED;
            const hasRisk = (pkg.medicalRiskFlags || []).length > 0;
            return (
              <div
                key={pkg.id}
                data-testid={`admin-pkg-card-${pkg.id}`}
                className={`p-4 rounded-xl border space-y-3 ${
                  hasRisk || pkg.approvalStatus === 'PENDING_REVIEW'
                    ? 'border-rose-300 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {pkg.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 text-[10px] font-black">
                        {catNameById.get(pkg.categoryId) || pkg.categoryId}
                      </span>
                      <span
                        data-testid={`admin-pkg-status-${pkg.id}`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${st.cls}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 mt-1">{pkg.description}</p>
                  </div>
                  <span className="text-[11px] font-bold text-slate-500">
                    Đệm khử khuẩn: <strong>{pkg.defaultBufferMinutes} phút</strong>
                  </span>
                </div>

                {hasRisk && (
                  <div
                    data-testid={`admin-pkg-risk-alert-${pkg.id}`}
                    className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 font-bold flex items-start gap-2"
                  >
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>
                      RỦI RO CAN THIỆP Y TẾ: {pkg.medicalRiskFlags.join(' • ')} — Bắt buộc xác minh Giấy phép Thú y trước khi duyệt!
                    </span>
                  </div>
                )}

                {/* Compact Pricing Matrix Readout */}
                <div className="flex flex-wrap gap-1.5">
                  {(pkg.pricingMatrix || []).map((row, i) => {
                    const band = WEIGHT_BANDS.find((w) => w.id === row.weightBand)?.id || row.weightBand;
                    return (
                      <span
                        key={i}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10.5px] tabular-nums"
                      >
                        <strong>{row.species === 'dog' ? 'Chó' : 'Mèo'} {band}:</strong>{' '}
                        {formatCurrency(row.shortCoatPrice)} / dài {formatCurrency(row.longCoatPrice)} ({row.durationMinutes}p + {row.bufferMinutes}p đệm)
                      </span>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    data-testid={`admin-pkg-note-${pkg.id}`}
                    value={pkgNotes[pkg.id] || ''}
                    onChange={(e) => setPkgNotes((prev) => ({ ...prev, [pkg.id]: e.target.value }))}
                    placeholder="Ghi chú duyệt hoặc lý do chặn gói y tế không phép..."
                    className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    data-testid={`admin-pkg-approve-${pkg.id}`}
                    disabled={busyId === pkg.id}
                    onClick={() => handleReviewPkg(pkg, 'APPROVE')}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Duyệt mở bán
                  </button>
                  <button
                    type="button"
                    data-testid={`admin-pkg-reject-${pkg.id}`}
                    disabled={busyId === pkg.id}
                    onClick={() => handleReviewPkg(pkg, 'REJECT')}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Chặn / Từ chối
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: ADMIN SURCHARGE CEILINGS & MANDATORY PUBLIC DISCLOSURE */}
      <form
        onSubmit={handleSaveCaps}
        data-testid="admin-spa-surcharge-caps"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-purple-600" />
              2. Mức trần Phụ phí Hợp lý &amp; Bắt buộc Niêm yết Công khai (Chống giá mồi)
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Spa không thể lưu đơn giá phụ phí vượt ngưỡng Admin đặt ra dưới đây — ngăn chặn tình trạng báo giá mồi thấp rồi thu phụ phí cao tại tiệm.
            </p>
          </div>
          <button
            type="submit"
            data-testid="admin-caps-save-btn"
            disabled={busyId === 'save-caps'}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Lưu mức trần toàn sàn</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {capsDraft.map((cap, idx) => {
            const unitSuffix =
              cap.pricingUnit === 'PERCENT' ? '%' : cap.pricingUnit === 'PER_KM' ? 'đ/km' : 'đ';
            return (
              <div
                key={cap.code}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900 dark:text-white">{cap.label}</div>
                  <div className="text-[10.5px] text-emerald-700 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    Bắt buộc hiển thị công khai trên trang đặt lịch
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="number"
                    min={0}
                    step={cap.pricingUnit === 'PERCENT' ? 5 : 10000}
                    data-testid={`admin-cap-val-${cap.code}`}
                    value={cap.maxAllowedValue}
                    onChange={(e) =>
                      setCapsDraft((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, maxAllowedValue: Number(e.target.value) || 0 } : x
                        )
                      )
                    }
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-black tabular-nums text-right"
                  />
                  <span className="font-bold text-slate-500 w-10">{unitSuffix}</span>
                </div>
              </div>
            );
          })}
        </div>
      </form>

      {/* SECTION 3: PLATFORM MASTER SERVICE CATEGORIES */}
      <div
        data-testid="admin-spa-master-cats"
        className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 space-y-4"
      >
        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
          <Tag className="w-4 h-4 text-sky-600" />
          3. Bộ Danh mục Dịch vụ Chuẩn Toàn sàn ({categories.length} danh mục)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-slate-900 dark:text-white">{cat.name}</span>
                {cat.requiresVetLicense && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[9.5px] font-black">
                    Cần GPKD Thú y
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">{cat.description}</p>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
          <input
            type="text"
            data-testid="admin-cat-name"
            value={newCat.name}
            onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
            placeholder="Thêm danh mục chuẩn mới (VD: Phục hồi chức năng / Bơi thủy liệu)..."
            className="flex-1 min-w-[240px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
          />
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
            <input
              type="checkbox"
              data-testid="admin-cat-vet-chk"
              checked={newCat.requiresVetLicense}
              onChange={(e) => setNewCat({ ...newCat, requiresVetLicense: e.target.checked })}
              className="accent-rose-600"
            />
            <span>Yêu cầu GPKD Thú y</span>
          </label>
          <button
            type="submit"
            data-testid="admin-cat-add-btn"
            disabled={busyId === 'new-cat'}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Thêm danh mục</span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default AdminSpaPricingPanel;
