import { storage } from '../utils/storage';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const STORAGE_PREFIX = 'petosory_login_streak_v3_';
const LEGACY_V2_PREFIX = 'petosory_login_streak_v2_';
export const COIN_VALUE_VND = 10;

/**
 * Flame visual evolution tiers based on consecutive login streak milestones
 */
export const FLAME_TIERS = [
  {
    id: 'dormant',
    minStreak: 0,
    label: 'Chưa thắp lửa',
    shortLabel: '0 ngày',
    outerTop: '#94a3b8',
    outerMid: '#64748b',
    outerBottom: '#475569',
    innerTop: '#e2e8f0',
    innerBottom: '#94a3b8',
    core: '#f8fafc',
    glow: '#94a3b8',
    sparkColors: ['#cbd5e1', '#94a3b8', '#e2e8f0'],
    badgeBg: 'from-slate-500 to-slate-600',
    boxBg: 'from-slate-100 to-slate-200/70 dark:from-slate-800 dark:to-slate-900 border-slate-200 dark:border-slate-700',
    pillClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
    barGradient: 'from-amber-400 via-orange-500 to-rose-500',
  },
  {
    id: 'light-yellow',
    minStreak: 3,
    label: 'Lửa Vàng Nhạt (3–9 ngày)',
    shortLabel: 'Vàng nhạt',
    outerTop: '#fef08a',
    outerMid: '#fde047',
    outerBottom: '#f59e0b',
    innerTop: '#fef9c3',
    innerBottom: '#facc15',
    core: '#ffffff',
    glow: '#fde047',
    sparkColors: ['#fef08a', '#facc15', '#fde047'],
    badgeBg: 'from-amber-400 to-yellow-500',
    boxBg: 'from-yellow-50 to-amber-100/80 dark:from-yellow-500/15 dark:to-amber-500/10 border-yellow-300/90 dark:border-yellow-500/35',
    pillClass: 'bg-yellow-500/15 text-amber-700 dark:text-yellow-300',
    barGradient: 'from-yellow-300 via-amber-400 to-orange-400',
  },
  {
    id: 'red-tip',
    minStreak: 10,
    label: 'Lửa Đầu Đỏ (10–29 ngày)',
    shortLabel: 'Đầu đỏ',
    outerTop: '#ef4444',
    outerMid: '#f97316',
    outerBottom: '#f59e0b',
    innerTop: '#fca5a5',
    innerBottom: '#fb923c',
    core: '#fef9c3',
    glow: '#ef4444',
    sparkColors: ['#f87171', '#fb923c', '#fde047'],
    badgeBg: 'from-red-500 to-orange-500',
    boxBg: 'from-red-50 to-orange-100/85 dark:from-red-500/20 dark:to-orange-500/10 border-red-300/90 dark:border-red-500/40',
    pillClass: 'bg-red-500/15 text-red-700 dark:text-red-300',
    barGradient: 'from-amber-400 via-orange-500 to-red-500',
  },
  {
    id: 'deep-red',
    minStreak: 30,
    label: 'Lửa Đỏ Đậm (30–99 ngày)',
    shortLabel: 'Đỏ đậm',
    outerTop: '#991b1b',
    outerMid: '#dc2626',
    outerBottom: '#ef4444',
    innerTop: '#f87171',
    innerBottom: '#dc2626',
    core: '#fed7aa',
    glow: '#dc2626',
    sparkColors: ['#ef4444', '#f87171', '#fb923c'],
    badgeBg: 'from-red-700 to-rose-600',
    boxBg: 'from-rose-100 to-red-100/90 dark:from-red-900/45 dark:to-rose-900/25 border-red-400/90 dark:border-red-500/50',
    pillClass: 'bg-red-600/15 text-red-800 dark:text-rose-300',
    barGradient: 'from-orange-500 via-red-600 to-rose-700',
  },
  {
    id: 'purple',
    minStreak: 100,
    label: 'Lửa Tím Huyền Ảo (100–199 ngày)',
    shortLabel: 'Lửa tím',
    outerTop: '#c084fc',
    outerMid: '#a855f7',
    outerBottom: '#7e22ce',
    innerTop: '#f3e8ff',
    innerBottom: '#c084fc',
    core: '#ffffff',
    glow: '#a855f7',
    sparkColors: ['#e9d5ff', '#c084fc', '#a855f7'],
    badgeBg: 'from-purple-500 to-fuchsia-600',
    boxBg: 'from-purple-100 to-fuchsia-100/80 dark:from-purple-500/25 dark:to-fuchsia-500/15 border-purple-300/90 dark:border-purple-500/45',
    pillClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
    barGradient: 'from-fuchsia-400 via-purple-500 to-violet-600',
  },
  {
    id: 'deep-purple',
    minStreak: 200,
    label: 'Lửa Tím Đậm Hoàng Gia (200+ ngày)',
    shortLabel: 'Tím đậm',
    outerTop: '#3b0764',
    outerMid: '#6b21a8',
    outerBottom: '#9333ea',
    innerTop: '#e879f9',
    innerBottom: '#7e22ce',
    core: '#fae8ff',
    glow: '#7e22ce',
    sparkColors: ['#f0abfc', '#a855f7', '#c084fc'],
    badgeBg: 'from-purple-800 via-violet-700 to-fuchsia-700',
    boxBg: 'from-violet-200/80 to-purple-200/70 dark:from-purple-950/80 dark:to-violet-900/50 border-purple-500/80 dark:border-purple-400/60',
    pillClass: 'bg-purple-700/15 text-purple-900 dark:text-purple-200',
    barGradient: 'from-purple-600 via-violet-700 to-fuchsia-600',
  },
];

