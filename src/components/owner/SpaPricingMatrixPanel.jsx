import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Tag,
  PlusCircle,
  Save,
  Clock,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Car,
  RefreshCw,
  Edit3,
  Lock,
} from 'lucide-react';
import {
  spaPricingService,
  WEIGHT_BANDS,
  PACKAGE_APPROVAL_META,
  scanMedicalInterventionRisk,
} from '../../services/spaPricingService';
import { formatCurrency } from '../../utils/helpers';

const DEFAULT_MATRIX_ROWS = [
  { species: 'dog', weightBand: 'XS', shortCoatPrice: 220000, longCoatPrice: 270000, durationMinutes: 90, bufferMinutes: 15 },
  { species: 'dog', weightBand: 'SM', shortCoatPrice: 300000, longCoatPrice: 360000, durationMinutes: 110, bufferMinutes: 15 },
  { species: 'dog', weightBand: 'MD', shortCoatPrice: 400000, longCoatPrice: 480000, durationMinutes: 135, bufferMinutes: 20 },
  { species: 'dog', weightBand: 'LG', shortCoatPrice: 520000, longCoatPrice: 620000, durationMinutes: 150, bufferMinutes: 20 },
  { species: 'cat', weightBand: 'XS', shortCoatPrice: 240000, longCoatPrice: 290000, durationMinutes: 90, bufferMinutes: 15 },
  { species: 'cat', weightBand: 'SM', shortCoatPrice: 310000, longCoatPrice: 370000, durationMinutes: 110, bufferMinutes: 20 },
];

const formatCapLabel = (cap) => {
  if (!cap) return 'Không giới hạn';
  if (cap.pricingUnit === 'PERCENT') return `Tối đa ${cap.maxAllowedValue}%`;
  if (cap.pricingUnit === 'PER_KM') return `Tối đa ${formatCurrency(cap.maxAllowedValue)}/km`;
  return `Tối đa ${formatCurrency(cap.maxAllowedValue)}`;
};

