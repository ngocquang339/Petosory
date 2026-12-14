import { storage } from '../utils/storage';
import { INITIAL_PRODUCTS, PRODUCT_CATEGORIES } from '../utils/constants';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { checkoutApi } from './checkoutApi';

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
  return products;
};

const notifyProductsUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:products-updated'));
  }
};

const mapDbToProduct = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category || 'food',
  petType: row.pet_type || 'all',
  brand: row.brand || 'Petosory',
  shopName: row.shop_name || 'Petosory Flagship Store',
  price: Number(row.price) || 0,
  originalPrice: row.original_price ? Number(row.original_price) : null,
  stock: Number.isFinite(Number(row.stock)) ? Number(row.stock) : 0,
  rating: Number(row.rating) || 5.0,
  reviewCount: Number(row.review_count) || 0,
  image: row.image_url || DEFAULT_PRODUCT_IMG,
  description: row.description || '',
  features: Array.isArray(row.features) ? row.features : [],
  isFeatured: Boolean(row.is_featured),
  isHidden: Boolean(row.is_hidden),
  moderationStatus: row.moderation_status || 'APPROVED',
  violationReason: row.violation_reason || null,
  moderatedAt: row.moderated_at || null,
});

const mapProductToDb = (p) => ({
  id: p.id,
  name: p.name,
  category: p.category || 'food',
  pet_type: p.petType || 'all',
  brand: p.brand || 'Petosory',
  price: Number(p.price) || 0,
  original_price: p.originalPrice ? Number(p.originalPrice) : null,
  stock: Math.max(0, Math.floor(Number(p.stock) || 0)),
  rating: Number(p.rating) || 5.0,
  review_count: Number(p.reviewCount) || 0,
  image_url: p.image || DEFAULT_PRODUCT_IMG,
  description: p.description || '',
  features: Array.isArray(p.features) ? p.features : [],
  is_featured: Boolean(p.isFeatured),
  is_hidden: Boolean(p.isHidden),
  moderation_status: p.moderationStatus || 'APPROVED',
  violation_reason: p.violationReason || null,
  moderated_at: p.moderatedAt || null,
  updated_at: new Date().toISOString(),
});

const OPTIONAL_PRODUCT_COLUMNS = ['moderation_status', 'violation_reason', 'moderated_at'];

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
      byId.set(ap.id, { ...prev, ...ap });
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
          p.moderationStatus !== 'PENDING'
      );
    }

    if (category && category !== 'all') {
      list = list.filter((p) => p.category === category);
    }

    if (petType && petType !== 'all') {
      list = list.filter((p) => p.petType === petType || p.petType === 'both' || p.petType === 'all');
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.description || '').toLowerCase().includes(q) ||
          String(p.brand || '').toLowerCase().includes(q)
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
   * Admin Moderation: Approve a pending or previously hidden product so it goes live on /shop
   */
  async approveProduct(productId) {
    return this.updateProduct(productId, {
      moderationStatus: 'APPROVED',
      violationReason: null,
      isHidden: false,
      moderatedAt: new Date().toISOString(),
    });
  },

  /**
   * Admin Moderation: Flag and hide a violating product with mandatory reason
   */
  async hideViolatingProduct(productId, reason) {
    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Vui lòng nhập lý do ẩn sản phẩm vi phạm');
    }
    return this.updateProduct(productId, {
      moderationStatus: 'VIOLATION',
      violationReason: cleanReason,
      isHidden: true,
      moderatedAt: new Date().toISOString(),
    });
  },

  /**
   * Owner Inventory: Create new product
   */
  async createProduct(input) {
    const name = String(input.name || '').trim();
    const price = Number(input.price);
    const stock = Math.max(0, Math.floor(Number(input.stock) || 0));

    if (name.length < 2) throw new Error('Tên sản phẩm phải có ít nhất 2 ký tự');
    if (!Number.isFinite(price) || price <= 0) throw new Error('Giá bán phải lớn hơn 0₫');

    const originalPrice =
      input.originalPrice && Number(input.originalPrice) > price
        ? Number(input.originalPrice)
        : null;

    const newProduct = {
      id: 'prod-' + Date.now(),
      name,
      category: input.category || 'food',
      petType: input.petType || 'all',
      brand: String(input.brand || 'Petosory').trim() || 'Petosory',
      price,
      originalPrice,
      stock,
      rating: 5.0,
      reviewCount: 0,
      image: String(input.image || '').trim() || DEFAULT_PRODUCT_IMG,
      description:
        String(input.description || '').trim() ||
        'Sản phẩm chính hãng chất lượng cao dành cho thú cưng tại Petosory.',
      features: ['Chính hãng 100%', 'Giao hỏa tốc 2H nội thành Hà Nội'],
      isFeatured: Boolean(input.isFeatured),
      isHidden: Boolean(input.isHidden),
    };

    const list = initProductsStorage();
    const nextList = [newProduct, ...list];
    storage.set('products', nextList);
    await upsertProductToCloud(newProduct);
    notifyProductsUpdated();
    return newProduct;
  },

  /**
   * Owner Inventory: Update existing product details, price, stock, or visibility
   */
  async updateProduct(productId, updates) {
    const list = initProductsStorage();
    const index = list.findIndex((p) => p.id === productId);
    if (index === -1) throw new Error('Không tìm thấy sản phẩm cần cập nhật');

    const current = list[index];
    const nextPrice =
      updates.price !== undefined ? Number(updates.price) : current.price;
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      throw new Error('Giá bán phải lớn hơn 0₫');
    }

    const nextStock =
      updates.stock !== undefined
        ? Math.max(0, Math.floor(Number(updates.stock) || 0))
        : current.stock;

    const nextOriginalPrice =
      updates.originalPrice !== undefined
        ? updates.originalPrice && Number(updates.originalPrice) > nextPrice
          ? Number(updates.originalPrice)
          : null
        : current.originalPrice;

    const updated = {
      ...current,
      ...updates,
      name: updates.name !== undefined ? String(updates.name).trim() || current.name : current.name,
      brand: updates.brand !== undefined ? String(updates.brand).trim() || 'Petosory' : current.brand,
      image: updates.image !== undefined ? String(updates.image).trim() || DEFAULT_PRODUCT_IMG : current.image,
      price: nextPrice,
      originalPrice: nextOriginalPrice,
      stock: nextStock,
      isHidden: updates.isHidden !== undefined ? Boolean(updates.isHidden) : Boolean(current.isHidden),
      isFeatured:
        updates.isFeatured !== undefined ? Boolean(updates.isFeatured) : Boolean(current.isFeatured),
    };

    list[index] = updated;
    storage.set('products', list);
    await checkoutApi.patchProduct(productId, {
      price: updated.price,
      stock: updated.stock,
      isHidden: updated.isHidden,
      moderationStatus: updated.moderationStatus,
    });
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
