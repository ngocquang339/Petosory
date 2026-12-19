import React, { useMemo, useState } from 'react';
import {
  Store,
  ShieldCheck,
  ShieldAlert,
  FileCheck2,
  Landmark,
  Award,
  CheckCircle2,
  XCircle,
  Ban,
  RotateCcw,
  Palette,
  AlertTriangle,
  Warehouse,
  RefreshCw,
  MapPin,
  Palmtree,
  EyeOff,
  Eye,
  Users,
  History,
  Search,
  Clock,
  Paperclip,
} from 'lucide-react';
import {
  shopProfileService,
  KYC_STATUS_META,
  SHOP_BADGE_META,
  SUB_ACCOUNT_ROLES,
  SHIPPING_CARRIERS,
  VACATION_MAX_DAYS_BEFORE_HIDE,
} from '@/features/spa/services/shopProfileService';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';

const KYC_REJECT_PRESETS = [
  'Ảnh CCCD / GPKD bị mờ hoặc thông tin pháp nhân không trùng khớp',
  'Thiếu Chứng chỉ hành nghề thú y / Giấy ủy quyền đại lý phân phối chính hãng',
  'Tài khoản ngân hàng không trùng khớp tên chủ thể kinh doanh / công ty',
  'Mã số thuế không hợp lệ hoặc đã ngừng hoạt động',
  'Khác',
];

const SUSPEND_PRESETS = [
  'Phát hiện gian lận hồ sơ pháp lý / giả mạo giấy ủy quyền thương hiệu',
  'Kinh doanh thuốc thú y / thực phẩm chức năng không rõ nguồn gốc kiểm định',
  'Tái phạm nhiều lần hành vi dẫn khách giao dịch ngoài sàn Petosory',
  'Khác',
];

const BANNER_REJECT_PRESETS = [
  'Chèn SĐT cá nhân / link Facebook, Zalo lôi kéo khách mua ngoài sàn',
  'Sử dụng hình ảnh sản phẩm / thương hiệu vi phạm bản quyền',
  'Nội dung cam kết khuyến mãi gây hiểu lầm cho khách hàng',
  'Khác',
];

const hasShopDecorationIssue = (shop) =>
  shop.decoration?.moderationStatus === 'FLAGGED' ||
  (shop.decoration?.policyWarnings || []).length > 0 ||
  (shop.decoration?.featuredBanners || []).some((b) => b.moderationStatus === 'PENDING');

const hasShopOpsIssue = (shop) => {
  const unsyncedWh = (shop.warehouses || []).some((w) => w.carrierSyncStatus !== 'SYNCED');
  const longVac =
    shop.operations?.vacationMode?.enabled &&
    Number(shop.operations?.vacationMode?.daysOnVacation || 0) >= VACATION_MAX_DAYS_BEFORE_HIDE &&
    !shop.operations?.vacationMode?.hiddenFromSearchByAdmin;
  return unsyncedWh || longVac;
};