export const getFlameTier = (streak = 0) => {
  let active = FLAME_TIERS[0];
  for (const tier of FLAME_TIERS) {
    if (streak >= tier.minStreak) {
      active = tier;
    }
  }
  return active;
};

export const getNextFlameMilestone = (streak = 0) => {
  const milestones = [3, 10, 30, 100, 200];
  return milestones.find((m) => m > streak) || null;
};

/**
 * Weekly reward tiers: Week 1 (base), Week 2 (+20% Xu & upgraded vouchers), Week 3+ (+35% Xu & VIP vouchers)
 * Moderate upgrades — rewarding loyalty without doubling excessively.
 */
const WEEKLY_TIER_CONFIG = {
  1: {
    weekTier: 1,
    badge: 'Tuần 1 • Mức cơ bản',
    bonusText: '',
    coinsByDay: [10, 15, 20, 25, 30, 40, 50],
    vouchersByDay: {
      3: {
        code: 'STREAK15K',
        discount: 15000,
        title: 'Voucher Giảm 15.000₫',
        desc: 'Quà mốc Ngày 3 (Tuần 1) • Dùng tại Pet Shop',
        shortLabel: 'Mã 15K',
      },
      5: {
        code: 'STREAK30K',
        discount: 30000,
        title: 'Voucher Giảm 30.000₫',
        desc: 'Quà mốc Ngày 5 (Tuần 1) • Dùng tại Pet Shop',
        shortLabel: 'Mã 30K',
      },
      7: {
        code: 'PETVIP50K',
        discount: 50000,
        title: 'Siêu Voucher 50.000₫',
        desc: 'Hoàn thành Tuần 1 (7 ngày liên tiếp)',
        shortLabel: 'VIP 50K',
      },
    },
  },
  2: {
    weekTier: 2,
    badge: 'Tuần 2 • Nâng cấp (+20% Xu)',
    bonusText: '+20% Xu & Voucher nâng cấp',
    coinsByDay: [12, 18, 24, 30, 36, 48, 60],
    vouchersByDay: {
      3: {
        code: 'STREAK20K',
        discount: 20000,
        title: 'Voucher Giảm 20.000₫',
        desc: 'Quà nâng cấp Tuần 2 (Ngày 3) • Dùng tại Pet Shop',
        shortLabel: 'Mã 20K',
      },
      5: {
        code: 'STREAK35K',
        discount: 35000,
        title: 'Voucher Giảm 35.000₫',
        desc: 'Quà nâng cấp Tuần 2 (Ngày 5) • Dùng tại Pet Shop',
        shortLabel: 'Mã 35K',
      },
      7: {
        code: 'PETVIP60K',
        discount: 60000,
        title: 'Siêu Voucher 60.000₫',
        desc: 'Hoàn thành Tuần 2 (14 ngày liên tiếp)',
        shortLabel: 'VIP 60K',
      },
    },
  },
  3: {
    weekTier: 3,
    badge: 'Tuần 3+ • Hạng Thân Thiết (+35% Xu)',
    bonusText: '+35% Xu & Siêu Voucher 70K',
    coinsByDay: [15, 20, 25, 35, 40, 55, 70],
    vouchersByDay: {
      3: {
        code: 'STREAK25K',
        discount: 25000,
        title: 'Voucher Giảm 25.000₫',
        desc: 'Quà hạng Thân Thiết Tuần 3+ (Ngày 3)',
        shortLabel: 'Mã 25K',
      },
      5: {
        code: 'STREAK40K',
        discount: 40000,
        title: 'Voucher Giảm 40.000₫',
        desc: 'Quà hạng Thân Thiết Tuần 3+ (Ngày 5)',
        shortLabel: 'Mã 40K',
      },
      7: {
        code: 'PETVIP70K',
        discount: 70000,
        title: 'Siêu Voucher 70.000₫',
        desc: 'Hoàn thành chu kỳ Tuần 3+ (21+ ngày liên tiếp)',
        shortLabel: 'VIP 70K',
      },
    },
  },
};

