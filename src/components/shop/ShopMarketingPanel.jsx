import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
  Tag,
  Zap,
  Sparkles,
  Search,
  Radio,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Wallet,
  Send,
  Layers,
  Lock,
} from 'lucide-react';
import {
  marketingService,
  VOUCHER_AUDIENCE_LABELS,
  FLASH_SLOTS,
  BASELINE_AVG_30D_PRICES,
} from '@/features/spa/services/marketingService';
import { financeService } from '@/features/spa/services/financeService';
import { formatCurrency } from '@/shared/utils/helpers';
import Button from '@/shared/components/common/Button';

export const ShopMarketingPanel = ({
  products = [],
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
}) => {
  const [subTab, setSubTab] = useState('promos'); // 'promos' | 'campaigns' | 'ads' | 'community'
  const [mktState, setMktState] = useState(() => marketingService.getStateSync());
  const [walletAvailable, setWalletAvailable] = useState(0);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  // 1. Self-Service Promo Form
  const [promoType, setPromoType] = useState('SHOP_VOUCHER'); // SHOP_VOUCHER | COMBO_DEAL | SHOP_FLASH_SALE
  const [promoForm, setPromoForm] = useState({
    title: '',
    code: '',
    audienceScope: 'FOLLOWERS_ONLY',
    discountType: 'FIXED',
    discountValue: '30000',
    minOrderValue: '200000',
    mainProductId: 'prod-1',
    addonProductId: 'prod-3',
    addonDealPrice: '1000',
    flashSlot: FLASH_SLOTS[3],
    declaredOriginalPrice: '385000',
    salePrice: '315000',
  });

  // 2. Campaign Registration Form
  const [campForm, setCampForm] = useState({
    campaignId: 'camp-petfest-2026',
    productId: 'prod-7',
    committedPrice: '109000',
    stockAllocated: '30',
  });

  // 3. Sponsored CPC Ad Form
  const [adForm, setAdForm] = useState({
    productId: 'prod-1',
    adType: 'KEYWORD_SEARCH',
    keywords: 'hạt chó con, royal canin',
    bannerHeadline: 'Hạt Royal Canin Mini Puppy Chính Hãng — Giao Hỏa Tốc 2H',
    bidCpcVnd: '1500',
    budgetVnd: '300000',
    fundingSource: 'SELLER_WALLET',
  });

  // 4. Community Feed / Livestream Form
  const [commForm, setCommForm] = useState({
    contentType: 'FEED_POST',
    title: '',
    body: '',
    streamSchedule: '20:00 - 21:30 tối nay',
    taggedProductIds: ['prod-1'],
  });

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const refreshAll = useCallback(async () => {
    const [mData, fData] = await Promise.all([
      marketingService.getState(),
      financeService.getState(),
    ]);
    if (mData) setMktState(mData);
    const w = (fData?.wallets || []).find((x) => x.shopId === shopId);
    setWalletAvailable(Number(w?.availableBalance) || 0);
  }, [shopId]);

  useEffect(() => {
    refreshAll();
    const onUpd = () => refreshAll();
    window.addEventListener('petosory:marketing-updated', onUpd);
    window.addEventListener('petosory:finance-updated', onUpd);
    return () => {
      window.removeEventListener('petosory:marketing-updated', onUpd);
      window.removeEventListener('petosory:finance-updated', onUpd);
    };
  }, [refreshAll]);

  const cfg = mktState?.config || {};
  const shopPromos = useMemo(
    () => (mktState?.shopPromotions || []).filter((p) => p.shopId === shopId),
    [mktState, shopId]
  );
  const campaigns = mktState?.platformCampaigns || [];
  const shopRegs = useMemo(
    () => (mktState?.campaignRegistrations || []).filter((r) => r.shopId === shopId),
    [mktState, shopId]
  );
  const shopAds = useMemo(
    () => (mktState?.sponsoredAds || []).filter((a) => a.shopId === shopId),
    [mktState, shopId]
  );
  const shopContents = useMemo(
    () => (mktState?.communityContents || []).filter((c) => c.shopId === shopId),
    [mktState, shopId]
  );

  const livestreamGranted = Boolean(cfg.livestreamPermissions?.[shopId]);
  const productOptions = products.length > 0
    ? products
    : [
        { id: 'prod-1', name: 'Thức ăn hạt Royal Canin Mini Puppy cho chó con', price: 385000 },
        { id: 'prod-3', name: 'Pate Whiskas vị cá ngừ cho mèo trưởng thành 80g', price: 45000 },
        { id: 'prod-7', name: 'Cát vệ sinh đậu nành Cature Tofu hút mùi siêu nhanh 6L', price: 135000 },
      ];

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await marketingService.createShopPromotion({
        ...promoForm,
        promoType,
        shopId,
        shopName,
        discountValue: Number(promoForm.discountValue) || 0,
        minOrderValue: Number(promoForm.minOrderValue) || 0,
        addonDealPrice: Number(promoForm.addonDealPrice) || 1000,
        declaredOriginalPrice: Number(promoForm.declaredOriginalPrice) || 0,
        salePrice: Number(promoForm.salePrice) || 0,
      });
      setPromoForm((prev) => ({ ...prev, title: '', code: '' }));
      await refreshAll();
      if (created.priceInflationFlagged) {
        showToast(
          `Khuyến mãi đã tạo nhưng bị Admin gắn cờ GIẢM GIÁ ẢO: ${created.inflationNote}`,
          'error'
        );
      } else {
        showToast(`Đã kích hoạt chương trình khuyến mãi "${created.title}" thành công!`);
      }
    } catch (err) {
      showToast(err.message || 'Không thể tạo khuyến mãi', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterCampaign = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const targetCampId = campForm.campaignId || campaigns[0]?.id;
      const reg = await marketingService.registerForCampaign(targetCampId, {
        shopId,
        shopName,
        productId: campForm.productId,
        committedPrice: Number(campForm.committedPrice) || 0,
        stockAllocated: Number(campForm.stockAllocated) || 20,
      });
      await refreshAll();
      showToast(
        reg.criteriaPassed
          ? `Đã gửi đăng ký tham gia chiến dịch — Đạt tiêu chí lọc đầu vào, chờ Admin duyệt suất!`
          : `Đã gửi đăng ký (cảnh báo chưa đạt tiêu chí tự động: ${reg.criteriaNote})`,
        reg.criteriaPassed ? 'success' : 'error'
      );
    } catch (err) {
      showToast(err.message || 'Không thể đăng ký chiến dịch', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAd = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await marketingService.createSponsoredAd({
        ...adForm,
        shopId,
        shopName,
        bidCpcVnd: Number(adForm.bidCpcVnd) || 0,
        budgetVnd: Number(adForm.budgetVnd) || 0,
      });
      await refreshAll();
      showToast(
        `Đã tạo Quảng cáo CPC #${res.ad.id} (${
          adForm.fundingSource === 'SELLER_WALLET' ? 'đã trích từ Ví Người Bán' : 'nạp ngoài'
        }) — đang chờ Admin duyệt banner!`
      );
    } catch (err) {
      showToast(err.message || 'Không thể tạo quảng cáo nội sàn', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCommunity = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await marketingService.createCommunityContent({
        ...commForm,
        shopId,
        shopName,
      });
      setCommForm((prev) => ({ ...prev, title: '', body: '' }));
      await refreshAll();
      if (created.medicalRiskFlagged) {
        showToast(
          'Bài đăng đã gửi nhưng bị hệ thống gắn cờ CẢNH BÁO Y TẾ THÚ Y — chờ Admin kiểm duyệt kỹ!',
          'error'
        );
      } else {
        showToast('Đã gửi bài viết / livestream lên hàng chờ kiểm duyệt của Admin!');
      }
    } catch (err) {
      showToast(err.message || 'Không thể đăng nội dung cộng đồng', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleTaggedProduct = (pid) => {
    setCommForm((prev) => {
      const has = prev.taggedProductIds.includes(pid);
      return {
        ...prev,
        taggedProductIds: has
          ? prev.taggedProductIds.filter((x) => x !== pid)
          : [...prev.taggedProductIds, pid],
      };
    });
  };

  return (
    <div className="space-y-5 animate-fade-in" data-testid="shop-marketing-panel">
      {/* Admin Policy Summary Bar */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-violet-50 to-orange-50 dark:from-violet-950/40 dark:to-orange-950/30 border border-violet-200/80 dark:border-violet-800/60 text-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-200">
          <span className="font-black text-violet-700 dark:text-violet-300 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Quy định sàn hiện hành:
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">
            {cfg.allowStackShopAndPlatformVoucher
              ? `Cho phép cộng dồn Voucher Sàn + Shop (trần ${cfg.maxCombinedDiscountPercent || 40}%)`
              : 'Không cho cộng dồn Voucher Sàn & Shop'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">
            Chống giảm giá ảo: Kê giá gốc &gt; +{cfg.maxPriceInflationPercent || 15}% TB 30 ngày sẽ bị khóa
          </span>
        </div>
        <span className="px-3 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-black inline-flex items-center gap-1.5">
          <Wallet className="w-3.5 h-3.5" />
          Ví khả dụng nạp Ads: {formatCurrency(walletAvailable)}
        </span>
      </div>

      {/* 4 Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'promos', label: '1. Voucher, Combo & Flash Sale Shop', icon: Tag, badge: shopPromos.length },
          { id: 'campaigns', label: '2. Đăng ký Chiến dịch Sàn', icon: Sparkles, badge: campaigns.length },
          { id: 'ads', label: '3. Quảng cáo Nội sàn (CPC)', icon: Search, badge: shopAds.filter((a) => a.status === 'ACTIVE').length },
          { id: 'community', label: '4. Blog / Feed & Livestream', icon: Radio, badge: shopContents.length },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`shop-mkt-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          data-testid="shop-marketing-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ==================== TAB 1: SELF-SERVICE SHOP PROMOTIONS ==================== */}
      {subTab === 'promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form
            onSubmit={handleCreatePromo}
            className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-orange-500" />
              Tạo Khuyến mãi Tự chủ của Shop
            </h3>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
              {[
                { id: 'SHOP_VOUCHER', label: 'Voucher Shop' },
                { id: 'COMBO_DEAL', label: 'Combo / Deal 1K' },
                { id: 'SHOP_FLASH_SALE', label: 'Flash Sale Shop' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`shop-promo-mode-${m.id}`}
                  onClick={() => setPromoType(m.id)}
                  className={`py-2 px-2 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer ${
                    promoType === m.id
                      ? 'bg-orange-500 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              data-testid="shop-promo-title"
              value={promoForm.title}
              onChange={(e) => setPromoForm({ ...promoForm, title: e.target.value })}
              placeholder={
                promoType === 'SHOP_VOUCHER'
                  ? 'VD: Voucher giảm 40K cho khách mua lại'
                  : promoType === 'COMBO_DEAL'
                  ? 'VD: Mua hạt 5kg — Mua kèm Pate chỉ 1.000₫'
                  : 'VD: Flash Sale 20h Hạt Royal Canin'
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            {promoType === 'SHOP_VOUCHER' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    data-testid="shop-promo-code"
                    value={promoForm.code}
                    onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                    placeholder="Mã (VD: REPEAT40)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono font-bold uppercase"
                  />
                  <select
                    data-testid="shop-promo-audience"
                    value={promoForm.audienceScope}
                    onChange={(e) => setPromoForm({ ...promoForm, audienceScope: e.target.value })}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  >
                    {Object.entries(VOUCHER_AUDIENCE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    data-testid="shop-promo-discount"
                    value={promoForm.discountValue}
                    onChange={(e) => setPromoForm({ ...promoForm, discountValue: e.target.value })}
                    placeholder="Mức giảm (₫)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                  <input
                    type="number"
                    value={promoForm.minOrderValue}
                    onChange={(e) => setPromoForm({ ...promoForm, minOrderValue: e.target.value })}
                    placeholder="Đơn tối thiểu (₫)"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
              </>
            )}

            {promoType === 'COMBO_DEAL' && (
              <>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Sản phẩm chính</label>
                  <select
                    value={promoForm.mainProductId}
                    onChange={(e) => setPromoForm({ ...promoForm, mainProductId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  >
                    {productOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatCurrency(p.price)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">SP Mua kèm Deal sốc</label>
                    <select
                      value={promoForm.addonProductId}
                      onChange={(e) => setPromoForm({ ...promoForm, addonProductId: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      {productOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá Deal sốc (₫)</label>
                    <input
                      type="number"
                      data-testid="shop-combo-addon-price"
                      value={promoForm.addonDealPrice}
                      onChange={(e) => setPromoForm({ ...promoForm, addonDealPrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-rose-600"
                    />
                  </div>
                </div>
              </>
            )}

            {promoType === 'SHOP_FLASH_SALE' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Sản phẩm Flash Sale</label>
                    <select
                      data-testid="shop-flash-product"
                      value={promoForm.mainProductId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        const avg = BASELINE_AVG_30D_PRICES[pid] || 200000;
                        setPromoForm({
                          ...promoForm,
                          mainProductId: pid,
                          declaredOriginalPrice: String(avg),
                          salePrice: String(Math.round(avg * 0.8)),
                        });
                      }}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      {productOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Khung giờ riêng</label>
                    <select
                      value={promoForm.flashSlot}
                      onChange={(e) => setPromoForm({ ...promoForm, flashSlot: e.target.value })}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    >
                      {FLASH_SLOTS.map((sl) => (
                        <option key={sl} value={sl}>
                          {sl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Giá trung bình 30 ngày ghi nhận trên sàn:{' '}
                  <strong>{formatCurrency(BASELINE_AVG_30D_PRICES[promoForm.mainProductId] || 385000)}</strong>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá gốc niêm yết (₫)</label>
                    <input
                      type="number"
                      data-testid="shop-flash-orig-price"
                      value={promoForm.declaredOriginalPrice}
                      onChange={(e) => setPromoForm({ ...promoForm, declaredOriginalPrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá Flash Sale (₫)</label>
                    <input
                      type="number"
                      data-testid="shop-flash-sale-price"
                      value={promoForm.salePrice}
                      onChange={(e) => setPromoForm({ ...promoForm, salePrice: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-orange-600"
                    />
                  </div>
                </div>
              </>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Zap}
              data-testid="shop-promo-submit-btn"
              loading={busy}
              className="w-full"
            >
              Tạo &amp; Kích hoạt Khuyến mãi
            </Button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Chương trình Khuyến mãi của Gian hàng ({shopPromos.length})
            </h4>
            <div className="space-y-2.5" data-testid="shop-promos-list">
              {shopPromos.map((p) => (
                <div
                  key={p.id}
                  data-testid={`shop-promo-card-${p.id}`}
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    p.status === 'FLAGGED_FAKE_DISCOUNT' || p.status === 'DISABLED_BY_ADMIN'
                      ? 'bg-rose-50/50 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 text-[10px] font-black">
                        {p.promoType === 'SHOP_VOUCHER'
                          ? `VOUCHER • ${p.code}`
                          : p.promoType === 'COMBO_DEAL'
                          ? 'COMBO / DEAL SỐC'
                          : `FLASH SALE • ${p.flashSlot}`}
                      </span>
                      <strong className="text-slate-900 dark:text-white">{p.title}</strong>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        p.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : p.status === 'FLAGGED_FAKE_DISCOUNT'
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-300 text-slate-700'
                      }`}
                    >
                      {p.status === 'ACTIVE'
                        ? 'Đang chạy'
                        : p.status === 'FLAGGED_FAKE_DISCOUNT'
                        ? 'Cảnh báo giảm giá ảo'
                        : 'Admin đã tạm khóa'}
                    </span>
                  </div>
                  {p.promoType === 'SHOP_VOUCHER' && (
                    <p className="text-[11px] text-slate-500">
                      Đối tượng: <strong>{VOUCHER_AUDIENCE_LABELS[p.audienceScope] || p.audienceScope}</strong> • Giảm{' '}
                      <strong>{formatCurrency(p.discountValue)}</strong> (Đơn tối thiểu {formatCurrency(p.minOrderValue)})
                    </p>
                  )}
                  {p.promoType === 'COMBO_DEAL' && (
                    <p className="text-[11px] text-slate-500">
                      Mua <strong>{p.mainProductName}</strong> → Mua kèm <strong>{p.addonProductName}</strong> giá{' '}
                      <strong className="text-rose-600">{formatCurrency(p.addonDealPrice)}</strong>
                    </p>
                  )}
                  {p.promoType === 'SHOP_FLASH_SALE' && (
                    <p className="text-[11px] text-slate-500">
                      {p.mainProductName} • Giá gốc niêm yết {formatCurrency(p.declaredOriginalPrice)} → Flash Sale{' '}
                      <strong className="text-orange-600">{formatCurrency(p.salePrice)}</strong> (TB 30 ngày: {formatCurrency(p.avg30dPrice)})
                    </p>
                  )}
                  {p.inflationNote && (
                    <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{p.inflationNote}</span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PLATFORM CAMPAIGNS ==================== */}
      {subTab === 'campaigns' && (
        <div className="space-y-5 text-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleRegisterCampaign}
              className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5"
            >
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Đăng ký Sản phẩm vào Chiến dịch của Sàn
              </h3>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Chọn sự kiện / chiến dịch sàn</label>
                <select
                  data-testid="shop-camp-select"
                  value={campForm.campaignId}
                  onChange={(e) => setCampForm({ ...campForm, campaignId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (≥{c.minRating}★, giảm ≥{c.minDiscountPercent}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Sản phẩm đăng ký</label>
                <select
                  data-testid="shop-camp-product"
                  value={campForm.productId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const avg = BASELINE_AVG_30D_PRICES[pid] || 135000;
                    setCampForm({
                      ...campForm,
                      productId: pid,
                      committedPrice: String(Math.round(avg * 0.8)),
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (TB 30d: {formatCurrency(BASELINE_AVG_30D_PRICES[p.id] || p.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá giảm cam kết (₫)</label>
                  <input
                    type="number"
                    required
                    data-testid="shop-camp-price"
                    value={campForm.committedPrice}
                    onChange={(e) => setCampForm({ ...campForm, committedPrice: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-orange-600"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Số lượng cam kết</label>
                  <input
                    type="number"
                    min={5}
                    data-testid="shop-camp-stock"
                    value={campForm.stockAllocated}
                    onChange={(e) => setCampForm({ ...campForm, stockAllocated: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                  />
                </div>
              </div>
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Send}
                data-testid="shop-camp-register-btn"
                loading={busy}
                className="w-full"
              >
                Gửi đề xuất tham gia Chiến dịch
              </Button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2.5">
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  Hồ sơ đã đăng ký Chiến dịch ({shopRegs.length})
                </h4>
                {shopRegs.map((r) => (
                  <div
                    key={r.id}
                    data-testid={`shop-creg-row-${r.id}`}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-slate-900 dark:text-white">{r.productName}</strong>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status === 'APPROVED' ? 'Admin đã duyệt suất' : r.status === 'REJECTED' ? 'Từ chối' : 'Chờ Admin duyệt'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Sự kiện: <strong>{r.campaignName}</strong> • Giá cam kết:{' '}
                      <strong className="text-orange-600">{formatCurrency(r.committedPrice)}</strong> (-{r.discountPercent}%)
                    </p>
                    <p className={`text-[11px] font-semibold ${r.criteriaPassed ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {r.criteriaNote}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SPONSORED CPC ADS ==================== */}
      {subTab === 'ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form
            onSubmit={handleCreateAd}
            className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5"
          >
            <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-sky-500" />
              Tạo Quảng cáo Nội sàn (Đấu thầu CPC)
            </h3>
            <p className="text-[11px] text-slate-500">
              Ngân sách tối thiểu: <strong>{formatCurrency(cfg.minAdBudgetVnd || 200000)}</strong> • CPC tối thiểu:{' '}
              <strong>{formatCurrency(cfg.minCpcBidVnd || 500)}/click</strong> • Bảo vệ chống click ảo tự động ({cfg.antiFraudCooldownSec || 60}s).
            </p>

            <div>
              <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Sản phẩm quảng cáo</label>
              <select
                data-testid="shop-ad-product"
                value={adForm.productId}
                onChange={(e) => setAdForm({ ...adForm, productId: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              >
                {productOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Vị trí hiển thị</label>
                <select
                  value={adForm.adType}
                  onChange={(e) => setAdForm({ ...adForm, adType: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="KEYWORD_SEARCH">Đấu thầu Từ khóa tìm kiếm</option>
                  <option value="SIMILAR_PRODUCTS">Vị trí Sản phẩm tương tự</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Nguồn tiền nạp Ads</label>
                <select
                  data-testid="shop-ad-funding"
                  value={adForm.fundingSource}
                  onChange={(e) => setAdForm({ ...adForm, fundingSource: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="SELLER_WALLET">Trừ từ Ví Người Bán</option>
                  <option value="DIRECT_TOPUP">Nạp ngân sách riêng</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              required
              data-testid="shop-ad-keywords"
              value={adForm.keywords}
              onChange={(e) => setAdForm({ ...adForm, keywords: e.target.value })}
              placeholder="Từ khóa đấu thầu cách nhau dấu phẩy (VD: cát đậu nành, royal canin)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            <input
              type="text"
              required
              data-testid="shop-ad-headline"
              value={adForm.bannerHeadline}
              onChange={(e) => setAdForm({ ...adForm, bannerHeadline: e.target.value })}
              placeholder="Tiêu đề / nội dung banner quảng cáo (Admin sẽ kiểm duyệt)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giá thầu CPC (₫/click)</label>
                <input
                  type="number"
                  required
                  data-testid="shop-ad-cpc"
                  value={adForm.bidCpcVnd}
                  onChange={(e) => setAdForm({ ...adForm, bidCpcVnd: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Tổng ngân sách (₫)</label>
                <input
                  type="number"
                  required
                  data-testid="shop-ad-budget"
                  value={adForm.budgetVnd}
                  onChange={(e) => setAdForm({ ...adForm, budgetVnd: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-sky-600"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Megaphone}
              data-testid="shop-ad-submit-btn"
              loading={busy}
              className="w-full"
            >
              Nạp ngân sách &amp; Gửi duyệt Quảng cáo
            </Button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Chiến dịch Quảng cáo Nội sàn ({shopAds.length})
            </h4>
            <div className="space-y-3" data-testid="shop-ads-list">
              {shopAds.map((ad) => (
                <div
                  key={ad.id}
                  data-testid={`shop-ad-card-${ad.id}`}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-slate-900 dark:text-white">{ad.bannerHeadline}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        ad.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : ad.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ad.status === 'ACTIVE'
                        ? 'Đang chạy đấu thầu'
                        : ad.status === 'REJECTED'
                        ? 'Từ chối (Đã hoàn ví)'
                        : ad.status === 'BUDGET_EXHAUSTED'
                        ? 'Hết ngân sách'
                        : 'Chờ Admin duyệt banner'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Từ khóa: <strong>{(ad.keywords || []).join(', ') || 'Sản phẩm tương tự'}</strong> • CPC:{' '}
                    <strong>{formatCurrency(ad.bidCpcVnd)}/click</strong> • Đã tiêu:{' '}
                    <strong>
                      {formatCurrency(ad.spentVnd)} / {formatCurrency(ad.budgetVnd)}
                    </strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold">
                    <span className="text-sky-600">Click hợp lệ: {ad.validClicks}</span>
                    <span className="text-emerald-600">Click ảo đã chặn (miễn phí): {ad.blockedFraudClicks}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: COMMUNITY FEED / BLOG & LIVESTREAM ==================== */}
      {subTab === 'community' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
          <form
            onSubmit={handleCreateCommunity}
            className="lg:col-span-5 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-rose-500" />
                Đăng Bài viết Feed / Phát Livestream
              </h3>
              <span
                data-testid="shop-livestream-perm-badge"
                className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                  livestreamGranted ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {livestreamGranted ? <Radio className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                {livestreamGranted ? 'Đã mở quyền Livestream' : 'Chưa có quyền Live'}
              </span>
            </div>

            <select
              data-testid="shop-comm-type"
              value={commForm.contentType}
              onChange={(e) => setCommForm({ ...commForm, contentType: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
            >
              <option value="FEED_POST">Bài viết Blog / Feed chăm sóc thú cưng (Gắn thẻ SP)</option>
              <option value="LIVESTREAM" disabled={!livestreamGranted}>
                Phát Livestream bán hàng trực tiếp {!livestreamGranted ? '(Cần Admin cấp quyền)' : ''}
              </option>
            </select>

            <input
              type="text"
              required
              data-testid="shop-comm-title"
              value={commForm.title}
              onChange={(e) => setCommForm({ ...commForm, title: e.target.value })}
              placeholder="Tiêu đề bài viết hoặc phiên Livestream..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            {commForm.contentType === 'LIVESTREAM' && (
              <input
                type="text"
                data-testid="shop-comm-schedule"
                value={commForm.streamSchedule}
                onChange={(e) => setCommForm({ ...commForm, streamSchedule: e.target.value })}
                placeholder="Khung giờ phát live (VD: 20:00 - 21:30 tối nay)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            )}

            <textarea
              rows={3}
              required
              data-testid="shop-comm-body"
              value={commForm.body}
              onChange={(e) => setCommForm({ ...commForm, body: e.target.value })}
              placeholder="Chia sẻ kinh nghiệm chăm sóc thú cưng (lưu ý: Admin kiểm duyệt chặt tư vấn y tế thú y sai lệch)..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />

            <div className="space-y-1.5">
              <p className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" /> Gắn thẻ sản phẩm trực tiếp trong bài:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {productOptions.slice(0, 6).map((p) => {
                  const checked = commForm.taggedProductIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleTaggedProduct(p.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        checked
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {p.name.slice(0, 28)}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              icon={Send}
              data-testid="shop-comm-submit-btn"
              loading={busy}
              className="w-full"
            >
              Gửi Admin duyệt &amp; Đăng lên Cộng đồng
            </Button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Nội dung Cộng đồng &amp; Livestream đã gửi ({shopContents.length})
            </h4>
            <div className="space-y-3" data-testid="shop-community-list">
              {shopContents.map((c) => (
                <div
                  key={c.id}
                  className={`p-3.5 rounded-xl border space-y-1.5 ${
                    c.medicalRiskFlagged
                      ? 'bg-rose-50/50 dark:bg-rose-950/25 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          c.contentType === 'LIVESTREAM' ? 'bg-rose-600 text-white' : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {c.contentType === 'LIVESTREAM' ? 'LIVESTREAM' : 'FEED / BLOG'}
                      </span>
                      <strong className="text-slate-900 dark:text-white">{c.title}</strong>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        c.status === 'APPROVED' || c.status === 'LIVE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : c.status === 'REJECTED'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.status === 'LIVE'
                        ? 'Đang phát LIVE'
                        : c.status === 'APPROVED'
                        ? 'Đã hiển thị trên Blog'
                        : c.status === 'REJECTED'
                        ? 'Admin từ chối'
                        : 'Chờ kiểm duyệt'}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{c.body}</p>
                  {c.medicalRiskFlagged && (
                    <p className="text-[11px] font-bold text-rose-600">
                      ⚠️ Cảnh báo y tế thú y: {(c.medicalRiskReasons || []).join('; ')}
                    </p>
                  )}
                  {(c.taggedProducts || []).length > 0 && (
                    <p className="text-[11px] text-orange-600 font-semibold">
                      Gắn thẻ {c.taggedProducts.length} SP: {c.taggedProducts.map((tp) => tp.name).join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopMarketingPanel;
