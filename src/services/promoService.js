import { storage } from '../utils/storage';

const VOUCHERS_KEY = 'platform_vouchers';

const INITIAL_VOUCHERS = [
  {
    id: 'vch-petosory20',
    code: 'PETOSORY20',
    title: 'Giảm 20.000₫ toàn sàn Petosory',
    type: 'fixed', // 'fixed' | 'percent'
    value: 20000,
    maxDiscount: 20000,
    minOrderValue: 100000,
    usageLimit: 500,
    usedCount: 42,
    expiresAt: '2026-12-31',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-freeship',
    code: 'FREESHIP',
    title: 'Miễn phí vận chuyển (tối đa 25.000₫)',
    type: 'fixed',
    value: 25000,
    maxDiscount: 25000,
    minOrderValue: 0,
    usageLimit: 1000,
    usedCount: 118,
    expiresAt: '2026-12-31',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-petcare10',
    code: 'PETCARE10',
    title: 'Giảm 10% (tối đa 60.000₫) cho đơn từ 300K',
    type: 'percent',
    value: 10,
    maxDiscount: 60000,
    minOrderValue: 300000,
    usageLimit: 300,
    usedCount: 19,
    startsAt: '2025-01-01',
    expiresAt: '2027-12-31',
    assignedEmail: null,
    isActive: true,
    createdAt: '15/11/2026',
  },
  {
    id: 'vch-expired',
    code: 'EXPIRED2025',
    title: 'Mã ưu đãi đã hết hạn',
    type: 'fixed',
    value: 50000,
    maxDiscount: 50000,
    minOrderValue: 0,
    usageLimit: 100,
    usedCount: 0,
    startsAt: '2024-01-01',
    expiresAt: '2025-01-01',
    assignedEmail: null,
    isActive: true,
    createdAt: '01/01/2024',
  },
  {
    id: 'vch-future',
    code: 'FUTURE2099',
    title: 'Mã ưu đãi chưa đến thời gian áp dụng',
    type: 'fixed',
    value: 50000,
    maxDiscount: 50000,
    minOrderValue: 0,
    usageLimit: 100,
    usedCount: 0,
    startsAt: '2099-01-01',
    expiresAt: '2099-12-31',
    assignedEmail: null,
    isActive: true,
    createdAt: '01/01/2026',
  },
  {
    id: 'vch-viponly',
    code: 'VIPONLY',
    title: 'Mã riêng dành cho tài khoản VIP',
    type: 'fixed',
    value: 100000,
    maxDiscount: 100000,
    minOrderValue: 0,
    usageLimit: 10,
    usedCount: 0,
    startsAt: '2025-01-01',
    expiresAt: '2027-12-31',
    assignedEmail: 'vip@petosory.vn',
    isActive: true,
    createdAt: '01/01/2026',
  },
  {
    id: 'vch-lastone',
    code: 'LASTONE',
    title: 'Mã Flash Sale chỉ còn 1 lượt cuối',
    type: 'fixed',
    value: 30000,
    maxDiscount: 30000,
    minOrderValue: 50000,
    usageLimit: 1,
    usedCount: 0,
    startsAt: '2025-01-01',
    expiresAt: '2027-12-31',
    assignedEmail: null,
    scope: 'platform',
    isActive: true,
    createdAt: '01/01/2026',
  },
  // Default Streak Reward Vouchers (Admin can edit expiry or create new ones to assign to streak milestones)
  {
    id: 'vch-streak15k',
    code: 'STREAK15K',
    title: 'Voucher Giảm 15.000₫ (Chuỗi Ngày 3 • Tuần 1)',
    type: 'fixed',
    value: 15000,
    maxDiscount: 15000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-streak30k',
    code: 'STREAK30K',
    title: 'Voucher Giảm 30.000₫ (Chuỗi Ngày 5 • Tuần 1)',
    type: 'fixed',
    value: 30000,
    maxDiscount: 30000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-petvip50k',
    code: 'PETVIP50K',
    title: 'Siêu Voucher 50.000₫ (Chuỗi Ngày 7 • Tuần 1)',
    type: 'fixed',
    value: 50000,
    maxDiscount: 50000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 30,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-streak20k',
    code: 'STREAK20K',
    title: 'Voucher Giảm 20.000₫ (Chuỗi Ngày 3 • Tuần 2)',
    type: 'fixed',
    value: 20000,
    maxDiscount: 20000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-streak35k',
    code: 'STREAK35K',
    title: 'Voucher Giảm 35.000₫ (Chuỗi Ngày 5 • Tuần 2)',
    type: 'fixed',
    value: 35000,
    maxDiscount: 35000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-petvip60k',
    code: 'PETVIP60K',
    title: 'Siêu Voucher 60.000₫ (Chuỗi Ngày 7 • Tuần 2)',
    type: 'fixed',
    value: 60000,
    maxDiscount: 60000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 30,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-streak25k',
    code: 'STREAK25K',
    title: 'Voucher Giảm 25.000₫ (Chuỗi Ngày 3 • Tuần 3+)',
    type: 'fixed',
    value: 25000,
    maxDiscount: 25000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-streak40k',
    code: 'STREAK40K',
    title: 'Voucher Giảm 40.000₫ (Chuỗi Ngày 5 • Tuần 3+)',
    type: 'fixed',
    value: 40000,
    maxDiscount: 40000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 14,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
  {
    id: 'vch-petvip70k',
    code: 'PETVIP70K',
    title: 'Siêu Voucher 70.000₫ (Chuỗi Ngày 7 • Tuần 3+)',
    type: 'fixed',
    value: 70000,
    maxDiscount: 70000,
    minOrderValue: 0,
    usageLimit: 9999,
    usedCount: 0,
    expiryMode: 'relative',
    validDays: 30,
    expiresAt: '2026-12-31',
    scope: 'streak',
    isActive: true,
    createdAt: '01/10/2026',
  },
];

const initVouchersStorage = () => {
  let list = storage.get(VOUCHERS_KEY);
  if (!Array.isArray(list) || list.length === 0) {
    storage.set(VOUCHERS_KEY, INITIAL_VOUCHERS);
    list = INITIAL_VOUCHERS;
  } else {
    const existing = new Set(list.map((v) => v.code));
    const missing = INITIAL_VOUCHERS.filter((v) => !existing.has(v.code));
    if (missing.length > 0) {
      list = [...list, ...missing];
      storage.set(VOUCHERS_KEY, list);
    }
  }
  return list;
};

const notifyVouchersUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:vouchers-updated'));
  }
};

