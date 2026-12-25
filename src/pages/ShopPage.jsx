import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { productService } from '../services/productService';
import { executiveBiService } from '../services/executiveBiService';
import { shopProfileService, SHOP_BADGE_META } from '../services/shopProfileService';
import { marketingService } from '../services/marketingService';
import {
  shopServicesBookingService,
  SERVICE_CATEGORIES,
} from '../services/shopServicesBookingService';
import { useAuth } from '../hooks/useAuth';
import ShopServicesBookingModal from '../components/shop/ShopServicesBookingModal';
import {
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
} from '../services/catalogGovernanceService';
import ProductCard from '../components/product/ProductCard';
import { formatCurrency } from '../utils/helpers';
import { Filter, Search, ArrowUpDown, Award, CalendarClock, Sparkles, Zap, Megaphone, Scissors, ShieldCheck } from 'lucide-react';

export const ShopPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || '';

  const [products, setProducts] = useState([]);
  const [shopProfiles, setShopProfiles] = useState(() => shopProfileService.getShopProfilesSync());
  const [marketingState, setMarketingState] = useState(() => marketingService.getStateSync());
  const [shopServicesState, setShopServicesState] = useState(() => shopServicesBookingService.getStateSync());
  const [bookingModalService, setBookingModalService] = useState(null);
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
  const [currentPage, setCurrentPage] = useState(1);
  const PRODUCTS_PER_PAGE = 12;

  // Sync category & search when navigating to /shop?category=... or /shop?search=... from any link
  useEffect(() => {
    setSelectedCategory(searchParams.get('category') || 'all');
    setSearchQuery(searchParams.get('search') || '');
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const [list, shops, mkt, svcState] = await Promise.all([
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
        marketingService.getState(),
        shopServicesBookingService.getState(),
      ]);
      setProducts(list);
      setShopProfiles(Array.isArray(shops) ? shops : []);
      if (mkt) setMarketingState(mkt);
      if (svcState) setShopServicesState(svcState);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedPetType, selectedLifeStage, selectedHealthTag, clearanceOnly, sortBy, searchQuery, maxPrice]);

  const lastTrackedShopSearchRef = useRef('');

  useEffect(() => {
    executiveBiService.trackEvent({ eventType: 'VISIT', channel: 'SHOP', district: 'Đống Đa' });
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Anonymous search telemetry for Executive BI Funnel & Search Gap Analysis
  useEffect(() => {
    if (loading) return;
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const sig = `${q.toLowerCase()}|${products.length}`;
    if (lastTrackedShopSearchRef.current === sig) return;
    const timer = setTimeout(() => {
      lastTrackedShopSearchRef.current = sig;
      executiveBiService.trackEvent({
        eventType: 'SEARCH',
        channel: 'SHOP',
        district: 'Cầu Giấy',
        searchQuery: q,
        resultCount: products.length,
      });
    }, 450);
    return () => clearTimeout(timer);
  }, [searchQuery, products.length, loading]);

  useEffect(() => {
    const syncCategories = () => setCategories(productService.getCategoriesSync());
    const syncProducts = () => fetchProducts();
    const syncShops = () => {
      shopProfileService.getShopProfiles().then((list) => {
        if (Array.isArray(list)) setShopProfiles(list);
      });
    };
    const syncMkt = () => {
      marketingService.getState().then((d) => {
        if (d) setMarketingState(d);
      });
    };
    const syncShopSvc = () => {
      shopServicesBookingService.getState().then((d) => {
        if (d) setShopServicesState(d);
      });
    };
    window.addEventListener('petosory:categories-updated', syncCategories);
    window.addEventListener('petosory:products-updated', syncProducts);
    window.addEventListener('petosory:shops-updated', syncShops);
    window.addEventListener('petosory:marketing-updated', syncMkt);
    window.addEventListener('petosory:shop-services-updated', syncShopSvc);
    return () => {
      window.removeEventListener('petosory:categories-updated', syncCategories);
      window.removeEventListener('petosory:products-updated', syncProducts);
      window.removeEventListener('petosory:shops-updated', syncShops);
      window.removeEventListener('petosory:marketing-updated', syncMkt);
      window.removeEventListener('petosory:shop-services-updated', syncShopSvc);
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

  // Reset pagination cleanly whenever any filter or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedPetType, selectedLifeStage, selectedHealthTag, clearanceOnly, sortBy, searchQuery, maxPrice]);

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

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / PRODUCTS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PRODUCTS_PER_PAGE;
    return visibleProducts.slice(start, start + PRODUCTS_PER_PAGE);
  }, [visibleProducts, safePage]);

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

  // CPC Sponsored Ads matching current search keyword (sorted by highest CPC bid)
  const matchingSponsoredAds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const activeAds = (marketingState?.sponsoredAds || []).filter((a) => a.status === 'ACTIVE');
    const matched = q
      ? activeAds.filter((a) => {
          const kws = (a.keywords || []).map((k) => String(k).toLowerCase());
          return (
            kws.some((k) => k.includes(q) || q.includes(k)) ||
            String(a.productName || '').toLowerCase().includes(q)
          );
        })
      : activeAds.slice(0, 1);
    return [...matched].sort((a, b) => (Number(b.bidCpcVnd) || 0) - (Number(a.bidCpcVnd) || 0));
  }, [marketingState, searchQuery]);

  // Approved Platform Campaign deals + Active Shop Combos/Flash Sales
  const activeStorefrontDeals = useMemo(() => {
    const campDeals = (marketingState?.campaignRegistrations || [])
      .filter((r) => r.status === 'APPROVED')
      .slice(0, 2)
      .map((r) => ({
        id: r.id,
        badge: 'CHIẾN DỊCH SÀN',
        title: `${r.productName} — ${formatCurrency(r.committedPrice)} (-${r.discountPercent}%)`,
        subtitle: `${r.campaignName} • ${r.shopName}`,
        productId: r.productId,
        tone: 'amber',
      }));
    const shopDeals = (marketingState?.shopPromotions || [])
      .filter((p) => p.status === 'ACTIVE' && (p.promoType === 'COMBO_DEAL' || p.promoType === 'SHOP_FLASH_SALE'))
      .slice(0, 2)
      .map((p) => ({
        id: p.id,
        badge: p.promoType === 'COMBO_DEAL' ? 'MUA KÈM DEAL SỐC' : `FLASH SALE ${p.flashSlot || ''}`,
        title: p.title,
        subtitle: p.shopName,
        productId: p.mainProductId || 'prod-1',
        tone: 'rose',
      }));
    return [...campDeals, ...shopDeals].slice(0, 3);
  }, [marketingState]);

  const handleSponsoredAdClick = async (ad) => {
    await marketingService.recordAdClick(ad.id, 'shop-browser-visitor');
    navigate(`/product/${ad.productId}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-4">
      {/* Compact Header Strip (keeps products immediately visible above the fold) */}
      <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 rounded-2xl px-5 py-3.5 text-white relative overflow-hidden shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="bg-white/20 backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0">
            Pet Store Chính Hãng
          </span>
          <h1 className="text-base sm:text-xl font-black leading-tight">
            Thế giới mua sắm cho Thú cưng
          </h1>
          <span className="text-white/90 text-xs hidden md:inline">
            • Hạt dinh dưỡng, pate, cát vệ sinh, phụ kiện &amp; y tế chính ngạch 100%
          </span>
        </div>
        <span className="relative z-10 text-[11px] font-bold bg-black/15 px-3 py-1 rounded-full shrink-0 self-start sm:self-auto">
          {visibleProducts.length} sản phẩm
        </span>
      </div>

      {/* Main shop content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        {/* Left Filter Sidebar */}
        <aside className="lg:col-span-1 space-y-4">
          {/* Search box */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
            <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-orange-500" /> Tìm kiếm sản phẩm
            </h4>
            <input
              type="text"
              data-testid="shop-search-input"
              placeholder="Tên hạt, pate, nhãn hiệu..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Categories Filter */}
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
            <h4 className="text-sm font-bold text-slate-800 dark:text-white flex items-center gap-2">
              <Filter className="w-4 h-4 text-orange-500" /> Danh mục sản phẩm
            </h4>
            <div className="space-y-1">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center justify-between cursor-pointer ${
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
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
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
          <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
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

        {/* Right Product Grid (Products immediately visible first!) */}
        <div className="lg:col-span-3 space-y-4">
          {/* Top Sort & Count Bar */}
          <div className="bg-white dark:bg-slate-800 px-4 py-2.5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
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
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {paginatedProducts.map((product) => {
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

              {totalPages > 1 && (
                <div
                  data-testid="shop-pagination"
                  className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Hiển thị{' '}
                    <strong className="text-slate-800 dark:text-white">
                      {(safePage - 1) * PRODUCTS_PER_PAGE + 1}–{Math.min(safePage * PRODUCTS_PER_PAGE, visibleProducts.length)}
                    </strong>{' '}
                    trong tổng số{' '}
                    <strong className="text-orange-600 dark:text-orange-400" data-testid="shop-total-products-count">
                      {visibleProducts.length}
                    </strong>{' '}
                    sản phẩm
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setCurrentPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 180, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-orange-400 disabled:opacity-40 cursor-pointer"
                    >
                      ← Trước
                    </button>

                    {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                      .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                      .reduce((acc, p, i, arr) => {
                        if (i > 0 && p - arr[i - 1] > 1) acc.push(`gap-${p}`);
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((entry) =>
                        typeof entry === 'string' ? (
                          <span key={entry} className="px-1.5 text-xs text-slate-400">
                            ...
                          </span>
                        ) : (
                          <button
                            key={entry}
                            type="button"
                            onClick={() => {
                              setCurrentPage(entry);
                              window.scrollTo({ top: 180, behavior: 'smooth' });
                            }}
                            className={`w-8 h-8 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                              entry === safePage
                                ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/30'
                                : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                            }`}
                          >
                            {entry}
                          </button>
                        )
                      )}

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setCurrentPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 180, behavior: 'smooth' });
                      }}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-orange-400 disabled:opacity-40 cursor-pointer"
                    >
                      Sau →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Promotional Highlights, Sponsored Ads & Featured Shop Banners (placed below products so catalog appears above the fold) */}
      {(activeStorefrontDeals.length > 0 || matchingSponsoredAds.length > 0 || approvedShopBanners.length > 0) && (
        <section className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-orange-500" />
            <span>Ưu đãi nổi bật &amp; Gian hàng tài trợ</span>
          </h2>

          {/* Active Platform Campaigns, Flash Sales & Shop Combo Deals */}
          {activeStorefrontDeals.length > 0 && (
            <div
              data-testid="shop-active-deals-strip"
              className="grid grid-cols-1 md:grid-cols-3 gap-3"
            >
              {activeStorefrontDeals.map((d) => (
                <Link
                  key={d.id}
                  to={`/product/${d.productId}`}
                  className={`p-3.5 rounded-2xl border text-xs space-y-1 transition-all hover:shadow-sm ${
                    d.tone === 'amber'
                      ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                      : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                  }`}
                >
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-black inline-flex items-center gap-1 ${
                      d.tone === 'amber' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {d.tone === 'amber' ? <Sparkles className="w-3 h-3" /> : <Zap className="w-3 h-3" />}
                    {d.badge}
                  </span>
                  <p className="font-black text-slate-900 dark:text-white line-clamp-2">{d.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{d.subtitle}</p>
                </Link>
              ))}
            </div>
          )}

          {/* Sponsored CPC Ads */}
          {matchingSponsoredAds.length > 0 && (
            <div className="space-y-2.5" data-testid="shop-sponsored-ads-section">
              {matchingSponsoredAds.slice(0, 2).map((ad) => (
                <div
                  key={ad.id}
                  data-testid={`shop-sponsored-ad-banner-${ad.id}`}
                  onClick={() => handleSponsoredAdClick(ad)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleSponsoredAdClick(ad)}
                  className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-white to-amber-50 dark:from-sky-950/40 dark:via-slate-800 dark:to-amber-950/30 border border-sky-200 dark:border-sky-800 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    {ad.productImage && (
                      <img
                        src={ad.productImage}
                        alt={ad.productName}
                        className="w-12 h-12 rounded-xl object-cover border border-sky-200 shrink-0"
                      />
                    )}
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black inline-flex items-center gap-1">
                          <Megaphone className="w-3 h-3" /> Tài trợ • Top tìm kiếm
                        </span>
                        <span className="text-[11px] font-bold text-slate-500">{ad.shopName}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">{ad.bannerHeadline}</p>
                      <p className="text-[11px] text-slate-500">{ad.productName}</p>
                    </div>
                  </div>
                  <span className="px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-extrabold shrink-0 text-center">
                    Xem sản phẩm →
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Approved Shop Featured Banners */}
          {approvedShopBanners.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {approvedShopBanners.map((bn) => {
                const bMeta = SHOP_BADGE_META[bn.shopBadge || 'NONE'];
                return (
                  <div
                    key={bn.id}
                    className="relative rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-700 bg-slate-900 min-h-[110px] flex items-end p-4 shadow-xs"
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
        </section>
      )}

      {/* Pet Shop Offline Ecosystem Services (Admin-Approved Spa, Grooming, Hotel & Vet) */}
      {(() => {
        const approvedFacilityIds = new Set(
          (shopServicesState?.facilities || [])
            .filter((f) => f.approvalStatus === 'APPROVED')
            .map((f) => f.shopId)
        );
        const approvedServices = (shopServicesState?.services || []).filter(
          (s) => s.isActive !== false && approvedFacilityIds.has(s.shopId)
        );
        if (approvedServices.length === 0) return null;
        return (
          <section
            data-testid="customer-shop-services-section"
            className="mt-10 bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/70 dark:from-slate-900 dark:via-slate-800 dark:to-teal-950/30 p-6 rounded-3xl border border-teal-200/80 dark:border-teal-900/60 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-black uppercase tracking-wider mb-1.5">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Hệ sinh thái Dịch vụ Pet Shop đã kiểm định</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Scissors className="w-5 h-5 text-teal-600" />
                  <span>Đặt lịch Spa, Grooming, Khách sạn &amp; Phòng khám ngay tại Pet Shop</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Định giá minh bạch theo cân nặng bé cưng • Cọc giữ chỗ an toàn {shopServicesState?.config?.depositPercent || 30}% qua sàn Petosory.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {approvedServices.map((svc) => {
                const minPrice = Math.min(
                  ...(svc.weightPricing || []).map((t) => Number(t.price) || 0)
                );
                const catName =
                  SERVICE_CATEGORIES.find((c) => c.id === svc.category)?.shortLabel || svc.category;
                return (
                  <div
                    key={svc.id}
                    data-testid={`customer-shop-svc-card-${svc.id}`}
                    className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 font-extrabold">
                          {catName}
                        </span>
                        <span className="text-slate-400 font-bold">{svc.shopName}</span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white leading-snug">
                        {svc.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {svc.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase font-bold">Giá chỉ từ</div>
                        <div className="text-sm font-black text-teal-600 dark:text-teal-400 tabular-nums">
                          {formatCurrency(minPrice)}/{svc.unitLabel}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-testid={`customer-book-svc-btn-${svc.id}`}
                        onClick={() => {
                          if (!isAuthenticated || !user?.email) {
                            navigate('/login', { state: { from: '/shop', reason: 'booking' } });
                            return;
                          }
                          setBookingModalService(svc);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Đặt lịch ngay</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      <ShopServicesBookingModal
        isOpen={Boolean(bookingModalService)}
        onClose={() => setBookingModalService(null)}
        service={bookingModalService}
        slots={shopServicesState?.slots || []}
        config={shopServicesState?.config}
        user={user}
        onBooked={() => {
          shopServicesBookingService.getState().then((d) => {
            if (d) setShopServicesState(d);
          });
        }}
      />
    </div>
  );
};
export default ShopPage;

