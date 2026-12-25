import { storage } from '../utils/storage';
import { INITIAL_PRODUCTS, PRODUCT_CATEGORIES } from '../utils/constants';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { checkoutApi } from './checkoutApi';
import {
  classifyProductEdit,
  scanBannedKeywords,
  MAJOR_FIELD_LABELS,
  catalogGovernanceService,
} from './catalogGovernanceService';

const DEFAULT_PRODUCT_IMG =
  'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80';

const SAMPLE_PENDING_PRODUCT = {
  id: 'prod-mod-pending-1',
  name: 'Thuốc nhỏ gáy diệt ve rận nội địa (chưa có nhãn phụ tiếng Việt)',
  category: 'health',
  petType: 'both',
  brand: 'Unknown Vet Lab',
  shopName: 'Meow House Tây Hồ',
  price: 95000,
  originalPrice: 130000,
  stock: 30,
  rating: 4.5,
  reviewCount: 0,
  image: 'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600&auto=format&fit=crop&q=80',
  description:
    'Dung dịch nhỏ gáy trị ve rận cho chó mèo mọi lứa tuổi. Sản phẩm mới đăng tải từ đối tác, đang chờ Quản trị viên kiểm duyệt hồ sơ nguồn gốc.',
  features: ['Đang chờ duyệt hồ sơ kiểm định', 'Cần bổ sung tem phụ tiếng Việt'],
  isFeatured: false,
  isHidden: true,
  moderationStatus: 'PENDING',
  violationReason: null,
  moderatedAt: null,
};

const slugifyCategoryId = (name) =>
  String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

const initCategoriesStorage = () => {
  let cats = storage.get('product_categories');
  if (!cats || !Array.isArray(cats) || !cats.length) {
    storage.set('product_categories', PRODUCT_CATEGORIES);
    cats = PRODUCT_CATEGORIES;
  }
  return cats;
};

const notifyCategoriesUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:categories-updated'));
  }
};

const initProductsStorage = () => {
  let products = storage.get('products');
  if (!products || !Array.isArray(products) || !products.length) {
    const seeded = [
      ...INITIAL_PRODUCTS.map((p) => ({
        ...p,
        isHidden: Boolean(p.isHidden),
        stock: Number.isFinite(Number(p.stock)) ? Number(p.stock) : 20,
        moderationStatus: p.moderationStatus || 'APPROVED',
        violationReason: p.violationReason || null,
        shopName: p.shopName || 'Petosory Flagship Store',
      })),
      SAMPLE_PENDING_PRODUCT,
    ];
    storage.set('products', seeded);
    storage.set('products_admin_mod_seeded', true);
    products = seeded;
  } else if (!storage.get('products_admin_mod_seeded')) {
    const normalized = products.map((p) => ({
      ...p,
      moderationStatus: p.moderationStatus || 'APPROVED',
      violationReason: p.violationReason || null,
      shopName: p.shopName || 'Petosory Flagship Store',
    }));
    if (!normalized.some((p) => p.id === SAMPLE_PENDING_PRODUCT.id)) {
      normalized.unshift(SAMPLE_PENDING_PRODUCT);
    }
    storage.set('products', normalized);
    storage.set('products_admin_mod_seeded', true);
    products = normalized;
  }
  // Auto-merge newly added catalog products from INITIAL_PRODUCTS without overwriting existing items
  const existingIds = new Set(products.map((p) => p.id));
  const missingSeeds = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id)).map((p) => ({
    ...p,
    isHidden: Boolean(p.isHidden),
    stock: Number.isFinite(Number(p.stock)) ? Number(p.stock) : 20,
    moderationStatus: p.moderationStatus || 'APPROVED',
    violationReason: p.violationReason || null,
    shopName: p.shopName || 'Petosory Flagship Store',
  }));
  if (missingSeeds.length > 0) {
    products = [...products, ...missingSeeds];
    storage.set('products', products);
  }
  return products;
};

const notifyProductsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:products-updated'));
  }
};