export const SpaPricingMatrixPanel = ({ accountId = 'spa-acct-1' }) => {
  const [subTab, setSubTab] = useState('packages'); // 'packages' | 'addons'
  const [pricingState, setPricingState] = useState(() => spaPricingService.getStateSync());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success'|'error'|'warning', text }

  // Package Form state
  const [editingPkgId, setEditingPkgId] = useState(null);
  const [pkgForm, setPkgForm] = useState({
    linkedSpaId: 'real-pethealth-tqd',
    categoryId: 'GROOMING_CUT',
    name: '',
    description: '',
    applicableSpecies: 'both',
    defaultBufferMinutes: 15,
    pricingMatrix: structuredClone(DEFAULT_MATRIX_ROWS),
  });

  // Add-ons draft state
  const [addonsDraft, setAddonsDraft] = useState([]);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const data = await spaPricingService.getState();
      if (data) {
        setPricingState(data);
        const mine = (data.addons || []).filter((a) => a.spaAccountId === accountId);
        setAddonsDraft(structuredClone(mine));
      }
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    loadState();
    const onUpd = () => loadState();
    window.addEventListener('petosory:spa-pricing-updated', onUpd);
    return () => window.removeEventListener('petosory:spa-pricing-updated', onUpd);
  }, [loadState]);

  const categories = useMemo(
    () => (pricingState?.categories || []).filter((c) => c.isActive !== false),
    [pricingState]
  );
  const myPackages = useMemo(
    () => (pricingState?.packages || []).filter((p) => p.spaAccountId === accountId),
    [pricingState, accountId]
  );
  const capsByCode = useMemo(() => {
    const m = new Map();
    (pricingState?.adminCaps || []).forEach((c) => m.set(c.code, c));
    return m;
  }, [pricingState]);

  const liveMedicalCheck = useMemo(
    () =>
      scanMedicalInterventionRisk({
        name: pkgForm.name,
        description: pkgForm.description,
        categoryId: pkgForm.categoryId,
      }),
    [pkgForm.name, pkgForm.description, pkgForm.categoryId]
  );

  const catNameById = useMemo(() => {
    const m = new Map();
    (pricingState?.categories || []).forEach((c) => m.set(c.id, c.name));
    return m;
  }, [pricingState]);

  const handleEditPackage = (pkg) => {
    setEditingPkgId(pkg.id);
    setPkgForm({
      linkedSpaId: pkg.linkedSpaId || 'real-pethealth-tqd',
      categoryId: pkg.categoryId || 'HYGIENE_BATH',
      name: pkg.name || '',
      description: pkg.description || '',
      applicableSpecies: pkg.applicableSpecies || 'both',
      defaultBufferMinutes: Number(pkg.defaultBufferMinutes) || 15,
      pricingMatrix: structuredClone(
        Array.isArray(pkg.pricingMatrix) && pkg.pricingMatrix.length > 0
          ? pkg.pricingMatrix
          : DEFAULT_MATRIX_ROWS
      ),
    });
    setFeedback(null);
  };

  const handleResetPkgForm = () => {
    setEditingPkgId(null);
    setPkgForm({
      linkedSpaId: 'real-pethealth-tqd',
      categoryId: 'GROOMING_CUT',
      name: '',
      description: '',
      applicableSpecies: 'both',
      defaultBufferMinutes: 15,
      pricingMatrix: structuredClone(DEFAULT_MATRIX_ROWS),
    });
  };

  const updateMatrixCell = (idx, field, rawVal) => {
    setPkgForm((prev) => ({
      ...prev,
      pricingMatrix: prev.pricingMatrix.map((row, i) =>
        i === idx ? { ...row, [field]: Number(rawVal) || 0 } : row
      ),
    }));
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await spaPricingService.savePackage({
        id: editingPkgId || undefined,
        spaAccountId: accountId,
        ...pkgForm,
      });
      await loadState();
      const hasRisk = res?.medicalRisk?.hasMedicalRisk;
      setFeedback({
        type: hasRisk ? 'warning' : 'success',
        text: hasRisk
          ? `Đã gửi gói "${res.package.name}" vào hàng chờ Admin thẩm định Giấy phép Thú y vì phát hiện rủi ro can thiệp y tế: ${res.medicalRisk.flags.join(', ')}.`
          : editingPkgId
          ? `Đã cập nhật ma trận giá & thời gian đệm cho gói "${res.package.name}"!`
          : `Đã tạo gói "${res.package.name}" — đang chờ Admin duyệt hiển thị công khai trên sàn!`,
      });
      handleResetPkgForm();
    } catch (err) {
      setFeedback({ type: 'error', text: err?.message || 'Không thể lưu gói dịch vụ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddonChange = (idx, field, val) => {
    setAddonsDraft((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleSaveAddons = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await spaPricingService.saveAddons(accountId, {
        linkedSpaId: 'real-pethealth-tqd',
        addons: addonsDraft,
      });
      await loadState();
      setFeedback({
        type: 'success',
        text: 'Đã lưu bảng Dịch vụ cộng thêm (Add-ons) & Phụ phí minh bạch (đạt mức trần kiểm duyệt Admin) và hiển thị công khai trên trang đặt lịch!',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Bảng phụ phí vượt mức trần Admin quy định.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-xs" data-testid="spa-pricing-matrix-panel">
      {/* Sub-navigation bar */}
      <div className="bg-white dark:bg-slate-800 p-3 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="spa-pricing-sub-packages"
            onClick={() => setSubTab('packages')}
            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              subTab === 'packages'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>1. Gói dịch vụ, Ma trận giá &amp; Thời gian đệm ({myPackages.length})</span>
          </button>
          <button
            type="button"
            data-testid="spa-pricing-sub-addons"
            onClick={() => setSubTab('addons')}
            className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              subTab === 'addons'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>2. Add-ons &amp; Bảng phụ phí minh bạch ({addonsDraft.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadState}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Đồng bộ</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          data-testid={feedback.type === 'error' ? 'spa-pricing-error' : 'spa-pricing-toast'}
          className={`p-3.5 rounded-2xl border font-bold flex items-start justify-between gap-3 ${
            feedback.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
              : feedback.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'error' || feedback.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline shrink-0 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* ===================== SUB-TAB 1: DYNAMIC PRICING MATRIX + DURATION/BUFFER ===================== */}
      {subTab === 'packages' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Package Creator / Matrix Editor */}
          <form
            onSubmit={handleSavePackage}
            data-testid="spa-pkg-form"
            className="xl:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <PlusCircle className="w-4 h-4 text-purple-600" />
                  <span>
                    {editingPkgId
                      ? 'Chỉnh sửa Gói dịch vụ & Ma trận giá'
                      : 'Tạo Gói dịch vụ mới (Ma trận giá đa chiều + Thời gian đệm)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Giá &amp; thời lượng biến thiên theo Loài (Chó/Mèo) × Nhóm cân nặng × Loại lông (ngắn/dài) + Thời gian đệm dọn lông &amp; khử khuẩn bàn.
                </p>
              </div>
              {editingPkgId && (
                <button
                  type="button"
                  onClick={handleResetPkgForm}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-[11px] font-bold cursor-pointer"
                >
                  + Tạo gói mới
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Danh mục dịch vụ chuẩn (Admin)
                </label>
                <select
                  data-testid="spa-pkg-category"
                  value={pkgForm.categoryId}
                  onChange={(e) => setPkgForm({ ...pkgForm, categoryId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.requiresVetLicense ? '(Yêu cầu GPKD Thú y)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Chi nhánh áp dụng trên Pet Map
                </label>
                <select
                  data-testid="spa-pkg-branch"
                  value={pkgForm.linkedSpaId}
                  onChange={(e) => setPkgForm({ ...pkgForm, linkedSpaId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="real-pethealth-tqd">Chi nhánh Đống Đa (55 Trần Quang Diệu)</option>
                  <option value="real-kunmiu-hqv">Chi nhánh Cầu Giấy (Grooming &amp; Hotel)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Tên gói dịch vụ
                </label>
                <input
                  type="text"
                  required
                  data-testid="spa-pkg-name"
                  value={pkgForm.name}
                  onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                  placeholder="VD: Combo Cắt tỉa Poodle & Spa dưỡng lông thảo dược"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Thời gian đệm mặc định (phút)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  data-testid="spa-pkg-buffer"
                  value={pkgForm.defaultBufferMinutes}
                  onChange={(e) =>
                    setPkgForm({ ...pkgForm, defaultBufferMinutes: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                Mô tả quy trình thực hiện
              </label>
              <textarea
                rows={2}
                data-testid="spa-pkg-desc"
                value={pkgForm.description}
                onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                placeholder="Ghi rõ các bước tắm sấy, sản phẩm sử dụng, cam kết vệ sinh..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            {/* Live High-Risk Medical Intervention Warning */}
            {liveMedicalCheck.hasMedicalRisk && (
              <div
                data-testid="spa-pkg-medical-risk-warning"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 flex items-start gap-2 font-bold"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>
                  Cảnh báo kiểm duyệt y tế: Phát hiện dịch vụ can thiệp y tế rủi ro cao (
                  {liveMedicalCheck.flags.join('; ')}). Spa không có Giấy phép Thú y sẽ bị Admin chặn không cho mở bán!
                </span>
              </div>
            )}

            {/* Multi-Dimensional Pricing & Duration Matrix Table */}
            <div className="space-y-2">
              <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-purple-600" />
                <span>Ma trận Giá động &amp; Thời lượng + Thời gian đệm khử khuẩn (bắt buộc tính Slot):</span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-left text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 text-slate-500 border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2 px-2.5 font-bold">Loài &amp; Cân nặng</th>
                      <th className="py-2 px-2 font-bold">Lông ngắn (đ)</th>
                      <th className="py-2 px-2 font-bold">Lông dài (đ)</th>
                      <th className="py-2 px-2 font-bold">Làm bé (phút)</th>
                      <th className="py-2 px-2 font-bold">Đệm khử khuẩn</th>
                      <th className="py-2 px-2 font-bold text-right">Tổng block</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {pkgForm.pricingMatrix.map((row, idx) => {
                      const bandLabel =
                        WEIGHT_BANDS.find((w) => w.id === row.weightBand)?.label || row.weightBand;
                      const totalMin = (Number(row.durationMinutes) || 0) + (Number(row.bufferMinutes) || 0);
                      return (
                        <tr key={`${row.species}-${row.weightBand}`}>
                          <td className="py-2 px-2.5 font-bold text-slate-800 dark:text-white whitespace-nowrap">
                            {row.species === 'dog' ? '🐶 Chó' : '🐱 Mèo'} • {bandLabel}
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              step={10000}
                              min={20000}
                              data-testid={`matrix-short-${row.species}-${row.weightBand}`}
                              value={row.shortCoatPrice}
                              onChange={(e) => updateMatrixCell(idx, 'shortCoatPrice', e.target.value)}
                              className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              step={10000}
                              min={20000}
                              data-testid={`matrix-long-${row.species}-${row.weightBand}`}
                              value={row.longCoatPrice}
                              onChange={(e) => updateMatrixCell(idx, 'longCoatPrice', e.target.value)}
                              className="w-24 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min={30}
                              max={300}
                              data-testid={`matrix-dur-${row.species}-${row.weightBand}`}
                              value={row.durationMinutes}
                              onChange={(e) => updateMatrixCell(idx, 'durationMinutes', e.target.value)}
                              className="w-16 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              data-testid={`matrix-buf-${row.species}-${row.weightBand}`}
                              value={row.bufferMinutes}
                              onChange={(e) => updateMatrixCell(idx, 'bufferMinutes', e.target.value)}
                              className="w-14 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-black text-purple-700 dark:text-purple-300 tabular-nums whitespace-nowrap">
                            {totalMin}p
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <button
              type="submit"
              data-testid="spa-pkg-submit-btn"
              disabled={busy}
              className="w-full px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {editingPkgId
                  ? 'Lưu thay đổi Gói & Ma trận giá'
                  : 'Gửi Admin duyệt & Mở bán Gói dịch vụ'}
              </span>
            </button>
          </form>

          {/* Right 5 cols: Existing Packages List */}
          <div
            data-testid="spa-pkg-list"
            className="xl:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
          >
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Danh sách Gói dịch vụ đã thiết lập ({myPackages.length})
            </h4>
            <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
              {myPackages.map((pkg) => {
                const st = PACKAGE_APPROVAL_META[pkg.approvalStatus] || PACKAGE_APPROVAL_META.APPROVED;
                const minPrice = Math.min(
                  ...(pkg.pricingMatrix || []).map((r) => Number(r.shortCoatPrice) || 0)
                );
                const maxPrice = Math.max(
                  ...(pkg.pricingMatrix || []).map((r) => Number(r.longCoatPrice) || 0)
                );
                return (
                  <div
                    key={pkg.id}
                    data-testid={`spa-pkg-card-${pkg.id}`}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      pkg.approvalStatus === 'REJECTED'
                        ? 'border-rose-300 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/20'
                        : pkg.approvalStatus === 'PENDING_REVIEW'
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-200 text-[10px] font-black">
                            {catNameById.get(pkg.categoryId) || pkg.categoryId}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>
                        <div className="font-extrabold text-slate-900 dark:text-white text-sm">
                          {pkg.name}
                        </div>
                        <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                          {formatCurrency(minPrice)} – {formatCurrency(maxPrice)} • Đệm khử khuẩn {pkg.defaultBufferMinutes}p
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`spa-pkg-edit-${pkg.id}`}
                        onClick={() => handleEditPackage(pkg)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer hover:border-purple-500"
                      >
                        <Edit3 className="w-3 h-3" />
                        Sửa
                      </button>
                    </div>

                    {(pkg.medicalRiskFlags || []).length > 0 && (
                      <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 text-[11px] font-bold">
                        ⚠ Cảnh báo y tế: {pkg.medicalRiskFlags.join('; ')}
                      </div>
                    )}

                    {pkg.adminNote && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        <strong>Admin:</strong> {pkg.adminNote}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: ADD-ONS & TRANSPARENT SURCHARGES ===================== */}
      {subTab === 'addons' && (
        <form
          onSubmit={handleSaveAddons}
          data-testid="spa-addons-form"
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                Cấu hình Dịch vụ cộng thêm (Add-ons) &amp; Bảng Phụ phí Minh bạch
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tất cả đơn giá gỡ rối, tắm ve rận, cắt móng/vắt tuyến hôi, phụ phí thú cưng khó tính (2 thợ giữ), Lễ/Tết &amp; Pet Taxi đều bị kiểm soát bởi <strong>mức trần Admin</strong> và <strong>bắt buộc công khai</strong> ngay trên trang đặt lịch của khách.
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-black inline-flex items-center gap-1">
              <Lock className="w-3.5 h-3.5" />
              Bắt buộc niêm yết công khai
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {addonsDraft.map((item, idx) => {
              const cap = capsByCode.get(item.code);
              const exceedsCap = cap && Number(item.priceValue) > Number(cap.maxAllowedValue);
              const unitSuffix =
                item.pricingUnit === 'PERCENT'
                  ? '%'
                  : item.pricingUnit === 'PER_KM'
                  ? 'đ / km'
                  : 'đ';

              return (
                <div
                  key={item.id || item.code}
                  data-testid={`spa-addon-card-${item.code}`}
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    exceedsCap
                      ? 'border-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                        {item.addonType === 'PET_TAXI' && <Car className="w-3.5 h-3.5 text-sky-600" />}
                        <span>{item.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.description}</p>
                    </div>
                    <label className="inline-flex items-center gap-1 text-[10.5px] font-bold shrink-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.isActive !== false}
                        onChange={(e) => handleAddonChange(idx, 'isActive', e.target.checked)}
                        className="accent-purple-600"
                      />
                      <span>Mở bán</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 items-end">
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Đơn giá niêm yết ({unitSuffix})
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={item.pricingUnit === 'PERCENT' ? 1 : 5000}
                        data-testid={`spa-addon-price-${item.code}`}
                        value={item.priceValue}
                        onChange={(e) => handleAddonChange(idx, 'priceValue', Number(e.target.value) || 0)}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-black tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Thời gian cộng thêm (phút)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={120}
                        value={item.durationMinutes || 0}
                        onChange={(e) =>
                          handleAddonChange(idx, 'durationMinutes', Number(e.target.value) || 0)
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10.5px]">
                    <span
                      className={`font-bold ${
                        exceedsCap ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {exceedsCap
                        ? `⚠ Vượt trần Admin (${formatCapLabel(cap)}) — hệ thống sẽ chặn lưu!`
                        : `✓ Mức trần Admin: ${formatCapLabel(cap)}`}
                    </span>
                    <span className="text-slate-400 font-semibold">Công khai cho khách</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              data-testid="spa-addons-save-btn"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>Lưu Bảng Add-ons &amp; Phụ phí Minh bạch</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default SpaPricingMatrixPanel;
