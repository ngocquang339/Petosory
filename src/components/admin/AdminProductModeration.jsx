import React, { useMemo, useState } from 'react';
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
  Clock,
} from 'lucide-react';
import { productService } from '../../services/productService';
import { formatCurrency } from '../../utils/helpers';
import Button from '../common/Button';
import Modal from '../common/Modal';

const VIOLATION_PRESETS = [
  'Thiếu tem nhãn phụ tiếng Việt / chưa chứng minh được nguồn gốc xuất xứ',
  'Thông tin công dụng hoặc hình ảnh sai sự thật / gây hiểu nhầm',
  'Sản phẩm thuộc danh mục thuốc thú y kê đơn không được bán tự do',
  'Giá bán bất thường hoặc vi phạm chính sách niêm yết của sàn',
  'Khác',
];

const getModerationBadge = (product) => {
  if (product.moderationStatus === 'PENDING') {
    return {
      label: 'Chờ duyệt mở bán',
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
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'VIOLATION' | 'APPROVED'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState(null);

  // Violation Hide Modal
  const [violateTarget, setViolateTarget] = useState(null);
  const [violatePreset, setViolatePreset] = useState(VIOLATION_PRESETS[0]);
  const [violateDetail, setViolateDetail] = useState('');
  const [submittingViolate, setSubmittingViolate] = useState(false);

  const categoryNameById = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  const counts = useMemo(() => {
    const c = { ALL: products.length, PENDING: 0, VIOLATION: 0, APPROVED: 0 };
    products.forEach((p) => {
      if (p.moderationStatus === 'PENDING') c.PENDING += 1;
      else if (p.moderationStatus === 'VIOLATION') c.VIOLATION += 1;
      else c.APPROVED += 1;
    });
    return c;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const mod = p.moderationStatus || 'APPROVED';
      if (statusFilter !== 'ALL' && mod !== statusFilter) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = [p.name, p.brand, p.shopName, p.id, categoryNameById[p.category]]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    // Surface PENDING & VIOLATION first
    const priority = { PENDING: 0, VIOLATION: 1, APPROVED: 2 };
    return [...list].sort(
      (a, b) =>
        (priority[a.moderationStatus || 'APPROVED'] ?? 2) -
        (priority[b.moderationStatus || 'APPROVED'] ?? 2)
    );
  }, [products, statusFilter, categoryFilter, searchQuery, categoryNameById]);

  const handleApprove = async (product) => {
    setBusyId(product.id);
    try {
      await productService.approveProduct(product.id);
      if (onProductsChanged) await onProductsChanged();
      if (onNotify) {
        onNotify('success', `Đã phê duyệt "${product.name}" — sản phẩm đã hiển thị bán trên Cửa hàng.`);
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
      await productService.hideViolatingProduct(violateTarget.id, reason);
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

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Tổng sản phẩm trên sàn</span>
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
            Chờ phê duyệt
          </span>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {counts.PENDING}
          </p>
        </button>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <span className="text-xs font-bold text-slate-500">Đã duyệt hợp lệ</span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {counts.APPROVED}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setStatusFilter('VIOLATION')}
          className={`text-left p-4 rounded-2xl border shadow-xs transition-all cursor-pointer ${
            counts.VIOLATION > 0
              ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 hover:border-rose-500'
              : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700'
          }`}
        >
          <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
            Vi phạm / Bị ẩn bởi Admin
          </span>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {counts.VIOLATION}
          </p>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: 'Tất cả sản phẩm' },
            { id: 'PENDING', label: 'Chờ kiểm duyệt' },
            { id: 'VIOLATION', label: 'Vi phạm (Đã ẩn)' },
            { id: 'APPROVED', label: 'Đã duyệt' },
          ].map((tab) => {
            const active = statusFilter === tab.id;
            const count = counts[tab.id] || 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? tab.id === 'VIOLATION'
                      ? 'bg-rose-600 text-white'
                      : tab.id === 'PENDING'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-900 dark:bg-orange-500 text-white'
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

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên sản phẩm, thương hiệu, cửa hàng..."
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

      {/* Product Moderation List */}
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
            const isViolation = product.moderationStatus === 'VIOLATION';

            return (
              <div
                key={product.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-4 shadow-xs transition-all ${
                  isPending
                    ? 'border-amber-300 dark:border-amber-700 ring-1 ring-amber-500/20'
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
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                            {product.name}
                          </h3>
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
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
                          <span>Thương hiệu: <strong>{product.brand || 'Petosory'}</strong></span>
                          <span className="tabular-nums">Tồn kho: <strong>{product.stock}</strong></span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-base font-black text-orange-600 dark:text-orange-400 tabular-nums">
                          {formatCurrency(product.price)}
                        </span>
                      </div>
                    </div>

                    {product.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {product.description}
                      </p>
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
                        {(isPending || isViolation || product.isHidden) && (
                          <button
                            type="button"
                            disabled={busyId === product.id}
                            onClick={() => handleApprove(product)}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              {busyId === product.id
                                ? 'Đang xử lý...'
                                : isPending
                                ? 'Phê duyệt mở bán'
                                : 'Gỡ cảnh báo & Mở bán lại'}
                            </span>
                          </button>
                        )}

                        {!isViolation && (
                          <button
                            type="button"
                            disabled={busyId === product.id}
                            onClick={() => openViolateModal(product)}
                            className="px-3.5 py-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Ẩn sản phẩm vi phạm</span>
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

      {/* Hide Violating Product Modal */}
      <Modal
        isOpen={Boolean(violateTarget)}
        onClose={() => setViolateTarget(null)}
        title={`Ẩn sản phẩm vi phạm`}
      >
        {violateTarget && (
          <form onSubmit={handleConfirmViolate} className="space-y-4">
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Sản phẩm <strong>{violateTarget.name}</strong> sẽ lập tức bị gỡ khỏi trang Cửa hàng công khai và gắn cờ vi phạm để Chủ Shop khắc phục.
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
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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
    </div>
  );
};

export default AdminProductModeration;