const formatCompactXu = (coins) => {
  if (coins >= 1000) {
    const k = coins / 1000;
    const formatted = Number.isInteger(k) ? `${k}K` : `${k.toFixed(1).replace('.', ',')}K`;
    return `+${formatted} Xu`;
  }
  return `+${coins} Xu`;
};

export const getRewardsForWeek = (weekNumber = 1) => {
  const tierKey = weekNumber >= 3 ? 3 : weekNumber === 2 ? 2 : 1;
  const cfg = WEEKLY_TIER_CONFIG[tierKey];

  return cfg.coinsByDay.map((coins, idx) => {
    const day = idx + 1;
    const v = cfg.vouchersByDay[day] || null;
    const isGrandPrize = day === 7;
    return {
      day,
      weekTier: cfg.weekTier,
      coins,
      voucher: v
        ? {
            code: v.code,
            discount: v.discount,
            title: v.title,
            desc: v.desc,
          }
        : null,
      label: v
        ? `${v.title} + ${coins.toLocaleString('vi-VN')} Xu`
        : `+${coins.toLocaleString('vi-VN')} Pet Xu`,
      shortLabel: v ? v.shortLabel : formatCompactXu(coins),
      isMilestone: Boolean(v),
      isGrandPrize,
    };
  });
};

export const getWeekMeta = (weekNumber = 1) => {
  const tierKey = weekNumber >= 3 ? 3 : weekNumber === 2 ? 2 : 1;
  const cfg = WEEKLY_TIER_CONFIG[tierKey];
  return {
    weekNumber,
    weekTier: cfg.weekTier,
    badge: weekNumber > 3 ? `Tuần ${weekNumber} • Hạng Thân Thiết (+35% Xu)` : cfg.badge,
    bonusText: cfg.bonusText,
  };
};

// Backwards-compatible export of Week 1 rewards
export const STREAK_REWARDS = getRewardsForWeek(1);

