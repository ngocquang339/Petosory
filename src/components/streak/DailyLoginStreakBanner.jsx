import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  Coins,
  Copy,
  Flame,
  Gift,
  LogIn,
  ShoppingBag,
  Sparkles,
  Ticket,
  Trophy,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCart } from '@/features/cart/hooks/useCart';
import {
  COIN_VALUE_VND,
  formatVoucherDateVi,
  getFlameTier,
  getStreakState,
  syncStreakFromCloud,
  claimDailyCheckIn,
} from '@/features/spa/services/streakService';
import {
  playCoinRewardSound,
  playCelebrationFanfareSound,
  playFlameEvolutionSound,
} from '@/shared/utils/soundEffects';
import AnimatedStreakFlame from './AnimatedStreakFlame';
import RewardBurstCanvas from './RewardBurstCanvas';
import FlameEvolutionModal from './FlameEvolutionModal';

const formatXu = (num) => Number(num || 0).toLocaleString('vi-VN');

export const DailyLoginStreakBanner = () => {
  const { user } = useAuth();
  const { applyPromoCode, items } = useCart();
  const navigate = useNavigate();

  const [streakState, setStreakState] = useState(() => getStreakState(user));
  const [displayedCoins, setDisplayedCoins] = useState(() => getStreakState(user).coins);
  const [burstKey, setBurstKey] = useState(0);
  const [burstIsGrand, setBurstIsGrand] = useState(false);
  const [celebrateFlame, setCelebrateFlame] = useState(0);
  const [justClaimedDay, setJustClaimedDay] = useState(null);
  const [floatingReward, setFloatingReward] = useState(null);
  const [showWallet, setShowWallet] = useState(false);
  const [copiedCode, setCopiedCode] = useState(null);
  const [appliedNotice, setAppliedNotice] = useState(null);
  const [evolutionModal, setEvolutionModal] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('petosory_streak_sound') !== 'off';
    } catch {
      return true;
    }
  });

  const prevCoinsRef = useRef(streakState.coins);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('petosory_streak_sound', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      if (next) playCoinRewardSound();
      return next;
    });
  };

  // Sync state from local cache + Supabase Cloud when user signs in or switches device
  useEffect(() => {
    let active = true;
    const syncLocal = () => {
      if (!active) return;
      setStreakState(getStreakState(user));
    };
    syncLocal();

    if (user) {
      syncStreakFromCloud(user).then((cloudState) => {
        if (active && cloudState) {
          setStreakState(cloudState);
        }
      });
    }

    window.addEventListener('petosory:streak-updated', syncLocal);
    return () => {
      active = false;
      window.removeEventListener('petosory:streak-updated', syncLocal);
    };
  }, [user]);

  // Smooth count-up animation for Pet Xu wallet balance
  useEffect(() => {
    const from = prevCoinsRef.current;
    const to = streakState.coins;
    if (from === to) {
      setDisplayedCoins(to);
      return;
    }

    const duration = 650;
    const start = performance.now();
    let rafId;

    const animateCoins = (now) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedCoins(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(animateCoins);
      } else {
        prevCoinsRef.current = to;
      }
    };

    rafId = requestAnimationFrame(animateCoins);
    return () => cancelAnimationFrame(rafId);
  }, [streakState.coins]);

  const triggerClaimCelebration = (res, { prevTier = null, forceEvolution = false } = {}) => {
    if (!res || res.alreadyClaimed || !res.reward) return;
    const nextTier = res.state.flameTier;
    const tierChanged = Boolean(
      prevTier && nextTier && prevTier.id !== nextTier.id && res.state.currentStreak > 0
    );
    const shouldShowEvolution = tierChanged || forceEvolution;
    const isMilestone = Boolean(res.reward.isGrandPrize || res.reward.voucher || shouldShowEvolution);

    if (soundEnabled) {
      if (shouldShowEvolution) {
        playFlameEvolutionSound();
      } else if (isMilestone) {
        playCelebrationFanfareSound(Boolean(res.reward.isGrandPrize));
      } else {
        playCoinRewardSound();
      }
    }

    if (shouldShowEvolution && nextTier) {
      const naturalFrom =
        prevTier && prevTier.id !== nextTier.id
          ? prevTier
          : getFlameTier(Math.max(0, res.state.currentStreak - 1));
      setEvolutionModal({
        fromTier: naturalFrom,
        toTier: nextTier,
        streak: res.state.currentStreak,
      });
    }

    setStreakState(res.state);
    setBurstIsGrand(isMilestone);
    setBurstKey((k) => k + 1);
    setCelebrateFlame((c) => c + 1);
    setJustClaimedDay(res.dayInCycle);
    setFloatingReward({
      key: Date.now(),
      day: res.dayInCycle,
      text: res.reward.voucher
        ? `+${formatXu(res.reward.coins)} Xu & ${res.reward.voucher.code}!`
        : `+${formatXu(res.reward.coins)} Pet Xu!`,
      isVoucher: Boolean(res.reward.voucher),
    });

    if (res.reward.voucher) {
      setShowWallet(true);
    }

    setTimeout(() => {
      setJustClaimedDay(null);
    }, 1500);
  };

  const handleCheckInToday = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const prevTier = streakState.flameTier;
    const res = claimDailyCheckIn(user);
    triggerClaimCelebration(res, { prevTier });
  };

  const handleCopyCode = (code) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleUseVoucherNow = (voucher) => {
    const code = typeof voucher === 'string' ? voucher : voucher?.code;
    const isBooking =
      typeof voucher === 'object' &&
      (voucher?.voucherCategory === 'booking' || voucher?.voucher_category === 'booking');

    if (isBooking) {
      setAppliedNotice(`Voucher đặt lịch ${code} sẵn sàng — đang chuyển tới Bản đồ Spa & Thú y!`);
      setTimeout(() => {
        setAppliedNotice(null);
        navigate('/map');
      }, 650);
      return;
    }

    const res = applyPromoCode(code);
    setAppliedNotice(res.message);
    setTimeout(() => {
      setAppliedNotice(null);
      navigate(items.length > 0 ? '/cart' : '/shop');
    }, 850);
  };

  const { flameTier, weekRewards, weekMeta, nextFlameMilestone } = streakState;
  const progressPercent = Math.min(100, Math.round((streakState.completedDaysInCycle / 7) * 100));
  const grandVoucher = weekRewards[6]?.voucher;

  return (
    <section
      aria-label="Chuỗi đăng nhập nhận thưởng mỗi ngày"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-2"
    >
      <div className="relative overflow-hidden rounded-3xl border border-orange-200/90 dark:border-orange-500/30 bg-gradient-to-br from-white via-orange-50/55 to-amber-50/65 dark:from-[#131c2e] dark:via-[#171d2f] dark:to-[#1d1726] shadow-lg shadow-orange-500/10 dark:shadow-black/40 p-4 sm:p-6">
        {/* 60fps Confetti & Coin Burst Overlay */}
        <RewardBurstCanvas burstKey={burstKey} isGrand={burstIsGrand} />

        {/* Dynamic Ambient Glow tinted by current Flame Tier */}
        <div
          aria-hidden="true"
          style={{ backgroundColor: flameTier.glow }}
          className="pointer-events-none absolute -top-24 -right-16 w-64 h-64 rounded-full opacity-15 blur-3xl transition-colors duration-500"
        />

        {/* TOP ROW: Evolving Flame + Streak Info + Wallet & CTA */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Flame + Streak Info */}
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div
              className={`relative flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br border shrink-0 shadow-inner transition-all duration-500 ${flameTier.boxBg}`}
            >
              <AnimatedStreakFlame
                streak={streakState.currentStreak}
                celebrateTrigger={celebrateFlame}
                size={52}
              />
              {streakState.currentStreak > 0 && (
                <span
                  key={streakState.currentStreak}
                  className={`streak-pop-stamp absolute -bottom-1.5 -right-1.5 min-w-[26px] h-6 px-1.5 rounded-full bg-gradient-to-r ${flameTier.badgeBg} text-white text-[11px] font-black flex items-center justify-center shadow-md border-2 border-white dark:border-[#131c2e]`}
                >
                  {streakState.currentStreak}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wide transition-colors ${flameTier.pillClass}`}
                >
                  <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>
                    {streakState.currentStreak > 0
                      ? `Chuỗi ${streakState.currentStreak} ngày`
                      : 'Điểm danh giữ chuỗi mỗi ngày'}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-500/12 text-orange-700 dark:text-orange-300 text-[11px] font-bold">
                  {weekMeta.badge}
                </span>

                {streakState.claimedToday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>Đã nhận hôm nay</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Pet Xu Balance + Sound Toggle + Vouchers Toggle + Primary CTA */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Animated Pet Xu Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/85 border border-amber-300/80 dark:border-amber-500/40 shadow-xs">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-xs shrink-0">
                <Coins className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Pet Xu giảm giá
                </span>
                <span className="text-sm font-black text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatXu(displayedCoins)} Xu
                </span>
              </div>
            </div>

            {/* Sound Toggle Button */}
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Tắt âm thanh nhận thưởng' : 'Bật âm thanh nhận thưởng'}
              title={soundEnabled ? 'Đang bật âm thanh nhận thưởng' : 'Đang tắt âm thanh nhận thưởng'}
              className="w-11 h-11 rounded-2xl bg-white/95 dark:bg-slate-900/85 hover:bg-orange-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-orange-500" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
              )}
            </button>

            {/* Vouchers Wallet Toggle Button */}
            <button
              type="button"
              onClick={() => setShowWallet((prev) => !prev)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-slate-900/85 hover:bg-orange-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
            >
              <Ticket className="w-4 h-4 text-orange-500 shrink-0" aria-hidden="true" />
              <span>Kho Voucher ({streakState.vouchers.length})</span>
              {showWallet ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              )}
            </button>

            {/* Primary Check-in CTA */}
            {!user ? (
              <Link
                to="/login"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-orange-500/25 transition-all active:scale-95 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đăng nhập điểm danh</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleCheckInToday}
                disabled={streakState.claimedToday}
                className={`relative overflow-hidden min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold transition-all cursor-pointer ${
                  streakState.claimedToday
                    ? 'bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 cursor-default'
                    : 'streak-shimmer-bar bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-rose-500 text-white shadow-lg shadow-orange-500/30 active:scale-95'
                }`}
              >
                {streakState.claimedToday ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Đã điểm danh hôm nay</span>
                  </>
                ) : (
                  <>
                    <Gift className="w-4 h-4 shrink-0 streak-gift-wobble" aria-hidden="true" />
                    <span>Điểm danh nhận quà ngay</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* PROGRESS BAR WITH DYNAMIC FLAME TIER GRADIENT */}
        <div className="relative z-10 mt-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <span className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />
              <span>
                Tiến trình Tuần {streakState.weekNumber}: {streakState.completedDaysInCycle}/7 ngày
                {weekMeta.bonusText ? ` • ${weekMeta.bonusText}` : ''}
              </span>
            </span>
            <span className="text-orange-600 dark:text-orange-400">
              {progressPercent === 100
                ? `Đã mở khóa ${grandVoucher?.title || 'Siêu Voucher'}! Sang ngày mai nâng lên Tuần ${
                    streakState.weekNumber + 1
                  }`
                : `Còn ${7 - streakState.completedDaysInCycle} ngày tới ${
                    grandVoucher?.title || 'Siêu Voucher'
                  }`}
            </span>
          </div>

          <div className="relative h-3 w-full rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden p-0.5">
            <div
              style={{
                width: `${Math.max(progressPercent, streakState.completedDaysInCycle > 0 ? 8 : 0)}%`,
                transition: 'width 650ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
              className={`relative h-full rounded-full bg-gradient-to-r ${flameTier.barGradient} overflow-hidden streak-shimmer-bar`}
            />
          </div>
        </div>

        {/* 7-DAY INTERACTIVE REWARD LADDER (Adapts automatically for Week 1, Week 2, Week 3+) */}
        <div className="relative z-10 mt-4 grid grid-cols-4 sm:grid-cols-7 gap-2 sm:gap-2.5">
          {weekRewards.map((item) => {
            const isCompleted = item.day <= streakState.completedDaysInCycle;
            const isTodayTarget = !streakState.claimedToday && item.day === streakState.nextDayIndex;
            const isJustClaimed = justClaimedDay === item.day;
            const isVoucherDay = Boolean(item.voucher);

            return (
              <button
                key={`${streakState.weekNumber}-${item.day}`}
                type="button"
                disabled={!isTodayTarget}
                onClick={isTodayTarget ? handleCheckInToday : undefined}
                className={`relative p-2.5 rounded-2xl border text-center transition-all flex flex-col items-center justify-between gap-1.5 ${
                  isCompleted
                    ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-400/70 dark:border-emerald-500/50'
                    : isTodayTarget
                    ? 'bg-white dark:bg-[#1a253a] border-2 border-orange-500 shadow-md shadow-orange-500/20 hover:-translate-y-0.5 cursor-pointer'
                    : item.isGrandPrize
                    ? 'bg-amber-50/80 dark:bg-amber-950/25 border-amber-300/80 dark:border-amber-500/40 opacity-90'
                    : 'bg-white/75 dark:bg-slate-900/55 border-slate-200/80 dark:border-slate-800 opacity-85'
                } ${item.day === 7 ? 'col-span-2 sm:col-span-1' : ''}`}
              >
                {/* Floating "+Xu / +Voucher" Toast Pop-up right on the claimed card */}
                {floatingReward && floatingReward.day === item.day && (
                  <span
                    key={floatingReward.key}
                    className={`streak-float-reward pointer-events-none absolute -top-2 left-1/2 z-40 whitespace-nowrap px-2.5 py-1 rounded-full text-[10px] font-black text-white shadow-lg ${
                      floatingReward.isVoucher
                        ? 'bg-gradient-to-r from-rose-500 to-orange-500'
                        : 'bg-gradient-to-r from-amber-500 to-orange-500'
                    }`}
                  >
                    {floatingReward.text}
                  </span>
                )}

                {/* Top Tag */}
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider ${
                    isTodayTarget
                      ? 'text-orange-600 dark:text-orange-400'
                      : isCompleted
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {isTodayTarget ? 'Hôm nay' : `Ngày ${item.day}`}
                </span>

                {/* Icon Badge */}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform ${
                    isCompleted
                      ? `bg-emerald-500 text-white shadow-xs ${isJustClaimed ? 'streak-pop-stamp' : ''}`
                      : isTodayTarget
                      ? 'bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-sm streak-gift-wobble'
                      : item.isGrandPrize
                      ? 'bg-gradient-to-br from-amber-400 to-rose-500 text-white'
                      : isVoucherDay
                      ? 'bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                      : 'bg-amber-100/80 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                  ) : item.isGrandPrize ? (
                    <Trophy className="w-4 h-4" aria-hidden="true" />
                  ) : isVoucherDay ? (
                    <Ticket className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Coins className="w-4 h-4" aria-hidden="true" />
                  )}
                </div>

                {/* Reward Text */}
                <span
                  className={`text-[11px] font-extrabold leading-tight ${
                    isCompleted
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : item.isGrandPrize
                      ? 'text-rose-600 dark:text-amber-300'
                      : isVoucherDay && item.voucher?.voucherCategory === 'booking'
                      ? 'text-violet-600 dark:text-violet-300'
                      : isVoucherDay
                      ? 'text-orange-600 dark:text-orange-300'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {item.shortLabel}
                </span>

                {isVoucherDay && (
                  <span
                    data-testid={`streak-day-${item.day}-category-${item.voucher?.voucherCategory || 'shop'}`}
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-tight ${
                      item.voucher?.voucherCategory === 'booking'
                        ? 'bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300'
                        : 'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300'
                    }`}
                  >
                    {item.voucher?.voucherCategory === 'booking' ? 'Đặt lịch' : 'Mua hàng'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* EXPANDABLE VOUCHER & XU WALLET TRAY */}
        {showWallet && (
          <div className="relative z-10 mt-4 pt-4 border-t border-orange-200/70 dark:border-slate-700/80 space-y-3 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <Ticket className="w-4 h-4 text-orange-500" aria-hidden="true" />
                <span>Voucher & Pet Xu đã mở khóa</span>
              </h3>
              <Link
                to="/cart"
                className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Dùng Pet Xu tại Giỏ hàng &amp; Đặt lịch</span>
              </Link>
            </div>

            {appliedNotice && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                {appliedNotice}
              </div>
            )}

            {streakState.vouchers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-white/70 dark:bg-slate-900/50 rounded-2xl p-3 border border-dashed border-slate-300 dark:border-slate-700">
                Bạn chưa mở khóa Voucher nào. Hãy giữ chuỗi tới <strong>Ngày 3</strong>,{' '}
                <strong>Ngày 5</strong> và <strong>Ngày 7</strong> để nhận Voucher (Tuần 2 &amp; Tuần 3+ quà tự động nâng cấp)!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {streakState.vouchers.map((v) => {
                  const isOutdated = v.status === 'outdated';
                  const isUsed = v.status === 'used';
                  const isInactive = isOutdated || isUsed;
                  const isBookingVoucher =
                    v.voucherCategory === 'booking' || v.voucher_category === 'booking';

                  return (
                    <div
                      key={v.id || v.code}
                      data-testid={`wallet-voucher-${v.status || 'active'}-${v.code}`}
                      className={`p-3 rounded-2xl border flex flex-col justify-between gap-2.5 shadow-xs transition-all ${
                        isInactive
                          ? 'bg-slate-100/80 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700/80 opacity-60 grayscale'
                          : isBookingVoucher
                          ? 'bg-white dark:bg-slate-900/90 border-violet-200 dark:border-violet-500/35'
                          : 'bg-white dark:bg-slate-900/90 border-orange-200 dark:border-orange-500/35'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md font-mono text-xs font-black ${
                                isInactive
                                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 line-through'
                                  : isBookingVoucher
                                  ? 'bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300'
                                  : 'bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {v.code}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                isBookingVoucher
                                  ? 'bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300'
                                  : 'bg-orange-100 dark:bg-orange-950/70 text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {isBookingVoucher ? 'Đặt lịch' : 'Mua hàng'}
                            </span>
                          </div>
                          {isOutdated ? (
                            <span
                              data-testid={`wallet-voucher-badge-outdated-${v.code}`}
                              className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300 text-[10px] font-extrabold uppercase"
                            >
                              Hết hạn
                            </span>
                          ) : isUsed ? (
                            <span
                              data-testid={`wallet-voucher-badge-used-${v.code}`}
                              className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-extrabold uppercase"
                            >
                              Đã dùng
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              Tuần {v.weekUnlocked || 1}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white mt-1.5">
                          {v.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{v.desc}</p>
                        {v.expiresAt && (
                          <p
                            className={`text-[10px] mt-1 font-semibold ${
                              isOutdated
                                ? 'text-rose-500 dark:text-rose-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            HSD: {formatVoucherDateVi(v.expiresAt)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isInactive}
                          onClick={() => handleCopyCode(v.code)}
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {copiedCode === v.code ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={isInactive}
                          onClick={() => handleUseVoucherNow(v)}
                          className={`flex-1 py-1.5 px-2.5 rounded-xl text-white text-[11px] font-bold cursor-pointer transition-colors disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed ${
                            isBookingVoucher
                              ? 'bg-violet-600 hover:bg-violet-700'
                              : 'bg-orange-500 hover:bg-orange-600'
                          }`}
                        >
                          {isOutdated
                            ? 'Hết hạn'
                            : isUsed
                            ? 'Đã dùng'
                            : isBookingVoucher
                            ? 'Đặt lịch ngay'
                            : 'Dùng ngay'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* FOOTER STRIP: Clean Conversion Info */}
        <div className="relative z-10 mt-3.5 pt-2.5 border-t border-orange-200/50 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Quy đổi: <strong className="text-slate-700 dark:text-slate-200">1 Pet Xu = {COIN_VALUE_VND}₫</strong> • Tuần 2 (+20% Xu), Tuần 3+ (+35% Xu)
          </span>
        </div>
      </div>

      {/* Center-Screen Huge Flame Color-Morphing Celebration Modal */}
      <FlameEvolutionModal
        isOpen={Boolean(evolutionModal)}
        fromTier={evolutionModal?.fromTier}
        toTier={evolutionModal?.toTier}
        streak={evolutionModal?.streak || streakState.currentStreak}
        onClose={() => setEvolutionModal(null)}
      />
    </section>
  );
};

export default DailyLoginStreakBanner;