const mapDbToProduct = (row) => ({
  id: row.id,
  sku: row.sku || undefined,
  name: row.name,
  category: row.category || 'food',
  petType: row.pet_type || 'all',
  brand: row.brand || 'Petosory',
  shopName: row.shop_name || 'Petosory Flagship Store',
  price: Number(row.price) || 0,
  originalPrice: row.original_price ? Number(row.original_price) : null,
  stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
  safetyStock: Number.isFinite(Number(row.safety_stock)) ? Number(row.safety_stock) : 10,
  reservedStock: Number.isFinite(Number(row.reserved_stock)) ? Number(row.reserved_stock) : 0,
  rating: Number(row.rating) || 5.0,
  reviewCount: Number(row.review_count) || 0,
  image: row.image_url || DEFAULT_PRODUCT_IMG,
  description: row.description || '',
  ingredients: row.ingredients || '',
  variants: Array.isArray(row.variants) ? row.variants : [],
  petAttributes: row.pet_attributes && typeof row.pet_attributes === 'object' ? row.pet_attributes : {},
  batches: Array.isArray(row.batches) ? row.batches : [],
  isNearExpiryClearance: Boolean(row.is_near_expiry_clearance),
  features: Array.isArray(row.features) ? row.features : [],
  isFeatured: Boolean(row.is_featured),
  isHidden: Boolean(row.is_hidden),
  moderationStatus: row.moderation_status || 'APPROVED',
  violationReason: row.violation_reason || null,
  pendingChanges: row.pending_changes || null,
  reapprovalReason: row.reapproval_reason || null,
  moderatedAt: row.moderated_at || null,
});

const mapProductToDb = (p) => ({
  id: p.id,
  sku: p.sku || null,
  name: p.name,
  category: p.category || 'food',
  pet_type: p.petType || 'all',
  brand: p.brand || 'Petosory',
  shop_name: p.shopName || 'Petosory Flagship Store',
  price: Number(p.price) || 0,
  original_price: p.originalPrice ? Number(p.originalPrice) : null,
  stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
  safety_stock: Math.max(0, Math.floor(Number(p.safetyStock ?? 10))),
  reserved_stock: Math.max(0, Math.floor(Number(p.reservedStock ?? 0))),
  rating: Number(p.rating) || 5.0,
  review_count: Number(p.reviewCount) || 0,
  image_url: p.image || DEFAULT_PRODUCT_IMG,
  description: p.description || '',
  ingredients: p.ingredients || '',
  variants: Array.isArray(p.variants) ? p.variants : [],
  pet_attributes: p.petAttributes || {},
  batches: Array.isArray(p.batches) ? p.batches : [],
  is_near_expiry_clearance: Boolean(p.isNearExpiryClearance),
  features: Array.isArray(p.features) ? p.features : [],
  is_featured: Boolean(p.isFeatured),
  is_hidden: Boolean(p.isHidden),
  moderation_status: p.moderationStatus || 'APPROVED',
  violation_reason: p.violationReason || null,
  pending_changes: p.pendingChanges || null,
  reapproval_reason: p.reapprovalReason || null,
  moderated_at: p.moderatedAt || null,
  updated_at: new Date().toISOString(),
});

const OPTIONAL_PRODUCT_COLUMNS = [
  'sku',
  'shop_name',
  'ingredients',
  'variants',
  'pet_attributes',
  'batches',
  'is_near_expiry_clearance',
  'safety_stock',
  'reserved_stock',
  'moderation_status',
  'violation_reason',
  'pending_changes',
  'reapproval_reason',
  'moderated_at',
];

const upsertProductToCloud = async (product) => {
  if (!isSupabaseConfigured || !product?.id) return;
  const payload = mapProductToDb(product);
  try {
    const { error } = await supabase
      .from('products')
      .upsert(payload, { onConflict: 'id' });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (OPTIONAL_PRODUCT_COLUMNS.some((c) => msg.includes(c))) {
        const fallback = { ...payload };
        OPTIONAL_PRODUCT_COLUMNS.forEach((c) => delete fallback[c]);
        await supabase.from('products').upsert(fallback, { onConflict: 'id' });
      } else {
        console.warn('Supabase products upsert skipped:', error.message);
      }
    }
  } catch (err) {
    console.warn('Supabase products sync skipped:', err?.message || err);
  }
};

