import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { productService } from '../services/productService';
import { shopProfileService, SHOP_BADGE_META } from '../services/shopProfileService';
import {
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
} from '../services/catalogGovernanceService';
import ProductCard from '../components/product/ProductCard';
import { Filter, Search, ArrowUpDown, Award, CalendarClock } from 'lucide-react';

export const ShopPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || '';

  const [products, setProducts] = useState([]);
  const [shopProfiles, setShopProfiles] = useState(() => shopProfileService.getShopProfilesSync());
  const [categories, setCategories] = useState(() => productService.getCategoriesSync());
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedPetType, setSelectedPetType] = useState('all');
  const [selectedLifeStage, setSelectedLifeStage] = useState('all');
  const [selectedHealthTag, setSelectedHealthTag] = useState('all');
  const [clearanceOnly, setClearanceOnly] = useState(false);
  const [sortBy, setSortBy] = useState('default');
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [maxPrice, setMaxPrice] = useState(1000000);

  // Sync category & search when navigating to /shop?category=... or /shop?search=... from any link
  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'all');
    setSearchQuery(searchParams.get('search') || '');
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [list, shops] = await Promise.all([
        productService.getProducts({
          category: selectedCategory,
          petType: selectedPetType,
          lifeStage: selectedLifeStage,
          healthTag: selectedHealthTag,
          clearanceOnly,
          search: searchQuery,
          sortBy,
          minPrice: 0,
          maxPrice,
        }),
        shopProfileService.getShopProfiles(),
      ]);
      setProducts(list);
      setShopProfiles(Array.isArray(shops) ? shops : []);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedPetType, selectedLifeStage, selectedHealthTag, clearanceOnly, sortBy, searchQuery, maxPrice]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    const syncCategories = () => setCategories(productService.getCategoriesSync());
    const syncProducts = () => fetchProducts();
    const syncShops = () => {
      shopProfileService.getShopProfiles().then((list) => {
        if (Array.isArray(list)) setShopProfiles(list);
      });
    };
    window.addEventListener('petosory:categories-updated', syncCategories);
    window.addEventListener('petosory:products-updated', syncProducts);
    window.addEventListener('petosory:shops-updated', syncShops);
    return () => {
      window.removeEventListener('petosory:categories-updated', syncCategories);
      window.removeEventListener('petosory:products-updated', syncProducts);
      window.removeEventListener('petosory:shops-updated', syncShops);
    };
  }, [fetchProducts]);

  // Map shop profiles by lowercase shopName for storefront governance enforcement
  const shopMap = useMemo(() => {
    const map = new Map();
    (shopProfiles || []).forEach((s) => {
      if (s?.shopName) map.set(s.shopName.trim().toLowerCase(), s);
    });
    return map;
  }, [shopProfiles]);

  // Automatically hide products of SUSPENDED shops or shops hidden by Admin for prolonged vacation
  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      const key = String(p.shopName || 'Petosory Flagship Store').trim().toLowerCase();
      const shop = shopMap.get(key);
      if (!shop) return true;
      if (shop.kyc?.status === 'SUSPENDED') return false;
      if (shop.operations?.vacationMode?.hiddenFromSearchByAdmin) return false;
      return true;
    });
  }, [products, shopMap]);

  // Surface Admin-approved featured shop banners on the storefront
  const approvedShopBanners = useMemo(() => {
    const items = [];
    (shopProfiles || []).forEach((shop) => {
      if (shop.kyc?.status === 'SUSPENDED' || shop.operations?.vacationMode?.hiddenFromSearchByAdmin) {
        return;
      }
      (shop.decoration?.featuredBanners || []).forEach((b) => {
        if (b.moderationStatus === 'APPROVED') {
          items.push({ ...b, shopName: shop.shopName, shopBadge: shop.kyc?.badge || 'NONE' });
        }
      });
    });
    return items.slice(0, 2);
  }, [shopProfiles]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Banner */}
      <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 rounded-3xl p-8 sm:p-12 text-white relative overflow-hidden shadow-xl">
        <div className="relative z-10 max-w-2xl space-y-3">
          <span className="bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider inline-block">
            Pet Store Chính Hãng
          </span>
          <h1 className="text-2xl sm:text-4xl font-black leading-tight">
            Thế giới mua sắm cho Chó & Mèo cưng
          </h1>
          <p className="text-white/90 text-xs sm:text-sm leading-relaxed">
            Hạt dinh dưỡng, cát vệ sinh sinh học, phụ kiện thời trang và thực phẩm chức năng nhập khẩu chính ngạch 100%.
          </p>
        </div>
        <div className="absolute right-6 -bottom-6 text-9xl opacity-20 select-none hidden md:block">
          🐕🐱
        </div>
      </div>

      {/* Main shop content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Filter Sidebar */}
        <aside className="lg:col-span-1 space-y-6">
          {/* Search box */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-orange-500" /> Tìm kiếm sản phẩm
            </h4>
            <input
              type="text"
              placeholder="Tên hạt, pate, nhãn hiệu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Categories Filter */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Filter className="w-4 h-4 text-orange-500" /> Danh mục sản phẩm
            </h4>
            <div className="space-y-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{cat.name}</span>
                  {selectedCategory === cat.id && <span>✓</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Pet Species & Attributes Filter */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5">
            <h4 className="text-sm font-bold text-slate-800 dark:text-white">Loài thú cưng</h4>
            <div className="grid grid-cols-2 gap-1.5">
              {PET_SPECIES.filter((s) => s.id !== 'both').map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-testid={`shop-filter-species-${t.id}`}
                  onClick={() => setSelectedPetType(t.id)}
                  className={`py-1.5 px-2 text-[11px] font-bold rounded-xl border text-left truncate cursor-pointer transition-colors ${
                    selectedPetType === t.id
                      ? 'border-orange-500 bg-orange-50 text-orange-600 dark:bg-orange-950 dark:text-orange-400'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.emoji} {t.id === 'all' ? 'Tất cả' : t.label}
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Độ tuổi thú cưng
                </label>
                <select
                  data-testid="shop-filter-lifestage"
                  value={selectedLifeStage}
                  onChange={(e) => setSelectedLifeStage(e.target.value)}
                  className="w-full text-xs p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer"
                >
                  {PET_LIFE_STAGES.map((ls) => (
                    <option key={ls.id} value={ls.id}>
                      {ls.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Tình trạng sức khỏe
                </label>
                <select
                  data-testid="shop-filter-healthtag"
                  value={selectedHealthTag}
                  onChange={(e) => setSelectedHealthTag(e.target.value)}
                  className="w-full text-xs p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer"
                >
                  <option value="all">Tất cả nhu cầu sức khỏe</option>
                  {PET_HEALTH_TAGS.map((ht) => (
                    <option key={ht.id} value={ht.id}>
                      {ht.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  data-testid="shop-filter-clearance"
                  checked={clearanceOnly}
                  onChange={(e) => setClearanceOnly(e.target.checked)}
                  className="rounded accent-amber-500"
                />
                <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                <span>Chỉ xem Xả kho cận date</span>
              </label>
            </div>
          </div>

          {/* Price Range */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white">Mức giá tối đa</h4>
              <span className="text-xs font-bold text-orange-600">
                {new Intl.NumberFormat('vi-VN').format(maxPrice)} ₫
              </span>
            </div>
            <input
              type="range"
              min="50000"
              max="1000000"
              step="50000"
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-orange-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>50.000₫</span>
              <span>1.000.000₫</span>
            </div>
          </div>
        </aside>

        {/* Right Product Grid */}
        <div className="lg:col-span-3 space-y-6">
          {/* Approved Shop Featured Banners */}
          {approvedShopBanners.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {approvedShopBanners.map((bn) => {
                const bMeta = SHOP_BADGE_META[bn.shopBadge || 'NONE'];
                return (
                  <div
                    key={bn.id}
                    className="relative rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700 bg-slate-900 min-h-[120px] flex items-end p-4 shadow-xs"
                  >
                    <img
                      src={bn.imageUrl}
                      alt={bn.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-50"
                    />
                    <div className="relative z-10 space-y-1 text-white">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-black/50 backdrop-blur-xs px-2 py-0.5 rounded-full">
                          {bn.shopName}
                        </span>
                        {bMeta?.shortLabel && (
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-0.5 ${bMeta.color}`}>
                            <Award className="w-3 h-3" /> {bMeta.shortLabel}
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-black leading-snug">{bn.title}</h3>
                      {bn.subtitle && (
                        <p className="text-[11px] text-white/85 line-clamp-1">{bn.subtitle}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Top Sort & Count Bar */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <span className="text-xs text-slate-500">
              Hiển thị <b>{visibleProducts.length}</b> sản phẩm chất lượng
            </span>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                Sắp xếp theo:
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-slate-50 dark:bg-slate-700 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-600 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-500 w-full sm:w-auto cursor-pointer"
              >
                <option value="default">Phổ biến nhất</option>
                <option value="rating">Đánh giá cao nhất ⭐</option>
                <option value="price-asc">Giá: Thấp đến Cao</option>
                <option value="price-desc">Giá: Cao đến Thấp</option>
              </select>
            </div>
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="bg-white dark:bg-slate-800 rounded-2xl p-4 h-80 animate-pulse border border-slate-100 dark:border-slate-700" />
              ))}
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 rounded-2xl p-12 text-center border border-slate-100 dark:border-slate-700 space-y-3">
              <span className="text-5xl">🛍️</span>
              <h3 className="text-base font-bold text-slate-800 dark:text-white">
                Không tìm thấy sản phẩm nào
              </h3>
              <p className="text-xs text-slate-400">
                Hãy thử nới rộng khoảng giá hoặc chọn danh mục khác nhé!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleProducts.map((product) => {
                const shopKey = String(product.shopName || 'Petosory Flagship Store')
                  .trim()
                  .toLowerCase();
                const shop = shopMap.get(shopKey);
                const shopMeta = shop
                  ? {
                      shopName: shop.shopName,
                      badge: shop.kyc?.badge || 'NONE',
                      isOnVacation: Boolean(shop.operations?.vacationMode?.enabled),
                    }
                  : null;
                return <ProductCard key={product.id} product={product} shopMeta={shopMeta} />;
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default ShopPage;