export const promoService = {
  getVouchersSync() {
    return initVouchersStorage();
  },

  async getVouchers() {
    return initVouchersStorage();
  },

  async createVoucher(input) {
    const cleanCode = String(input.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      throw new Error('Mã voucher phải gồm ít nhất 3 ký tự (chữ in hoa và số)');
    }

    const type = input.type === 'percent' ? 'percent' : 'fixed';
    const value = Number(input.value);
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error('Mức giảm phải lớn hơn 0');
    }
    if (type === 'percent' && value > 80) {
      throw new Error('Mức giảm theo phần trăm không được vượt quá 80%');
    }

    const list = initVouchersStorage();
    if (list.some((v) => v.code === cleanCode)) {
      throw new Error(`Mã voucher "${cleanCode}" đã tồn tại trên sàn`);
    }

    const maxDiscount =
      type === 'percent'
        ? Math.max(10000, Number(input.maxDiscount) || 50000)
        : value;
    const minOrderValue = Math.max(0, Number(input.minOrderValue) || 0);
    const usageLimit = Math.max(1, Math.floor(Number(input.usageLimit) || 100));
    const scope = input.scope === 'streak' ? 'streak' : 'platform';
    const expiryMode = input.expiryMode === 'relative' ? 'relative' : 'fixed';
    const validDays =
      expiryMode === 'relative'
        ? Math.max(1, Math.min(365, Math.floor(Number(input.validDays) || 14)))
        : null;
    const expiresAt =
      expiryMode === 'fixed'
        ? String(input.expiresAt || '2026-12-31').slice(0, 10)
        : String(input.expiresAt || '2027-12-31').slice(0, 10);

    const newVoucher = {
      id: 'vch-' + Date.now(),
      code: cleanCode,
      title:
        String(input.title || '').trim() ||
        (type === 'percent'
          ? `Giảm ${value}% (tối đa ${maxDiscount.toLocaleString('vi-VN')}₫)`
          : scope === 'streak'
          ? `Voucher Quà Chuỗi giảm ${value.toLocaleString('vi-VN')}₫`
          : `Giảm ${value.toLocaleString('vi-VN')}₫ toàn sàn`),
      type,
      value,
      maxDiscount,
      minOrderValue,
      usageLimit,
      usedCount: 0,
      scope,
      expiryMode,
      validDays,
      expiresAt,
      isActive: true,
      createdAt: new Date().toLocaleDateString('vi-VN'),
    };

    const next = [newVoucher, ...list];
    storage.set(VOUCHERS_KEY, next);
    notifyVouchersUpdated();
    return newVoucher;
  },

  async updateVoucher(id, updates = {}) {
    const list = initVouchersStorage();
    const idx = list.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Không tìm thấy mã voucher');

    const prev = list[idx];

    let nextCode = prev.code;
    if (updates.code !== undefined) {
      const cleanCode = String(updates.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '');
      if (cleanCode.length < 3) {
        throw new Error('Mã voucher phải gồm ít nhất 3 ký tự (chữ in hoa và số)');
      }
      if (list.some((v, i) => i !== idx && v.code === cleanCode)) {
        throw new Error(`Mã voucher "${cleanCode}" đã tồn tại trên sàn`);
      }
      nextCode = cleanCode;
    }

    const nextType =
      updates.type === 'percent'
        ? 'percent'
        : updates.type === 'fixed'
        ? 'fixed'
        : prev.type || 'fixed';

    let nextValue = prev.value;
    if (updates.value !== undefined) {
      const parsed = Number(updates.value);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error('Mức giảm phải lớn hơn 0');
      }
      if (nextType === 'percent' && parsed > 80) {
        throw new Error('Mức giảm theo phần trăm không được vượt quá 80%');
      }
      nextValue = parsed;
    } else if (nextType === 'percent' && nextValue > 80) {
      throw new Error('Mức giảm theo phần trăm không được vượt quá 80%');
    }

    const nextMaxDiscount =
      nextType === 'percent'
        ? Math.max(10000, Number(updates.maxDiscount ?? prev.maxDiscount) || 50000)
        : nextValue;
    const nextMinOrderValue =
      updates.minOrderValue !== undefined
        ? Math.max(0, Number(updates.minOrderValue) || 0)
        : prev.minOrderValue || 0;
    const nextUsageLimit =
      updates.usageLimit !== undefined
        ? Math.max(1, Math.floor(Number(updates.usageLimit) || 100))
        : prev.usageLimit || 100;

    const nextScope =
      updates.scope !== undefined
        ? updates.scope === 'streak'
          ? 'streak'
          : 'platform'
        : prev.scope || 'platform';

    const nextExpiryMode =
      updates.expiryMode === 'relative'
        ? 'relative'
        : updates.expiryMode === 'fixed'
        ? 'fixed'
        : prev.expiryMode || 'fixed';
    const nextValidDays =
      nextExpiryMode === 'relative'
        ? Math.max(1, Math.min(365, Math.floor(Number(updates.validDays ?? prev.validDays) || 14)))
        : null;
    const nextExpiresAt =
      updates.expiresAt !== undefined
        ? String(updates.expiresAt || prev.expiresAt || '2026-12-31').slice(0, 10)
        : prev.expiresAt || '2026-12-31';

    list[idx] = {
      ...prev,
      code: nextCode,
      title: updates.title !== undefined ? String(updates.title).trim() || prev.title : prev.title,
      type: nextType,
      value: nextValue,
      maxDiscount: nextMaxDiscount,
      minOrderValue: nextMinOrderValue,
      usageLimit: nextUsageLimit,
      scope: nextScope,
      expiryMode: nextExpiryMode,
      validDays: nextValidDays,
      expiresAt: nextExpiresAt,
    };

    storage.set(VOUCHERS_KEY, list);
    notifyVouchersUpdated();
    return list[idx];
  },

  async toggleVoucher(id) {
    const list = initVouchersStorage();
    const idx = list.findIndex((v) => v.id === id);
    if (idx === -1) throw new Error('Không tìm thấy mã voucher');
    list[idx] = { ...list[idx], isActive: !list[idx].isActive };
    storage.set(VOUCHERS_KEY, list);
    notifyVouchersUpdated();
    return list[idx];
  },

  async deleteVoucher(id) {
    const list = initVouchersStorage();
    const next = list.filter((v) => v.id !== id);
    storage.set(VOUCHERS_KEY, next);
    notifyVouchersUpdated();
    return next;
  },

  /**
   * Validate and calculate discount for a platform voucher in CartContext
   */
  validateVoucher(code, subtotal = 0, userEmail = '') {
    const clean = String(code || '').trim().toUpperCase();
    const list = initVouchersStorage();
    const voucher = list.find((v) => v.code === clean);
    if (!voucher || voucher.scope === 'streak') return { found: false };

    if (!voucher.isActive) {
      return { found: true, valid: false, code: 'VOUCHER_INACTIVE', message: `Mã ${clean} hiện đang tạm ngưng áp dụng.` };
    }
    if (voucher.startsAt) {
      const start = new Date(`${String(voucher.startsAt).slice(0, 10)}T00:00:00`);
      if (!Number.isNaN(start.getTime()) && start.getTime() > Date.now()) {
        return { found: true, valid: false, code: 'VOUCHER_NOT_STARTED', message: `Mã ${clean} chưa đến thời gian hiệu lực.` };
      }
    }
    if (voucher.expiresAt) {
      const exp = new Date(`${String(voucher.expiresAt).slice(0, 10)}T23:59:59`);
      if (!Number.isNaN(exp.getTime()) && exp.getTime() < Date.now()) {
        return { found: true, valid: false, code: 'VOUCHER_EXPIRED', message: `Mã ${clean} đã hết hạn sử dụng.` };
      }
    }
    if (
      voucher.assignedEmail &&
      String(userEmail || '').trim().toLowerCase() !== voucher.assignedEmail.toLowerCase()
    ) {
      return {
        found: true,
        valid: false,
        code: 'VOUCHER_FORBIDDEN',
        message: `Mã ${clean} chỉ dành riêng cho tài khoản khác.`,
      };
    }
    if (voucher.usageLimit > 0 && (voucher.usedCount || 0) >= voucher.usageLimit) {
      return { found: true, valid: false, code: 'VOUCHER_EXHAUSTED', message: `Mã ${clean} đã hết lượt sử dụng.` };
    }
    if (subtotal < (voucher.minOrderValue || 0)) {
      return {
        found: true,
        valid: false,
        code: 'VOUCHER_MIN_ORDER',
        message: `Mã ${clean} áp dụng cho đơn từ ${voucher.minOrderValue.toLocaleString('vi-VN')}₫ trở lên.`,
      };
    }

    const discount =
      voucher.type === 'percent'
        ? Math.min(
            voucher.maxDiscount || Infinity,
            Math.round((subtotal * voucher.value) / 100)
          )
        : voucher.value;

    return {
      found: true,
      valid: true,
      voucher,
      discount,
      message: `Áp dụng ${voucher.title} (-${discount.toLocaleString('vi-VN')}₫) thành công!`,
    };
  },
};

export default promoService;
