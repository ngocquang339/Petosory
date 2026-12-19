import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  EyeOff,
  AlertTriangle,
  Search,
  Store,
  Tag,
  Boxes,
  ExternalLink,
  ShieldAlert,
  CalendarClock,
  Ban,
  Plus,
  X,
  Gauge,
  FileSpreadsheet,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { productService } from '@/features/catalog/services/productService';
import {
  catalogGovernanceService,
  analyzeProductExpiry,
  MAJOR_FIELD_LABELS,
  generateProductCsvTemplate,
} from '@/features/spa/services/catalogGovernanceService';
import { formatCurrency } from '@/shared/utils/helpers';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';

const VIOLATION_PRESETS = [
  'Thay đổi tên/ảnh/thành phần nghi vấn tráo đổi hàng giả hoặc hàng cấm sau khi đã duyệt',
  'Sản phẩm cận date dưới ngưỡng quy định nhưng Shop không khai báo Xả kho cận date',
  'Thiếu tem nhãn phụ tiếng Việt / chưa chứng minh được nguồn gốc xuất xứ',
  'Sản phẩm thuộc danh mục thuốc thú y kê đơn không được bán tự do',
  'Khác',
];

const getModerationBadge = (product) => {
  if (product.moderationStatus === 'PENDING_REAPPROVAL') {
    return {
      label: 'Chờ duyệt lại sửa đổi',
      cls: 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-700',
    };
  }
  if (product.moderationStatus === 'PENDING') {
    return {
      label: 'Chờ duyệt mới',
      cls: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    };
  }
  if (product.moderationStatus === 'VIOLATION') {
    return {
      label: 'Vi phạm — Đã ẩn',
      cls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700',
    };
  }
  if (product.isHidden) {
    return {
      label: 'Shop tự ẩn',
      cls: 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600',
    };
  }
  return {
    label: 'Đã duyệt (Đang bán)',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
  };
};

