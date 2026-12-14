import React, { useState } from 'react';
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
} from 'lucide-react';
import { promoService } from '../../services/promoService';
import {
  getStreakRewardConfig,
  saveStreakRewardConfig,
  resetStreakRewardConfig,
} from '../../services/streakService';
import { formatCurrency } from '../../utils/helpers';
import Button from '../common/Button';
import Modal from '../common/Modal';

const EMPTY_VOUCHER = {
  code: '',
  title: '',
  type: 'fixed',
  value: '30000',
  maxDiscount: '50000',
  minOrderValue: '150000',
  usageLimit: '200',
  expiresAt: '2026-12-31',
};

export const AdminPromotions = ({ vouchers = [], onVouchersChanged, onNotify }) => {
  const [subTab, setSubTab] = useState('vouchers'); // 'vouchers' | 'streak'

  // Voucher Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_VOUCHER);
  const [savingVoucher, setSavingVoucher] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);

  // Streak Reward Config state
  const [streakConfig, setStreakConfig] = useState(() => getStreakRewardConfig());
  const [activeWeekTier, setActiveWeekTier] = useState(1);
  const [savingStreak, setSavingStreak] = useState(false);

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleCreateVoucher = async (e) => {
    e.preventDefault();
    setSavingVoucher(true);
    try {
      const created = await promoService.createVoucher(form);
      if (onVouchersChanged) await onVouchersChanged();
      setForm(EMPTY_VOUCHER);
      setCreateOpen(false);
      if (onNotify) {
        onNotify(
          'success',
          `Đã phát hành mã toàn sàn "${created.code}" — khách hàng có thể nhập ngay tại Giỏ hàng!`
        );
      }
    } catch (err) {
      if (onNotify) onNotify('error', err.message || 'Không thể tạo mã voucher');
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

  const updateTierVoucher = (tierKey, dayKey, field, value) => {
    setStreakConfig((prev) => ({
      ...prev,
      tiers: {
        ...prev.tiers,
        [tierKey]: {
          ...prev.tiers[tierKey],
          vouchersByDay: {
            ...prev.tiers[tierKey].vouchersByDay,
            [dayKey]: {
              ...prev.tiers[tierKey].vouchersByDay[dayKey],
              [field]: field === 'discount' ? Math.max(0, Number(value) || 0) : value.toUpperCase(),
            },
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
          'Đã lưu cấu hình mức thưởng chuỗi đăng nhập! Thay đổi đã áp dụng trực tiếp trên Trang chủ.'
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('vouchers')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
              subTab === 'vouchers'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>Mã Voucher toàn sàn ({vouchers.length})</span>
          </button>
          <button
            type="button"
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

        {subTab === 'vouchers' && (
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => {
              setForm(EMPTY_VOUCHER);
              setCreateOpen(true);
            }}
          >
            Tạo mã Voucher mới
          </Button>
        )}
      </div>

      {/* SECTION A: PLATFORM VOUCHERS */}
      {subTab === 'vouchers' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vouchers.map((v) => {
            const pctUsed = Math.min(100, Math.round(((v.usedCount || 0) / (v.usageLimit || 1)) * 100));
            return (
              <div
                key={v.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-5 shadow-xs flex flex-col justify-between gap-4 transition-all ${
                  v.isActive
                    ? 'border-slate-100 dark:border-slate-700'
                    : 'border-slate-200 dark:border-slate-700 opacity-65'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-xl bg-orange-50 dark:bg-orange-950/50 border border-dashed border-orange-300 dark:border-orange-700 text-orange-700 dark:text-orange-300 font-mono text-sm font-black tracking-wider">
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
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        v.isActive
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {v.isActive ? 'Đang chạy' : 'Tạm ngưng'}
                    </span>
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

                  {/* Usage progress */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>
                        Đã dùng: <strong>{v.usedCount || 0}</strong> / {v.usageLimit}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> HSD: {v.expiresAt}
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
                Điều chỉnh số lượng Pet Xu theo từng ngày và giá trị Voucher mốc Ngày 3 / 5 / 7 cho Tuần 1, Tuần 2 và Tuần 3+.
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

          {/* Milestone Vouchers (Day 3, 5, 7) */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Voucher tặng kèm các mốc quan trọng (Ngày 3, Ngày 5, Ngày 7)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[3, 5, 7].map((dayKey) => {
                const v = currentTier.vouchersByDay[dayKey];
                return (
                  <div
                    key={dayKey}
                    className="p-4 rounded-2xl bg-orange-50/50 dark:bg-slate-900/60 border border-orange-200/80 dark:border-slate-700 space-y-3"
                  >
                    <span className="text-xs font-black text-orange-700 dark:text-orange-300">
                      🎁 Mốc Ngày {dayKey} {dayKey === 7 ? '(Giải Đặc Biệt)' : ''}
                    </span>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Mã Voucher
                      </label>
                      <input
                        type="text"
                        value={v.code}
                        onChange={(e) =>
                          updateTierVoucher(activeWeekTier, dayKey, 'code', e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        Giá trị giảm (VNĐ)
                      </label>
                      <input
                        type="number"
                        min={5000}
                        step={5000}
                        value={v.discount}
                        onChange={(e) =>
                          updateTierVoucher(activeWeekTier, dayKey, 'discount', e.target.value)
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-black text-orange-600"
                      />
                    </div>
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

      {/* Create Platform Voucher Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tạo mã Voucher toàn sàn Petosory"
      >
        <form onSubmit={handleCreateVoucher} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Mã Voucher *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="VD: SALE50K, TET2026"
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
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Ưu đãi cuối tuần giảm 50K cho đơn từ 250K"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {form.type === 'percent' && (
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
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Giới hạn lượt dùng
              </label>
              <input
                type="number"
                min={1}
                value={form.usageLimit}
                onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Hạn sử dụng
              </label>
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="outline" size="md" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={savingVoucher}>
              Phát hành Voucher
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminPromotions;