const loadAllProductsMerged = async () => {
  const local = initProductsStorage();

  // Prefer live Checkout API catalog when running so stock/price/hidden changes reflect in real time
  const apiProducts = await checkoutApi.fetchProducts(true);
  if (Array.isArray(apiProducts) && apiProducts.length > 0) {
    const byId = new Map();
    local.forEach((p) => byId.set(p.id, p));
    apiProducts.forEach((ap) => {
      const prev = byId.get(ap.id) || {};
      const mergedProd = { ...prev, ...ap };
      if (!String(ap.description || '').trim() && prev.description) {
        mergedProd.description = prev.description;
      }
      if (!String(ap.ingredients || '').trim() && prev.ingredients) {
        mergedProd.ingredients = prev.ingredients;
      }
      if ((!Array.isArray(ap.features) || ap.features.length === 0) && Array.isArray(prev.features) && prev.features.length > 0) {
        mergedProd.features = prev.features;
      }
      byId.set(ap.id, mergedProd);
    });
    const merged = Array.from(byId.values());
    storage.set('products', merged);
    return merged;
  }

  if (!isSupabaseConfigured) return local;

  try {
    const { data, error } = await supabase.from('products').select('*');
    if (!error && Array.isArray(data) && data.length > 0) {
      const byId = new Map();
      local.forEach((p) => byId.set(p.id, p));
      data.map(mapDbToProduct).forEach((cloudProd) => byId.set(cloudProd.id, cloudProd));
      const merged = Array.from(byId.values());
      storage.set('products', merged);
      return merged;
    }
  } catch (err) {
    console.warn('Supabase getProducts fallback to local:', err?.message || err);
  }

  return local;
};