// Always compute YYYY-MM-DD strictly in Vietnam Time (UTC+7 / Asia/Ho_Chi_Minh)
const formatVietnamDateKey = (date) => {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const utcMs = date.getTime() + date.getTimezoneOffset() * 60000;
    const vnDate = new Date(utcMs + 7 * 3600000);
    const y = vnDate.getFullYear();
    const m = String(vnDate.getMonth() + 1).padStart(2, '0');
    const d = String(vnDate.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
};

export const getTodayDateKey = () => formatVietnamDateKey(new Date());

export const getYesterdayDateKey = () => {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return formatVietnamDateKey(d);
};

/**
 * Resolve a stable cross-device key for a user (prefers normalized email so login on phone/PC stays synced).
 */
export const resolveStreakUserKey = (userOrKey) => {
  if (!userOrKey) return 'guest';
  if (typeof userOrKey === 'string') return userOrKey.trim().toLowerCase() || 'guest';
  if (userOrKey.email) return String(userOrKey.email).trim().toLowerCase();
  if (userOrKey.id) return String(userOrKey.id).trim();
  return 'guest';
};

const getStorageKey = (userOrKey) => `${STORAGE_PREFIX}${resolveStreakUserKey(userOrKey)}`;

const DEFAULT_RAW_STATE = {
  currentStreak: 0,
  totalCheckIns: 0,
  coins: 0,
  vouchers: [],
  lastCheckInDate: null,
};

const notifyStreakUpdated = (userKey, state) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('petosory:streak-updated', { detail: { userId: userKey, state } })
    );
  }
};

const mapDbRowToRaw = (row) => ({
  currentStreak: Number(row.current_streak) || 0,
  totalCheckIns: Number(row.total_check_ins) || 0,
  coins: Number(row.coins) || 0,
  vouchers: Array.isArray(row.vouchers) ? row.vouchers : [],
  lastCheckInDate: row.last_check_in_date || null,
});