export const AdminShopModeration = ({ shops = [], adminUser, onShopsChanged, onNotify }) => {
  const [filterMode, setFilterMode] = useState('ALL'); // 'ALL' | 'PENDING_KYC' | 'DECOR_ALERT' | 'OPS_ALERT' | 'SUSPENDED'
  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState('');

  // Active inner governance section per shop card
  const [cardTabs, setCardTabs] = useState({});
  // Draft badge choice per shop (used on approval or immediate update)
  const [badgeDrafts, setBadgeDrafts] = useState({});
  // Audit actor filter per shop
  const [auditFilters, setAuditFilters] = useState({});

  // Shared reason modal for KYC reject, shop suspend, or banner reject
  const [reasonModal, setReasonModal] = useState(null);
  // { type: 'REJECT_KYC' | 'SUSPEND_SHOP' | 'REJECT_BANNER', shop, banner?, presets }
  const [reasonPreset, setReasonPreset] = useState('');
  const [reasonDetail, setReasonDetail] = useState('');
  const [submittingModal, setSubmittingModal] = useState(false);

  const getCardTab = (shopId) => cardTabs[shopId] || 'kyc';
  const setCardTab = (shopId, tab) => setCardTabs((prev) => ({ ...prev, [shopId]: tab }));

  const counts = useMemo(() => {
    return {
      ALL: shops.length,
      PENDING_KYC: shops.filter((s) => s.kyc?.status === 'PENDING_REVIEW').length,
      DECOR_ALERT: shops.filter(hasShopDecorationIssue).length,
      OPS_ALERT: shops.filter(hasShopOpsIssue).length,
      SUSPENDED: shops.filter((s) => s.kyc?.status === 'SUSPENDED').length,
    };
  }, [shops]);

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops
      .filter((s) => {
        if (filterMode === 'PENDING_KYC' && s.kyc?.status !== 'PENDING_REVIEW') return false;
        if (filterMode === 'DECOR_ALERT' && !hasShopDecorationIssue(s)) return false;
        if (filterMode === 'OPS_ALERT' && !hasShopOpsIssue(s)) return false;
        if (filterMode === 'SUSPENDED' && s.kyc?.status !== 'SUSPENDED') return false;
        if (!q) return true;
        const hay = [
          s.shopName,
          s.ownerEmail,
          s.kyc?.legalEntityName,
          s.kyc?.taxCode,
          s.kyc?.cccdNumber,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        const score = (s) =>
          (s.kyc?.status === 'PENDING_REVIEW' ? 0 : 2) +
          (hasShopDecorationIssue(s) ? 0 : 1);
        return score(a) - score(b);
      });
  }, [shops, filterMode, searchQuery]);

  const notify = (type, msg) => {
    if (onNotify) onNotify(type, msg);
  };

  const refresh = async () => {
    if (onShopsChanged) await onShopsChanged();
  };

  const openReasonModal = (type, shop, banner = null) => {
    const presets =
      type === 'REJECT_KYC'
        ? KYC_REJECT_PRESETS
        : type === 'SUSPEND_SHOP'
        ? SUSPEND_PRESETS
        : BANNER_REJECT_PRESETS;
    setReasonModal({ type, shop, banner, presets });
    setReasonPreset(presets[0]);
    setReasonDetail('');
  };

  const handleConfirmReasonModal = async (e) => {
    e.preventDefault();
    if (!reasonModal) return;
    const finalReason =
      reasonPreset === 'Khác'
        ? reasonDetail.trim()
        : reasonDetail.trim()
        ? `${reasonPreset} — ${reasonDetail.trim()}`
        : reasonPreset;

    if (finalReason.length < 5) {
      notify('error', 'Vui lòng nhập lý do cụ thể (tối thiểu 5 ký tự).');
      return;
    }

    setSubmittingModal(true);
    try {
      if (reasonModal.type === 'REJECT_KYC') {
        await shopProfileService.adminReviewKyc(
          reasonModal.shop.id,
          { decision: 'REJECTED', reason: finalReason },
          adminUser
        );
        notify('info', `Đã từ chối hồ sơ KYC của "${reasonModal.shop.shopName}" kèm yêu cầu bổ sung.`);
      } else if (reasonModal.type === 'SUSPEND_SHOP') {
        await shopProfileService.adminReviewKyc(
          reasonModal.shop.id,
          { decision: 'SUSPENDED', reason: finalReason },
          adminUser
        );
        notify('error', `Đã tạm khóa gian hàng "${reasonModal.shop.shopName}" và ẩn toàn bộ sản phẩm.`);
      } else if (reasonModal.type === 'REJECT_BANNER' && reasonModal.banner) {
        await shopProfileService.adminReviewBanner(
          reasonModal.shop.id,
          reasonModal.banner.id,
          { decision: 'REJECTED', reason: finalReason },
          adminUser
        );
        notify('info', `Đã chặn banner "${reasonModal.banner.title}" do vi phạm quy định hiển thị.`);
      }
      setReasonModal(null);
      await refresh();
    } catch (err) {
      notify('error', err.message || 'Không thể thực hiện thao tác kiểm duyệt.');
    } finally {
      setSubmittingModal(false);
    }
  };

  const handleApproveKyc = async (shop) => {
    setBusyKey(`approve-${shop.id}`);
    try {
      const selectedBadge =
        badgeDrafts[shop.id] ||
        (shop.kyc?.badge && shop.kyc.badge !== 'NONE' ? shop.kyc.badge : 'VERIFIED');
      await shopProfileService.adminReviewKyc(
        shop.id,
        { decision: 'APPROVED', badge: selectedBadge },
        adminUser
      );
      await refresh();
      notify(
        'success',
        `Đã phê duyệt mở bán "${shop.shopName}" với nhãn "${
          SHOP_BADGE_META[selectedBadge]?.label || selectedBadge
        }".`
      );
    } catch (err) {
      notify('error', err.message || 'Không thể phê duyệt KYC.');
    } finally {
      setBusyKey('');
    }
  };

  const handleRestoreShop = async (shop) => {
    setBusyKey(`restore-${shop.id}`);
    try {
      await shopProfileService.adminReviewKyc(shop.id, { decision: 'RESTORED' }, adminUser);
      await refresh();
      notify('success', `Đã mở khóa gian hàng "${shop.shopName}".`);
    } catch (err) {
      notify('error', err.message || 'Không thể mở khóa gian hàng.');
    } finally {
      setBusyKey('');
    }
  };

  const handleBadgeChange = async (shop, nextBadge) => {
    setBadgeDrafts((prev) => ({ ...prev, [shop.id]: nextBadge }));
    if (shop.kyc?.status !== 'APPROVED') return;
    setBusyKey(`badge-${shop.id}`);
    try {
      await shopProfileService.adminUpdateBadge(shop.id, nextBadge, adminUser);
      await refresh();
      notify(
        'success',
        `Đã cập nhật nhãn uy tín cho "${shop.shopName}" thành "${
          SHOP_BADGE_META[nextBadge]?.label || nextBadge
        }".`
      );
    } catch (err) {
      notify('error', err.message || 'Không thể cập nhật nhãn uy tín.');
    } finally {
      setBusyKey('');
    }
  };

  const handleApproveBanner = async (shop, banner) => {
    setBusyKey(`bn-${banner.id}`);
    try {
      await shopProfileService.adminReviewBanner(
        shop.id,
        banner.id,
        { decision: 'APPROVED' },
        adminUser
      );
      await refresh();
      notify('success', `Đã phê duyệt hiển thị banner "${banner.title}".`);
    } catch (err) {
      notify('error', err.message || 'Không thể duyệt banner.');
    } finally {
      setBusyKey('');
    }
  };

  const handleSyncWarehouses = async (shop) => {
    setBusyKey(`sync-${shop.id}`);
    try {
      await shopProfileService.adminSyncWarehouses(shop.id, SHIPPING_CARRIERS, adminUser);
      await refresh();
      notify(
        'success',
        `Đã đồng bộ tọa độ ${shop.warehouses?.length || 0} kho của "${shop.shopName}" sang ${SHIPPING_CARRIERS.join(', ')}.`
      );
    } catch (err) {
      notify('error', err.message || 'Không thể đồng bộ kho hàng ĐVVC.');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleSearchHide = async (shop, nextHidden) => {
    setBusyKey(`hide-${shop.id}`);
    try {
      const days = Number(shop.operations?.vacationMode?.daysOnVacation || 0);
      await shopProfileService.adminToggleSearchVisibility(
        shop.id,
        {
          hidden: nextHidden,
          reason: nextHidden
            ? `Shop bật chế độ Tạm nghỉ kéo dài (${days} ngày >= ${VACATION_MAX_DAYS_BEFORE_HIDE} ngày)`
            : '',
        },
        adminUser
      );
      await refresh();
      notify(
        nextHidden ? 'info' : 'success',
        nextHidden
          ? `Đã ẩn gian hàng "${shop.shopName}" khỏi kết quả tìm kiếm Pet Shop.`
          : `Đã khôi phục hiển thị gian hàng "${shop.shopName}" trên kết quả tìm kiếm.`
      );
    } catch (err) {
      notify('error', err.message || 'Không thể cập nhật hiển thị tìm kiếm.');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Governance Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            id: 'ALL',
            label: 'Tổng hồ sơ Shop',
            value: counts.ALL,
            sub: 'Gian hàng đối tác trên sàn',
            icon: Store,
            accent: 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-900',
          },
          {
            id: 'PENDING_KYC',
            label: 'Chờ duyệt KYC mở bán',
            value: counts.PENDING_KYC,
            sub: 'Cần thẩm định CCCD, GPKD, thú y',
            icon: FileCheck2,
            accent:
              counts.PENDING_KYC > 0
                ? 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60'
                : 'text-slate-500 bg-slate-100 dark:bg-slate-900',
          },
          {
            id: 'DECOR_ALERT',
            label: 'Cảnh báo Trang trí / Banner',
            value: counts.DECOR_ALERT,
            sub: 'Kiểm duyệt SĐT, Zalo, bản quyền',
            icon: Palette,
            accent:
              counts.DECOR_ALERT > 0
                ? 'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60'
                : 'text-slate-500 bg-slate-100 dark:bg-slate-900',
          },
          {
            id: 'OPS_ALERT',
            label: 'Kho chờ đồng bộ / Nghỉ lâu',
            value: counts.OPS_ALERT,
            sub: `ĐVVC & Tạm nghỉ > ${VACATION_MAX_DAYS_BEFORE_HIDE} ngày`,
            icon: Warehouse,
            accent:
              counts.OPS_ALERT > 0
                ? 'text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/60'
                : 'text-slate-500 bg-slate-100 dark:bg-slate-900',
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = filterMode === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setFilterMode(card.id)}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-rose-600/20 border-slate-900 dark:border-rose-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-bold ${
                    active ? 'text-white/90' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {card.label}
                </span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-white/15 text-white' : card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p
                className={`text-2xl font-black mt-2 tabular-nums ${
                  active ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {card.value}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  active ? 'text-white/75' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {card.sub}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'ALL', label: `Tất cả (${counts.ALL})` },
            { id: 'PENDING_KYC', label: `Chờ duyệt KYC (${counts.PENDING_KYC})` },
            { id: 'DECOR_ALERT', label: `Trang trí / Banner (${counts.DECOR_ALERT})` },
            { id: 'OPS_ALERT', label: `Kho & Tạm nghỉ (${counts.OPS_ALERT})` },
            { id: 'SUSPENDED', label: `Đang tạm khóa (${counts.SUSPENDED})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filterMode === f.id
                  ? 'bg-slate-900 dark:bg-rose-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên shop, email, MST, CCCD..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
          />
        </div>
      </div>

      {/* Shop Governance Cards */}
      {filteredShops.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-12 text-center space-y-2">
          <Store className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không có hồ sơ gian hàng nào khớp bộ lọc
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filteredShops.map((shop) => {
            const activeSection = getCardTab(shop.id);
            const kycMeta = KYC_STATUS_META[shop.kyc?.status] || KYC_STATUS_META.UNVERIFIED;
            const currentBadge = badgeDrafts[shop.id] ?? shop.kyc?.badge ?? 'NONE';
            const badgeMeta = SHOP_BADGE_META[shop.kyc?.badge || 'NONE'];
            const pendingBanners = (shop.decoration?.featuredBanners || []).filter(
              (b) => b.moderationStatus === 'PENDING'
            ).length;
            const unsyncedWarehouses = (shop.warehouses || []).filter(
              (w) => w.carrierSyncStatus !== 'SYNCED'
            ).length;
            const vac = shop.operations?.vacationMode || {};
            const isLongVacation =
              vac.enabled && Number(vac.daysOnVacation || 0) >= VACATION_MAX_DAYS_BEFORE_HIDE;
            const auditFilter = auditFilters[shop.id] || 'ALL';
            const filteredLogs = (shop.auditLogs || []).filter((log) =>
              auditFilter === 'ALL' ? true : log.actorType === auditFilter
            );

            return (
              <section
                key={shop.id}
                data-testid={`admin-shop-card-${shop.id}`}
                className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200/80 dark:border-slate-700 shadow-xs overflow-hidden"
              >
                {/* Shop Header */}
                <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-700 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <img
                        src={
                          shop.decoration?.avatarUrl ||
                          'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=200&auto=format&fit=crop&q=80'
                        }
                        alt={shop.shopName}
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                            {shop.shopName}
                          </h3>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${kycMeta.color}`}
                          >
                            {kycMeta.label}
                          </span>
                          {badgeMeta?.shortLabel && (
                            <span
                              data-testid={`admin-shop-badge-${shop.id}`}
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${badgeMeta.color}`}
                            >
                              <Award className="w-3 h-3" />
                              {badgeMeta.shortLabel}
                            </span>
                          )}
                          {vac.enabled && (
                            <span
                              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                                vac.hiddenFromSearchByAdmin
                                  ? 'bg-slate-800 text-white dark:bg-slate-950'
                                  : isLongVacation
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              <Palmtree className="w-3 h-3" />
                              {vac.hiddenFromSearchByAdmin
                                ? 'Đã ẩn tìm kiếm (Tạm nghỉ)'
                                : `Tạm nghỉ (${vac.daysOnVacation || 1} ngày)`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Chủ tài khoản: <strong className="text-slate-700 dark:text-slate-200">{shop.ownerEmail}</strong>
                          {' • '}Pháp nhân: <span>{shop.kyc?.legalEntityName || 'Chưa khai báo'}</span>
                        </p>
                      </div>
                    </div>

                    {/* Quick Status Summary Pills */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-semibold">
                        {(shop.warehouses || []).length} kho lấy hàng
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-semibold">
                        {(shop.subAccounts || []).length} nhân viên phụ
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-semibold">
                        {(shop.auditLogs || []).length} nhật ký
                      </span>
                    </div>
                  </div>

                  {/* 4 Inner Governance Sub-tabs */}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    {[
                      {
                        id: 'kyc',
                        label: '1. Kiểm duyệt KYC & Nhãn',
                        icon: ShieldCheck,
                        alert: shop.kyc?.status === 'PENDING_REVIEW' ? 1 : 0,
                      },
                      {
                        id: 'decoration',
                        label: '2. Trang trí & Banner',
                        icon: Palette,
                        alert: pendingBanners + ((shop.decoration?.policyWarnings || []).length > 0 ? 1 : 0),
                      },
                      {
                        id: 'warehouses',
                        label: '3. Kho ĐVVC & Tạm nghỉ',
                        icon: Warehouse,
                        alert:
                          unsyncedWarehouses +
                          (isLongVacation && !vac.hiddenFromSearchByAdmin ? 1 : 0),
                      },
                      {
                        id: 'audit',
                        label: '4. Audit Log & Nhân viên phụ',
                        icon: History,
                        alert: 0,
                      },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeSection === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          data-testid={`admin-shop-subtab-${shop.id}-${tab.id}`}
                          onClick={() => setCardTab(shop.id, tab.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                            isActive
                              ? 'bg-orange-500 text-white shadow-xs'
                              : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{tab.label}</span>
                          {tab.alert > 0 && (
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                                isActive ? 'bg-white/25 text-white' : 'bg-rose-600 text-white'
                              }`}
                            >
                              {tab.alert}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inner Panel Body */}
                <div className="p-5 sm:p-6 bg-slate-50/50 dark:bg-slate-900/30">
                  {/* SECTION 1: KYC & TRUST BADGE */}
                  {activeSection === 'kyc' && (
                    <div className="space-y-4">
                      {shop.kyc?.rejectionReason && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                          <strong>Lý do từ chối gần nhất:</strong> {shop.kyc.rejectionReason}
                        </div>
                      )}
                      {shop.kyc?.suspensionReason && (
                        <div className="p-3.5 rounded-2xl bg-red-600/10 border border-red-500/40 text-xs text-red-700 dark:text-red-300">
                          <strong>Lý do tạm khóa gian hàng:</strong> {shop.kyc.suspensionReason}
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-2.5 text-xs">
                          <h4 className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                            <FileCheck2 className="w-4 h-4 text-orange-500" />
                            Hồ sơ định danh pháp lý
                          </h4>
                          <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-300">
                            <div>
                              <span className="text-slate-400 block text-[11px]">Số CCCD đại diện</span>
                              <strong className="font-mono">{shop.kyc?.cccdNumber || '—'}</strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[11px]">Mã số thuế (MST)</span>
                              <strong className="font-mono">{shop.kyc?.taxCode || '—'}</strong>
                            </div>
                            <div className="col-span-2">
                              <span className="text-slate-400 block text-[11px]">Số Giấy phép kinh doanh</span>
                              <strong className="font-mono">{shop.kyc?.businessLicenseNumber || '—'}</strong>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-500 uppercase">
                              Chứng từ đã nộp
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: 'CCCD Mặt trước', file: shop.kyc?.cccdFrontFile },
                                { label: 'CCCD Mặt sau', file: shop.kyc?.cccdBackFile },
                                { label: 'GPKD', file: shop.kyc?.businessLicenseFile },
                                ...(shop.kyc?.sellsVetMedicineOrMajorBrand
                                  ? [
                                      { label: 'CC Hành nghề Thú y', file: shop.kyc?.vetPracticeCertFile },
                                      { label: 'Giấy ủy quyền hãng', file: shop.kyc?.brandAuthLetterFile },
                                    ]
                                  : []),
                              ].map((doc) => (
                                <span
                                  key={doc.label}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                                    doc.file?.name
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                      : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                                  }`}
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {doc.label}: {doc.file?.name || 'Còn thiếu'}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-2.5 text-xs">
                          <h4 className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                            <Landmark className="w-4 h-4 text-teal-500" />
                            Tài khoản ngân hàng & Quyết định kiểm duyệt
                          </h4>
                          <div className="space-y-1 text-slate-600 dark:text-slate-300">
                            <p>
                              Ngân hàng: <strong>{shop.kyc?.bankInfo?.bankName || '—'}</strong> (
                              {shop.kyc?.bankInfo?.branch || 'Hà Nội'})
                            </p>
                            <p>
                              Số tài khoản:{' '}
                              <strong className="font-mono">{shop.kyc?.bankInfo?.accountNumber || '—'}</strong>
                            </p>
                            <p>
                              Chủ tài khoản:{' '}
                              <strong className="uppercase">{shop.kyc?.bankInfo?.accountHolder || '—'}</strong>
                            </p>
                            <p className="text-[11px] text-slate-400 pt-1">
                              Nộp hồ sơ: {shop.kyc?.submittedAt || '—'}
                              {shop.kyc?.reviewedAt ? ` • Duyệt gần nhất: ${shop.kyc.reviewedAt}` : ''}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-3">
                            <div>
                              <label
                                htmlFor={`badge-${shop.id}`}
                                className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1"
                              >
                                Gắn nhãn uy tín gian hàng
                              </label>
                              <select
                                id={`badge-${shop.id}`}
                                data-testid={`admin-shop-badge-select-${shop.id}`}
                                value={currentBadge}
                                disabled={busyKey === `badge-${shop.id}`}
                                onChange={(e) => handleBadgeChange(shop, e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
                              >
                                <option value="NONE">Gian hàng tiêu chuẩn (Không nhãn)</option>
                                <option value="VERIFIED">Shop Đã Định Danh KYC (KYC Verified)</option>
                                <option value="OFFICIAL_MALL">Shop Chính Hãng • Pet Mall</option>
                              </select>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {shop.kyc?.status !== 'APPROVED' && shop.kyc?.status !== 'SUSPENDED' && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={CheckCircle2}
                                  data-testid={`admin-shop-approve-kyc-${shop.id}`}
                                  loading={busyKey === `approve-${shop.id}`}
                                  onClick={() => handleApproveKyc(shop)}
                                  className="bg-emerald-600 hover:bg-emerald-700"
                                >
                                  Phê duyệt mở bán
                                </Button>
                              )}

                              {shop.kyc?.status !== 'SUSPENDED' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  icon={XCircle}
                                  data-testid={`admin-shop-reject-kyc-${shop.id}`}
                                  onClick={() => openReasonModal('REJECT_KYC', shop)}
                                  className="border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-300"
                                >
                                  Từ chối / Yêu cầu bổ sung
                                </Button>
                              )}

                              {shop.kyc?.status === 'SUSPENDED' ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  icon={RotateCcw}
                                  data-testid={`admin-shop-restore-${shop.id}`}
                                  loading={busyKey === `restore-${shop.id}`}
                                  onClick={() => handleRestoreShop(shop)}
                                  className="bg-teal-600 hover:bg-teal-700"
                                >
                                  Mở khóa gian hàng
                                </Button>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  icon={Ban}
                                  data-testid={`admin-shop-suspend-${shop.id}`}
                                  onClick={() => openReasonModal('SUSPEND_SHOP', shop)}
                                  className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400"
                                >
                                  Tạm khóa gian hàng
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* SECTION 2: DECORATION & BANNER MODERATION */}
                  {activeSection === 'decoration' && (
                    <div className="space-y-4">
                      {/* Post-moderation description check */}
                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-white">
                            Hậu kiểm Mô tả gian hàng & Danh mục riêng
                          </h4>
                          {(shop.decoration?.policyWarnings || []).length > 0 ? (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Cảnh báo vi phạm dẫn khách ngoài sàn
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                              Nội dung sạch
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Slogan: {shop.decoration?.tagline || '—'}
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {shop.decoration?.description || 'Chưa có mô tả.'}
                        </p>
                        {(shop.decoration?.policyWarnings || []).length > 0 && (
                          <ul className="text-xs text-rose-600 dark:text-rose-400 list-disc pl-5 space-y-0.5">
                            {shop.decoration.policyWarnings.map((w, idx) => (
                              <li key={idx}>{w}</li>
                            ))}
                          </ul>
                        )}
                        {(shop.decoration?.customCategories || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {shop.decoration.customCategories.map((cat) => (
                              <span
                                key={cat.id}
                                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-semibold"
                              >
                                #{cat.order} {cat.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Pre-moderated Featured Banners */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Banner nổi bật trên gian hàng (Duyệt trước khi hiển thị công khai)
                        </h4>
                        {(shop.decoration?.featuredBanners || []).length === 0 ? (
                          <p className="text-xs text-slate-400 italic">Shop chưa tạo banner nào.</p>
                        ) : (
                          shop.decoration.featuredBanners.map((banner) => {
                            const statusCls =
                              banner.moderationStatus === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : banner.moderationStatus === 'REJECTED'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
                            const statusText =
                              banner.moderationStatus === 'APPROVED'
                                ? 'Đã duyệt hiển thị'
                                : banner.moderationStatus === 'REJECTED'
                                ? 'Đã chặn'
                                : 'Chờ Admin duyệt';

                            return (
                              <div
                                key={banner.id}
                                data-testid={`admin-banner-item-${banner.id}`}
                                className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 flex flex-col sm:flex-row gap-4"
                              >
                                <img
                                  src={
                                    banner.imageUrl ||
                                    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=400&auto=format&fit=crop&q=80'
                                  }
                                  alt={banner.title}
                                  className="w-full sm:w-40 h-24 rounded-xl object-cover shrink-0 border border-slate-100 dark:border-slate-700"
                                />
                                <div className="flex-1 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h5 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                      {banner.title}
                                    </h5>
                                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${statusCls}`}>
                                      {statusText}
                                    </span>
                                  </div>
                                  {banner.subtitle && (
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {banner.subtitle}
                                    </p>
                                  )}
                                  {(banner.policyWarnings || []).length > 0 && (
                                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-700 dark:text-rose-300 space-y-0.5">
                                      <strong className="flex items-center gap-1">
                                        <ShieldAlert className="w-3.5 h-3.5" />
                                        Bộ lọc tự động phát hiện vi phạm:
                                      </strong>
                                      {banner.policyWarnings.map((w, idx) => (
                                        <p key={idx}>• {w}</p>
                                      ))}
                                    </div>
                                  )}
                                  {banner.rejectionReason && (
                                    <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                      Lý do chặn: {banner.rejectionReason}
                                    </p>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    {banner.moderationStatus !== 'APPROVED' && (
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        icon={CheckCircle2}
                                        data-testid={`admin-banner-approve-${banner.id}`}
                                        loading={busyKey === `bn-${banner.id}`}
                                        onClick={() => handleApproveBanner(shop, banner)}
                                        className="bg-emerald-600 hover:bg-emerald-700"
                                      >
                                        Duyệt banner
                                      </Button>
                                    )}
                                    {banner.moderationStatus !== 'REJECTED' && (
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        icon={XCircle}
                                        data-testid={`admin-banner-reject-${banner.id}`}
                                        onClick={() => openReasonModal('REJECT_BANNER', shop, banner)}
                                        className="border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400"
                                      >
                                        Từ chối / Chặn banner
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* SECTION 3: WAREHOUSES CARRIER SYNC & VACATION GOVERNANCE */}
                  {activeSection === 'warehouses' && (
                    <div className="space-y-4">
                      {/* Warehouses & Carrier Sync */}
                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Warehouse className="w-4 h-4 text-sky-500" />
                              Kho lấy hàng & Đồng bộ tọa độ đối tác vận chuyển
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Đồng bộ tọa độ GPS kho sang {SHIPPING_CARRIERS.join(', ')} để tối ưu tuyến lấy hàng.
                            </p>
                          </div>
                          <Button
                            variant="primary"
                            size="sm"
                            icon={RefreshCw}
                            data-testid={`admin-sync-wh-${shop.id}`}
                            loading={busyKey === `sync-${shop.id}`}
                            onClick={() => handleSyncWarehouses(shop)}
                            className="bg-sky-600 hover:bg-sky-700 shrink-0"
                          >
                            Đồng bộ tọa độ ĐVVC
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {(shop.warehouses || []).map((wh) => (
                            <div
                              key={wh.id}
                              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 space-y-1.5 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-slate-800 dark:text-white">
                                  {wh.name} {wh.isDefault ? '★' : ''}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                    wh.carrierSyncStatus === 'SYNCED'
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  }`}
                                >
                                  {wh.carrierSyncStatus === 'SYNCED' ? 'Đã đồng bộ ĐVVC' : 'Chờ đồng bộ'}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1">
                                <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                                <span>
                                  {wh.address}, {wh.district}, {wh.city}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                GPS: {wh.lat}, {wh.lng} • Liên hệ: {wh.contactName} ({wh.contactPhone})
                              </p>
                              {wh.syncedCarriers?.length > 0 && (
                                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                  ĐVVC: {wh.syncedCarriers.join(' • ')} ({wh.carrierSyncedAt})
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Vacation Mode Governance */}
                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Palmtree className="w-4 h-4 text-amber-500" />
                              Giám sát Chế độ Tạm nghỉ (Vacation Mode)
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              Giờ làm việc: <strong>{shop.operations?.openTime || '08:00'} – {shop.operations?.closeTime || '21:00'}</strong>
                              {' • '}
                              {(shop.operations?.workingDays || []).join(', ')}
                            </p>
                          </div>

                          <Button
                            variant={vac.hiddenFromSearchByAdmin ? 'primary' : 'outline'}
                            size="sm"
                            icon={vac.hiddenFromSearchByAdmin ? Eye : EyeOff}
                            data-testid={`admin-toggle-search-hide-${shop.id}`}
                            loading={busyKey === `hide-${shop.id}`}
                            onClick={() => handleToggleSearchHide(shop, !vac.hiddenFromSearchByAdmin)}
                            className={
                              vac.hiddenFromSearchByAdmin
                                ? 'bg-emerald-600 hover:bg-emerald-700'
                                : 'border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400'
                            }
                          >
                            {vac.hiddenFromSearchByAdmin
                              ? 'Khôi phục hiển thị tìm kiếm'
                              : 'Ẩn khỏi kết quả tìm kiếm'}
                          </Button>
                        </div>

                        {vac.enabled ? (
                          <div
                            className={`p-3.5 rounded-xl border text-xs space-y-1 ${
                              isLongVacation
                                ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                                : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            <p className="font-bold">
                              Shop đang bật Tạm nghỉ ({vac.daysOnVacation || 1} ngày) — từ{' '}
                              {vac.startDate || '—'} đến {vac.endDate || 'chưa xác định'}
                            </p>
                            <p>Lý do: {vac.reason || 'Nghỉ lễ / bảo trì kho'}</p>
                            {isLongVacation && !vac.hiddenFromSearchByAdmin && (
                              <p className="font-bold text-rose-600 dark:text-rose-400">
                                ⚠️ Đã vượt quá ngưỡng {VACATION_MAX_DAYS_BEFORE_HIDE} ngày — Admin nên ẩn khỏi kết quả tìm kiếm để tránh giảm trải nghiệm người mua.
                              </p>
                            )}
                            {vac.hiddenFromSearchByAdmin && (
                              <p className="font-bold">
                                ✓ Gian hàng hiện đã bị ẩn khỏi trang tìm kiếm Cửa hàng (/shop).
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            ✓ Gian hàng đang mở bán bình thường (không bật Tạm nghỉ).
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SECTION 4: SUB-ACCOUNTS & AUDIT LOG */}
                  {activeSection === 'audit' && (
                    <div className="space-y-4">
                      {/* Sub-accounts overview */}
                      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-2.5">
                        <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-indigo-500" />
                          Danh sách tài khoản nhân viên nội bộ ({(shop.subAccounts || []).length})
                        </h4>
                        {(shop.subAccounts || []).length === 0 ? (
                          <p className="text-xs text-slate-400 italic">
                            Shop chưa tạo tài khoản nhân viên phụ nào.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {shop.subAccounts.map((sub) => {
                              const roleMeta = SUB_ACCOUNT_ROLES[sub.staffRole] || SUB_ACCOUNT_ROLES.PACKER;
                              return (
                                <div
                                  key={sub.id}
                                  className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 text-xs flex items-center gap-2"
                                >
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${roleMeta.badgeColor}`}>
                                    {roleMeta.label}
                                  </span>
                                  <span className="font-bold text-slate-800 dark:text-white">{sub.fullName}</span>
                                  <span className="text-slate-400 font-mono text-[11px]">{sub.email}</span>
                                  {!sub.isActive && (
                                    <span className="text-[10px] font-bold text-rose-600">(Đã khóa)</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Audit log viewer */}
                      <div
                        data-testid={`admin-audit-log-${shop.id}`}
                        className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200/70 dark:border-slate-700 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
                            <History className="w-4 h-4 text-rose-500" />
                            Nhật ký thao tác (Audit Log) phục vụ đối chiếu khiếu nại & tranh chấp
                          </h4>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {[
                              { id: 'ALL', label: 'Tất cả' },
                              { id: 'SUB_ACCOUNT', label: 'Nhân viên phụ' },
                              { id: 'SHOP_OWNER', label: 'Chủ Shop' },
                              { id: 'ADMIN', label: 'Admin' },
                            ].map((af) => (
                              <button
                                key={af.id}
                                type="button"
                                onClick={() =>
                                  setAuditFilters((prev) => ({ ...prev, [shop.id]: af.id }))
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                                  auditFilter === af.id
                                    ? 'bg-slate-900 dark:bg-rose-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {af.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredLogs.length === 0 ? (
                          <p className="text-xs text-slate-400 italic py-4 text-center">
                            Chưa có bản ghi nhật ký nào theo bộ lọc này.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="border-b border-slate-100 dark:border-slate-700 text-[11px] uppercase text-slate-400">
                                  <th className="py-2 pr-3">Thời gian</th>
                                  <th className="py-2 pr-3">Tài khoản thực hiện</th>
                                  <th className="py-2 pr-3">Phân hệ</th>
                                  <th className="py-2">Chi tiết thao tác</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                                {filteredLogs.slice(0, 20).map((log) => (
                                  <tr key={log.id} className="align-top">
                                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                      {log.createdAt}
                                    </td>
                                    <td className="py-2.5 pr-3 whitespace-nowrap">
                                      <p className="font-bold text-slate-800 dark:text-white">
                                        {log.actorName}
                                      </p>
                                      <p className="text-[11px] text-slate-400 font-mono">
                                        {log.actorEmail} • {log.actorRole}
                                      </p>
                                    </td>
                                    <td className="py-2.5 pr-3 whitespace-nowrap">
                                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                                        {log.module}
                                      </span>
                                    </td>
                                    <td className="py-2.5 text-slate-600 dark:text-slate-300">
                                      {log.detail}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Shared Reason Modal for Reject KYC / Suspend Shop / Reject Banner */}
      <Modal
        isOpen={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={
          reasonModal?.type === 'REJECT_KYC'
            ? `Từ chối hồ sơ KYC — ${reasonModal?.shop?.shopName || ''}`
            : reasonModal?.type === 'SUSPEND_SHOP'
            ? `Tạm khóa gian hàng — ${reasonModal?.shop?.shopName || ''}`
            : `Chặn banner vi phạm — ${reasonModal?.banner?.title || ''}`
        }
      >
        {reasonModal && (
          <form onSubmit={handleConfirmReasonModal} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Vui lòng chọn hoặc nhập rõ lý do cụ thể. Thông báo sẽ được gửi trực tiếp tới Chủ Shop và lưu vào Audit Log hệ thống.
            </p>

            <div className="space-y-2">
              {reasonModal.presets.map((preset) => (
                <label
                  key={preset}
                  className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    reasonPreset === preset
                      ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30 text-slate-900 dark:text-white font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="moderationReasonPreset"
                    checked={reasonPreset === preset}
                    onChange={() => setReasonPreset(preset)}
                    className="mt-0.5 accent-rose-600"
                  />
                  <span>{preset}</span>
                </label>
              ))}
            </div>

            <div>
              <label
                htmlFor="admin-modal-reason-detail"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
              >
                Ghi chú bổ sung chi tiết {reasonPreset === 'Khác' ? '(Bắt buộc)' : '(Tùy chọn)'}
              </label>
              <textarea
                id="admin-modal-reason-detail"
                data-testid="admin-modal-reason-input"
                rows={3}
                value={reasonDetail}
                onChange={(e) => setReasonDetail(e.target.value)}
                placeholder="Nhập chi tiết yêu cầu bổ sung giấy tờ hoặc mô tả vi phạm..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setReasonModal(null)}>
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                data-testid="admin-modal-confirm-btn"
                loading={submittingModal}
                className="bg-rose-600 hover:bg-rose-700"
              >
                Xác nhận quyết định
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminShopModeration;