export const AdminProductModeration = ({
  products = [],
  categories = [],
  onProductsChanged,
  onNotify,
}) => {
  const [subView, setSubView] = useState('queue'); // 'queue' | 'keywords' | 'penalties'
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Governance state (near-expiry threshold, banned keywords, shop operational metrics)
  const [gov, setGov] = useState(() => catalogGovernanceService.getGovernanceStateSync());
  const [thresholdDraft, setThresholdDraft] = useState(() =>
    String(catalogGovernanceService.getGovernanceStateSync().config?.nearExpiryThresholdDays || 45)
  );
  const [newKeyword, setNewKeyword] = useState('');
  const [enforcingExpiry, setEnforcingExpiry] = useState(false);

  // Violation / Reject Reapproval Modal
  const [violateTarget, setViolateTarget] = useState(null);
  const [violatePreset, setViolatePreset] = useState(VIOLATION_PRESETS[0]);
  const [violateDetail, setViolateDetail] = useState('');
  const [submittingViolate, setSubmittingViolate] = useState(false);

  // Operational Penalty Modal
  const [penaltyTarget, setPenaltyTarget] = useState(null);
  const [penaltyPoints, setPenaltyPoints] = useState('5');
  const [penaltyOrderId, setPenaltyOrderId] = useState('');
  const [penaltyReason, setPenaltyReason] = useState('');
  const [submittingPenalty, setSubmittingPenalty] = useState(false);

  const loadGov = async () => {
    const data = await catalogGovernanceService.getGovernanceState();
    setGov(data);
    setThresholdDraft(String(data?.config?.nearExpiryThresholdDays || 45));
  };

  useEffect(() => {
    loadGov();
    const onGov = () => loadGov();
    window.addEventListener('petosory:catalog-governance-updated', onGov);
    return () => window.removeEventListener('petosory:catalog-governance-updated', onGov);
  }, []);

  const expiryThreshold = gov?.config?.nearExpiryThresholdDays || 45;
  const bannedKeywords = gov?.config?.bannedKeywords || [];

  const categoryNameById = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  const counts = useMemo(() => {
    const c = {
      ALL: products.length,
      PENDING: 0,
      PENDING_REAPPROVAL: 0,
      NEAR_EXPIRY_ALERT: 0,
      VIOLATION: 0,
      APPROVED: 0,
    };
    products.forEach((p) => {
      if (p.moderationStatus === 'PENDING') c.PENDING += 1;
      else if (p.moderationStatus === 'PENDING_REAPPROVAL') c.PENDING_REAPPROVAL += 1;
      else if (p.moderationStatus === 'VIOLATION') c.VIOLATION += 1;
      else c.APPROVED += 1;

      const exp = analyzeProductExpiry(p, expiryThreshold);
      if (
        (exp.status === 'NEAR_EXPIRY_UNDECLARED' || exp.status === 'EXPIRED') &&
        p.moderationStatus !== 'VIOLATION'
      ) {
        c.NEAR_EXPIRY_ALERT += 1;
      }
    });
    return c;
  }, [products, expiryThreshold]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const mod = p.moderationStatus || 'APPROVED';
      if (statusFilter === 'NEAR_EXPIRY_ALERT') {
        const exp = analyzeProductExpiry(p, expiryThreshold);
        if (exp.status !== 'NEAR_EXPIRY_UNDECLARED' && exp.status !== 'EXPIRED') return false;
      } else if (statusFilter !== 'ALL' && mod !== statusFilter) {
        return false;
      }
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = [p.name, p.sku, p.brand, p.shopName, p.id, categoryNameById[p.category]]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    const priority = { PENDING_REAPPROVAL: 0, PENDING: 1, VIOLATION: 2, APPROVED: 3 };
    return [...list].sort(
      (a, b) =>
        (priority[a.moderationStatus || 'APPROVED'] ?? 3) -
        (priority[b.moderationStatus || 'APPROVED'] ?? 3)
    );
  }, [products, statusFilter, categoryFilter, searchQuery, categoryNameById, expiryThreshold]);

  const handleApprove = async (product) => {
    setBusyId(product.id);
    try {
      await productService.approveProduct(product.id);
      if (onProductsChanged) await onProductsChanged();
      if (onNotify) {
        onNotify(
          'success',
          product.moderationStatus === 'PENDING_REAPPROVAL'
            ? `Đã duyệt lại thay đổi trọng yếu và mở bán lại "${product.pendingChanges?.name || product.name}".`
            : `Đã phê duyệt "${product.name}" — sản phẩm đã hiển thị bán trên Cửa hàng.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể phê duyệt sản phẩm');
    } finally {
      setBusyId(null);
    }
  };

  const openViolateModal = (product) => {
    setViolateTarget(product);
    setViolatePreset(VIOLATION_PRESETS[0]);
    setViolateDetail('');
  };

  const handleConfirmViolate = async (e) => {
    e.preventDefault();
    if (!violateTarget) return;
    const reason =
      violatePreset === 'Khác'
        ? violateDetail.trim()
        : violateDetail.trim()
        ? `${violatePreset} — ${violateDetail.trim()}`
        : violatePreset;
    if (!reason) return;

    setSubmittingViolate(true);
    try {
      const isReapprovalReject = violateTarget.moderationStatus === 'PENDING_REAPPROVAL';
      await productService.hideViolatingProduct(violateTarget.id, reason, isReapprovalReject);
      if (onProductsChanged) await onProductsChanged();
      if (onNotify) {
        onNotify('info', `Đã đánh dấu vi phạm và ẩn sản phẩm "${violateTarget.name}" khỏi cửa hàng.`);
      }
      setViolateTarget(null);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể ẩn sản phẩm');
    } finally {
      setSubmittingViolate(false);
    }
  };

  const handleSaveThreshold = async () => {
    try {
      const days = Math.max(7, Math.min(365, Math.floor(Number(thresholdDraft) || 45)));
      await catalogGovernanceService.updateGovernanceConfig({ nearExpiryThresholdDays: days });
      await loadGov();
      if (onNotify) onNotify('success', `Đã cập nhật ngưỡng cảnh báo cận date toàn sàn: ${days} ngày.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể lưu ngưỡng cận date.');
    }
  };

  const handleEnforceExpiry = async () => {
    setEnforcingExpiry(true);
    try {
      const days = Math.max(7, Math.floor(Number(thresholdDraft) || expiryThreshold));
      const res = await catalogGovernanceService.enforceNearExpiry(days);
      if (onProductsChanged) await onProductsChanged();
      await loadGov();
      if (onNotify) {
        onNotify(
          res.takenDownCount > 0 ? 'info' : 'success',
          res.takenDownCount > 0
            ? `Đã tự động hạ ${res.takenDownCount} sản phẩm cận date (<${days} ngày) chưa khai báo xả kho.`
            : `Không có sản phẩm nào vi phạm cận date (<${days} ngày) chưa khai báo xả kho.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Lỗi quét sản phẩm cận date.');
    } finally {
      setEnforcingExpiry(false);
    }
  };

  const handleAddKeyword = async (e) => {
    e.preventDefault();
    const kw = newKeyword.trim().toLowerCase();
    if (kw.length < 2) return;
    try {
      const next = Array.from(new Set([...bannedKeywords, kw]));
      await catalogGovernanceService.updateGovernanceConfig({ bannedKeywords: next });
      setNewKeyword('');
      await loadGov();
      if (onNotify) onNotify('success', `Đã thêm từ khóa cấm "${kw}" vào bộ lọc tự động.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể thêm từ khóa cấm.');
    }
  };

  const handleRemoveKeyword = async (kw) => {
    try {
      const next = bannedKeywords.filter((k) => k !== kw);
      await catalogGovernanceService.updateGovernanceConfig({ bannedKeywords: next });
      await loadGov();
      if (onNotify) onNotify('info', `Đã gỡ từ khóa "${kw}" khỏi danh sách cấm.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể gỡ từ khóa cấm.');
    }
  };

  const handleConfirmPenalty = async (e) => {
    e.preventDefault();
    if (!penaltyTarget || penaltyReason.trim().length < 5) return;
    setSubmittingPenalty(true);
    try {
      await catalogGovernanceService.issueOperationalPenalty(penaltyTarget.shopId, {
        shopName: penaltyTarget.shopName,
        points: Number(penaltyPoints) || 5,
        reason: penaltyReason.trim(),
        orderId: penaltyOrderId.trim(),
      });
      await loadGov();
      if (onNotify) {
        onNotify(
          'info',
          `Đã trừ ${penaltyPoints} điểm vận hành gian hàng "${penaltyTarget.shopName}" do hủy đơn hết hàng ảo.`
        );
      }
      setPenaltyTarget(null);
      setPenaltyReason('');
      setPenaltyOrderId('');
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể trừ điểm vận hành.');
    } finally {
      setSubmittingPenalty(false);
    }
  };

  const handleDownloadAdminCsvTemplate = () => {
    const csv = generateProductCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'petosory_admin_master_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Admin Product Governance Sub-View Switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
        {[
          {
            id: 'queue',
            label: '1. Duyệt SP, Sửa đổi trọng yếu & Cận date',
            icon: Boxes,
            badge: counts.PENDING + counts.PENDING_REAPPROVAL + counts.NEAR_EXPIRY_ALERT,
          },
          {
            id: 'keywords',
            label: '2. Bộ lọc Từ khóa cấm & File mẫu CSV',
            icon: Ban,
            badge: bannedKeywords.length,
          },
          {
            id: 'penalties',
            label: '3. Điểm vận hành Shop & Hết hàng ảo',
            icon: Gauge,
            badge: (gov?.penalties || []).length,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`admin-prod-subtab-${tab.id}`}
              onClick={() => setSubView(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                  active ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* VIEW 1: PRODUCT MODERATION + REAPPROVAL DIFF + NEAR-EXPIRY AUTO-TAKEDOWN */}
      {subView === 'queue' && (
        <div className="space-y-5">
          {/* Near-Expiry Governance Strip */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200 dark:border-amber-800/70 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                  Kiểm soát Hạn sử dụng (Batch/Expiry) toàn sàn
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Phát hiện <strong className="text-rose-600">{counts.NEAR_EXPIRY_ALERT}</strong> sản phẩm cận date (&lt;{expiryThreshold} ngày) chưa khai báo Xả kho cận date.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-bold text-slate-600 dark:text-slate-300">Ngưỡng (ngày):</span>
                <input
                  type="number"
                  min={7}
                  max={365}
                  data-testid="admin-expiry-threshold-input"
                  value={thresholdDraft}
                  onChange={(e) => setThresholdDraft(e.target.value)}
                  className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-center"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleSaveThreshold}>
                  Lưu ngưỡng
                </Button>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                icon={Zap}
                data-testid="admin-enforce-expiry-btn"
                loading={enforcingExpiry}
                onClick={handleEnforceExpiry}
              >
                Quét &amp; Hạ SP cận date chưa xả kho
              </Button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
              <span className="text-xs font-bold text-slate-500">Tổng sản phẩm</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {counts.ALL}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter('PENDING_REAPPROVAL')}
              className={`text-left p-4 rounded-2xl border shadow-xs transition-all cursor-pointer ${
                counts.PENDING_REAPPROVAL > 0
                  ? 'bg-orange-50/80 dark:bg-orange-950/30 border-orange-300 dark:border-orange-700'
                  : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'
              }`}
            >
              <span className="text-xs font-bold text-orange-700 dark:text-orange-300">
                Chờ duyệt lại sửa đổi
              </span>
              <p className="text-2xl font-black text-orange-600 dark:text-orange-400 mt-1 tabular-nums">
                {counts.PENDING_REAPPROVAL}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('PENDING')}
              className="text-left p-4 rounded-2xl border bg-white dark:bg-slate-800 border-amber-200 dark:border-amber-800 shadow-xs cursor-pointer"
            >
              <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                Chờ duyệt SP mới
              </span>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                {counts.PENDING}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('NEAR_EXPIRY_ALERT')}
              className="text-left p-4 rounded-2xl border bg-white dark:bg-slate-800 border-rose-200 dark:border-rose-800 shadow-xs cursor-pointer"
            >
              <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
                Cận date chưa xả kho
              </span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                {counts.NEAR_EXPIRY_ALERT}
              </p>
            </button>
            <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
              <span className="text-xs font-bold text-slate-500">Vi phạm / Đã ẩn</span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
                {counts.VIOLATION}
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'ALL', label: 'Tất cả', count: counts.ALL },
                { id: 'PENDING_REAPPROVAL', label: 'Chờ duyệt sửa đổi', count: counts.PENDING_REAPPROVAL },
                { id: 'PENDING', label: 'Chờ duyệt mới', count: counts.PENDING },
                { id: 'NEAR_EXPIRY_ALERT', label: 'Cận date chưa xả kho', count: counts.NEAR_EXPIRY_ALERT },
                { id: 'VIOLATION', label: 'Vi phạm (Đã ẩn)', count: counts.VIOLATION },
                { id: 'APPROVED', label: 'Đã duyệt', count: counts.APPROVED },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    statusFilter === tab.id
                      ? 'bg-slate-900 dark:bg-orange-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-black/10 dark:bg-white/10 tabular-nums">
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên sản phẩm, SKU, thương hiệu, cửa hàng..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/40"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Lọc theo danh mục"
                className="sm:w-56 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.id === 'all' ? 'Tất cả danh mục' : cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Product Moderation Cards */}
          {filteredProducts.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-12 text-center space-y-2">
              <Boxes className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Không có sản phẩm nào khớp bộ lọc
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProducts.map((product) => {
                const badge = getModerationBadge(product);
                const isPending = product.moderationStatus === 'PENDING';
                const isReapproval = product.moderationStatus === 'PENDING_REAPPROVAL';
                const isViolation = product.moderationStatus === 'VIOLATION';
                const expiry = analyzeProductExpiry(product, expiryThreshold);
                const pc = product.pendingChanges;

                return (
                  <div
                    key={product.id}
                    data-testid={`admin-prod-card-${product.id}`}
                    className={`bg-white dark:bg-slate-800 rounded-2xl border p-4 shadow-xs transition-all ${
                      isReapproval
                        ? 'border-orange-400 dark:border-orange-600 ring-1 ring-orange-500/25'
                        : isPending
                        ? 'border-amber-300 dark:border-amber-700'
                        : isViolation
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/20 dark:bg-rose-950/10'
                        : 'border-slate-100 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row gap-4">
                      <img
                        src={product.image}
                        alt={product.name}
                        className={`w-full md:w-24 h-24 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 ${
                          isViolation || product.isHidden ? 'opacity-65 grayscale-[30%]' : ''
                        }`}
                      />

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {product.sku && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-mono font-bold">
                                  {product.sku}
                                </span>
                              )}
                              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                                {product.name}
                              </h3>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                              >
                                {badge.label}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1">
                                <Store className="w-3.5 h-3.5 text-purple-500" />
                                {product.shopName || 'Petosory Flagship Store'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Tag className="w-3.5 h-3.5 text-orange-500" />
                                {categoryNameById[product.category] || product.category}
                              </span>
                              <span>
                                Hãng: <strong>{product.brand || 'Petosory'}</strong>
                              </span>
                              <span className="tabular-nums">
                                Khả dụng: <strong>{product.stock}</strong> • Giữ chỗ:{' '}
                                <strong>{product.reservedStock || 0}</strong>
                              </span>
                              {expiry.hasBatch && (
                                <span
                                  className={`font-bold ${
                                    expiry.status === 'NEAR_EXPIRY_UNDECLARED' || expiry.status === 'EXPIRED'
                                      ? 'text-rose-600'
                                      : expiry.status === 'NEAR_EXPIRY_DECLARED'
                                      ? 'text-amber-600'
                                      : 'text-emerald-600'
                                  }`}
                                >
                                  HSD: {expiry.earliestExpiry} ({expiry.daysRemaining}d
                                  {product.isNearExpiryClearance ? ' • Xả kho' : ''})
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-base font-black text-orange-600 dark:text-orange-400 tabular-nums">
                              {formatCurrency(product.price)}
                            </span>
                          </div>
                        </div>

                        {/* Split-Approval Major Edit Diff Viewer */}
                        {isReapproval && pc && (
                          <div
                            data-testid={`admin-reapproval-diff-${product.id}`}
                            className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 space-y-2 text-xs"
                          >
                            <p className="font-black text-orange-800 dark:text-orange-300 flex items-center gap-1.5">
                              <AlertTriangle className="w-4 h-4 shrink-0" />
                              Đối chiếu thay đổi trọng yếu Shop vừa gửi ({(pc.majorFieldsChanged || []).map((f) => MAJOR_FIELD_LABELS[f] || f).join(', ')}):
                            </p>
                            <div className="space-y-1 text-[11.5px]">
                              {pc.name && pc.name !== product.name && (
                                <p className="flex flex-wrap items-center gap-1.5">
                                  <strong className="text-slate-600 dark:text-slate-300">Tên SP:</strong>
                                  <span className="line-through text-rose-600">{product.name}</span>
                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{pc.name}</span>
                                </p>
                              )}
                              {pc.category && pc.category !== product.category && (
                                <p className="flex flex-wrap items-center gap-1.5">
                                  <strong className="text-slate-600 dark:text-slate-300">Danh mục:</strong>
                                  <span className="line-through text-rose-600">
                                    {categoryNameById[product.category] || product.category}
                                  </span>
                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                    {categoryNameById[pc.category] || pc.category}
                                  </span>
                                </p>
                              )}
                              {pc.ingredients !== undefined && pc.ingredients !== (product.ingredients || '') && (
                                <p className="flex flex-wrap items-center gap-1.5">
                                  <strong className="text-slate-600 dark:text-slate-300">Thành phần:</strong>
                                  <span className="line-through text-rose-600">{product.ingredients || '(Trống)'}</span>
                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                                  <span className="font-bold text-emerald-700 dark:text-emerald-400">{pc.ingredients}</span>
                                </p>
                              )}
                              {pc.image && pc.image !== product.image && (
                                <p className="text-amber-800 dark:text-amber-300 font-semibold">
                                  • Shop đã thay đổi ảnh đại diện mới (kiểm tra kỹ trước khi duyệt).
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {product.violationReason && (
                          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>
                              <strong>Lý do vi phạm / ẩn:</strong> {product.violationReason}
                            </span>
                          </div>
                        )}

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {(isPending || isReapproval || isViolation || product.isHidden) && (
                              <button
                                type="button"
                                data-testid={`admin-approve-prod-${product.id}`}
                                disabled={busyId === product.id}
                                onClick={() => handleApprove(product)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {busyId === product.id
                                    ? 'Đang xử lý...'
                                    : isReapproval
                                    ? 'Duyệt bản sửa & Mở bán lại'
                                    : isPending
                                    ? 'Phê duyệt mở bán'
                                    : 'Gỡ cảnh báo & Mở bán lại'}
                                </span>
                              </button>
                            )}

                            {!isViolation && (
                              <button
                                type="button"
                                data-testid={`admin-violate-prod-${product.id}`}
                                disabled={busyId === product.id}
                                onClick={() => openViolateModal(product)}
                                className="px-3.5 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>{isReapproval ? 'Từ chối sửa đổi & Ẩn' : 'Ẩn sản phẩm vi phạm'}</span>
                              </button>
                            )}
                          </div>

                          <Link
                            to={`/product/${product.id}`}
                            className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600"
                          >
                            <span>Xem chi tiết</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: ADMIN BANNED KEYWORDS FILTER & CSV MASTER TEMPLATE */}
      {subView === 'keywords' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-500" />
                Bộ lọc Từ khóa cấm tự động (Đăng bán &amp; Import CSV)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Mọi sản phẩm đăng mới, chỉnh sửa hoặc import hàng loạt chứa từ khóa bên dưới đều bị hệ thống chặn ngay trước khi vào hàng chờ duyệt.
              </p>
            </div>

            <form onSubmit={handleAddKeyword} className="flex gap-2">
              <input
                type="text"
                data-testid="admin-new-keyword-input"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="Thêm từ khóa cấm (VD: kháng sinh thú y không đơn, hàng nhái...)"
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <Button
                type="submit"
                variant="danger"
                size="sm"
                icon={Plus}
                data-testid="admin-add-keyword-btn"
              >
                Thêm từ khóa
              </Button>
            </form>

            <div className="flex flex-wrap gap-2">
              {bannedKeywords.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold"
                >
                  <span>{kw}</span>
                  <button
                    type="button"
                    aria-label={`Xóa từ khóa ${kw}`}
                    onClick={() => handleRemoveKeyword(kw)}
                    className="hover:text-rose-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-sky-500" />
                  Định dạng File mẫu Import Excel/CSV toàn sàn
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Cấu trúc 18 cột chuẩn hóa áp dụng cho tất cả gian hàng khi tải lên hàng trăm mã SKU.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadAdminCsvTemplate}
              >
                Tải file mẫu
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(gov?.config?.csvTemplateColumns || []).map((col, idx) => (
                <span
                  key={col}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300"
                >
                  {idx + 1}. {col}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 3: SHOP OPERATIONAL SCORE & PHANTOM-STOCK CANCELLATION PENALTIES */}
      {subView === 'penalties' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(gov?.shopOperationalMetrics || []).map((m) => (
              <div
                key={m.shopId}
                data-testid={`admin-ops-metric-${m.shopId}`}
                className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white">
                      {m.shopName}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tỷ lệ hủy hết hàng ảo: <strong className="text-rose-600">{m.phantomCancelRatePercent}%</strong>
                      {' • '}Đã phạt: <strong>{m.penaltyCount} lần</strong> (-{m.totalDeducted}đ)
                    </p>
                  </div>
                  <span
                    data-testid={`admin-ops-score-${m.shopId}`}
                    className={`px-3 py-1 rounded-xl text-sm font-black tabular-nums ${
                      m.operationalScore >= 90
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : m.operationalScore >= 75
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {m.operationalScore}/100 điểm
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-slate-400 block">Đang giữ chỗ</span>
                    <strong className="text-sky-600 text-sm tabular-nums">{m.totalReservedStock}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-slate-400 block">Dưới safety stock</span>
                    <strong className="text-amber-600 text-sm tabular-nums">{m.lowSafetySkuCount}</strong>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                    <span className="text-slate-400 block">Cận date chưa xả</span>
                    <strong className="text-rose-600 text-sm tabular-nums">
                      {m.undeclaredNearExpiryCount}
                    </strong>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={AlertTriangle}
                    data-testid={`admin-penalize-shop-${m.shopId}`}
                    onClick={() => {
                      setPenaltyTarget(m);
                      setPenaltyPoints('5');
                      setPenaltyReason('Hủy đơn do hết hàng ảo (tồn kho thực tế không khớp số niêm yết).');
                    }}
                    className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400"
                  >
                    Trừ điểm vận hành
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-xs font-black text-slate-900 dark:text-white">
              Lịch sử trừ điểm vận hành gian hàng ({(gov?.penalties || []).length})
            </h4>
            {(gov?.penalties || []).length === 0 ? (
              <p className="text-xs text-slate-400 italic">Chưa có quyết định trừ điểm nào.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                {(gov?.penalties || []).map((pen) => (
                  <div key={pen.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <strong className="text-slate-900 dark:text-white">{pen.shopName}</strong>
                      {pen.orderId && (
                        <span className="ml-2 font-mono text-[11px] text-slate-500">#{pen.orderId}</span>
                      )}
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{pen.reason}</p>
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-black">
                        -{pen.pointsDeducted} điểm
                      </span>
                      <p className="text-[10px] text-slate-400 mt-1">{pen.createdAt}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hide Violating / Reject Reapproval Modal */}
      <Modal
        isOpen={Boolean(violateTarget)}
        onClose={() => setViolateTarget(null)}
        title={
          violateTarget?.moderationStatus === 'PENDING_REAPPROVAL'
            ? 'Từ chối bản chỉnh sửa trọng yếu & Ẩn sản phẩm'
            : 'Ẩn sản phẩm vi phạm'
        }
      >
        {violateTarget && (
          <form onSubmit={handleConfirmViolate} className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Sản phẩm <strong>{violateTarget.name}</strong> sẽ bị ẩn khỏi trang Cửa hàng công khai và gắn cờ vi phạm để Chủ Shop khắc phục.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Loại vi phạm
              </label>
              <select
                value={violatePreset}
                onChange={(e) => setViolatePreset(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                {VIOLATION_PRESETS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Chi tiết vi phạm {violatePreset === 'Khác' ? '(bắt buộc)' : '(tùy chọn)'}
              </label>
              <textarea
                rows={3}
                required={violatePreset === 'Khác'}
                value={violateDetail}
                onChange={(e) => setViolateDetail(e.target.value)}
                placeholder="Ghi rõ yêu cầu bổ sung giấy tờ hoặc chỉnh sửa nội dung..."
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" size="md" onClick={() => setViolateTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" variant="danger" size="md" loading={submittingViolate}>
                Xác nhận Ẩn vi phạm
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Operational Penalty Modal */}
      <Modal
        isOpen={Boolean(penaltyTarget)}
        onClose={() => setPenaltyTarget(null)}
        title={`Trừ điểm vận hành — ${penaltyTarget?.shopName || ''}`}
      >
        {penaltyTarget && (
          <form onSubmit={handleConfirmPenalty} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Số điểm trừ
                </label>
                <select
                  data-testid="admin-penalty-points-select"
                  value={penaltyPoints}
                  onChange={(e) => setPenaltyPoints(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                >
                  <option value="5">-5 điểm (Cảnh cáo hết hàng ảo)</option>
                  <option value="10">-10 điểm (Tái phạm hủy đơn hết hàng)</option>
                  <option value="15">-15 điểm (Vi phạm nghiêm trọng tồn ảo)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mã đơn liên quan (tùy chọn)
                </label>
                <input
                  type="text"
                  value={penaltyOrderId}
                  onChange={(e) => setPenaltyOrderId(e.target.value)}
                  placeholder="VD: ORD-8921"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lý do trừ điểm *
              </label>
              <textarea
                rows={3}
                required
                data-testid="admin-penalty-reason-input"
                value={penaltyReason}
                onChange={(e) => setPenaltyReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setPenaltyTarget(null)}>
                Hủy
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                data-testid="admin-penalty-confirm-btn"
                loading={submittingPenalty}
              >
                Xác nhận trừ điểm
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminProductModeration;
