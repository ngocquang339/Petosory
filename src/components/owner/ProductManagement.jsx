import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  FileSpreadsheet,
  Sparkles,
  CalendarClock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Layers,
  Lock,
  Upload,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { formatCurrency } from '../../utils/helpers';
import { productService } from '../../services/productService';
import { compressChatImageFile } from '../../services/crmService';
import {
  catalogGovernanceService,
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
  MAJOR_FIELD_LABELS,
  classifyProductEdit,
  analyzeProductExpiry,
} from '../../services/catalogGovernanceService';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import BulkImportModal from '../shop/BulkImportModal';
import CatalogProposalModal from '../shop/CatalogProposalModal';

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
  sku: '',
  name: '',
  brand: 'Royal Canin',
  category: 'food',
  petType: 'dog',
  breed: '',
  lifeStage: 'all',
  healthTags: [],
  price: '',
  originalPrice: '',
  stock: '20',
  safetyStock: '10',
  image: SAMPLE_IMAGES[0].url,
  ingredients: '',
  description: '',
  variants: [],
  batches: [],
  isNearExpiryClearance: false,
  isFeatured: false,
  isHidden: false,
};

export const ProductManagement = ({
  products = [],
  onProductsChanged,
  shopName = 'Petosory Flagship Store',
  shopId = 'shop-flagship',
}) => {
  const [categories, setCategories] = useState(() => productService.getCategoriesSync());
  const [governance, setGovernance] = useState(() =>
    catalogGovernanceService.getGovernanceStateSync()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [visibilityFilter, setVisibilityFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);

  // Add / Edit Product Modal state
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [coverUploadError, setCoverUploadError] = useState('');
  const [saving, setSaving] = useState(false);
  const coverFileInputRef = useRef(null);

  const handleSelectCoverImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCoverUploadError('');
    try {
      const compressed = await compressChatImageFile(file);
      setForm((prev) => ({ ...prev, image: compressed }));
    } catch (err) {
      setCoverUploadError(err?.message || 'Không thể tải ảnh bìa lên.');
    }
  };

  const loadGovernance = async () => {
    const data = await catalogGovernanceService.getGovernanceState();
    setGovernance(data);
  };

  useEffect(() => {
    loadGovernance();
    const syncCategories = () => setCategories(productService.getCategoriesSync());
    const syncGov = () => loadGovernance();
    window.addEventListener('petosory:categories-updated', syncCategories);
    window.addEventListener('petosory:catalog-governance-updated', syncGov);
    return () => {
      window.removeEventListener('petosory:categories-updated', syncCategories);
      window.removeEventListener('petosory:catalog-governance-updated', syncGov);
    };
  }, []);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  const expiryThreshold = governance?.config?.nearExpiryThresholdDays || 45;
  const masterBrands = governance?.config?.masterBrands || [];
  const bannedKeywords = governance?.config?.bannedKeywords || [];

  const myOperationalMetric = useMemo(() => {
    const list = governance?.shopOperationalMetrics || [];
    return (
      list.find((m) => m.shopId === shopId) ||
      list.find((m) => m.shopName?.toLowerCase() === shopName.toLowerCase()) || {
        operationalScore: 100,
        phantomCancelRatePercent: 0,
        penaltyCount: 0,
      }
    );
  }, [governance, shopId, shopName]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let hiddenCount = 0;
    let totalStock = 0;
    let totalReserved = 0;
    let lowSafetyCount = 0;
    let nearExpiryAlertCount = 0;
    let pendingReviewCount = 0;

    products.forEach((p) => {
      const stk = Number(p.stock) || 0;
      const resv = Number(p.reservedStock) || 0;
      const safe = Number(p.safetyStock ?? 10);
      totalStock += stk;
      totalReserved += resv;
      if (p.isHidden) hiddenCount += 1;
      else activeCount += 1;
      if (stk <= safe) lowSafetyCount += 1;
      if (p.moderationStatus === 'PENDING' || p.moderationStatus === 'PENDING_REAPPROVAL') {
        pendingReviewCount += 1;
      }
      const exp = analyzeProductExpiry(p, expiryThreshold);
      if (exp.status === 'NEAR_EXPIRY_UNDECLARED' || exp.status === 'EXPIRED') {
        nearExpiryAlertCount += 1;
      }
    });

    return {
      total: products.length,
      activeCount,
      hiddenCount,
      totalStock,
      totalReserved,
      lowSafetyCount,
      nearExpiryAlertCount,
      pendingReviewCount,
    };
  }, [products, expiryThreshold]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const stk = Number(p.stock) || 0;
      const safe = Number(p.safetyStock ?? 10);
      const exp = analyzeProductExpiry(p, expiryThreshold);
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (visibilityFilter === 'visible' && p.isHidden) return false;
      if (visibilityFilter === 'hidden' && !p.isHidden) return false;
      if (visibilityFilter === 'low-stock' && stk > safe) return false;
      if (
        visibilityFilter === 'near-expiry' &&
        exp.status !== 'NEAR_EXPIRY_UNDECLARED' &&
        exp.status !== 'NEAR_EXPIRY_DECLARED' &&
        exp.status !== 'EXPIRED'
      ) {
        return false;
      }
      if (
        visibilityFilter === 'pending-review' &&
        p.moderationStatus !== 'PENDING' &&
        p.moderationStatus !== 'PENDING_REAPPROVAL'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.brand || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.id || '').toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, categoryFilter, visibilityFilter, expiryThreshold]);

  // Real-time split-approval classification while editing an APPROVED product
  const liveSplitPreview = useMemo(() => {
    if (!editingProduct) return null;
    return classifyProductEdit(editingProduct, {
      name: form.name,
      image: form.image,
      category: form.category,
      ingredients: form.ingredients,
      price: Number(form.price) || editingProduct.price,
      stock: Number(form.stock),
      safetyStock: Number(form.safetyStock),
    });
  }, [editingProduct, form]);

  const openAddModal = () => {
    setEditingProduct(null);
    setForm({
      ...EMPTY_FORM,
      brand: masterBrands[0] || 'Royal Canin',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      sku: product.sku || '',
      name: product.name || '',
      brand: product.brand || masterBrands[0] || 'Petosory',
      category: product.category || 'food',
      petType: product.petAttributes?.species || product.petType || 'all',
      breed: product.petAttributes?.breed || '',
      lifeStage: product.petAttributes?.lifeStage || 'all',
      healthTags: Array.isArray(product.petAttributes?.healthTags)
        ? product.petAttributes.healthTags
        : [],
      price: String(product.price || ''),
      originalPrice: product.originalPrice ? String(product.originalPrice) : '',
      stock: String(product.stock ?? 0),
      safetyStock: String(product.safetyStock ?? 10),
      image: product.image || SAMPLE_IMAGES[0].url,
      ingredients: product.ingredients || '',
      description: product.description || '',
      variants: Array.isArray(product.variants) ? structuredClone(product.variants) : [],
      batches: Array.isArray(product.batches) ? structuredClone(product.batches) : [],
      isNearExpiryClearance: Boolean(product.isNearExpiryClearance),
      isFeatured: Boolean(product.isFeatured),
      isHidden: Boolean(product.isHidden),
    });
    setFormError('');
    setModalOpen(true);
  };

  const toggleHealthTag = (tagId) => {
    setForm((prev) => {
      const exists = prev.healthTags.includes(tagId);
      return {
        ...prev,
        healthTags: exists
          ? prev.healthTags.filter((t) => t !== tagId)
          : [...prev.healthTags, tagId],
      };
    });
  };

  const handleAddVariantRow = () => {
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `var-${Date.now()}-${prev.variants.length}`,
          label: '',
          sku: `${prev.sku || 'SKU'}-V${prev.variants.length + 1}`,
          price: Number(prev.price) || 100000,
          stock: 10,
        },
      ],
    }));
  };

  const handleUpdateVariant = (idx, field, val) => {
    setForm((prev) => {
      const next = [...prev.variants];
      next[idx] = {
        ...next[idx],
        [field]: field === 'price' || field === 'stock' ? Math.max(0, Number(val) || 0) : val,
      };
      return { ...prev, variants: next };
    });
  };

  const handleRemoveVariant = (idx) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== idx),
    }));
  };

  const handleAddBatchRow = () => {
    const defaultExp = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
    setForm((prev) => ({
      ...prev,
      batches: [
        ...prev.batches,
        {
          id: `lot-${Date.now()}-${prev.batches.length}`,
          batchCode: `LOT-${String(Date.now()).slice(-4)}`,
          expiryDate: defaultExp,
          quantity: Number(prev.stock) || 20,
        },
      ],
    }));
  };

  const handleUpdateBatch = (idx, field, val) => {
    setForm((prev) => {
      const next = [...prev.batches];
      next[idx] = {
        ...next[idx],
        [field]: field === 'quantity' ? Math.max(0, Math.floor(Number(val) || 0)) : val,
      };
      return { ...prev, batches: next };
    });
  };

  const handleRemoveBatch = (idx) => {
    setForm((prev) => ({
      ...prev,
      batches: prev.batches.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const cleanedVariants = form.variants.filter((v) => String(v.label || '').trim().length > 0);
      const cleanedBatches = form.batches.filter((b) => String(b.expiryDate || '').trim().length > 0);
      const computedStock =
        cleanedVariants.length > 0
          ? cleanedVariants.reduce((sum, v) => sum + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
          : Math.max(0, Math.floor(Number(form.stock) || 0));

      const payload = {
        sku: form.sku,
        name: form.name,
        brand: form.brand,
        shopName,
        category: form.category,
        petType: form.petType,
        price: Number(form.price),
        originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
        stock: computedStock,
        safetyStock: Math.max(0, Math.floor(Number(form.safetyStock) || 0)),
        image: form.image,
        ingredients: form.ingredients,
        description: form.description,
        variants: cleanedVariants,
        petAttributes: {
          species: form.petType,
          breed: form.breed,
          lifeStage: form.lifeStage,
          healthTags: form.healthTags,
        },
        batches: cleanedBatches,
        isNearExpiryClearance: form.isNearExpiryClearance,
        isFeatured: form.isFeatured,
        isHidden: form.isHidden,
      };

      if (editingProduct) {
        const res = await productService.updateProduct(editingProduct.id, payload);
        if (res?.splitApproval?.requiresReapproval) {
          showToast(
            `Đã gửi bản chỉnh sửa "${payload.name}" về hàng chờ Admin duyệt lại (${(
              res.splitApproval.majorFieldLabels || []
            ).join(', ')}) để bảo vệ người mua.`,
            'warning'
          );
        } else {
          showToast(`Cập nhật tức thì thành công cho "${payload.name}" (không gián đoạn hiển thị)!`);
        }
      } else {
        await productService.createProduct(payload);
        showToast(
          `Đã đăng sản phẩm mới "${payload.name}" — sản phẩm đang chờ Admin phê duyệt mở bán.`
        );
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
      showToast(`Cập nhật tồn kho ngay: "${updated.name}" còn ${updated.stock} khả dụng.`);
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

  const speciesLabelMap = useMemo(() => {
    const map = {};
    PET_SPECIES.forEach((s) => {
      map[s.id] = `${s.emoji} ${s.label}`;
    });
    return map;
  }, []);

  const lifeStageLabelMap = useMemo(() => {
    const map = {};
    PET_LIFE_STAGES.forEach((s) => {
      map[s.id] = s.label;
    });
    return map;
  }, []);

  const healthLabelMap = useMemo(() => {
    const map = {};
    PET_HEALTH_TAGS.forEach((t) => {
      map[t.id] = t.label;
    });
    return map;
  }, []);

  const brandOptions = useMemo(() => {
    const set = new Set([...masterBrands]);
    if (form.brand) set.add(form.brand);
    return Array.from(set);
  }, [masterBrands, form.brand]);

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 5 Compact Inventory & Governance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Tổng mã SKU</p>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
            {stats.total}
          </p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
            {stats.activeCount} đang bán • {stats.pendingReviewCount} chờ duyệt
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Tồn khả dụng / Giữ chỗ
          </p>
          <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {stats.totalStock.toLocaleString('vi-VN')}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Đang giữ chỗ đơn mới: <strong className="text-sky-600">{stats.totalReserved}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setVisibilityFilter(visibilityFilter === 'low-stock' ? 'all' : 'low-stock')}
          className="text-left bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200/70 dark:border-amber-500/30 shadow-xs cursor-pointer hover:border-amber-400 transition-colors"
        >
          <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
            Dưới ngưỡng an toàn
          </p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {stats.lowSafetyCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            SKU chạm safety stock
          </p>
        </button>

        <button
          type="button"
          onClick={() => setVisibilityFilter(visibilityFilter === 'near-expiry' ? 'all' : 'near-expiry')}
          className="text-left bg-white dark:bg-slate-800 p-4 rounded-2xl border border-rose-200/70 dark:border-rose-500/30 shadow-xs cursor-pointer hover:border-rose-400 transition-colors"
        >
          <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
            Cảnh báo cận date (&lt;{expiryThreshold}d)
          </p>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {stats.nearExpiryAlertCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Chưa khai báo xả kho
          </p>
        </button>

        <div className="col-span-2 lg:col-span-1 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-emerald-200/70 dark:border-emerald-500/30 shadow-xs">
          <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            Điểm vận hành Shop
          </p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {myOperationalMetric.operationalScore}/100
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Hủy hết hàng ảo: <strong>{myOperationalMetric.phantomCancelRatePercent}%</strong>
          </p>
        </div>
      </div>

      {/* Action Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-product-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : toast.type === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.type === 'warning' ? (
            <ShieldAlert className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Toolbar: Search, Filters & Bulk/Proposal/Add CTAs */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên SP, SKU, thương hiệu..."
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
            <option value="pending-review">Chờ duyệt / Duyệt lại</option>
            <option value="low-stock">Dưới ngưỡng an toàn</option>
            <option value="near-expiry">Cận date / Xả kho</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={FileSpreadsheet}
            data-testid="shop-bulk-import-btn"
            onClick={() => setBulkModalOpen(true)}
            className="font-bold border-sky-300 text-sky-700 dark:border-sky-700 dark:text-sky-300"
          >
            Import CSV/Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Sparkles}
            data-testid="shop-propose-catalog-btn"
            onClick={() => setProposalModalOpen(true)}
            className="font-bold border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-300"
          >
            Đề xuất Hãng / Danh mục
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={PackagePlus}
            data-testid="shop-add-product-btn"
            onClick={openAddModal}
            className="font-bold"
          >
            Thêm sản phẩm
          </Button>
        </div>
      </div>

      {/* Product Inventory Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-14 text-center border border-slate-100 dark:border-slate-700 space-y-2">
          <Boxes className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không có sản phẩm nào phù hợp bộ lọc
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProducts.map((product) => {
            const stock = Number(product.stock) || 0;
            const reserved = Number(product.reservedStock) || 0;
            const safety = Number(product.safetyStock ?? 10);
            const isOutOfStock = stock === 0;
            const isLowSafety = stock > 0 && stock <= safety;
            const isBusy = busyId === product.id;
            const expiry = analyzeProductExpiry(product, expiryThreshold);
            const species = product.petAttributes?.species || product.petType || 'all';
            const lifeStage = product.petAttributes?.lifeStage || 'all';
            const healthTags = product.petAttributes?.healthTags || [];

            return (
              <div
                key={product.id}
                data-testid={`shop-product-card-${product.id}`}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-4 shadow-xs flex flex-col justify-between gap-3.5 transition-all ${
                  product.moderationStatus === 'PENDING_REAPPROVAL'
                    ? 'border-amber-400 dark:border-amber-600 ring-1 ring-amber-400/30'
                    : product.isHidden
                    ? 'border-slate-200 dark:border-slate-700 opacity-85'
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

                  {/* Product Metadata */}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {product.sku && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-slate-700 text-white text-[9.5px] font-mono font-bold">
                          {product.sku}
                        </span>
                      )}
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

                    {/* Pet Attributes & Expiry Badges */}
                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-semibold">
                        {speciesLabelMap[species] || species}
                      </span>
                      {lifeStage !== 'all' && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 font-semibold">
                          {lifeStageLabelMap[lifeStage] || lifeStage}
                        </span>
                      )}
                      {healthTags.slice(0, 2).map((ht) => (
                        <span
                          key={ht}
                          className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 font-semibold"
                        >
                          {healthLabelMap[ht] || ht}
                        </span>
                      ))}
                      {expiry.hasBatch && (
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                            expiry.status === 'EXPIRED' || expiry.status === 'NEAR_EXPIRY_UNDECLARED'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : expiry.status === 'NEAR_EXPIRY_DECLARED'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {expiry.status === 'EXPIRED'
                            ? `Hết hạn (${expiry.earliestExpiry})`
                            : expiry.status === 'NEAR_EXPIRY_UNDECLARED'
                            ? `Cận date (${expiry.daysRemaining}d — Chưa xả kho!)`
                            : expiry.status === 'NEAR_EXPIRY_DECLARED'
                            ? `Xả kho cận date (${expiry.daysRemaining}d)`
                            : `HSD: ${expiry.earliestExpiry}`}
                        </span>
                      )}
                    </div>

                    {/* Variants preview */}
                    {Array.isArray(product.variants) && product.variants.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                        <Layers className="w-3 h-3 text-slate-400" />
                        {product.variants.slice(0, 3).map((v) => (
                          <span
                            key={v.id || v.label}
                            className="text-[10px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold"
                          >
                            {v.label} ({v.stock})
                          </span>
                        ))}
                        {product.variants.length > 3 && (
                          <span className="text-[10px] text-slate-400">
                            +{product.variants.length - 3} loại
                          </span>
                        )}
                      </div>
                    )}

                    {/* Moderation Banners */}
                    {product.moderationStatus === 'VIOLATION' && (
                      <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-lg px-2 py-1">
                        Admin đã ẩn vi phạm: {product.violationReason || 'Vi phạm chính sách sàn'}
                      </div>
                    )}
                    {product.moderationStatus === 'PENDING' && (
                      <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg px-2 py-1">
                        Đang chờ Quản trị viên kiểm duyệt lần đầu trước khi mở bán
                      </div>
                    )}
                    {product.moderationStatus === 'PENDING_REAPPROVAL' && (
                      <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-lg px-2 py-1 flex items-start gap-1.5">
                        <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          Chờ Admin duyệt lại sửa đổi: {product.reapprovalReason || 'Thay đổi trường trọng yếu'}
                        </span>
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

                {/* Bottom Bar: Inventory Reserve + Safety Stock + Quick Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-[11px] font-extrabold px-2 py-1 rounded-lg inline-flex items-center gap-1 ${
                        isOutOfStock
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                          : isLowSafety
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {(isOutOfStock || isLowSafety) && <AlertTriangle className="w-3 h-3" />}
                      Khả dụng: {stock}
                    </span>

                    <span
                      title="Số lượng đang được giữ chỗ cho đơn khách mới đặt"
                      className="text-[10.5px] font-bold px-2 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300"
                    >
                      Giữ chỗ: {reserved}
                    </span>

                    <span className="text-[10px] font-semibold text-slate-400">
                      (An toàn ≤ {safety})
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid={`shop-edit-prod-${product.id}`}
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

      {/* Enhanced Add / Edit Product Modal with Split-Approval, Variants, Pet Attributes & Batches */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingProduct ? `Chỉnh sửa: ${editingProduct.name}` : 'Thêm sản phẩm mới lên Pet Shop'
        }
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          {/* Live Split-Approval Policy Indicator */}
          {editingProduct && liveSplitPreview && (
            <div
              data-testid="split-approval-preview"
              className={`p-3 rounded-2xl border text-xs flex items-start gap-2 ${
                liveSplitPreview.requiresReapproval
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {liveSplitPreview.requiresReapproval ? (
                <>
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-black">
                      Bắt buộc đẩy về hàng chờ Admin duyệt lại (Chống đổi tráo sản phẩm)
                    </p>
                    <p className="text-[11px] mt-0.5">
                      Bạn vừa chỉnh sửa trường trọng yếu:{' '}
                      <strong>
                        {liveSplitPreview.majorFieldsChanged
                          .map((f) => MAJOR_FIELD_LABELS[f] || f)
                          .join(', ')}
                      </strong>
                      . Sản phẩm sẽ tạm ẩn cho đến khi Admin xác nhận bản mới.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Cập nhật trực tiếp tức thì (Không cần duyệt lại)</p>
                    <p className="text-[11px] opacity-90">
                      Sửa tồn kho, giảm giá nhẹ (≤40%), phân loại giá/tồn, lô date hoặc thuộc tính lọc được áp dụng ngay. Nếu sửa Tên / Ảnh / Danh mục / Thành phần sẽ tự đẩy về Admin duyệt lại.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Core Identity (Major fields labeled clearly) */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-3">
              <Input
                label="Tên sản phẩm * (Duyệt lại nếu sửa)"
                data-testid="prod-form-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: Hạt dinh dưỡng Royal Canin Indoor cho mèo"
              />
            </div>
            <Input
              label="Mã SKU"
              data-testid="prod-form-sku"
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="SKU-RC-01"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Thương hiệu chuẩn
                </label>
                <button
                  type="button"
                  onClick={() => setProposalModalOpen(true)}
                  className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                >
                  + Đề xuất hãng mới
                </button>
              </div>
              <select
                data-testid="prod-form-brand"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {brandOptions.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Danh mục gốc (Duyệt lại nếu sửa)
              </label>
              <select
                data-testid="prod-form-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {categories
                  .filter((c) => c.id !== 'all')
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Loài thú cưng
              </label>
              <select
                data-testid="prod-form-species"
                value={form.petType}
                onChange={(e) => setForm({ ...form, petType: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {PET_SPECIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.emoji} {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Pricing, Stock & Safety Stock */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Giá bán (VNĐ) *"
              data-testid="prod-form-price"
              type="number"
              required
              min={1000}
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
            <Input
              label="Giá gốc (tùy chọn)"
              type="number"
              min={0}
              value={form.originalPrice}
              onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
            />
            <Input
              label="Tồn kho khả dụng *"
              data-testid="prod-form-stock"
              type="number"
              required
              min={0}
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: e.target.value })}
            />
            <Input
              label="Ngưỡng cảnh báo tồn"
              data-testid="prod-form-safety-stock"
              type="number"
              min={0}
              value={form.safetyStock}
              onChange={(e) => setForm({ ...form, safetyStock: e.target.value })}
            />
          </div>

          {/* Variants (500g/2kg/10kg, Flavor, Size S/M/L) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-orange-500" />
                Phân loại hàng (Cân nặng 500g/2kg/10kg, Hương vị, Size S/M/L)
              </span>
              <button
                type="button"
                data-testid="shop-add-variant-btn"
                onClick={handleAddVariantRow}
                className="px-2.5 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm phân loại
              </button>
            </div>
            {form.variants.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                Chưa có phân loại riêng (dùng chung 1 giá &amp; tồn kho mặc định phía trên).
              </p>
            ) : (
              <div className="space-y-2">
                {form.variants.map((v, idx) => (
                  <div key={v.id || idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      data-testid={`prod-variant-label-${idx}`}
                      value={v.label}
                      onChange={(e) => handleUpdateVariant(idx, 'label', e.target.value)}
                      placeholder="VD: Túi 2kg / Vị Cá hồi / Size M"
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      type="number"
                      data-testid={`prod-variant-price-${idx}`}
                      value={v.price}
                      onChange={(e) => handleUpdateVariant(idx, 'price', e.target.value)}
                      placeholder="Giá bán"
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      type="number"
                      data-testid={`prod-variant-stock-${idx}`}
                      value={v.stock}
                      onChange={(e) => handleUpdateVariant(idx, 'stock', e.target.value)}
                      placeholder="Tồn"
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveVariant(idx)}
                      className="col-span-1 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pet-Specific Attributes */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <span className="text-xs font-black text-slate-800 dark:text-white block">
              Thuộc tính đặc thù thú cưng (Phục vụ bộ lọc chuẩn toàn sàn)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Giống phù hợp (Breed)"
                data-testid="prod-form-breed"
                value={form.breed}
                onChange={(e) => setForm({ ...form, breed: e.target.value })}
                placeholder="VD: Poodle, Corgi, Mèo Anh lông ngắn, Hamster Bear..."
              />
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Độ tuổi phù hợp
                </label>
                <select
                  data-testid="prod-form-lifestage"
                  value={form.lifeStage}
                  onChange={(e) => setForm({ ...form, lifeStage: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {PET_LIFE_STAGES.map((ls) => (
                    <option key={ls.id} value={ls.id}>
                      {ls.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                Thẻ tình trạng sức khỏe:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PET_HEALTH_TAGS.map((ht) => {
                  const selected = form.healthTags.includes(ht.id);
                  return (
                    <button
                      key={ht.id}
                      type="button"
                      data-testid={`prod-health-tag-${ht.id}`}
                      onClick={() => toggleHealthTag(ht.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {ht.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Batch / Expiry Date Management */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-rose-500" />
                Lô hàng &amp; Hạn sử dụng (Batch / Expiry Date — Ngưỡng cận date: &lt;{expiryThreshold} ngày)
              </span>
              <button
                type="button"
                data-testid="shop-add-batch-btn"
                onClick={handleAddBatchRow}
                className="px-2.5 py-1 rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm lô HSD
              </button>
            </div>

            {form.batches.map((b, idx) => (
              <div key={b.id || idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={b.batchCode}
                  onChange={(e) => handleUpdateBatch(idx, 'batchCode', e.target.value)}
                  placeholder="Mã lô (LOT-01)"
                  className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
                <input
                  type="date"
                  data-testid={`prod-batch-date-${idx}`}
                  value={b.expiryDate}
                  onChange={(e) => handleUpdateBatch(idx, 'expiryDate', e.target.value)}
                  className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <input
                  type="number"
                  value={b.quantity}
                  onChange={(e) => handleUpdateBatch(idx, 'quantity', e.target.value)}
                  placeholder="SL lô"
                  className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveBatch(idx)}
                  className="col-span-1 p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                data-testid="prod-form-clearance-toggle"
                checked={form.isNearExpiryClearance}
                onChange={(e) => setForm({ ...form, isNearExpiryClearance: e.target.checked })}
                className="rounded accent-amber-500"
              />
              <span>
                Khai báo sản phẩm đang Xả kho cận date (hiển thị nhãn minh bạch cho khách &amp; tránh bị Admin tự động hạ)
              </span>
            </label>
          </div>

          {/* Image & Ingredients (Major fields) */}
          <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-orange-500" />
                <span>Ảnh bìa sản phẩm (Duyệt lại nếu sửa)</span>
              </label>
              {form.image?.startsWith('data:image/') && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  Đã tải ảnh từ thiết bị
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-3">
              {/* Live Cover Preview */}
              <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs">
                {form.image ? (
                  <>
                    <img
                      src={form.image}
                      alt="Xem trước ảnh bìa sản phẩm"
                      data-testid="prod-form-image-preview"
                      className="w-full h-full object-cover"
                    />
                    {form.image.startsWith('data:image/') && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, image: SAMPLE_IMAGES[0].url }))}
                        aria-label="Xóa ảnh đã tải lên"
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400">
                    <ImageIcon className="w-6 h-6" />
                  </div>
                )}
              </div>

              <div className="flex-1 w-full space-y-2">
                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  data-testid="prod-form-image-file"
                  onChange={handleSelectCoverImageFile}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="prod-form-image-upload-btn"
                    onClick={() => coverFileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> Tải ảnh bìa từ máy / thư viện
                  </button>
                  <span className="text-[10.5px] text-slate-400">JPG, PNG, WEBP (tối đa 5MB)</span>
                </div>

                <Input
                  label="Hoặc dán Link ảnh đại diện (URL)"
                  data-testid="prod-form-image"
                  value={form.image?.startsWith('data:image/') ? '' : form.image}
                  onChange={(e) => {
                    setCoverUploadError('');
                    setForm({ ...form, image: e.target.value });
                  }}
                  placeholder="https://..."
                />

                {coverUploadError && (
                  <p className="text-[11px] font-bold text-rose-500">{coverUploadError}</p>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-slate-400">Chọn nhanh ảnh mẫu:</span>
                  {SAMPLE_IMAGES.map((img) => (
                    <button
                      key={img.label}
                      type="button"
                      onClick={() => {
                        setCoverUploadError('');
                        setForm({ ...form, image: img.url });
                      }}
                      className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-orange-100 dark:hover:bg-orange-950/40 text-[10px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                    >
                      {img.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Thành phần sản phẩm (Duyệt lại nếu sửa)
            </label>
            <textarea
              rows={2}
              data-testid="prod-form-ingredients"
              value={form.ingredients}
              onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
              placeholder="Liệt kê thành phần dinh dưỡng, hoạt chất, chất liệu..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả chi tiết sản phẩm
            </label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Công dụng, hướng dẫn sử dụng, bảo quản..."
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

          {formError && <p className="text-xs text-rose-500 font-bold">{formError}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" size="md" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              data-testid="prod-form-submit-btn"
              loading={saving}
              icon={Tag}
            >
              {editingProduct
                ? liveSplitPreview?.requiresReapproval
                  ? 'Gửi Admin duyệt lại'
                  : 'Cập nhật ngay'
                : 'Đăng chờ Admin duyệt'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV/Excel Import Modal */}
      <BulkImportModal
        isOpen={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        bannedKeywords={bannedKeywords}
        shopName={shopName}
        onImported={async () => {
          if (onProductsChanged) await onProductsChanged();
        }}
      />

      {/* Brand / Category Proposal Modal */}
      <CatalogProposalModal
        isOpen={proposalModalOpen}
        onClose={() => setProposalModalOpen(false)}
        proposals={governance?.proposals || []}
        shopId={shopId}
        shopName={shopName}
        onSubmitted={loadGovernance}
      />
    </div>
  );
};

export default ProductManagement;