export const productService = {
  async getProducts({
    category = 'all',
    petType = 'all',
    lifeStage = 'all',
    healthTag = 'all',
    clearanceOnly = false,
    search = '',
    sortBy = 'default',
    minPrice = 0,
    maxPrice = 5000000,
    includeHidden = false,
  } = {}) {
    let list = await loadAllProductsMerged();

    if (!includeHidden) {
      list = list.filter(
        (p) =>
          !p.isHidden &&
          p.moderationStatus !== 'VIOLATION' &&
          p.moderationStatus !== 'PENDING' &&
          p.moderationStatus !== 'PENDING_REAPPROVAL'
      );
    }

    if (category && category !== 'all') {
      list = list.filter((p) => p.category === category);
    }

    if (petType && petType !== 'all') {
      list = list.filter((p) => {
        const sp = p.petAttributes?.species || p.petType || 'all';
        if (sp === petType || sp === 'all') return true;
        if (sp === 'both' && (petType === 'dog' || petType === 'cat')) return true;
        return false;
      });
    }

    if (lifeStage && lifeStage !== 'all') {
      list = list.filter((p) => {
        const stage = p.petAttributes?.lifeStage || 'all';
        return stage === lifeStage || stage === 'all';
      });
    }

    if (healthTag && healthTag !== 'all') {
      list = list.filter((p) =>
        Array.isArray(p.petAttributes?.healthTags) && p.petAttributes.healthTags.includes(healthTag)
      );
    }

    if (clearanceOnly) {
      list = list.filter((p) => Boolean(p.isNearExpiryClearance));
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.description || '').toLowerCase().includes(q) ||
          String(p.brand || '').toLowerCase().includes(q) ||
          String(p.sku || '').toLowerCase().includes(q) ||
          String(p.petAttributes?.breed || '').toLowerCase().includes(q)
      );
    }

    list = list.filter((p) => p.price >= minPrice && p.price <= maxPrice);

    if (sortBy === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    }

    return list;
  },

  async getProductById(id) {
    const list = await loadAllProductsMerged();
    const product = list.find((p) => p.id === id);
    if (!product) throw new Error('Không tìm thấy sản phẩm');
    return product;
  },

  async getCategories() {
    return initCategoriesStorage();
  },

  getCategoriesSync() {
    return initCategoriesStorage();
  },

  /**
   * Admin Category Management: Create a new product category
   */
  async addCategory({ name, id = '' }) {
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) throw new Error('Tên danh mục phải có ít nhất 2 ký tự');

    const cats = initCategoriesStorage();
    const rawId = slugifyCategoryId(id || cleanName);
    if (!rawId || rawId === 'all') {
      throw new Error('Mã danh mục không hợp lệ');
    }
    if (cats.some((c) => c.id === rawId || c.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error('Danh mục hoặc mã danh mục này đã tồn tại');
    }

    const newCat = { id: rawId, name: cleanName };
    const next = [...cats, newCat];
    storage.set('product_categories', next);
    notifyCategoriesUpdated();
    return newCat;
  },

  /**
   * Admin Category Management: Rename an existing category
   */
  async updateCategory(categoryId, { name }) {
    if (categoryId === 'all') throw new Error('Không thể sửa danh mục mặc định "Tất cả"');
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) throw new Error('Tên danh mục phải có ít nhất 2 ký tự');

    const cats = initCategoriesStorage();
    const idx = cats.findIndex((c) => c.id === categoryId);
    if (idx === -1) throw new Error('Không tìm thấy danh mục');
    if (cats.some((c, i) => i !== idx && c.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new Error('Đã có danh mục khác sử dụng tên này');
    }

    const updated = { ...cats[idx], name: cleanName };
    cats[idx] = updated;
    storage.set('product_categories', cats);
    notifyCategoriesUpdated();
    return updated;
  },

  /**
   * Admin Category Management: Delete category (guards against deleting categories with active products)
   */
  async deleteCategory(categoryId) {
    if (categoryId === 'all') throw new Error('Không thể xóa danh mục mặc định "Tất cả"');
    const cats = initCategoriesStorage();
    const target = cats.find((c) => c.id === categoryId);
    if (!target) throw new Error('Không tìm thấy danh mục');

    const products = initProductsStorage();
    const usedCount = products.filter((p) => p.category === categoryId).length;
    if (usedCount > 0) {
      throw new Error(
        `Danh mục "${target.name}" đang chứa ${usedCount} sản phẩm. Hãy chuyển danh mục sản phẩm trước khi xóa.`
      );
    }

    const next = cats.filter((c) => c.id !== categoryId);
    storage.set('product_categories', next);
    notifyCategoriesUpdated();
    return next;
  },

  /**
   * Admin Moderation: Approve a pending, reapproval-pending, or previously hidden product so it goes live on /shop
   */
  async approveProduct(productId) {
    return this.updateProduct(productId, {
      adminAction: 'APPROVE',
      moderationStatus: 'APPROVED',
      violationReason: null,
      pendingChanges: null,
      reapprovalReason: null,
      isHidden: false,
      moderatedAt: new Date().toISOString(),
    });
  },

  /**
   * Admin Moderation: Flag and hide a violating product (or reject reapproval) with mandatory reason
   */
  async hideViolatingProduct(productId, reason, isRejectReapproval = false) {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Vui lòng nhập lý do ẩn sản phẩm vi phạm');
    }
    return this.updateProduct(productId, {
      adminAction: isRejectReapproval ? 'REJECT_REAPPROVAL' : 'VIOLATION',
      moderationStatus: 'VIOLATION',
      violationReason: cleanReason,
      pendingChanges: isRejectReapproval ? null : undefined,
      isHidden: true,
      moderatedAt: new Date().toISOString(),
    });
  },

  /**
   * Owner Inventory: Create new product (checked against banned keywords -> enters PENDING Admin review)
   */
  async createProduct(input) {
    const name = String(input.name || '').trim();
    const price = Number(input.price);
    const variants = Array.isArray(input.variants) ? input.variants : [];
    const stock =
      variants.length > 0
        ? variants.reduce((s, v) => s + Math.max(0, Math.floor(Number(v.stock) || 0)), 0)
        : Math.max(0, Math.floor(Number(input.stock) || 0));

    if (name.length < 2) throw new Error('Tên sản phẩm phải có ít nhất 2 ký tự');
    if (!Number.isFinite(price) || price <= 0) throw new Error('Giá bán phải lớn hơn 0₫');

    const govState = catalogGovernanceService.getGovernanceStateSync();
    const hits = scanBannedKeywords(
      `${name} ${input.description || ''} ${input.ingredients || ''} ${input.brand || ''}`,
      govState.config?.bannedKeywords
    );
    if (hits.length > 0) {
      throw new Error(`Sản phẩm chứa từ khóa bị cấm trên sàn: "${hits.join(', ')}".`);
    }

    const originalPrice =
      input.originalPrice && Number(input.originalPrice) > price
        ? Number(input.originalPrice)
        : null;

    const payload = {
      sku: String(input.sku || '').trim() || `SKU-${String(Date.now()).slice(-6)}`,
      name,
      category: input.category || 'food',
      petType: input.petType || input.petAttributes?.species || 'all',
      brand: String(input.brand || 'Petosory').trim() || 'Petosory',
      shopName: input.shopName || 'Petosory Flagship Store',
      price,
      originalPrice,
      stock,
      safetyStock: Math.max(0, Math.floor(Number(input.safetyStock ?? 10))),
      reservedStock: 0,
      image: String(input.image || '').trim() || DEFAULT_PRODUCT_IMG,
      description:
        String(input.description || '').trim() ||
        'Sản phẩm chính hãng chất lượng cao dành cho thú cưng tại Petosory.',
      ingredients: String(input.ingredients || '').trim(),
      variants,
      petAttributes: {
        species: input.petAttributes?.species || input.petType || 'all',
        breed: String(input.petAttributes?.breed || '').trim(),
        lifeStage: input.petAttributes?.lifeStage || 'all',
        healthTags: Array.isArray(input.petAttributes?.healthTags) ? input.petAttributes.healthTags : [],
      },
      batches: Array.isArray(input.batches) ? input.batches : [],
      isNearExpiryClearance: Boolean(input.isNearExpiryClearance),
      isFeatured: Boolean(input.isFeatured),
      isHidden: true,
      moderationStatus: 'PENDING',
    };

    const apiCreated = await checkoutApi.createProduct(payload);
    const newProduct = apiCreated || {
      id: 'prod-' + Date.now(),
      rating: 5.0,
      reviewCount: 0,
      features: ['Chính hãng 100%', 'Giao hỏa tốc 2H nội thành Hà Nội'],
      ...payload,
    };

    const list = initProductsStorage();
    const nextList = [newProduct, ...list.filter((p) => p.id !== newProduct.id)];
    storage.set('products', nextList);
    if (!apiCreated) await upsertProductToCloud(newProduct);
    notifyProductsUpdated();
    return newProduct;
  },

  /**
   * Owner / Admin Inventory: Update product using Split-Approval Engine
   */
  async updateProduct(productId, updates) {
    const list = initProductsStorage();
    const index = list.findIndex((p) => p.id === productId);
    const current = index !== -1 ? list[index] : await checkoutApi.fetchProductById(productId);
    if (!current) throw new Error('Không tìm thấy sản phẩm cần cập nhật');

    if (updates.price !== undefined) {
      const nextPrice = Number(updates.price);
      if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
        throw new Error('Giá bán phải lớn hơn 0₫');
      }
    }

    const apiResult = await checkoutApi.patchProduct(productId, updates);
    if (apiResult && apiResult.id) {
      const idx = list.findIndex((p) => p.id === productId);
      if (idx !== -1) list[idx] = apiResult;
      else list.unshift(apiResult);
      storage.set('products', list);
      notifyProductsUpdated();
      return apiResult;
    }

    // Offline fallback with same Split-Approval rules
    const isAdmin = Boolean(updates.adminAction);
    const split = !isAdmin ? classifyProductEdit(current, updates) : { requiresReapproval: false, majorFieldsChanged: [] };
    let updated;
    if (isAdmin && updates.adminAction === 'APPROVE' && current.pendingChanges) {
      updated = {
        ...current,
        ...current.pendingChanges,
        pendingChanges: null,
        reapprovalReason: null,
        violationReason: null,
        moderationStatus: 'APPROVED',
        isHidden: false,
      };
    } else if (split.requiresReapproval) {
      const majorLabels = split.majorFieldsChanged.map((f) => MAJOR_FIELD_LABELS[f] || f);
      updated = {
        ...current,
        pendingChanges: {
          ...updates,
          majorFieldsChanged: split.majorFieldsChanged,
        },
        moderationStatus: 'PENDING_REAPPROVAL',
        isHidden: true,
        reapprovalReason: `Sửa thông tin trọng yếu (${majorLabels.join(', ')}) — chờ Admin duyệt lại.`,
        splitApproval: { mode: 'REAPPROVAL_REQUIRED', requiresReapproval: true, majorFieldLabels: majorLabels },
      };
    } else {
      updated = {
        ...current,
        ...updates,
        splitApproval: { mode: 'INSTANT', requiresReapproval: false },
      };
    }

    if (index !== -1) list[index] = updated;
    else list.unshift(updated);
    storage.set('products', list);
    await upsertProductToCloud(updated);
    notifyProductsUpdated();
    return updated;
  },

  /**
   * Owner Inventory: Toggle product visibility on customer ShopPage
   */
  async toggleProductVisibility(productId) {
    const list = initProductsStorage();
    const target = list.find((p) => p.id === productId);
    if (!target) throw new Error('Không tìm thấy sản phẩm');
    if (target.isHidden && target.moderationStatus === 'VIOLATION') {
      throw new Error(
        'Sản phẩm này đang bị Quản trị viên ẩn do vi phạm. Vui lòng chỉnh sửa nội dung và chờ Admin phê duyệt lại.'
      );
    }
    if (target.isHidden && target.moderationStatus === 'PENDING') {
      throw new Error('Sản phẩm đang chờ Quản trị viên kiểm duyệt lần đầu trước khi hiển thị.');
    }
    if (target.isHidden && target.moderationStatus === 'PENDING_REAPPROVAL') {
      throw new Error('Sản phẩm đang chờ Admin duyệt lại các thay đổi trọng yếu (Tên/Ảnh/Danh mục/Thành phần).');
    }
    return this.updateProduct(productId, { isHidden: !target.isHidden });
  },

  /**
   * Owner Inventory: Quick stock delta adjustment (+1, -1, +10, etc.)
   */
  async adjustStock(productId, delta) {
    const list = initProductsStorage();
    const target = list.find((p) => p.id === productId);
    if (!target) throw new Error('Không tìm thấy sản phẩm');
    const nextStock = Math.max(0, (Number(target.stock) || 0) + delta);
    return this.updateProduct(productId, { stock: nextStock });
  },

  /**
   * Automatically deduct stock for every item when an order succeeds (DELIVERED)
   */
  async deductStockForOrder(items = []) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const list = initProductsStorage();
    const updatedProducts = [];

    for (const orderItem of items) {
      const idx = list.findIndex((p) => p.id === orderItem.id);
      if (idx === -1) continue;
      const qty = Math.max(1, Math.floor(Number(orderItem.quantity) || 1));
      const nextStock = Math.max(0, (Number(list[idx].stock) || 0) - qty);
      list[idx] = { ...list[idx], stock: nextStock };
      updatedProducts.push(list[idx]);
    }

    if (updatedProducts.length > 0) {
      storage.set('products', list);
      await Promise.all(updatedProducts.map((p) => upsertProductToCloud(p)));
      notifyProductsUpdated();
    }

    return updatedProducts;
  },

  /**
   * Restore stock when Admin refunds or force-cancels a previously delivered order
   */
  async restoreStockForOrder(items = []) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const list = initProductsStorage();
    const updatedProducts = [];

    for (const orderItem of items) {
      const idx = list.findIndex((p) => p.id === orderItem.id);
      if (idx === -1) continue;
      const qty = Math.max(1, Math.floor(Number(orderItem.quantity) || 1));
      const nextStock = (Number(list[idx].stock) || 0) + qty;
      list[idx] = { ...list[idx], stock: nextStock };
      updatedProducts.push(list[idx]);
    }

    if (updatedProducts.length > 0) {
      storage.set('products', list);
      await Promise.all(updatedProducts.map((p) => upsertProductToCloud(p)));
      notifyProductsUpdated();
    }

    return updatedProducts;
  },

  async addReview(productId, { rating, comment, userName = 'Khách hàng' }) {
    const list = initProductsStorage();
    const index = list.findIndex((p) => p.id === productId);
    if (index === -1) throw new Error('Không tìm thấy sản phẩm');

    const product = list[index];
    const newCount = product.reviewCount + 1;
    const newRating = Number(((product.rating * product.reviewCount + rating) / newCount).toFixed(1));

    const updatedProduct = {
      ...product,
      rating: newRating,
      reviewCount: newCount,
    };
    list[index] = updatedProduct;
    storage.set('products', list);
    await upsertProductToCloud(updatedProduct);

    const reviewsKey = `reviews_${productId}`;
    const reviews = storage.get(reviewsKey, []);
    const newReview = {
      id: 'rev-' + Date.now(),
      userName,
      rating,
      comment,
      date: new Date().toLocaleDateString('vi-VN'),
    };
    reviews.unshift(newReview);
    storage.set(reviewsKey, reviews);

    return { product: updatedProduct, review: newReview };
  },

  async getReviews(productId) {
    const reviewsKey = `reviews_${productId}`;
    const defaultReviews = [
      {
        id: 'rev-def-1',
        userName: 'Nguyễn Minh Quân',
        rating: 5,
        comment: 'Hàng chính hãng đóng gói kỹ lưỡng, bé cún nhà mình thích lắm!',
        date: '25/10/2026',
      },
      {
        id: 'rev-def-2',
        userName: 'Lê Thu Hương',
        rating: 5,
        comment: 'Giao hàng siêu nhanh, date xa, dịch vụ chăm sóc khách hàng rất chu đáo.',
        date: '20/10/2026',
      },
    ];
    return storage.get(reviewsKey, defaultReviews);
  },
};
