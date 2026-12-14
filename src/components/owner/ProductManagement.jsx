import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Minus,
  PackagePlus,
  Plus,
  Search,
  Star,
  Tag,
} from 'lucide-react';
import { PRODUCT_CATEGORIES } from '../../utils/constants';
import { formatCurrency } from '../../utils/helpers';
import { productService } from '../../services/productService';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';

const SAMPLE_IMAGES = [
  {
    label: 'Hạt cho chó',
    url: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Pate cho mèo',
    url: 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Sữa tắm / Spa',
    url: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?w=600&auto=format&fit=crop&q=80',
  },
  {
    label: 'Phụ kiện / Đồ chơi',
    url: 'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600&auto=format&fit=crop&q=80',
  },
];

const EMPTY_FORM = {
  name: '',
  brand: 'Petosory',
  category: 'food',
  petType: 'all',
  price: '',
  originalPrice: '',
  stock: '20',
  image: SAMPLE_IMAGES[0].url,
  description: '',
  isFeatured: false,
  isHidden: false,
};

export const ProductManagement = ({ products = [], onProductsChanged }) => {
  const [categories, setCategories] = useState(() => productService.getCategoriesSync());
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const syncCategories = () => setCategories(productService.getCategoriesSync());
    window.addEventListener('petosory:categories-updated', syncCategories);
    return () => window.removeEventListener('petosory:categories-updated', syncCategories);
  }, []);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [visibilityFilter, setVisibilityFilter] = useState('all'); // 'all' | 'visible' | 'hidden' | 'low-stock'
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  // Add / Edit Product Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const stats = useMemo(() => {
    let activeCount = 0;
    let hiddenCount = 0;
    let totalStock = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    products.forEach((p) => {
      const stk = Number(p.stock) || 0;
      totalStock += stk;
      if (p.isHidden) hiddenCount += 1;
      else activeCount += 1;
      if (stk === 0) outOfStockCount += 1;
      else if (stk <= 10) lowStockCount += 1;
    });

    return {
      total: products.length,
      activeCount,
      hiddenCount,
      totalStock,
      lowStockCount,
      outOfStockCount,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (visibilityFilter === 'visible' && p.isHidden) return false;
      if (visibilityFilter === 'hidden' && !p.isHidden) return false;
      if (visibilityFilter === 'low-stock' && (Number(p.stock) || 0) > 10) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.brand || '').toLowerCase().includes(q) ||
        String(p.id || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, visibilityFilter]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name || '',
      brand: product.brand || 'Petosory',
      category: product.category || 'food',
      petType: product.petType || 'all',
      price: String(product.price || ''),
      originalPrice: product.originalPrice ? String(product.originalPrice) : '',
      stock: String(product.stock ?? 0),
      image: product.image || SAMPLE_IMAGES[0].url,
      description: product.description || '',
      isFeatured: Boolean(product.isFeatured),
      isHidden: Boolean(product.isHidden),
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        brand: form.brand,
        category: form.category,
        petType: form.petType,
        price: Number(form.price),
        originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
        stock: Number(form.stock),
        image: form.image,
        description: form.description,
        isFeatured: form.isFeatured,
        isHidden: form.isHidden,
      };

      if (editingProduct) {
        await productService.updateProduct(editingProduct.id, payload);
        showToast(`Đã cập nhật sản phẩm "${payload.name}" thành công!`);
      } else {
        await productService.createProduct(payload);
        showToast(`Đã thêm sản phẩm mới "${payload.name}" lên Pet Shop!`);
      }

      setModalOpen(false);
      if (onProductsChanged) await onProductsChanged();
    } catch (err) {
      setFormError(err.message || 'Không thể lưu sản phẩm');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisibility = async (product) => {
    setBusyId(product.id);
    try {
      const updated = await productService.toggleProductVisibility(product.id);
      if (onProductsChanged) await onProductsChanged();
      showToast(
        updated.isHidden
          ? `Đã ẩn "${updated.name}" khỏi trang Cửa hàng.`
          : `Đã hiển thị lại "${updated.name}" trên trang Cửa hàng!`
      );
    } catch (err) {
      showToast(err.message || 'Lỗi đổi trạng thái hiển thị', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdjustStock = async (product, delta) => {
    setBusyId(product.id);
    try {
      const updated = await productService.adjustStock(product.id, delta);
      if (onProductsChanged) await onProductsChanged();
      showToast(
        `Đã cập nhật tồn kho "${updated.name}": còn ${updated.stock} sản phẩm.`
      );
    } catch (err) {
      showToast(err.message || 'Lỗi cập nhật tồn kho', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const categoryLabelMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[c.id] = c.name;
    });
    return map;
  }, [categories]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 4 Compact Inventory KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tổng sản phẩm</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{stats.total}</p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
            {stats.activeCount} đang bán • {stats.hiddenCount} đang ẩn
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tổng số lượng tồn kho</p>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {stats.totalStock.toLocaleString('vi-VN')}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Tự động trừ khi đơn giao xong
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200/70 dark:border-amber-500/30 shadow-xs">
          <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">Sắp hết hàng (≤ 10)</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {stats.lowStockCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Cần nhập thêm hàng sớm
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200/70 dark:border-rose-500/30 shadow-xs">
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">Đã hết hàng (0)</p>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {stats.outOfStockCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Bấm +10 để nhập nhanh
          </p>
        </div>
      </div>

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Toolbar: Search, Filters & Add Product CTA */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên sản phẩm, nhãn hiệu..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value)}
            className="text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer"
          >
            <option value="all">Trạng thái: Tất cả</option>
            <option value="visible">Đang bán</option>
            <option value="hidden">Đang ẩn</option>
            <option value="low-stock">Sắp / Đã hết hàng (≤ 10)</option>
          </select>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          icon={PackagePlus}
          onClick={openAddModal}
          className="shrink-0 font-bold"
        >
          Thêm sản phẩm mới
        </Button>
      </div>

      {/* Product Inventory List */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-14 text-center border border-slate-100 dark:border-slate-700 space-y-2">
          <Boxes className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không có sản phẩm nào phù hợp
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProducts.map((product) => {
            const stock = Number(product.stock) || 0;
            const isOutOfStock = stock === 0;
            const isLowStock = stock > 0 && stock <= 10;
            const isBusy = busyId === product.id;

            return (
              <div
                key={product.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-4 transition-all ${
                  product.isHidden
                    ? 'border-slate-200 dark:border-slate-700 opacity-75'
                    : isOutOfStock
                    ? 'border-rose-300 dark:border-rose-500/50'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                <div className="flex gap-3.5">
                  {/* Thumbnail */}
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0">
                    <img
                      src={product.image}
                      alt={product.name}
                      className={`w-full h-full object-cover ${product.isHidden ? 'grayscale' : ''}`}
                    />
                    {product.isHidden && (
                      <span className="absolute inset-x-0 bottom-0 bg-slate-900/85 text-white text-[9px] font-extrabold text-center py-0.5 uppercase">
                        Đang ẩn
                      </span>
                    )}
                  </div>

                  {/* Product Details */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {categoryLabelMap[product.category] || product.category}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">• {product.brand}</span>
                      {product.isFeatured && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          <Star className="w-2.5 h-2.5 fill-current" /> Nổi bật
                        </span>
                      )}
                    </div>

                    <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                      {product.name}
                    </h4>

                    {product.moderationStatus === 'VIOLATION' && (
                      <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg px-2 py-1 mt-1">
                        Admin đã ẩn vi phạm: {product.violationReason || 'Vi phạm chính sách sàn'}
                      </div>
                    )}
                    {product.moderationStatus === 'PENDING' && (
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-1 mt-1">
                        Đang chờ Quản trị viên kiểm duyệt trước khi mở bán
                      </div>
                    )}

                    <div className="flex items-baseline gap-2 pt-0.5">
                      <span className="text-sm font-black text-orange-600 dark:text-amber-400 tabular-nums">
                        {formatCurrency(product.price)}
                      </span>
                      {product.originalPrice && product.originalPrice > product.price && (
                        <span className="text-[11px] text-slate-400 line-through tabular-nums">
                          {formatCurrency(product.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bottom Bar: Quick Stock Adjuster + Edit & Hide/Show Buttons */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5">
                  {/* Stock Quick Controls */}
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[11px] font-extrabold px-2 py-1 rounded-lg inline-flex items-center gap-1 ${
                        isOutOfStock
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : isLowStock
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {(isOutOfStock || isLowStock) && <AlertTriangle className="w-3 h-3" />}
                      Kho: {stock}
                    </span>

                    <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-hidden">
                      <button
                        type="button"
                        disabled={isBusy || stock <= 0}
                        onClick={() => handleAdjustStock(product, -1)}
                        title="Giảm 1 tồn kho"
                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdjustStock(product, 1)}
                        title="Tăng 1 tồn kho"
                        className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-l border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdjustStock(product, 10)}
                        title="Nhập thêm 10 sản phẩm"
                        className="px-2 py-1 text-[10px] font-extrabold text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 border-l border-slate-200 dark:border-slate-700 cursor-pointer"
                      >
                        +10
                      </button>
                    </div>
                  </div>

                  {/* Edit & Visibility Buttons */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(product)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleToggleVisibility(product)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 border transition-colors cursor-pointer ${
                        product.isHidden
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                          : 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {product.isHidden ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Hiện bán</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Ẩn SP</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingProduct ? `Chỉnh sửa: ${editingProduct.name}` : 'Thêm sản phẩm mới lên Pet Shop'}
        size="md"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <Input
            label="Tên sản phẩm"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="VD: Hạt dinh dưỡng Royal Canin Indoor cho mèo"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Thương hiệu"
              value={form.brand}
              onChange={(e) => setForm({ ...form, brand: e.target.value })}
              placeholder="Royal Canin..."
            />

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Danh mục
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {categories.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Dành cho
              </label>
              <select
                value={form.petType}
                onChange={(e) => setForm({ ...form, petType: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="all">Chó &amp; Mèo</option>
                <option value="dog">Chó</option>
                <option value="cat">Mèo</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Giá bán (VNĐ)"
              type="number"
              required
              min={1000}
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              placeholder="250000"
            />
            <Input
              label="Giá gốc (tùy chọn)"
              type="number"
              min={0}
              value={form.originalPrice}
              onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
              placeholder="320000"
            />
            <Input
              label="Số lượng tồn kho"
              type="number"
              required
              min={0}
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
              placeholder="30"
            />
          </div>

          <div className="space-y-2">
            <Input
              label="Link ảnh sản phẩm (URL)"
              value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
              placeholder="https://..."
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400">Chọn nhanh ảnh mẫu:</span>
              {SAMPLE_IMAGES.map((img) => (
                <button
                  key={img.label}
                  type="button"
                  onClick={() => setForm({ ...form, image: img.url })}
                  className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-orange-950/40 text-[10px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {img.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả sản phẩm
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Công dụng, thành phần, hướng dẫn sử dụng..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                className="rounded accent-orange-500"
              />
              <span>Gắn nhãn Nổi bật trên Trang chủ</span>
            </label>

            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isHidden}
                onChange={(e) => setForm({ ...form, isHidden: e.target.checked })}
                className="rounded accent-slate-600"
              />
              <span>Tạm ẩn khỏi Cửa hàng</span>
            </label>
          </div>

          {formError && <p className="text-xs text-rose-500 font-semibold">{formError}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="md" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={saving} icon={Tag}>
              {editingProduct ? 'Lưu thay đổi' : 'Đăng sản phẩm'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ProductManagement;
