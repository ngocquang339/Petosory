import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Sparkles,
  Search,
  Radio,
  Save,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  MousePointerClick,
  Lock,
  Unlock,
} from 'lucide-react';
import { marketingService } from '@/features/spa/services/marketingService';
import { formatCurrency } from '@/shared/utils/helpers';

export const AdminMarketingGovernance = ({
  shopProfiles = [],
  onMarketingUpdated,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState('rules'); // 'rules' | 'campaigns' | 'ads' | 'community'
  const [state, setState] = useState(() => marketingService.getStateSync());
  const [cfgDraft, setCfgDraft] = useState(() => marketingService.getStateSync().config);
  const [savingCfg, setSavingCfg] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // New Platform Campaign Form
  const [campForm, setCampForm] = useState({
    name: '',
    campaignType: 'MEGA_SALE',
    description: '',
    startDate: '2026-12-20',
    endDate: '2026-12-31',
    minRating: '4.5',
    minDiscountPercent: '15',
  });
  const [creatingCamp, setCreatingCamp] = useState(false);

  const refreshMarketing = useCallback(async () => {
    const data = await marketingService.getState();
    if (data) {
      setState(data);
      setCfgDraft(data.config);
      if (onMarketingUpdated) onMarketingUpdated(data);
    }
  }, [onMarketingUpdated]);

  useEffect(() => {
    refreshMarketing();
    const onMkt = () => refreshMarketing();
    window.addEventListener('petosory:marketing-updated', onMkt);
    return () => window.removeEventListener('petosory:marketing-updated', onMkt);
  }, [refreshMarketing]);

  const shopPromos = state?.shopPromotions || [];
  const campaigns = state?.platformCampaigns || [];
  const registrations = state?.campaignRegistrations || [];
  const ads = state?.sponsoredAds || [];
  const contents = state?.communityContents || [];

  const counts = useMemo(() => {
    const flaggedPromos = shopPromos.filter((p) => p.status === 'FLAGGED_FAKE_DISCOUNT').length;
    const pendingRegs = registrations.filter((r) => r.status === 'PENDING').length;
    const pendingAds = ads.filter((a) => a.status === 'PENDING_MODERATION').length;
    const pendingComm = contents.filter((c) => c.status === 'PENDING_MODERATION').length;
    return { flaggedPromos, pendingRegs, pendingAds, pendingComm };
  }, [shopPromos, registrations, ads, contents]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    try {
      await marketingService.updateMarketingConfig(cfgDraft);
      await refreshMarketing();
      onNotify?.('success', 'Đã lưu luật cộng dồn Voucher, ngưỡng chống giảm giá ảo & cấu hình CPC Anti-Fraud!');
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể lưu cấu hình Marketing');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleModerateShopPromo = async (promoId, status) => {
    setBusyId(promoId);
    try {
      await marketingService.moderateShopPromotion(promoId, {
        status,
        note:
          status === 'DISABLED_BY_ADMIN'
            ? 'Admin đã vô hiệu hóa chương trình do phát hiện kê giá gốc ảo trước khi giảm giá.'
            : 'Admin xác minh giá hợp lệ và mở lại chương trình.',
      });
      await refreshMarketing();
      onNotify?.(
        'success',
        status === 'DISABLED_BY_ADMIN'
          ? 'Đã khóa khuyến mãi nghi vấn giảm giá ảo!'
          : 'Đã mở lại chương trình khuyến mãi của Shop.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể kiểm duyệt khuyến mãi');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    setCreatingCamp(true);
    try {
      const c = await marketingService.createPlatformCampaign({
        ...campForm,
        minRating: Number(campForm.minRating) || 4.5,
        minDiscountPercent: Number(campForm.minDiscountPercent) || 15,
      });
      setCampForm({
        name: '',
        campaignType: 'MEGA_SALE',
        description: '',
        startDate: '2026-12-20',
        endDate: '2026-12-31',
        minRating: '4.5',
        minDiscountPercent: '15',
      });
      await refreshMarketing();
      onNotify?.('success', `Đã mở chiến dịch Sàn "${c.name}" cho các Shop đăng ký!`);
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể tạo chiến dịch');
    } finally {
      setCreatingCamp(false);
    }
  };

  const handleReviewReg = async (regId, decision) => {
    setBusyId(regId);
    try {
      await marketingService.reviewCampaignRegistration(regId, { decision });
      await refreshMarketing();
      onNotify?.(
        'success',
        decision === 'APPROVED'
          ? 'Đã duyệt suất hiển thị sản phẩm lên sự kiện Sàn!'
          : 'Đã từ chối hồ sơ đăng ký chiến dịch.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể duyệt hồ sơ chiến dịch');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateAd = async (adId, decision) => {
    setBusyId(adId);
    try {
      await marketingService.moderateSponsoredAd(adId, { decision });
      await refreshMarketing();
      onNotify?.(
        'success',
        decision === 'APPROVED'
          ? 'Đã duyệt banner quảng cáo & kích hoạt đấu thầu CPC trên Cửa hàng!'
          : 'Đã từ chối banner quảng cáo và hoàn lại ngân sách chưa dùng vào Ví Shop.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể kiểm duyệt quảng cáo');
    } finally {
      setBusyId(null);
    }
  };

  const handleSimulateAntiFraudClick = async (adId) => {
    setBusyId(adId);
    try {
      const res = await marketingService.recordAdClick(adId, 'admin-fraud-probe-ip-1');
      await refreshMarketing();
      onNotify?.(
        res?.fraudBlocked ? 'info' : 'success',
        res?.message || 'Đã ghi nhận click kiểm tra chống gian lận.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleLivestream = async (shopId, currentAllowed) => {
    setBusyId(shopId);
    try {
      await marketingService.toggleLivestreamPermission(shopId, !currentAllowed);
      await refreshMarketing();
      onNotify?.(
        'success',
        !currentAllowed
          ? 'Đã CẤP quyền phát Livestream bán hàng cho Shop!'
          : 'Đã THU HỒI quyền Livestream của Shop.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể cập nhật quyền Livestream');
    } finally {
      setBusyId(null);
    }
  };

  const handleModerateCommunity = async (c, approve) => {
    setBusyId(c.id);
    try {
      const nextStatus = approve ? (c.contentType === 'LIVESTREAM' ? 'LIVE' : 'APPROVED') : 'REJECTED';
      await marketingService.moderateCommunityContent(c.id, { status: nextStatus });
      await refreshMarketing();
      onNotify?.(
        approve ? 'success' : 'info',
        approve
          ? 'Đã duyệt nội dung an toàn & xuất bản lên trang Cộng đồng / Blog Petosory!'
          : 'Đã từ chối / gỡ nội dung có rủi ro tư vấn y tế thú y sai lệch.'
      );
    } catch (err) {
      onNotify?.('error', err.message || 'Không thể kiểm duyệt nội dung');
    } finally {
      setBusyId(null);
    }
  };

  const allShops = useMemo(() => {
    if (shopProfiles.length > 0) return shopProfiles.map((s) => ({ id: s.id, shopName: s.shopName }));
    return [
      { id: 'shop-flagship', shopName: 'Petosory Flagship Store' },
      { id: 'shop-meow-house', shopName: 'Meow House Tây Hồ' },
    ];
  }, [shopProfiles]);

  return (
    <div className="space-y-5" data-testid="admin-marketing-governance">
      {/* 4 Sub-tabs */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'rules', label: '1. Luật cộng dồn & Chống giảm giá ảo', icon: ShieldAlert, badge: counts.flaggedPromos },
          { id: 'campaigns', label: '2. Chiến dịch Sàn & Duyệt suất', icon: Sparkles, badge: counts.pendingRegs },
          { id: 'ads', label: '3. Quảng cáo CPC & Chống Click ảo', icon: Search, badge: counts.pendingAds },
          { id: 'community', label: '4. Quyền Livestream & Kiểm duyệt Y tế', icon: Radio, badge: counts.pendingComm },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`admin-mkt-sub-${t.id}`}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                    active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: STACKING RULES & FAKE-DISCOUNT PRICE AUDIT ==================== */}
      {subTab === 'rules' && (
        <div className="space-y-5 text-xs" data-testid="admin-mkt-rules-panel">
          <form
            onSubmit={handleSaveConfig}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-500" />
                  Luật Cộng dồn Khuyến mãi, Giám sát Giá gốc 30 ngày &amp; Cấu hình CPC
                </h3>
                <p className="text-xs text-slate-500">
                  Quy định dùng chung Voucher Sàn + Voucher Shop, ngưỡng phát hiện tăng giá ảo và ngân sách/chống click ảo cho Quảng cáo nội sàn.
                </p>
              </div>
              <button
                type="submit"
                data-testid="admin-mkt-config-save-btn"
                disabled={savingCfg}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-rose-600 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>{savingCfg ? 'Đang lưu...' : 'Lưu luật Marketing & CPC'}</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 font-bold text-slate-800 dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                data-testid="admin-mkt-stack-toggle"
                checked={Boolean(cfgDraft?.allowStackShopAndPlatformVoucher)}
                onChange={(e) =>
                  setCfgDraft({ ...cfgDraft, allowStackShopAndPlatformVoucher: e.target.checked })
                }
                className="accent-rose-600"
              />
              <span>Cho phép khách hàng cộng dồn Voucher của Sàn và Voucher của Shop trong cùng 1 đơn hàng</span>
            </label>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Trần cộng dồn (%)</label>
                <input
                  type="number"
                  value={cfgDraft?.maxCombinedDiscountPercent ?? 40}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, maxCombinedDiscountPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Ngưỡng tăng giá ảo (%)</label>
                <input
                  type="number"
                  data-testid="admin-mkt-inflation-input"
                  value={cfgDraft?.maxPriceInflationPercent ?? 15}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, maxPriceInflationPercent: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Ngân sách Ads tối thiểu (₫)</label>
                <input
                  type="number"
                  value={cfgDraft?.minAdBudgetVnd ?? 200000}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, minAdBudgetVnd: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">CPC tối thiểu (₫)</label>
                <input
                  type="number"
                  value={cfgDraft?.minCpcBidVnd ?? 500}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, minCpcBidVnd: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Chặn click ảo (giây)</label>
                <input
                  type="number"
                  value={cfgDraft?.antiFraudCooldownSec ?? 60}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, antiFraudCooldownSec: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>
          </form>

          {/* Shop Promotions Price-Inflation Audit Queue */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Giám sát Khuyến mãi Shop &amp; Cảnh báo Tăng giá ảo ({shopPromos.length})
            </h4>
            <div className="space-y-2.5">
              {shopPromos.map((p) => (
                <div
                  key={p.id}
                  data-testid={`admin-spromo-row-${p.id}`}
                  className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                    p.status === 'FLAGGED_FAKE_DISCOUNT'
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200/70 dark:border-slate-700'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-slate-900 dark:text-white">{p.title}</span>
                      <span className="text-slate-500">({p.shopName})</span>
                      <span
                        data-testid={`admin-spromo-status-${p.id}`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          p.status === 'FLAGGED_FAKE_DISCOUNT'
                            ? 'bg-rose-600 text-white'
                            : p.status === 'DISABLED_BY_ADMIN'
                            ? 'bg-slate-400 text-white'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    {p.inflationNote && (
                      <p className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{p.inflationNote}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {p.status !== 'DISABLED_BY_ADMIN' && (
                      <button
                        type="button"
                        data-testid={`admin-spromo-disable-${p.id}`}
                        disabled={busyId === p.id}
                        onClick={() => handleModerateShopPromo(p.id, 'DISABLED_BY_ADMIN')}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Khóa giảm giá ảo
                      </button>
                    )}
                    {p.status !== 'ACTIVE' && (
                      <button
                        type="button"
                        data-testid={`admin-spromo-approve-${p.id}`}
                        disabled={busyId === p.id}
                        onClick={() => handleModerateShopPromo(p.id, 'ACTIVE')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Mở lại
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PLATFORM CAMPAIGNS & APPROVALS ==================== */}
      {subTab === 'campaigns' && (
        <div className="space-y-5 text-xs" data-testid="admin-mkt-campaigns-panel">
          <form
            onSubmit={handleCreateCampaign}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3.5"
          >
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              Tạo Chiến dịch Sàn mới &amp; Thiết lập Tiêu chí Lọc đầu vào
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                data-testid="admin-camp-name"
                value={campForm.name}
                onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                placeholder="Tên sự kiện (VD: Mega Sale Tết Thú Cưng 2027)"
                className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              />
              <select
                value={campForm.campaignType}
                onChange={(e) => setCampForm({ ...campForm, campaignType: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
              >
                <option value="MEGA_SALE">Mega Sale Toàn Sàn</option>
                <option value="PET_FESTIVAL">Ngày Hội Thú Cưng</option>
                <option value="HOME_FLASH_SALE">Flash Sale Trang Chủ</option>
              </select>
              <button
                type="submit"
                data-testid="admin-camp-create-btn"
                disabled={creatingCamp}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{creatingCamp ? 'Đang tạo...' : 'Mở Chiến dịch Sàn'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Đánh giá tối thiểu (★)</label>
                <input
                  type="number"
                  step="0.1"
                  data-testid="admin-camp-min-rating"
                  value={campForm.minRating}
                  onChange={(e) => setCampForm({ ...campForm, minRating: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Giảm tối thiểu vs TB 30d (%)</label>
                <input
                  type="number"
                  data-testid="admin-camp-min-discount"
                  value={campForm.minDiscountPercent}
                  onChange={(e) => setCampForm({ ...campForm, minDiscountPercent: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Từ ngày</label>
                <input
                  type="date"
                  value={campForm.startDate}
                  onChange={(e) => setCampForm({ ...campForm, startDate: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 dark:text-slate-300 mb-1">Đến ngày</label>
                <input
                  type="date"
                  value={campForm.endDate}
                  onChange={(e) => setCampForm({ ...campForm, endDate: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                />
              </div>
            </div>
          </form>

          {/* Registrations Queue */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Hàng chờ Duyệt Suất Tham gia Chiến dịch của các Shop ({registrations.length} hồ sơ • {campaigns.length} sự kiện)
            </h4>
            <div className="space-y-2.5">
              {registrations.map((r) => (
                <div
                  key={r.id}
                  data-testid={`admin-creg-card-${r.id}`}
                  className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-slate-900 dark:text-white">{r.productName}</strong>
                      <span className="text-slate-500">({r.shopName})</span>
                      <span
                        data-testid={`admin-creg-status-${r.id}`}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          r.status === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-500 text-white'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      Sự kiện: <strong>{r.campaignName}</strong> • Giá cam kết:{' '}
                      <strong className="text-orange-600">{formatCurrency(r.committedPrice)}</strong> (-{r.discountPercent}% vs TB 30d {formatCurrency(r.avg30dPrice)})
                    </p>
                    <p className={`text-[11px] font-bold ${r.criteriaPassed ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {r.criteriaNote}
                    </p>
                  </div>
                  {r.status === 'PENDING' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        data-testid={`admin-creg-approve-${r.id}`}
                        disabled={busyId === r.id}
                        onClick={() => handleReviewReg(r.id, 'APPROVED')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Duyệt suất</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-creg-reject-${r.id}`}
                        disabled={busyId === r.id}
                        onClick={() => handleReviewReg(r.id, 'REJECTED')}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SPONSORED CPC ADS & ANTI-CLICK-FRAUD ==================== */}
      {subTab === 'ads' && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4 text-xs" data-testid="admin-mkt-ads-panel">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-sky-500" />
              Quản trị Đấu thầu CPC, Kiểm duyệt Banner Quảng cáo &amp; Chống Click ảo ({ads.length})
            </h3>
            <p className="text-xs text-slate-500">
              Duyệt nội dung banner trước khi kích hoạt hiển thị đấu thầu từ khóa; hệ thống tự động chặn lượt click trùng lặp trong {state?.config?.antiFraudCooldownSec || 60}s để bảo vệ ngân sách Shop.
            </p>
          </div>

          <div className="space-y-3">
            {ads.map((ad) => (
              <div
                key={ad.id}
                data-testid={`admin-ad-card-${ad.id}`}
                className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-slate-900 dark:text-white">{ad.bannerHeadline}</strong>
                    <p className="text-[11px] text-slate-500">
                      Shop: <strong>{ad.shopName}</strong> • SP: {ad.productName} • Nguồn: {ad.fundingSource === 'SELLER_WALLET' ? 'Ví Người Bán' : 'Nạp ngoài'}
                    </p>
                  </div>
                  <span
                    data-testid={`admin-ad-status-${ad.id}`}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      ad.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-700'
                        : ad.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {ad.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold">
                    Từ khóa: {(ad.keywords || []).join(', ') || 'SP tương tự'}
                  </span>
                  <span>
                    Giá thầu CPC: <strong>{formatCurrency(ad.bidCpcVnd)}</strong>
                  </span>
                  <span>
                    Đã chi: <strong>{formatCurrency(ad.spentVnd)} / {formatCurrency(ad.budgetVnd)}</strong>
                  </span>
                  <span data-testid={`admin-ad-clicks-${ad.id}`} className="font-bold text-emerald-700 dark:text-emerald-400">
                    Click thật: {ad.validClicks} • Click ảo bị chặn: {ad.blockedFraudClicks}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {ad.status === 'PENDING_MODERATION' && (
                    <>
                      <button
                        type="button"
                        data-testid={`admin-ad-approve-${ad.id}`}
                        disabled={busyId === ad.id}
                        onClick={() => handleModerateAd(ad.id, 'APPROVED')}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Duyệt Banner &amp; Kích hoạt CPC
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-ad-reject-${ad.id}`}
                        disabled={busyId === ad.id}
                        onClick={() => handleModerateAd(ad.id, 'REJECTED')}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Từ chối &amp; Hoàn ngân sách
                      </button>
                    </>
                  )}
                  {ad.status === 'ACTIVE' && (
                    <button
                      type="button"
                      data-testid={`admin-ad-test-click-${ad.id}`}
                      disabled={busyId === ad.id}
                      onClick={() => handleSimulateAntiFraudClick(ad.id)}
                      className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <MousePointerClick className="w-3.5 h-3.5" />
                      <span>Kiểm tra ghi nhận Click / Chống click ảo</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: LIVESTREAM ACCESS & VETERINARY MEDICAL SAFETY ==================== */}
      {subTab === 'community' && (
        <div className="space-y-5 text-xs" data-testid="admin-mkt-community-panel">
          {/* Livestream Permission Matrix */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-rose-500" />
              Cấp quyền Phát Livestream Bán hàng theo Gian hàng
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {allShops.map((sh) => {
                const granted = Boolean(state?.config?.livestreamPermissions?.[sh.id]);
                return (
                  <div
                    key={sh.id}
                    className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-black text-slate-900 dark:text-white">{sh.shopName}</p>
                      <p className="text-[11px] text-slate-500">
                        {granted ? 'Được phép tạo & phát Livestream bán hàng' : 'Đang khóa tính năng Livestream'}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`admin-ls-toggle-${sh.id}`}
                      disabled={busyId === sh.id}
                      onClick={() => handleToggleLivestream(sh.id, granted)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                        granted
                          ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white'
                          : 'bg-rose-600 hover:bg-rose-700 text-white'
                      }`}
                    >
                      {granted ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{granted ? 'Thu hồi quyền' : 'Cấp quyền Livestream'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Community & Medical Safety Moderation Queue */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Kiểm duyệt Bài viết Feed / Livestream (Phòng chống tư vấn y tế thú y sai lệch) ({contents.length})
            </h4>
            <div className="space-y-3">
              {contents.map((c) => (
                <div
                  key={c.id}
                  data-testid={`admin-comm-card-${c.id}`}
                  className={`p-4 rounded-2xl border space-y-2 ${
                    c.medicalRiskFlagged
                      ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                      : 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black ${
                          c.contentType === 'LIVESTREAM' ? 'bg-rose-600 text-white' : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {c.contentType}
                      </span>
                      <strong className="text-slate-900 dark:text-white">{c.title}</strong>
                      <span className="text-slate-500">({c.shopName})</span>
                    </div>
                    <span
                      data-testid={`admin-comm-status-${c.id}`}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        c.status === 'APPROVED' || c.status === 'LIVE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : c.status === 'REJECTED'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300">{c.body}</p>

                  {c.medicalRiskFlagged && (
                    <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-800 dark:text-rose-200 flex items-start gap-1.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        CẢNH BÁO TƯ VẤN Y TẾ NGUY HIỂM: {(c.medicalRiskReasons || []).join('; ')}
                      </span>
                    </div>
                  )}

                  {c.status === 'PENDING_MODERATION' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        data-testid={`admin-comm-approve-${c.id}`}
                        disabled={busyId === c.id}
                        onClick={() => handleModerateCommunity(c, true)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Duyệt xuất bản lên Blog/Feed
                      </button>
                      <button
                        type="button"
                        data-testid={`admin-comm-reject-${c.id}`}
                        disabled={busyId === c.id}
                        onClick={() => handleModerateCommunity(c, false)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        Từ chối / Gỡ vi phạm y tế
                      </button>
                    </div>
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

export default AdminMarketingGovernance;
