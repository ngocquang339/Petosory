import React, { useMemo, useState } from 'react';
import {
  Ticket,
  Plus,
  Trash2,
  Flame,
  Coins,
  Save,
  RotateCcw,
  Copy,
  Check,
  Power,
  Calendar,
  Clock,
  Pencil,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  ShoppingBag,
  Stethoscope,
} from 'lucide-react';
import {
  promoService,
  VOUCHER_CATEGORIES,
  normalizeVoucherCategory,
} from '@/features/spa/services/promoService';
import {
  getStreakRewardConfig,
  saveStreakRewardConfig,
  resetStreakRewardConfig,
} from '@/features/spa/services/streakService';
import { formatCurrency } from '@/shared/utils/helpers';
import { checkVoucherMarginSafety } from '@/shared/utils/commission';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';

const EMPTY_VOUCHER = {
  code: '',
  title: '',
  voucherCategory: VOUCHER_CATEGORIES.SHOP, // 'shop' | 'booking'
  scope: 'platform', // 'platform' | 'streak'
  type: 'fixed',
  value: '30000',
  maxDiscount: '50000',
  minOrderValue: '150000',
  usageLimit: '200',
  expiryMode: 'fixed', // 'fixed' | 'relative'
  validDays: '14',
  expiresAt: '2026-12-31',
  isAcquisitionCampaign: false,
};

const formatVoucherExpiryLabel = (v) => {
  if (!v) return '';
  if (v.expiryMode === 'relative' && Number(v.validDays) > 0) {
    return `Hiệu lực ${v.validDays} ngày từ lúc nhận`;
  }
  return `HSD: ${v.expiresAt || '2026-12-31'}`;
};

const toStreakVoucherSnapshot = (voucher, tierKey, dayKey) => {
  if (!voucher) return null;
  const voucherCategory = normalizeVoucherCategory(
    voucher.voucherCategory ?? voucher.voucher_category
  );
  const isBooking = voucherCategory === VOUCHER_CATEGORIES.BOOKING;
  const discount =
    voucher.type === 'percent'
      ? Number(voucher.maxDiscount || voucher.value) || 15000
      : Number(voucher.value) || 15000;
  const kLabel =
    voucher.type === 'percent' ? `-${voucher.value}%` : `${Math.round(discount / 1000)}K`;
  return {
    voucherId: voucher.id,
    code: voucher.code,
    voucherCategory,
    voucher_category: voucherCategory,
    discount,
    title:
      voucher.title ||
      `Voucher ${isBooking ? 'Đặt lịch' : 'Mua hàng'} ${discount.toLocaleString('vi-VN')}₫`,
    desc: `Quà mốc Ngày ${dayKey} (Tuần ${tierKey}) • ${
      isBooking ? 'Dùng đặt lịch Spa / Thú y' : 'Dùng mua sắm tại Pet Shop'
    }`,
    shortLabel: dayKey === 7 ? `VIP ${kLabel}` : `${isBooking ? 'Spa' : 'Shop'} ${kLabel}`,
    expiryMode: voucher.expiryMode || 'fixed',
    validDays: voucher.validDays ?? null,
    expiresAt: voucher.expiresAt || null,
  };
};