const pushStreakToCloud = async (userOrKey, rawState) => {
  const userKey = resolveStreakUserKey(userOrKey);
  if (!isSupabaseConfigured || !userKey || userKey === 'guest') return;

  const userObj = typeof userOrKey === 'object' && userOrKey ? userOrKey : null;
  try {
    const { error } = await supabase.from('user_streaks').upsert(
      {
        user_key: userKey,
        user_id: userObj?.id ? String(userObj.id) : null,
        user_email: userObj?.email
          ? String(userObj.email).trim().toLowerCase()
          : userKey.includes('@')
          ? userKey
          : null,
        current_streak: rawState.currentStreak || 0,
        total_check_ins: rawState.totalCheckIns || 0,
        coins: rawState.coins || 0,
        vouchers: Array.isArray(rawState.vouchers) ? rawState.vouchers : [],
        last_check_in_date: rawState.lastCheckInDate || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_key' }
    );
    if (error) {
      console.warn('Supabase user_streaks upsert warning:', error.message);
    }
  } catch (err) {
    console.warn('Supabase user_streaks sync skipped:', err?.message || err);
  }
};

/**
 * Fetch latest streak state from Supabase and reconcile with local cache.
 * Keeps streak, Pet Xu & unlocked vouchers synced across desktop and mobile devices.
 */
export const syncStreakFromCloud = async (userOrKey) => {
  const userKey = resolveStreakUserKey(userOrKey);
  const localState = getStreakState(userKey);
  if (!isSupabaseConfigured || !userKey || userKey === 'guest') {
    return localState;
  }

  try {
    const { data, error } = await supabase
      .from('user_streaks')
      .select('*')
      .eq('user_key', userKey)
      .maybeSingle();

    if (error) {
      console.warn('Supabase user_streaks fetch warning:', error.message);
      return localState;
    }

    const storageKey = getStorageKey(userKey);
    const localRaw = storage.get(storageKey, null);

    if (data) {
      const cloudRaw = mapDbRowToRaw(data);
      const localNewer =
        localRaw &&
        ((localRaw.lastCheckInDate || '') > (cloudRaw.lastCheckInDate || '') ||
          (localRaw.lastCheckInDate === cloudRaw.lastCheckInDate &&
            (localRaw.totalCheckIns || 0) > (cloudRaw.totalCheckIns || 0)));

      if (localNewer) {
        await pushStreakToCloud(userOrKey, localRaw);
        return getStreakState(userKey);
      }

      storage.set(storageKey, cloudRaw);
      const synced = getStreakState(userKey);
      notifyStreakUpdated(userKey, synced);
      return synced;
    }

    // No row in cloud yet: back up existing local progress if user already checked in
    if (localRaw && (localRaw.totalCheckIns > 0 || localRaw.coins > 0)) {
      await pushStreakToCloud(userOrKey, localRaw);
    }
  } catch (err) {
    console.warn('Supabase user_streaks fetch skipped:', err?.message || err);
  }

  return getStreakState(userKey);
};

export const getStreakState = (userOrKey) => {
  const userKey = resolveStreakUserKey(userOrKey);
  const key = getStorageKey(userKey);
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  let raw = storage.get(key, null);
  if (!raw) {
    const legacyV2 = storage.get(`${LEGACY_V2_PREFIX}${userKey}`, null);
    if (legacyV2 && legacyV2.currentStreak > 1) {
      raw = {
        currentStreak: 1,
        totalCheckIns: 1,
        coins: WEEKLY_TIER_CONFIG[1].coinsByDay[0],
        vouchers: [],
        lastCheckInDate: today,
      };
      storage.set(key, raw);
    } else {
      raw = DEFAULT_RAW_STATE;
    }
  }

  const claimedToday = raw.lastCheckInDate === today;
  const isConsecutive = claimedToday || raw.lastCheckInDate === yesterday;
  const streakBroken = Boolean(raw.lastCheckInDate && !isConsecutive && raw.currentStreak > 0);

  const effectiveStreak = isConsecutive ? raw.currentStreak : 0;

  // Determine which week cycle (1, 2, 3...) is currently displayed
  // If today is claimed on day 7, keep showing that completed week (7/7);
  // on the next day (day 8 unclaimed), advance to Week 2 (0/7 ready for Day 1)!
  let weekNumber = 1;
  let completedDaysInCycle = 0;

  if (effectiveStreak > 0) {
    if (claimedToday) {
      weekNumber = Math.floor((effectiveStreak - 1) / 7) + 1;
      const mod = effectiveStreak % 7;
      completedDaysInCycle = mod === 0 ? 7 : mod;
    } else {
      weekNumber = Math.floor(effectiveStreak / 7) + 1;
      completedDaysInCycle = effectiveStreak % 7;
    }
  }

  const weekRewards = getRewardsForWeek(weekNumber);
  const weekMeta = getWeekMeta(weekNumber);

  const nextDayIndex = claimedToday
    ? Math.min(7, completedDaysInCycle)
    : (completedDaysInCycle % 7) + 1;

  const nextReward = weekRewards.find((r) => r.day === nextDayIndex) || weekRewards[0];
  const flameTier = getFlameTier(effectiveStreak);
  const nextFlameMilestone = getNextFlameMilestone(effectiveStreak);

  return {
    currentStreak: effectiveStreak,
    weekNumber,
    weekMeta,
    weekRewards,
    completedDaysInCycle,
    nextDayIndex,
    totalCheckIns: raw.totalCheckIns || 0,
    coins: raw.coins || 0,
    vouchers: Array.isArray(raw.vouchers) ? raw.vouchers : [],
    lastCheckInDate: raw.lastCheckInDate || null,
    claimedToday,
    streakBroken,
    nextReward,
    flameTier,
    nextFlameMilestone,
  };
};

const applyClaim = (userId, { forceNextDay = false, overrideStreak = null } = {}) => {
  const key = getStorageKey(userId);
  const raw = storage.get(key, DEFAULT_RAW_STATE) || DEFAULT_RAW_STATE;
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();

  if (!forceNextDay && overrideStreak === null && raw.lastCheckInDate === today) {
    return {
      alreadyClaimed: true,
      state: getStreakState(userId),
      reward: null,
    };
  }

  const keepStreak =
    forceNextDay || raw.lastCheckInDate === yesterday || raw.lastCheckInDate === today;
  const nextStreak =
    overrideStreak !== null
      ? Math.max(1, overrideStreak)
      : keepStreak
      ? (raw.currentStreak || 0) + 1
      : 1;

  const weekNumber = Math.floor((nextStreak - 1) / 7) + 1;
  const dayInCycle = ((nextStreak - 1) % 7) + 1;
  const weekRewards = getRewardsForWeek(weekNumber);
  const reward = weekRewards.find((r) => r.day === dayInCycle) || weekRewards[0];

  const updatedVouchers = Array.isArray(raw.vouchers) ? [...raw.vouchers] : [];
  if (reward.voucher) {
    const existingIdx = updatedVouchers.findIndex((v) => v.code === reward.voucher.code);
    if (existingIdx === -1) {
      updatedVouchers.unshift({
        ...reward.voucher,
        earnedAt: today,
        dayUnlocked: dayInCycle,
        weekUnlocked: weekNumber,
        quantity: 1,
      });
    } else {
      updatedVouchers[existingIdx] = {
        ...updatedVouchers[existingIdx],
        earnedAt: today,
        quantity: (updatedVouchers[existingIdx].quantity || 1) + 1,
      };
    }
  }

  const nextRaw = {
    currentStreak: nextStreak,
    totalCheckIns: Math.max((raw.totalCheckIns || 0) + 1, nextStreak),
    coins: (raw.coins || 0) + reward.coins,
    vouchers: updatedVouchers,
    lastCheckInDate: today,
  };

  storage.set(key, nextRaw);
  const computed = getStreakState(userId);
  notifyStreakUpdated(resolveStreakUserKey(userId), computed);
  pushStreakToCloud(userId, nextRaw);

  return {
    alreadyClaimed: false,
    state: computed,
    reward,
    dayInCycle,
    weekNumber,
  };
};

export const claimDailyCheckIn = (userOrKey) => applyClaim(userOrKey);

export const simulateNextDayCheckIn = (userOrKey) => applyClaim(userOrKey, { forceNextDay: true });

export const jumpToStreakMilestoneDemo = (userOrKey, targetStreak) =>
  applyClaim(userOrKey, { forceNextDay: true, overrideStreak: targetStreak });

export const resetStreakDemo = (userOrKey) => {
  const key = getStorageKey(userOrKey);
  storage.set(key, DEFAULT_RAW_STATE);
  const computed = getStreakState(userOrKey);
  notifyStreakUpdated(resolveStreakUserKey(userOrKey), computed);
  pushStreakToCloud(userOrKey, DEFAULT_RAW_STATE);
  return computed;
};

export const spendStreakCoins = (userOrKey, amountToSpend) => {
  const key = getStorageKey(userOrKey);
  const raw = storage.get(key, DEFAULT_RAW_STATE) || DEFAULT_RAW_STATE;
  const safeSpend = Math.max(0, Math.min(raw.coins || 0, Math.floor(amountToSpend)));
  const nextRaw = {
    ...raw,
    coins: (raw.coins || 0) - safeSpend,
  };
  storage.set(key, nextRaw);
  const computed = getStreakState(userOrKey);
  notifyStreakUpdated(resolveStreakUserKey(userOrKey), computed);
  pushStreakToCloud(userOrKey, nextRaw);
  return { spent: safeSpend, state: computed };
};

export const findStreakVoucherByCode = (code) => {
  const clean = (code || '').trim().toUpperCase();
  for (const tierKey of [1, 2, 3]) {
    const vouchers = WEEKLY_TIER_CONFIG[tierKey].vouchersByDay;
    for (const dayKey of Object.keys(vouchers)) {
      if (vouchers[dayKey].code === clean) {
        return vouchers[dayKey];
      }
    }
  }
  return null;
};

export const streakService = {
  FLAME_TIERS,
  STREAK_REWARDS,
  COIN_VALUE_VND,
  resolveStreakUserKey,
  getFlameTier,
  getNextFlameMilestone,
  getRewardsForWeek,
  getWeekMeta,
  getStreakState,
  syncStreakFromCloud,
  claimDailyCheckIn,
  simulateNextDayCheckIn,
  jumpToStreakMilestoneDemo,
  resetStreakDemo,
  spendStreakCoins,
  findStreakVoucherByCode,
};

export default streakService;
