import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  Truck,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  Banknote,
  QrCode,
  Wallet,
  Lock,
  LogIn,
  UserPlus,
  Loader2,
  AlertTriangle,
  WifiOff,
  MapPin,
  RefreshCw,
  Building2,
  PackageCheck,
} from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { orderService } from '../services/orderService';
import { ecosystemService, CLICK_COLLECT_PURPOSES } from '../services/ecosystemService';
import {
  COIN_VALUE_VND,
  spendStreakCoins,
  validateUserVoucher,
  markUserVoucherUsed,
} from '../services/streakService';
import { SHIPPING_REGIONS, calculateRegionShippingFee } from '../utils/constants';
import { formatCurrency } from '../utils/helpers';
import { validateCheckoutForm } from '../utils/validators';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Modal from '../components/common/Modal';
import ShippingAddressBook from '../components/common/ShippingAddressBook';
import VietQrPaymentBox from '../components/checkout/VietQrPaymentBox';

const COMPLETED_CHECKOUT_KEY = 'petosory_last_completed_checkout';

const DEFAULT_SPA_BRANCHES = [
  {
    id: 'real-pethealth-tqd',
    name: 'Bệnh viện Thú y PetHealth – 55 Trần Quang Diệu',
    address: '55 Trần Quang Diệu, Ô Chợ Dừa, Đống Đa, Hà Nội',
  },
  {
    id: 'real-2vet-caug',
    name: 'Hệ thống Thú y 2Vet – 335 Kim Mã',
    address: '335 Kim Mã, Ngọc Khánh, Ba Đình, Hà Nội',
  },
  {
    id: 'real-petmart-langha',
    name: 'Pet Mart Spa & Grooming – 3 Đại Cồ Việt',
    address: '3 Đại Cồ Việt, Cầu Dền, Hai Bà Trưng, Hà Nội',
  },
];