export const AdminPromotions = ({ vouchers = [], onVouchersChanged, onNotify }) => {
  const [subTab, setSubTab] = useState('vouchers'); // 'vouchers' | 'streak'
  const [scopeFilter, setScopeFilter] = useState('all'); // 'all' | 'platform' | 'streak'
  const [categoryFilter, setCategoryFilter] = useState('all'); // 'all' | 'shop' | 'booking'

  // Create / Edit Voucher Modal state
  const [voucherModalOpen, setVoucherModalOpen] = useState(false);
  const [editingVoucherId, setEditingVoucherId] = useState(null);
  const [form, setForm] = useState(EMPTY_VOUCHER);
  const [pendingMilestoneTarget, setPendingMilestoneTarget] = useState(null); // { tierKey, dayKey } | null
  const [savingVoucher, setSavingVoucher] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);

  // Streak Reward Config state
  const [streakConfig, setStreakConfig] = useState(() => getStreakRewardConfig());
  const [activeWeekTier, setActiveWeekTier] = useState(1);
  const [savingStreak, setSavingStreak] = useState(false);

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => {
      if (scopeFilter === 'streak' && v.scope !== 'streak') return false;
      if (scopeFilter === 'platform' && v.scope === 'streak') return false;
      const cat = normalizeVoucherCategory(v.voucherCategory ?? v.voucher_category);
      if (categoryFilter === 'shop' && cat !== 'shop') return false;
      if (categoryFilter === 'booking' && cat !== 'booking') return false;
      return true;
    });
  }, [vouchers, scopeFilter, categoryFilter]);

  const streakPoolVouchers = useMemo(
    () => vouchers.filter((v) => v.isActive && v.scope === 'streak'),
    [vouchers]
  );
  const platformPoolVouchers = useMemo(
    () => vouchers.filter((v) => v.isActive && v.scope !== 'streak'),
    [vouchers]
  );

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const openCreateModal = (defaults = {}, milestoneTarget = null) => {
    setEditingVoucherId(null);
    setForm({ ...EMPTY_VOUCHER, ...defaults });
    setPendingMilestoneTarget(milestoneTarget);
    setVoucherModalOpen(true);
  };

  const openEditVoucherModal = (voucher) => {
    setEditingVoucherId(voucher.id);
    setPendingMilestoneTarget(null);
    setForm({
      code: voucher.code || '',
      title: voucher.title || '',
      voucherCategory: normalizeVoucherCategory(
        voucher.voucherCategory ?? voucher.voucher_category
      ),
      scope: voucher.scope === 'streak' ? 'streak' : 'platform',
      type: voucher.type === 'percent' ? 'percent' : 'fixed',
      value: String(voucher.value ?? 30000),
      maxDiscount: String(voucher.maxDiscount ?? voucher.value ?? 50000),
      minOrderValue: String(voucher.minOrderValue ?? 0),
      usageLimit: String(voucher.usageLimit ?? 100),
      expiryMode: voucher.expiryMode === 'relative' ? 'relative' : 'fixed',
      validDays: String(voucher.validDays || 14),
      expiresAt: String(voucher.expiresAt || '2026-12-31').slice(0, 10),
    });
    setVoucherModalOpen(true);
  };

  const closeVoucherModal = () => {
    setVoucherModalOpen(false);
    setEditingVoucherId(null);
    setPendingMilestoneTarget(null);
  };

  const handleSubmitVoucher = async (e) => {
    e.preventDefault();
    setSavingVoucher(true);
    try {
      if (editingVoucherId) {
        const updated = await promoService.updateVoucher(editingVoucherId, form);
        if (onVouchersChanged) await onVouchersChanged();
        closeVoucherModal();
        if (onNotify) {
          onNotify(
            'success',
            `Đã cập nhật voucher "${updated.code}" (${formatVoucherExpiryLabel(updated)})!`
          );
        }
        return;
      }

      const created = await promoService.createVoucher(form);
      if (onVouchersChanged) await onVouchersChanged();

      if (pendingMilestoneTarget) {
        const { tierKey, dayKey } = pendingMilestoneTarget;
        const snapshot = toStreakVoucherSnapshot(created, tierKey, dayKey);
        setStreakConfig((prev) => ({
          ...prev,
          tiers: {
            ...prev.tiers,
            [tierKey]: {
              ...prev.tiers[tierKey],
              vouchersByDay: {
                ...prev.tiers[tierKey].vouchersByDay,
                [dayKey]: snapshot,
              },
            },
          },
        }));
      }

      setForm(EMPTY_VOUCHER);
      closeVoucherModal();
      if (onNotify) {
        onNotify(
          'success',
          pendingMilestoneTarget
            ? `Đã tạo voucher "${created.code}" và gán vào Mốc Ngày ${pendingMilestoneTarget.dayKey} (Tuần ${pendingMilestoneTarget.tierKey}). Nhấn "Lưu cấu hình" để áp dụng!`
            : created.scope === 'streak'
            ? `Đã tạo voucher quà Chuỗi "${created.code}" (${formatVoucherExpiryLabel(created)}). Bạn có thể chọn mã này trong tab Cấu hình thưởng Chuỗi!`
            : `Đã phát hành mã toàn sàn "${created.code}" (${formatVoucherExpiryLabel(created)})!`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể lưu mã voucher');
    } finally {
      setSavingVoucher(false);
    }
  };

  const handleToggleVoucher = async (voucher) => {
    try {
      const updated = await promoService.toggleVoucher(voucher.id);
      if (onVouchersChanged) await onVouchersChanged();
      if (onNotify) {
        onNotify(
          'info',
          updated.isActive
            ? `Đã kích hoạt lại mã ${updated.code}.`
            : `Đã tạm ngưng mã ${updated.code}.`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message);
    }
  };

  const handleDeleteVoucher = async (voucher) => {
    try {
      await promoService.deleteVoucher(voucher.id);
      if (onVouchersChanged) await onVouchersChanged();
      if (onNotify) onNotify('info', `Đã xóa mã voucher ${voucher.code}.`);
    } catch (err) {
      if (onNotify) onNotify('error', err.message);
    }
  };

  // Streak config field handlers
  const updateTierCoin = (tierKey, dayIdx, value) => {
    setStreakConfig((prev) => {
      const nextCoins = [...prev.tiers[tierKey].coinsByDay];
      nextCoins[dayIdx] = Math.max(0, Number(value) || 0);
      return {
        ...prev,
        tiers: {
          ...prev.tiers,
          [tierKey]: {
            ...prev.tiers[tierKey],
            coinsByDay: nextCoins,
          },
        },
      };
    });
  };

  const selectMilestoneVoucher = (tierKey, dayKey, selectedCode) => {
    const found = selectedCode ? vouchers.find((v) => v.code === selectedCode) : null;
    const snapshot = found ? toStreakVoucherSnapshot(found, tierKey, dayKey) : null;
    setStreakConfig((prev) => ({
      ...prev,
      tiers: {
        ...prev.tiers,
        [tierKey]: {
          ...prev.tiers[tierKey],
          vouchersByDay: {
            ...prev.tiers[tierKey].vouchersByDay,
            [dayKey]: snapshot,
          },
        },
      },
    }));
  };

  const handleSaveStreakConfig = () => {
    setSavingStreak(true);
    try {
      const saved = saveStreakRewardConfig(streakConfig);
      setStreakConfig(saved);
      if (onNotify) {
        onNotify(
          'success',
          'Đã lưu cấu hình mức thưởng & voucher chuỗi đăng nhập! Thay đổi đã áp dụng trực tiếp trên Trang chủ.'
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể lưu cấu hình chuỗi');
    } finally {
      setSavingStreak(false);
    }
  };

  const handleResetStreakConfig = () => {
    const defaults = resetStreakRewardConfig();
    setStreakConfig(defaults);
    if (onNotify) onNotify('info', 'Đã khôi phục cấu hình thưởng chuỗi đăng nhập về mức mặc định.');
  };

  const currentTier = streakConfig.tiers[activeWeekTier];

  return (
    <div className="space-y-5">
      {/* Sub-tab switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="admin-promo-tab-vouchers"
            onClick={() => setSubTab('vouchers')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'vouchers'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>Kho Voucher ({vouchers.length})</span>
          </button>
          <button
            type="button"
            data-testid="admin-promo-tab-streak"
            onClick={() => setSubTab('streak')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'streak'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>Cấu hình thưởng Chuỗi đăng nhập</span>
          </button>
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={Plus}
          data-testid="admin-create-voucher-btn"
          onClick={() =>
            openCreateModal(
              subTab === 'streak'
                ? { scope: 'streak', expiryMode: 'relative', validDays: '14', minOrderValue: '0' }
                : {}
            )
          }
        >
          Tạo mã Voucher mới
        </Button>
      </div>

      {/* SECTION A: VOUCHER CATALOG */}
      {subTab === 'vouchers' ? (
        <div className="space-y-4">
          {/* Scope & Category filter pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: `Tất cả (${vouchers.length})` },
                {
                  id: 'platform',
                  label: `Mã toàn sàn (${vouchers.filter((v) => v.scope !== 'streak').length})`,
                },
                {
                  id: 'streak',
                  label: `Quà Chuỗi đăng nhập (${vouchers.filter((v) => v.scope === 'streak').length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setScopeFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    scopeFilter === tab.id
                      ? 'bg-slate-900 dark:bg-orange-500 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-orange-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Mọi loại' },
                {
                  id: 'shop',
                  label: `Mua hàng (${vouchers.filter((v) => normalizeVoucherCategory(v.voucherCategory) === 'shop').length})`,
                },
                {
                  id: 'booking',
                  label: `Đặt lịch (${vouchers.filter((v) => normalizeVoucherCategory(v.voucherCategory) === 'booking').length})`,
                },
              ].map((catTab) => (
                <button
                  key={catTab.id}
                  type="button"
                  data-testid={`admin-filter-cat-${catTab.id}`}
                  onClick={() => setCategoryFilter(catTab.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    categoryFilter === catTab.id
                      ? catTab.id === 'booking'
                        ? 'bg-violet-600 text-white'
                        : 'bg-orange-500 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-violet-300'
                  }`}
                >
                  {catTab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVouchers.map((v) => {
              const pctUsed = Math.min(100, Math.round(((v.usedCount || 0) / (v.usageLimit || 1)) * 100));
              const isStreak = v.scope === 'streak';
              const isBookingCat = normalizeVoucherCategory(v.voucherCategory ?? v.voucher_category) === 'booking';
              return (
                <div
                  key={v.id}
                  data-testid={`admin-voucher-card-${v.code}`}
                  className={`bg-white dark:bg-slate-800 rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 transition-all ${
                    v.isActive
                      ? 'border-slate-100 dark:border-slate-700'
                      : 'border-slate-200 dark:border-slate-700 opacity-65'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-3 py-1 rounded-xl border border-dashed font-mono text-sm font-black tracking-wider ${
                            isBookingCat
                              ? 'bg-violet-50 dark:bg-violet-950/50 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300'
                              : 'bg-orange-50 dark:bg-orange-950/50 border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300'
                          }`}
                        >
                          {v.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(v.code)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-orange-500 cursor-pointer"
                          title="Sao chép mã"
                        >
                          {copiedCode === v.code ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            v.isActive
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {v.isActive ? 'Đang chạy' : 'Tạm ngưng'}
                        </span>
                        <div className="flex items-center gap-1 flex-wrap justify-end">
                          <span
                            data-testid={`voucher-card-category-${v.code}`}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              isBookingCat
                                ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                                : 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                            }`}
                          >
                            {isBookingCat ? (
                              <>
                                <Stethoscope className="w-2.5 h-2.5" /> Đặt lịch
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="w-2.5 h-2.5" /> Mua hàng
                              </>
                            )}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 ${
                              isStreak
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                            }`}
                          >
                            {isStreak ? (
                              <>
                                <Flame className="w-2.5 h-2.5" /> Quà Chuỗi
                              </>
                            ) : (
                              'Toàn sàn'
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{v.title}</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Giảm:{' '}
                        <strong className="text-orange-600 dark:text-orange-400">
                          {v.type === 'percent'
                            ? `${v.value}% (tối đa ${formatCurrency(v.maxDiscount)})`
                            : formatCurrency(v.value)}
                        </strong>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Đơn tối thiểu: {v.minOrderValue > 0 ? formatCurrency(v.minOrderValue) : 'Không giới hạn'}
                      </p>
                    </div>

                    {/* Usage progress & Expiry */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 tabular-nums">
                        <span>
                          Đã dùng: <strong>{v.usedCount || 0}</strong> / {v.usageLimit}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                          {v.expiryMode === 'relative' ? (
                            <Clock className="w-3 h-3 text-amber-500" />
                          ) : (
                            <Calendar className="w-3 h-3 text-orange-500" />
                          )}
                          {formatVoucherExpiryLabel(v)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                          style={{ width: `${pctUsed}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleVoucher(v)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          v.isActive
                            ? 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-amber-50 hover:text-amber-700'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{v.isActive ? 'Tạm ngưng' : 'Kích hoạt'}</span>
                      </button>

                      <button
                        type="button"
                        data-testid={`admin-edit-voucher-btn-${v.code}`}
                        onClick={() => openEditVoucherModal(v)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-orange-50 hover:text-orange-600 transition-colors cursor-pointer"
                        title="Chỉnh sửa toàn bộ thông tin voucher"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Chỉnh sửa</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteVoucher(v)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      title="Xóa mã voucher"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* SECTION B: STREAK REWARD CONFIGURATOR */
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Flame className="w-5 h-5 text-amber-500" />
                Cấu hình Mức thưởng Chuỗi Đăng nhập Hằng ngày
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Chọn các Voucher do Admin tạo (kèm hạn sử dụng đã cấu hình) để hiển thị và tặng cho người dùng tại mốc Ngày 3, Ngày 5 và Ngày 7.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={RotateCcw}
                onClick={handleResetStreakConfig}
              >
                Mặc định
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Save}
                loading={savingStreak}
                data-testid="admin-save-streak-config-btn"
                onClick={handleSaveStreakConfig}
              >
                Lưu cấu hình
              </Button>
            </div>
          </div>

          {/* Global Coin Conversion + Week Selector */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-2">
              <label className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-600" />
                Tỷ giá quy đổi Pet Xu (1 Pet Xu = bao nhiêu VNĐ)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={streakConfig.coinValueVnd}
                  onChange={(e) =>
                    setStreakConfig((prev) => ({
                      ...prev,
                      coinValueVnd: Math.max(1, Number(e.target.value) || 10),
                    }))
                  }
                  className="w-28 px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-sm font-black text-slate-900 dark:text-white"
                />
                <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  VNĐ / Xu (VD: 50 Xu = {formatCurrency(50 * (streakConfig.coinValueVnd || 10))})
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 1, label: 'Tuần 1 (Cơ bản)' },
                { id: 2, label: 'Tuần 2 (Nâng cấp)' },
                { id: 3, label: 'Tuần 3+ (Thân thiết)' },
              ].map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setActiveWeekTier(w.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeWeekTier === w.id
                      ? 'bg-slate-900 dark:bg-amber-500 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* 7-Day Pet Xu Grid */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Thưởng Pet Xu mỗi ngày — {currentTier.badge}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {currentTier.coinsByDay.map((coins, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-1.5"
                >
                  <span className="text-[11px] font-bold text-slate-500 block">
                    Ngày {idx + 1}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={5000}
                    value={coins}
                    onChange={(e) => updateTierCoin(activeWeekTier, idx, e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-amber-600 dark:text-amber-400"
                  />
                  <span className="text-[10px] text-slate-400 block tabular-nums">
                    ≈ {formatCurrency(coins * (streakConfig.coinValueVnd || 10))}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Milestone Vouchers (Day 3, 5, 7) — Admin chooses from created vouchers */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Chọn Voucher từ Kho Admin cho các mốc thưởng (Ngày 3, Ngày 5, Ngày 7)
              </h4>
              <span className="text-[11px] text-slate-400">
                Hạn sử dụng của voucher khi người dùng nhận sẽ tự động lấy theo cài đặt của Admin
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[3, 5, 7].map((dayKey) => {
                const assigned = currentTier.vouchersByDay[dayKey];
                const liveMatch = assigned
                  ? vouchers.find(
                      (item) =>
                        (assigned.voucherId && item.id === assigned.voucherId) ||
                        item.code === assigned.code
                    )
                  : null;
                const displayVoucher = liveMatch || assigned;

                return (
                  <div
                    key={dayKey}
                    className="p-4 rounded-2xl bg-orange-50/50 dark:bg-slate-900/60 border border-orange-200/80 dark:border-slate-700 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-orange-700 dark:text-orange-300">
                          🎁 Mốc Ngày {dayKey} {dayKey === 7 ? '(Giải Đặc Biệt)' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openCreateModal(
                              {
                                scope: 'streak',
                                expiryMode: 'relative',
                                validDays: dayKey === 7 ? '30' : '14',
                                minOrderValue: '0',
                              },
                              { tierKey: activeWeekTier, dayKey }
                            )
                          }
                          className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Tạo mới
                        </button>
                      </div>

                      <div>
                        <label
                          htmlFor={`streak-voucher-select-${activeWeekTier}-${dayKey}`}
                          className="block text-[11px] font-bold text-slate-500 mb-1"
                        >
                          Chọn Voucher hiển thị
                        </label>
                        <select
                          id={`streak-voucher-select-${activeWeekTier}-${dayKey}`}
                          data-testid={`streak-voucher-select-${activeWeekTier}-${dayKey}`}
                          value={assigned?.code || ''}
                          onChange={(e) =>
                            selectMilestoneVoucher(activeWeekTier, dayKey, e.target.value)
                          }
                          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
                        >
                          <option value="">— Không tặng voucher ở mốc này —</option>
                          {streakPoolVouchers.length > 0 && (
                            <optgroup label="Voucher Quà Chuỗi đăng nhập">
                              {streakPoolVouchers.map((v) => (
                                <option key={v.id} value={v.code}>
                                  [{normalizeVoucherCategory(v.voucherCategory) === 'booking' ? 'Đặt lịch' : 'Mua hàng'}]{' '}
                                  {v.code} •{' '}
                                  {v.type === 'percent'
                                    ? `Giảm ${v.value}%`
                                    : formatCurrency(v.value)}{' '}
                                  ({formatVoucherExpiryLabel(v)})
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {platformPoolVouchers.length > 0 && (
                            <optgroup label="Voucher Toàn sàn">
                              {platformPoolVouchers.map((v) => (
                                <option key={v.id} value={v.code}>
                                  [{normalizeVoucherCategory(v.voucherCategory) === 'booking' ? 'Đặt lịch' : 'Mua hàng'}]{' '}
                                  {v.code} •{' '}
                                  {v.type === 'percent'
                                    ? `Giảm ${v.value}%`
                                    : formatCurrency(v.value)}{' '}
                                  ({formatVoucherExpiryLabel(v)})
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>
                    </div>

                    {displayVoucher ? (
                      <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-orange-200/70 dark:border-slate-700 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-black text-orange-600 dark:text-orange-400">
                              {displayVoucher.code}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                normalizeVoucherCategory(
                                  displayVoucher.voucherCategory ?? displayVoucher.voucher_category
                                ) === 'booking'
                                  ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300'
                                  : 'bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300'
                              }`}
                            >
                              {normalizeVoucherCategory(
                                displayVoucher.voucherCategory ?? displayVoucher.voucher_category
                              ) === 'booking'
                                ? 'Đặt lịch'
                                : 'Mua hàng'}
                            </span>
                          </div>
                          <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                            -
                            {formatCurrency(
                              liveMatch
                                ? liveMatch.type === 'percent'
                                  ? liveMatch.maxDiscount || liveMatch.value
                                  : liveMatch.value
                                : displayVoucher.discount
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1">
                          {displayVoucher.title}
                        </p>
                        <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatVoucherExpiryLabel(displayVoucher)}
                        </p>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/50 border border-dashed border-slate-300 dark:border-slate-700 text-[11px] text-slate-500 text-center">
                        Mốc này chỉ thưởng Pet Xu (không kèm voucher)
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {streakConfig.updatedAt && (
            <p className="text-[11px] text-slate-400">
              Cập nhật lần cuối: {streakConfig.updatedAt}
            </p>
          )}
        </div>
      )}

      {/* Create / Edit Voucher Modal */}
      <Modal
        isOpen={voucherModalOpen}
        onClose={closeVoucherModal}
        title={
          editingVoucherId
            ? `Chỉnh sửa Voucher • ${form.code || ''}`
            : pendingMilestoneTarget
            ? `Tạo Voucher mới cho Mốc Ngày ${pendingMilestoneTarget.dayKey} (Tuần ${pendingMilestoneTarget.tierKey})`
            : 'Tạo mã Voucher mới (Admin quản lý hạn dùng)'
        }
      >
        <form onSubmit={handleSubmitVoucher} className="space-y-4">
          {/* Voucher Category Selector (Mua hàng vs Đặt lịch) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Loại Voucher (Phạm vi áp dụng) *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="voucher-category-shop-btn"
                onClick={() => setForm({ ...form, voucherCategory: VOUCHER_CATEGORIES.SHOP })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  form.voucherCategory === VOUCHER_CATEGORIES.SHOP
                    ? 'border-orange-500 bg-orange-50/80 dark:bg-orange-950/35 ring-1 ring-orange-400/50'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-orange-500" />
                  Mua hàng (Pet Shop)
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Chỉ dùng cho đơn mua sản phẩm tại Cửa hàng
                </p>
              </button>
              <button
                type="button"
                data-testid="voucher-category-booking-btn"
                onClick={() => setForm({ ...form, voucherCategory: VOUCHER_CATEGORIES.BOOKING })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  form.voucherCategory === VOUCHER_CATEGORIES.BOOKING
                    ? 'border-violet-500 bg-violet-50/80 dark:bg-violet-950/35 ring-1 ring-violet-400/50'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Stethoscope className="w-3.5 h-3.5 text-violet-500" />
                  Đặt lịch (Spa / Thú y)
                </div>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Chỉ dùng cho lịch hẹn chăm sóc Spa &amp; khám Thú y
                </p>
              </button>
            </div>
          </div>

          {/* Scope Selector */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setForm({ ...form, scope: 'platform' })}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                form.scope === 'platform'
                  ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-orange-500" />
                Mã toàn sàn
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {form.voucherCategory === VOUCHER_CATEGORIES.BOOKING
                  ? 'Khách nhập trực tiếp tại bảng Đặt lịch'
                  : 'Khách nhập trực tiếp tại Giỏ hàng'}
              </p>
            </button>
            <button
              type="button"
              data-testid="voucher-scope-streak-btn"
              onClick={() =>
                setForm({
                  ...form,
                  scope: 'streak',
                  minOrderValue: '0',
                })
              }
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                form.scope === 'streak'
                  ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/30'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900'
              }`}
            >
              <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Quà Chuỗi đăng nhập
              </div>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Hiển thị & mở khóa trong Chuỗi đăng nhập
              </p>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mã Voucher *
              </label>
              <input
                type="text"
                required
                data-testid="voucher-input-code"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="VD: SALE50K, STREAKVIP"
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Loại giảm giá
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              >
                <option value="fixed">Giảm tiền trực tiếp (VNĐ)</option>
                <option value="percent">Giảm theo phần trăm (%)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Tên / Mô tả chương trình
            </label>
            <input
              type="text"
              data-testid="voucher-input-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Ưu đãi chuỗi đăng nhập giảm 50K"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {form.type === 'percent' ? 'Phần trăm giảm (%)' : 'Số tiền giảm (VNĐ)'} *
              </label>
              <input
                type="number"
                required
                data-testid="voucher-input-value"
                min={1}
                max={form.type === 'percent' ? 80 : 2000000}
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
              />
            </div>

            {form.type === 'percent' ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Giảm tối đa (VNĐ)
                </label>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  value={form.maxDiscount}
                  onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Đơn tối thiểu (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={form.minOrderValue}
                  onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold"
                />
              </div>
            )}
          </div>

          {/* Voucher Cap Control & 7% Margin Guard (Checkpoint 3 — Section 2.6) */}
          {(() => {
            const safety = checkVoucherMarginSafety({
              type: form.type,
              value: form.value,
              maxDiscount: form.maxDiscount,
              isAcquisitionCampaign: Boolean(form.isAcquisitionCampaign),
            });
            return (
              <div
                data-testid="voucher-margin-guard"
                className={`p-3 rounded-2xl border text-xs space-y-2 ${
                  safety.safe
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {safety.safe ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed font-semibold">{safety.message}</span>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-bold cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    data-testid="voucher-acquisition-toggle"
                    checked={Boolean(form.isAcquisitionCampaign)}
                    onChange={(e) =>
                      setForm({ ...form, isAcquisitionCampaign: e.target.checked })
                    }
                    className="rounded accent-orange-500"
                  />
                  <span>
                    Thuộc ngân sách Thu hút khách mới (First-Order / Acquisition Budget — tối đa 20%, trần 50k)
                  </span>
                </label>
              </div>
            );
          })()}

          {/* Admin Expiry Mode Configuration */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-3">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
              Cấu hình thời gian hết hạn Voucher
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="voucher-expiry-mode-fixed"
                onClick={() => setForm({ ...form, expiryMode: 'fixed' })}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  form.expiryMode === 'fixed'
                    ? 'bg-orange-500 text-white border-orange-500'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Theo ngày cố định
              </button>
              <button
                type="button"
                data-testid="voucher-expiry-mode-relative"
                onClick={() => setForm({ ...form, expiryMode: 'relative' })}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  form.expiryMode === 'relative'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Sau X ngày từ lúc nhận
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {form.expiryMode === 'relative' ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Số ngày hiệu lực (1 – 365 ngày) *
                  </label>
                  <input
                    type="number"
                    required
                    data-testid="voucher-input-valid-days"
                    min={1}
                    max={365}
                    value={form.validDays}
                    onChange={(e) => setForm({ ...form, validDays: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    Ngày hết hạn cố định *
                  </label>
                  <input
                    type="date"
                    required
                    data-testid="voucher-input-expires-at"
                    value={form.expiresAt}
                    onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  Giới hạn lượt dùng
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.usageLimit}
                  onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" size="md" onClick={closeVoucherModal}>
              Hủy
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              data-testid="voucher-submit-btn"
              loading={savingVoucher}
            >
              {editingVoucherId ? 'Lưu thay đổi' : 'Phát hành Voucher'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminPromotions;