const generateIdempotencyKey = () =>
  `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const playPaymentSuccessChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 pleasant triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.1;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
  } catch {
    // ignore if browser blocks autoplay audio
  }
};

export const CheckoutPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isBuyNowMode = searchParams.get('mode') === 'buynow';

  const {
    selectedItems,
    buyNowItem,
    clearBuyNow,
    removeItemsByIds,
    updateItemPrices,
    promoDiscount,
    promoCode,
    coinsDiscount,
  } = useCart();
  const { user, isAuthenticated, loading: authLoading, logout } = useAuth();

  // Active items to purchase (TC03: Buy Now isolated from cart; TC06: only selected cart items)
  const checkoutItems = useMemo(
    () => (isBuyNowMode ? (buyNowItem ? [buyNowItem] : []) : selectedItems),
    [isBuyNowMode, buyNowItem, selectedItems]
  );

  const [formData, setFormData] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: '',
    note: 'Giao giờ hành chính, gọi trước khi giao',
  });

  // TC16: Dynamic shipping region
  const [shippingRegion, setShippingRegion] = useState('hanoi_inner');
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState(null);
  // Click & Collect / Boarding Supply delivery mode
  const [deliveryMode, setDeliveryMode] = useState('HOME'); // 'HOME' | 'SPA_COLLECT'

  const [spaBranches, setSpaBranches] = useState(DEFAULT_SPA_BRANCHES);
  const [ccSpaId, setCcSpaId] = useState(DEFAULT_SPA_BRANCHES[0].id);
  const [ccPurpose, setCcPurpose] = useState('COLLECT_AT_SPA');
  const [ccBookingCode, setCcBookingCode] = useState('SPA-0001');
  const [ccPetName, setCcPetName] = useState('Mochi');
  const savedHomeAddressRef = useRef('');

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [errors, setErrors] = useState({});

  const handleSelectSavedAddress = React.useCallback((addr, detectedRegion) => {
    if (!addr) {
      setSelectedSavedAddressId(null);
      setFormData((prev) => ({ ...prev, address: '' }));
      return;
    }
    setSelectedSavedAddressId(addr.id);
    setFormData((prev) => ({
      ...prev,
      fullName: addr.recipientName || prev.fullName,
      phone: addr.phone || prev.phone,
      address: addr.fullAddress || prev.address,
    }));
    if (detectedRegion) setShippingRegion(detectedRegion);
    setErrors((prev) => ({ ...prev, fullName: null, phone: null, address: null }));
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // Structured checkout alerts (TC11, TC12, TC13, TC18, TC24, TC29)
  const [checkoutError, setCheckoutError] = useState(null); // { code, message, requireRelogin }
  const [priceChangePrompt, setPriceChangePrompt] = useState(null); // { message, changedItems }

  // TC20, TC21, TC22: Online Payment Gateway Modal state
  const [pendingPaymentOrder, setPendingPaymentOrder] = useState(null);
  const [paymentSuccessOrder, setPaymentSuccessOrder] = useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [qrCountdown, setQrCountdown] = useState(900); // 15 minutes stock hold
  const [draftOrderCode] = useState(() => `PET${String(Date.now()).slice(-6)}`);
  const autoRedirectTimerRef = useRef(null);

  const pendingOrderId = pendingPaymentOrder?.id || null;
  useEffect(() => {
    if (!pendingOrderId) return;
    const timer = setInterval(() => {
      setQrCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [pendingOrderId]);

  // Auto-poll Backend every 2.5s while QR Modal is open to detect real SePay / MB Bank incoming transfer
  useEffect(() => {
    if (!pendingOrderId) return;
    let cancelled = false;
    let inFlight = false;

    const pollOnce = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const res = await orderService.checkOrderPaymentStatus(pendingOrderId);
        if (cancelled || !res) return;

        if (res.lastPaymentError) {
          setPaymentError(res.lastPaymentError);
        }

        if (res.paid && res.order) {
          // Immediately close QR modal, chime, show Paid Success confirmation & auto-redirect!
          setPendingPaymentOrder(null);
          setPaymentError('');
          setPaymentSuccessOrder(res.order);
          playPaymentSuccessChime();
        }
      } catch {
        // Silent retry on next interval
      } finally {
        inFlight = false;
      }
    };

    const pollTimer = setInterval(pollOnce, 2500);
    return () => {
      cancelled = true;
      clearInterval(pollTimer);
    };
  }, [pendingOrderId]);

  useEffect(() => {
    return () => {
      if (autoRedirectTimerRef.current) clearTimeout(autoRedirectTimerRef.current);
    };
  }, []);

  // TC23 & TC10: Stable idempotency key per checkout attempt & synchronous double-click lock
  const idempotencyKeyRef = useRef(generateIdempotencyKey());
  const submitLockRef = useRef(false);
  const justSubmittedRef = useRef(false);

  // TC25: Prevent re-entering submitted Checkout via browser Back button (runs on mount only)
  useEffect(() => {
    if (justSubmittedRef.current) return;
    try {
      const completedId = sessionStorage.getItem(COMPLETED_CHECKOUT_KEY);
      if (completedId && checkoutItems.length === 0) {
        sessionStorage.removeItem(COMPLETED_CHECKOUT_KEY);
        navigate(`/orders/${completedId}`, { replace: true });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || '',
        phone: prev.phone || user.phone || '',
        address: prev.address || user.address || '',
      }));
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    fetch('/api/spas')
      .then((r) => (r.ok ? r.json() : null))
      .then((list) => {
        if (!active || !Array.isArray(list) || list.length === 0) return;
        const normalized = list
          .filter((s) => s && s.id && s.name && s.address)
          .slice(0, 8)
          .map((s) => ({ id: s.id, name: s.name, address: s.address }));
        if (normalized.length > 0) {
          setSpaBranches(normalized);
          setCcSpaId((prev) => (normalized.some((x) => x.id === prev) ? prev : normalized[0].id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const selectedSpaBranch = useMemo(
    () => spaBranches.find((s) => s.id === ccSpaId) || spaBranches[0] || DEFAULT_SPA_BRANCHES[0],
    [spaBranches, ccSpaId]
  );

  const handleSelectDeliveryMode = (mode) => {
    if (mode === deliveryMode) return;
    setDeliveryMode(mode);
    if (mode === 'SPA_COLLECT') {
      if (formData.address && !spaBranches.some((s) => s.address === formData.address)) {
        savedHomeAddressRef.current = formData.address;
      }
      setFormData((prev) => ({
        ...prev,
        address: selectedSpaBranch.address,
      }));
      if (errors.address) setErrors((prev) => ({ ...prev, address: null }));
    } else {
      setFormData((prev) => ({
        ...prev,
        address: savedHomeAddressRef.current || user?.address || '',
      }));
    }
  };

  const handleSelectSpaBranch = (nextSpaId) => {
    setCcSpaId(nextSpaId);
    const nextSpa = spaBranches.find((s) => s.id === nextSpaId) || selectedSpaBranch;
    if (deliveryMode === 'SPA_COLLECT' && nextSpa) {
      setFormData((prev) => ({ ...prev, address: nextSpa.address }));
    }
  };

  const subtotal = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [checkoutItems]
  );

  const activePromoDiscount = isBuyNowMode ? 0 : promoDiscount;
  const activePromoCode = isBuyNowMode ? '' : promoCode;
  const activeCoinsDiscount = isBuyNowMode ? 0 : coinsDiscount;

  const shippingFee = calculateRegionShippingFee(shippingRegion, subtotal);
  const effectiveCoinsDiscount = Math.min(
    activeCoinsDiscount,
    Math.max(0, subtotal + shippingFee - activePromoDiscount)
  );
  const finalTotal = Math.max(
    0,
    subtotal + shippingFee - activePromoDiscount - effectiveCoinsDiscount
  );

  const handleGateGoogleLogin = async () => {
    setAuthError('');
    setGoogleLoading(true);
    try {
      const target = isBuyNowMode ? '/checkout?mode=buynow' : '/checkout';
      sessionStorage.setItem('petosory_post_auth_redirect', target);
      await authService.signInWithGoogleOAuth();
    } catch (err) {
      setAuthError(err.message || 'Không thể kết nối Google lúc này.');
      setGoogleLoading(false);
    }
  };

  const finalizePostOrderSuccess = (createdOrder) => {
    justSubmittedRef.current = true;
    if (effectiveCoinsDiscount > 0) {
      spendStreakCoins(user, Math.ceil(effectiveCoinsDiscount / COIN_VALUE_VND));
    }
    if (activePromoCode) {
      markUserVoucherUsed(user, activePromoCode, createdOrder?.id || null);
    }
    if (isBuyNowMode) {
      clearBuyNow();
    } else {
      // TC06: Remove ONLY purchased items, leaving unchecked items in cart!
      removeItemsByIds(checkoutItems.map((i) => i.id));
    }
    try {
      sessionStorage.setItem(COMPLETED_CHECKOUT_KEY, createdOrder.id);
    } catch {
      // ignore
    }
    // TC25: replace: true prevents Back button from returning to submitted checkout form
    navigate(`/orders/${createdOrder.id}?new=true`, { replace: true });
  };

  // Auto-redirect to order detail 2.4s after showing the Payment Success confirmation modal
  useEffect(() => {
    if (!paymentSuccessOrder) return;
    autoRedirectTimerRef.current = setTimeout(() => {
      const targetOrder = paymentSuccessOrder;
      setPaymentSuccessOrder(null);
      finalizePostOrderSuccess(targetOrder);
    }, 2400);
    return () => {
      if (autoRedirectTimerRef.current) clearTimeout(autoRedirectTimerRef.current);
    };
  }, [paymentSuccessOrder]);

  if (authLoading) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <Loader2 className="w-7 h-7 animate-spin text-orange-500 mx-auto" />
      </div>
    );
  }

  // Block Guest direct access to /checkout — require login or registration first
  if (!isAuthenticated) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-orange-100 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Đăng nhập để thanh toán đơn hàng
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Vui lòng đăng nhập hoặc đăng ký tài khoản để gắn đơn hàng vào hồ sơ của bạn, theo dõi
              vận đơn và sử dụng <strong>Pet Xu / Voucher cá nhân</strong>. Giỏ hàng hiện tại vẫn được giữ nguyên.
            </p>
          </div>

          {authError && <p className="text-xs text-rose-500 font-semibold">{authError}</p>}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGateGoogleLogin}
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-700/70 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-70"
            >
              {googleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span>Đang chuyển tới Google...</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Đăng nhập nhanh bằng Google</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                icon={LogIn}
                onClick={() =>
                  navigate('/login', {
                    state: {
                      from: isBuyNowMode ? '/checkout?mode=buynow' : '/checkout',
                      reason: 'checkout',
                    },
                  })
                }
              >
                Đăng nhập
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                icon={UserPlus}
                onClick={() =>
                  navigate('/register', {
                    state: {
                      from: isBuyNowMode ? '/checkout?mode=buynow' : '/checkout',
                      reason: 'checkout',
                    },
                  })
                }
              >
                Đăng ký mới
              </Button>
            </div>
          </div>

          <Link
            to="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-orange-600 pt-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại giỏ hàng
          </Link>
        </div>
      </div>
    );
  }

  if (checkoutItems.length === 0 && !pendingPaymentOrder && !paymentSuccessOrder) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold">Không có sản phẩm nào để thanh toán!</h2>
        <Link to="/shop">
          <Button variant="primary" size="md">
            Quay lại mua sắm
          </Button>
        </Link>
      </div>
    );
  }

  const handleChange = (field, val) => {
    setFormData((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }));
    }
    if (checkoutError) setCheckoutError(null);
  };

  const executeOrderCreation = async ({ confirmPriceChange = false } = {}) => {
    // TC23: Synchronous double-click / spam-click guard
    if (submitLockRef.current) return;

    const validation = validateCheckoutForm(formData);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }

    // TC24: Explicit offline check — never auto-retry on reconnect
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setCheckoutError({
        code: 'NETWORK_OFFLINE',
        message: 'Mất kết nối mạng! Không thể gửi đơn hàng. Khi có mạng lại, vui lòng tự bấm Đặt hàng lại.',
      });
      return;
    }

    // Guard against expired (outdated), wrong-category, or already-used personal user vouchers right before Checkout submit
    if (activePromoCode) {
      const userVchCheck = validateUserVoucher(user, activePromoCode, 'shop');
      if (userVchCheck.found && !userVchCheck.valid) {
        setCheckoutError({
          code: userVchCheck.code,
          message: userVchCheck.message,
        });
        return;
      }
    }

    submitLockRef.current = true;
    setSubmitting(true);
    setCheckoutError(null);

    try {
      const effectiveReceiver =
        deliveryMode === 'SPA_COLLECT'
          ? {
              ...formData,
              address: selectedSpaBranch.address,
              note: `[CLICK & COLLECT • ${ccPurpose}] Spa: ${selectedSpaBranch.name} • Mã lịch: ${ccBookingCode || 'SPA-0001'} • Bé: ${ccPetName || 'Thú cưng'}${formData.note ? ` | ${formData.note}` : ''}`,
            }
          : formData;

      const createdOrder = await orderService.createOrder({
        items: checkoutItems,
        receiver: effectiveReceiver,
        paymentMethod,
        shippingRegion,
        voucherCode: activePromoCode,
        coinsDiscount: effectiveCoinsDiscount,
        discountAmount: activePromoDiscount + effectiveCoinsDiscount,
        shippingFee,
        customerId: user?.id || null,
        customerEmail: user?.email || null,
        idempotencyKey: idempotencyKeyRef.current,
        confirmPriceChange,
      });

      // Automatically link Click & Collect / Boarding Supply parcel custody chain when delivering straight to Spa branch
      if (deliveryMode === 'SPA_COLLECT' && createdOrder?.id) {
        try {
          await ecosystemService.createClickCollectParcel({
            orderId: createdOrder.id,
            items: checkoutItems.map((it) => ({
              productId: it.id,
              id: it.id,
              name: it.name,
              price: it.price,
              quantity: it.quantity,
              image: it.image || '',
            })),
            spaId: selectedSpaBranch.id,
            spaName: selectedSpaBranch.name,
            spaBranchAddress: selectedSpaBranch.address,
            bookingCode: (ccBookingCode || 'SPA-0001').trim(),
            petName: (ccPetName || 'Mochi').trim(),
            purpose: ccPurpose,
          });
        } catch {
          // Non-blocking: order already created cleanly
        }
      }

      setPriceChangePrompt(null);

      // TC20/21/22: Online payment opens interactive gateway modal before completion
      if (paymentMethod !== 'COD' && createdOrder.status === 'PENDING_PAYMENT') {
        setQrCountdown(900);
        setPendingPaymentOrder(createdOrder);
        setPaymentError('');
      } else {
        finalizePostOrderSuccess(createdOrder);
      }
    } catch (err) {
      const code = err?.code || 'ERROR';
      const data = err?.data || {};

      // TC13: Price changed between Checkout load and Submit
      if (code === 'PRICE_CHANGED' && Array.isArray(data.changedItems)) {
        const nextPriceMap = {};
        data.changedItems.forEach((ci) => {
          nextPriceMap[ci.id] = ci.newPrice;
        });
        updateItemPrices(nextPriceMap);
        setPriceChangePrompt({
          message: err.message,
          changedItems: data.changedItems,
        });
        // Rotate idempotency key so confirmed resubmit creates a fresh transaction
        idempotencyKeyRef.current = generateIdempotencyKey();
      } else if (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID' || code === 'ACCOUNT_BANNED') {
        // TC29: Preserve cart & prompt re-login on expired session or banned account
        setCheckoutError({
          code,
          message: err.message,
          requireRelogin: true,
        });
      } else {
        if (data.errors) setErrors(data.errors);
        setCheckoutError({
          code,
          message: err.message || 'Không thể tạo đơn hàng lúc này',
        });
      }
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const handleSubmitOrder = (e) => {
    e.preventDefault();
    executeOrderCreation({ confirmPriceChange: false });
  };

  // TC20: Online Payment Webhook Success
  const handlePaymentSuccess = async () => {
    if (!pendingPaymentOrder) return;
    setPaymentBusy(true);
    setPaymentError('');
    try {
      const res = await orderService.sendPaymentWebhook({
        orderId: pendingPaymentOrder.id,
        status: 'SUCCESS',
        gateway: pendingPaymentOrder.paymentMethod,
      });
      const paidOrder = res?.order || pendingPaymentOrder;
      setPendingPaymentOrder(null);
      finalizePostOrderSuccess(paidOrder);
    } catch (err) {
      setPaymentError(err.message || 'Lỗi xác nhận thanh toán');
    } finally {
      setPaymentBusy(false);
    }
  };

  // TC22: Online Payment Failure (allows retry or switching to COD without losing order)
  const handlePaymentFailure = async () => {
    if (!pendingPaymentOrder) return;
    setPaymentBusy(true);
    try {
      const res = await orderService.sendPaymentWebhook({
        orderId: pendingPaymentOrder.id,
        status: 'FAILED',
        gateway: pendingPaymentOrder.paymentMethod,
        failureReason: 'Thẻ không đủ số dư hoặc sai mã OTP',
      });
      if (res?.order) setPendingPaymentOrder(res.order);
      setPaymentError(
        res?.message || 'Thanh toán thất bại (Thẻ không đủ số dư / Sai OTP). Bạn có thể thử lại hoặc chuyển sang COD.'
      );
    } catch (err) {
      setPaymentError(err.message || 'Thanh toán thất bại');
    } finally {
      setPaymentBusy(false);
    }
  };

  // TC22: Switch failed online payment order to COD without losing order data
  const handleSwitchFailedToCod = async () => {
    if (!pendingPaymentOrder) return;
    setPaymentBusy(true);
    try {
      const updated = await orderService.switchOrderToCod(pendingPaymentOrder.id);
      setPendingPaymentOrder(null);
      finalizePostOrderSuccess(updated);
    } catch (err) {
      setPaymentError(err.message || 'Không thể chuyển sang COD');
    } finally {
      setPaymentBusy(false);
    }
  };

  // TC21: Cancel / Abandon Online Payment -> releases reserved stock cleanly
  const handlePaymentCancel = async () => {
    if (!pendingPaymentOrder) return;
    setPaymentBusy(true);
    try {
      await orderService.sendPaymentWebhook({
        orderId: pendingPaymentOrder.id,
        status: 'CANCELLED',
        gateway: pendingPaymentOrder.paymentMethod,
      });
      setPendingPaymentOrder(null);
      idempotencyKeyRef.current = generateIdempotencyKey();
      setCheckoutError({
        code: 'PAYMENT_CANCELLED',
        message: 'Bạn đã hủy giao dịch thanh toán online. Hệ thống đã hủy giữ chỗ và hoàn trả lại tồn kho.',
      });
    } catch (err) {
      setPaymentError(err.message || 'Không thể hủy giao dịch');
    } finally {
      setPaymentBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/cart" className="hover:text-orange-600 flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Quay lại giỏ hàng
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 dark:text-white font-medium">
          {isBuyNowMode ? 'Mua ngay & Thanh toán' : 'Thanh toán & Đặt hàng'}
        </span>
      </nav>

      {/* TC13: Price Changed Confirmation Banner */}
      {priceChangePrompt && (
        <div
          role="alert"
          data-testid="price-changed-alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-black">Giá sản phẩm vừa thay đổi!</p>
              <p>{priceChangePrompt.message}</p>
              <ul className="list-disc pl-5 space-y-0.5 pt-1 font-semibold">
                {priceChangePrompt.changedItems.map((ci) => (
                  <li key={ci.id}>
                    {ci.name}: <span className="line-through opacity-70">{formatCurrency(ci.oldPrice)}</span> →{' '}
                    <span className="text-orange-700 dark:text-amber-300 font-black">
                      {formatCurrency(ci.newPrice)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-7">
            <Button
              type="button"
              variant="primary"
              size="sm"
              data-testid="confirm-new-price-btn"
              loading={submitting}
              onClick={() => executeOrderCreation({ confirmPriceChange: true })}
            >
              Xác nhận giá mới &amp; Đặt hàng ({formatCurrency(finalTotal)})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPriceChangePrompt(null)}
            >
              Hủy
            </Button>
          </div>
        </div>
      )}

      {/* General / Stock / Offline / Auth-Ban Alert Banner */}
      {checkoutError && (
        <div
          role="alert"
          data-testid="checkout-error-alert"
          className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 font-semibold">
            {checkoutError.code === 'NETWORK_OFFLINE' || checkoutError.code === 'NETWORK_ERROR' ? (
              <WifiOff className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            <span>{checkoutError.message}</span>
          </div>

          {checkoutError.requireRelogin && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              data-testid="relogin-btn"
              onClick={async () => {
                await logout();
                navigate('/login', { state: { from: '/checkout', reason: 'checkout' } });
              }}
            >
              Đăng nhập lại
            </Button>
          )}
        </div>
      )}

      <form
        noValidate
        onSubmit={handleSubmitOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8"
      >
        {/* Left: Receiver Information & Payment Method */}
        <div className="lg:col-span-7 space-y-6">
          {/* Receiver Information Card */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-5 h-5 text-orange-500" /> Thông tin nhận hàng (Receiver Info)
              </h3>
              <span className="text-xs text-slate-400">Bước 1/2</span>
            </div>

            <div className="space-y-3">
              {/* Click & Collect vs Home Delivery Mode Switch */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  data-testid="checkout-delivery-home"
                  onClick={() => handleSelectDeliveryMode('HOME')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    deliveryMode === 'HOME'
                      ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/25'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Truck className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-black text-slate-900 dark:text-white">Giao tận nhà riêng</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Shop giao trực tiếp đến địa chỉ cá nhân của bạn
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  data-testid="checkout-delivery-spa"
                  onClick={() => handleSelectDeliveryMode('SPA_COLLECT')}
                  className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                    deliveryMode === 'SPA_COLLECT'
                      ? 'border-purple-600 bg-purple-50/80 dark:bg-purple-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:border-purple-300'
                  }`}
                >
                  <PackageCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-black text-purple-900 dark:text-purple-200">
                      Giao tới Chi nhánh Spa (Click &amp; Collect)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Mua bao hạt nặng/cát mèo hoặc đồ ăn lưu trú giao thẳng tới Spa có lịch hẹn
                    </p>
                  </div>
                </button>
              </div>

              {deliveryMode === 'SPA_COLLECT' && (
                <div
                  data-testid="checkout-click-collect-box"
                  className="p-4 rounded-2xl border-2 border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-950/20 space-y-3 text-xs"
                >
                  <div className="flex items-center gap-2 font-black text-purple-900 dark:text-purple-200">
                    <Building2 className="w-4 h-4 text-purple-600 shrink-0" />
                    <span>Điểm nhận hàng kết hợp tại Chi nhánh Spa (Ghi nhận chuỗi bảo quản 4 bên)</span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Chọn Chi nhánh Spa nhận hộ / nơi bé đang lưu trú:
                    </label>
                    <select
                      data-testid="checkout-cc-spa"
                      value={ccSpaId}
                      onChange={(e) => handleSelectSpaBranch(e.target.value)}
                      className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                    >
                      {spaBranches.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.address}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Mục đích giao tới Spa:
                    </label>
                    <select
                      data-testid="checkout-cc-purpose"
                      value={ccPurpose}
                      onChange={(e) => setCcPurpose(e.target.value)}
                      className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                    >
                      {CLICK_COLLECT_PURPOSES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Mã lịch hẹn / Ca lưu trú tại Spa:
                      </label>
                      <input
                        type="text"
                        data-testid="checkout-cc-booking-code"
                        value={ccBookingCode}
                        onChange={(e) => setCcBookingCode(e.target.value)}
                        placeholder="VD: SPA-0001"
                        className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Tên thú cưng (Shop dán tem tránh nhầm đồ):
                      </label>
                      <input
                        type="text"
                        data-testid="checkout-cc-pet-name"
                        value={ccPetName}
                        onChange={(e) => setCcPetName(e.target.value)}
                        placeholder="VD: Mochi"
                        className="w-full rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-purple-800 dark:text-purple-300">
                    ✓ Shop sẽ dán tem Mã lịch &amp; Tên bé trước khi giao tới <strong>{selectedSpaBranch.name}</strong>. Spa xác nhận nhận hộ &amp; Admin lưu chuỗi giao nhận trung gian (SHA-256) chống thất lạc.
                  </p>
                </div>
              )}

              <Input
                label="Họ và tên người nhận"
                required
                maxLength={100}
                data-testid="checkout-fullname"
                value={formData.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
                error={errors.fullName}
                placeholder="Nhập đầy đủ họ và tên"
              />

              <Input
                label="Số điện thoại liên lạc"
                required
                maxLength={20}
                data-testid="checkout-phone"
                value={formData.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                error={errors.phone}
                placeholder="VD: 0912 345 678"
              />

              {deliveryMode === 'SPA_COLLECT' ? (
                <Input
                  label="Địa chỉ cơ sở Spa nhận hộ (Click & Collect)"
                  required
                  maxLength={300}
                  data-testid="checkout-address"
                  value={formData.address}
                  onChange={(e) => handleChange('address', e.target.value)}
                  error={errors.address}
                  placeholder="Địa chỉ chi nhánh Spa nhận hàng..."
                />
              ) : (
                <div className="space-y-2">
                  <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
                    <ShippingAddressBook
                      mode="checkout"
                      defaultRecipientName={formData.fullName || user?.fullName || ''}
                      defaultPhone={formData.phone || user?.phone || ''}
                      selectedAddressId={selectedSavedAddressId}
                      onSelectAddress={handleSelectSavedAddress}
                      testIdPrefix="checkout-addr-book"
                    />
                  </div>
                  {errors.address && (
                    <p className="text-xs font-semibold text-rose-600">{errors.address}</p>
                  )}
                </div>
              )}

              {/* TC16: Region selector recalculating shipping fee live (auto-synced from Province/District) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-orange-500" />
                  <span>Khu vực tính phí vận chuyển (tự động nhận diện theo Tỉnh/Huyện):</span>
                </label>
                <select
                  data-testid="shipping-region-select"
                  value={shippingRegion}
                  onChange={(e) => setShippingRegion(e.target.value)}
                  className="w-full text-xs font-semibold p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer"
                >
                  {SHIPPING_REGIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} — {formatCurrency(r.fee)}
                      {r.freeThreshold ? ` (Miễn phí từ ${formatCurrency(r.freeThreshold)})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Ghi chú giao hàng (Tùy chọn, tối đa 500 ký tự):
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {formData.note.length}/500
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={500}
                  data-testid="checkout-note"
                  value={formData.note}
                  onChange={(e) => handleChange('note', e.target.value)}
                  placeholder="VD: Giao trước 17h, gọi trước khi đến..."
                  className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                {errors.note && (
                  <p className="text-xs text-rose-500 font-medium mt-1">{errors.note}</p>
                )}
              </div>
            </div>
          </div>

          {/* Payment Method Card */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-sky-500" /> Phương thức thanh toán
              </h3>
              <span className="text-xs text-slate-400">Bước 2/2</span>
            </div>

            <div className="space-y-2.5">
              {[
                {
                  id: 'COD',
                  name: 'Thanh toán khi nhận hàng (COD)',
                  desc: 'Bạn chỉ thanh toán tiền mặt khi shipper giao tận tay',
                  icon: Banknote,
                  color: 'text-amber-500',
                },
                {
                  id: 'VNPAY',
                  name: 'Cổng thanh toán VNPAY-QR',
                  desc: 'Quét mã QR qua tất cả ứng dụng Mobile Banking',
                  icon: QrCode,
                  color: 'text-sky-500',
                },
                {
                  id: 'MOMO',
                  name: 'Ví điện tử MoMo',
                  desc: 'Thanh toán siêu tốc không dùng tiền mặt',
                  icon: Wallet,
                  color: 'text-pink-500',
                },
              ].map((m) => {
                const Icon = m.icon;
                const isSelected = paymentMethod === m.id;
                return (
                  <label
                    key={m.id}
                    data-testid={`payment-option-${m.id}`}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 ring-1 ring-orange-500'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={m.id}
                      checked={isSelected}
                      onChange={() => setPaymentMethod(m.id)}
                      className="mt-1 accent-orange-500"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${m.color}`} />
                        <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
                          {m.name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{m.desc}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Real Dynamic VietQR Preview immediately shown when user selects VNPAY */}
            {paymentMethod === 'VNPAY' && finalTotal > 0 && (
              <div className="pt-2">
                <VietQrPaymentBox
                  amount={finalTotal}
                  orderCode={draftOrderCode}
                  compact
                />
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4 sticky top-24">
            <h4 className="text-base font-bold text-slate-900 dark:text-white">
              {isBuyNowMode
                ? `Đơn Mua ngay (${checkoutItems.length} sản phẩm)`
                : `Đơn hàng của bạn (${checkoutItems.length} món)`}
            </h4>

            {/* Items mini list */}
            <div
              data-testid="checkout-items-list"
              className="divide-y divide-slate-100 dark:divide-slate-700 max-h-60 overflow-y-auto pr-1"
            >
              {checkoutItems.map((item) => (
                <div
                  key={item.id}
                  data-testid={`checkout-item-${item.id}`}
                  className="py-2.5 flex items-center gap-3"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-12 h-12 rounded-lg object-cover bg-slate-50 shrink-0 border border-slate-200"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      SL: {item.quantity} x {formatCurrency(item.price)}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-800 dark:text-white tabular-nums">
                    {formatCurrency(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div className="border-t border-slate-100 dark:border-slate-700 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Tiền hàng:</span>
                <span
                  data-testid="checkout-subtotal"
                  className="font-semibold text-slate-800 dark:text-white tabular-nums"
                >
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Phí vận chuyển:</span>
                <span
                  data-testid="checkout-shipping"
                  className="font-semibold text-slate-800 dark:text-white tabular-nums"
                >
                  {shippingFee === 0 ? 'Miễn phí' : formatCurrency(shippingFee)}
                </span>
              </div>
              {activePromoDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Giảm giá voucher ({activePromoCode}):</span>
                  <span data-testid="checkout-discount">-{formatCurrency(activePromoDiscount)}</span>
                </div>
              )}
              {effectiveCoinsDiscount > 0 && (
                <div className="flex justify-between text-amber-600 dark:text-amber-400 font-semibold">
                  <span>Giảm từ Pet Xu:</span>
                  <span>-{formatCurrency(effectiveCoinsDiscount)}</span>
                </div>
              )}
              <div className="border-t border-slate-100 dark:border-slate-700 pt-3 flex justify-between items-baseline">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Tổng thanh toán:
                </span>
                <span
                  data-testid="checkout-total"
                  className="text-2xl font-black text-orange-600 tabular-nums"
                >
                  {formatCurrency(finalTotal)}
                </span>
              </div>
            </div>

            {/* Submit button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              data-testid="submit-order-btn"
              className="w-full text-base font-bold shadow-md shadow-orange-500/25"
              loading={submitting}
              disabled={submitting}
            >
              Đặt hàng ngay ({formatCurrency(finalTotal)})
            </Button>

            <p className="text-[11px] text-slate-400 text-center leading-relaxed">
              Bằng việc bấm Đặt hàng, bạn đồng ý với Điều khoản dịch vụ và Chính sách giao hàng của Petosory.
            </p>
          </div>
        </div>
      </form>

      {/* TC20, TC21, TC22: Interactive Online Payment Gateway Modal */}
      <Modal
        isOpen={Boolean(pendingPaymentOrder)}
        onClose={handlePaymentCancel}
        title={`Cổng thanh toán ${pendingPaymentOrder?.paymentMethod || 'Online'}`}
        size="md"
      >
        {pendingPaymentOrder && (
          <div data-testid="payment-gateway-modal" className="space-y-4">
            {pendingPaymentOrder.paymentMethod === 'VNPAY' ? (
              <VietQrPaymentBox
                amount={pendingPaymentOrder.totalAmount}
                orderCode={pendingPaymentOrder.id}
                countdownSeconds={qrCountdown}
                autoChecking
              />
            ) : (
              <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-center space-y-1">
                <p className="text-xs font-bold text-sky-700 dark:text-sky-300">
                  Mã đơn hàng #{pendingPaymentOrder.id} • Đang giữ chỗ tồn kho (15 phút)
                </p>
                <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(pendingPaymentOrder.totalAmount)}
                </p>
              </div>
            )}

            {paymentError && (
              <div
                role="alert"
                data-testid="payment-failed-alert"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 space-y-2"
              >
                <p>{paymentError}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={paymentBusy}
                    data-testid="pay-retry-btn"
                    onClick={handlePaymentSuccess}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Thử thanh toán lại
                  </button>
                  <button
                    type="button"
                    disabled={paymentBusy}
                    data-testid="pay-switch-cod-btn"
                    onClick={handleSwitchFailedToCod}
                    className="px-3 py-1.5 rounded-lg bg-orange-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Đổi sang COD (Giữ nguyên đơn)
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                data-testid="pay-success-btn"
                loading={paymentBusy}
                onClick={handlePaymentSuccess}
              >
                Xác nhận Thanh toán Thành công (Webhook)
              </Button>

              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full text-rose-600 border-rose-200 hover:bg-rose-50"
                data-testid="pay-fail-btn"
                disabled={paymentBusy}
                onClick={handlePaymentFailure}
              >
                Giả lập Thanh toán Thất bại (Sai OTP / Hết số dư)
              </Button>

              <button
                type="button"
                disabled={paymentBusy}
                data-testid="pay-cancel-btn"
                onClick={handlePaymentCancel}
                className="w-full py-2 text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                Hủy giao dịch &amp; Hoàn lại tồn kho
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Auto-Detected Payment Success Confirmation Modal (after QR closes automatically) */}
      <Modal
        isOpen={Boolean(paymentSuccessOrder)}
        onClose={() => {
          if (autoRedirectTimerRef.current) clearTimeout(autoRedirectTimerRef.current);
          const targetOrder = paymentSuccessOrder;
          setPaymentSuccessOrder(null);
          if (targetOrder) finalizePostOrderSuccess(targetOrder);
        }}
        title="Thanh toán chuyển khoản thành công"
        size="sm"
      >
        {paymentSuccessOrder && (
          <div data-testid="payment-success-modal" className="text-center space-y-4 py-2">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border-4 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto animate-scale-up">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Đã nhận tiền chuyển khoản thành công!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đơn hàng của bạn đã được xác nhận thanh toán tự động và chuyển tới cửa hàng chuẩn bị giao.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Số tiền đã thanh toán:</span>
                <strong className="text-emerald-700 dark:text-emerald-300 font-black tabular-nums">
                  {formatCurrency(paymentSuccessOrder.paidAmount || paymentSuccessOrder.totalAmount)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Trạng thái:</span>
                <strong className="text-emerald-700 dark:text-emerald-300 font-bold">
                  Đã thanh toán thành công
                </strong>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Hệ thống đang tự động chuyển sang trang chi tiết đơn hàng...
            </p>

            <Button
              type="button"
              variant="primary"
              size="md"
              data-testid="payment-success-continue-btn"
              className="w-full bg-emerald-600 hover:bg-emerald-700"
              onClick={() => {
                if (autoRedirectTimerRef.current) clearTimeout(autoRedirectTimerRef.current);
                const targetOrder = paymentSuccessOrder;
                setPaymentSuccessOrder(null);
                finalizePostOrderSuccess(targetOrder);
              }}
            >
              Xem chi tiết đơn hàng ngay
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default CheckoutPage;
