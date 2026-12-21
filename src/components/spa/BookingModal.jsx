import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  PawPrint,
  Phone,
  User,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  MapPin,
  Loader2,
  QrCode,
  Wallet,
  Sparkles,
  Ticket,
  Coins,
  Tag,
  X,
  Car,
  ShieldCheck,
  Star,
  Scissors,
} from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Input from '../common/Input';
import VietQrPaymentBox from '../checkout/VietQrPaymentBox';
import { useAuth } from '../../hooks/useAuth';
import { spaService, calculateBookingEstimate } from '../../services/spaService';
import {
  spaPricingService,
  COAT_TYPES,
  calculateDynamicPackageEstimate,
} from '../../services/spaPricingService';
import {
  spaSchedulingService,
  isGroomerAvailableOnDate,
} from '../../services/spaSchedulingService';
import {
  spaGrowthService,
  evaluateHappyHourDiscount,
  formatDaysVi,
} from '../../services/spaGrowthService';
import { promoService, VOUCHER_CATEGORIES } from '../../services/promoService';
import {
  formatVoucherDateVi,
  getCoinValueVnd,
  getStreakState,
  syncStreakFromCloud,
  spendStreakCoins,
  validateUserVoucher,
  markUserVoucherUsed,
} from '../../services/streakService';
import { calculateDistanceNum, formatCurrency, formatBookingCode } from '../../utils/helpers';
import { calculateTransactionFinance, getCommissionTier } from '../../utils/commission';
import { isVetLocation } from '../../utils/maps';

export const PENDING_BOOKING_DRAFT_KEY = 'petosory_pending_booking_draft';
const MAX_BOOKING_RADIUS_KM = 20;
const MAX_NOTE_LENGTH = 500;

const getDefaultFutureDate = () => {
  const d = new Date(Date.now() + 2 * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const loadDraftForSpa = (spaId) => {
  try {
    const raw = sessionStorage.getItem(PENDING_BOOKING_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.spa?.id === spaId) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
};

export const BookingModal = ({ isOpen, onClose, spa, userCoords = null }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isVet = isVetLocation(spa);

  const savedDraft = useMemo(() => (spa ? loadDraftForSpa(spa.id) : null), [spa?.id]);

  // Saved pet profiles from user (or demo fallback if user has pets)
  const userPets = useMemo(() => {
    if (Array.isArray(user?.pets) && user.pets.length > 0) {
      return user.pets.map((p) => ({
        ...p,
        weightKg: Number(p.weightKg ?? parseFloat(String(p.weight || '4'))) || 4,
      }));
    }
    return [];
  }, [user]);

  const [selectedService, setSelectedService] = useState(
    savedDraft?.serviceName ?? spa?.services?.[0]?.name ?? ''
  );
  // Section 2: Dynamic Pricing Matrix, Category Filter, Coat Type, Add-ons & Pet Taxi
  const [pricingState, setPricingState] = useState(() => spaPricingService.getStateSync());
  const [serviceCatFilter, setServiceCatFilter] = useState('ALL');
  const [selectedPackageId, setSelectedPackageId] = useState(savedDraft?.packageId || '');
  const [coatType, setCoatType] = useState(savedDraft?.coatType || 'short');
  const [selectedAddonCodes, setSelectedAddonCodes] = useState(
    Array.isArray(savedDraft?.selectedAddonCodes) ? savedDraft.selectedAddonCodes : []
  );
  const [petTaxiKm, setPetTaxiKm] = useState(savedDraft?.petTaxiKm || 0);
  // Section 3: Favorite Groomer Picker (Portfolio & Per-Groomer Rating)
  const [schedulingState, setSchedulingState] = useState(() => spaSchedulingService.getStateSync());
  const [preferredGroomerId, setPreferredGroomerId] = useState(savedDraft?.preferredGroomerId || '');
  // Section 8: Off-peak / Happy Hour discount state
  const [growthState, setGrowthState] = useState(() => spaGrowthService.getStateSync());

  const [selectedPetIds, setSelectedPetIds] = useState(() => {
    if (Array.isArray(savedDraft?.selectedPetIds)) return savedDraft.selectedPetIds;
    if (userPets.length > 0) return [userPets[0].id];
    return [];
  });
  const [customPetName, setCustomPetName] = useState(savedDraft?.customPetName || '');
  const [customPetType, setCustomPetType] = useState(savedDraft?.customPetType || 'cat');
  const [customPetWeight, setCustomPetWeight] = useState(savedDraft?.customPetWeight || '4.2');

  const [bookingDate, setBookingDate] = useState(savedDraft?.bookingDate || getDefaultFutureDate());
  const [bookingTime, setBookingTime] = useState(savedDraft?.bookingTime || '');
  const [contactName, setContactName] = useState(
    savedDraft?.contactName || user?.fullName || ''
  );
  const [contactPhone, setContactPhone] = useState(
    savedDraft?.contactPhone || user?.phone || ''
  );
  const [note, setNote] = useState(savedDraft?.note || '');

  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [spaStatusInfo, setSpaStatusInfo] = useState(null);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successBooking, setSuccessBooking] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState(() =>
    savedDraft?.paymentMethod === 'DEPOSIT_VIETQR' || savedDraft?.paymentMethod === 'AT_COUNTER'
      ? 'DEPOSIT_VIETQR'
      : 'VIETQR'
  );
  const [confirmingQr, setConfirmingQr] = useState(false);

  // Booking Voucher (strictly 'booking' category) & Pet Xu state
  const [streakState, setStreakState] = useState(() => getStreakState(user));
  const [voucherInput, setVoucherInput] = useState(savedDraft?.appliedVoucherCode || '');
  const [appliedVoucher, setAppliedVoucher] = useState(null); // { code, title, discount, isPersonal }
  const [voucherFeedback, setVoucherFeedback] = useState(null); // { success, message }
  const [useCoins, setUseCoins] = useState(Boolean(savedDraft?.useCoins));

  // Sync user's personal booking vouchers & Pet Xu balance live
  useEffect(() => {
    let active = true;
    const sync = () => {
      if (active) setStreakState(getStreakState(user));
    };
    sync();
    if (user && isOpen) {
      syncStreakFromCloud(user).then((cloud) => {
        if (active && cloud) setStreakState(cloud);
      });
    }
    window.addEventListener('petosory:streak-updated', sync);
    return () => {
      active = false;
      window.removeEventListener('petosory:streak-updated', sync);
    };
  }, [user, isOpen]);

  // Load approved dynamic packages, duration/buffer matrix, transparent surcharges & Groomer portfolios
  useEffect(() => {
    if (!isOpen || !spa?.id) return undefined;
    let active = true;
    Promise.all([
      spaPricingService.getState().catch(() => null),
      spaSchedulingService.getState().catch(() => null),
      spaGrowthService.getState().catch(() => null),
    ]).then(([priceData, schedData, growthData]) => {
      if (!active) return;
      if (priceData) setPricingState(priceData);
      if (schedData) setSchedulingState(schedData);
      if (growthData) setGrowthState(growthData);
    });
    return () => {
      active = false;
    };
  }, [isOpen, spa?.id]);

  const allowGroomerSelection = schedulingState?.config?.allowCustomerGroomerSelection !== false;
  const availableGroomers = useMemo(
    () => (schedulingState?.groomers || []).filter((g) => g.status !== 'SUSPENDED'),
    [schedulingState]
  );

  const approvedDynamicPackages = useMemo(() => {
    const allPub = (pricingState?.publicPackages || pricingState?.packages || []).filter(
      (p) => p.approvalStatus === 'APPROVED' && p.isActive !== false
    );
    const matched = allPub.filter((p) => p.linkedSpaId === spa?.id);
    return matched.length > 0 ? matched : allPub.filter((p) => p.spaAccountId === 'spa-acct-1');
  }, [pricingState, spa?.id]);

  const filteredDynamicPackages = useMemo(() => {
    if (serviceCatFilter === 'ALL') return approvedDynamicPackages;
    return approvedDynamicPackages.filter((p) => p.categoryId === serviceCatFilter);
  }, [approvedDynamicPackages, serviceCatFilter]);

  const dynamicCategories = useMemo(() => {
    const catIds = new Set(approvedDynamicPackages.map((p) => p.categoryId));
    return (pricingState?.categories || []).filter((c) => c.isActive !== false && catIds.has(c.id));
  }, [pricingState, approvedDynamicPackages]);

  const spaAddonsPool = useMemo(() => {
    const all = (pricingState?.addons || []).filter((a) => a.isActive !== false);
    const direct = all.filter((a) => a.linkedSpaId === spa?.id);
    return direct.length > 0 ? direct : all.filter((a) => a.spaAccountId === 'spa-acct-1');
  }, [pricingState, spa?.id]);

  const selectableAddons = useMemo(
    () => spaAddonsPool.filter((a) => a.addonType === 'ADDON' || a.addonType === 'PET_TAXI'),
    [spaAddonsPool]
  );

  const transparentSurcharges = useMemo(
    () => spaAddonsPool.filter((a) => a.isPublicDisclosed !== false),
    [spaAddonsPool]
  );

  const activeDynamicPackage = useMemo(
    () => approvedDynamicPackages.find((p) => p.id === selectedPackageId) || null,
    [approvedDynamicPackages, selectedPackageId]
  );

  // ONLY show user's personal vouchers with voucherCategory === 'booking' (ZERO 'shop' vouchers!)
  const userBookingVouchers = useMemo(
    () =>
      (streakState.vouchers || []).filter(
        (v) => (v.voucherCategory || v.voucher_category || 'shop') === VOUCHER_CATEGORIES.BOOKING
      ),
    [streakState.vouchers]
  );

  // Auto-poll SePay webhook confirmation while Shared VietQR modal is open (Full 100% or Deposit 10%/12%/15%)
  useEffect(() => {
    const isQrMethod =
      successBooking?.paymentMethod === 'VIETQR' ||
      successBooking?.paymentMethod === 'DEPOSIT_VIETQR';
    if (!successBooking?.id || !isQrMethod || successBooking.paymentStatus === 'PAID') {
      return undefined;
    }
    let stopped = false;
    const timer = setInterval(async () => {
      if (stopped) return;
      const status = await spaService.getBookingPaymentStatus(successBooking.id).catch(() => null);
      if (!stopped && status?.paid && status.booking) {
        setSuccessBooking(status.booking);
      }
    }, 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [successBooking?.id, successBooking?.paymentMethod, successBooking?.paymentStatus]);

  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef(
    `bk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  );

  // Sync user defaults when user logs in (SC03 restoration keeps draft intact!)
  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.fullName || '');
      setContactPhone((prev) => prev || user.phone || '');
      if (userPets.length > 0 && selectedPetIds.length === 0 && !savedDraft) {
        setSelectedPetIds([userPets[0].id]);
      }
    }
  }, [user, userPets.length]);

  // Regenerate idempotency key when booking intent changes (date/time/spa)
  useEffect(() => {
    idempotencyKeyRef.current = `bk-${spa?.id || 'spa'}-${bookingDate}-${bookingTime}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
  }, [spa?.id, bookingDate, bookingTime]);

  const matchedService = (spa?.services || []).find((s) => s.name === selectedService) || null;

  const activeSelectedPets = useMemo(() => {
    if (userPets.length > 0) {
      return userPets.filter((p) => selectedPetIds.includes(p.id));
    }
    if (customPetName.trim()) {
      return [
        {
          id: null,
          name: customPetName.trim(),
          type: customPetType,
          weightKg: Number(customPetWeight) || 4,
        },
      ];
    }
    return [];
  }, [userPets, selectedPetIds, customPetName, customPetType, customPetWeight]);

  const chosenAddonObjects = useMemo(
    () => spaAddonsPool.filter((a) => selectedAddonCodes.includes(a.code)),
    [spaAddonsPool, selectedAddonCodes]
  );

  // Dynamic price, duration & sterilization buffer calculation (Section 2 + BK03 + BK07)
  const estimate = useMemo(() => {
    const effectivePets =
      activeSelectedPets.length > 0 ? activeSelectedPets : [{ type: 'cat', weightKg: 4 }];
    if (activeDynamicPackage) {
      const dyn = calculateDynamicPackageEstimate({
        pkg: activeDynamicPackage,
        pets: effectivePets,
        coatType,
        selectedAddons: chosenAddonObjects,
        petTaxiKm: selectedAddonCodes.includes('PET_TAXI_PER_KM') ? Number(petTaxiKm) || 0 : 0,
      });
      return {
        price: dyn.totalPrice,
        basePrice: dyn.basePrice,
        addonsTotal: dyn.addonsTotal,
        petTaxiFee: dyn.petTaxiFee,
        estimatedDurationMinutes: dyn.serviceDurationMinutes,
        bufferMinutes: dyn.bufferMinutes,
        totalBlockedMinutes: dyn.totalBlockedMinutes,
        breakdown: dyn.petBreakdown,
        isDynamic: true,
      };
    }
    if (matchedService) {
      const legacy = calculateBookingEstimate(matchedService, effectivePets);
      let addonsTotal = 0;
      let addonDur = 0;
      let petTaxiFee = 0;
      for (const a of chosenAddonObjects) {
        if (a.pricingUnit === 'FIXED') {
          addonsTotal += Number(a.priceValue) || 0;
          addonDur += Number(a.durationMinutes) || 0;
        } else if (a.pricingUnit === 'PER_KM' && Number(petTaxiKm) > 0) {
          petTaxiFee += Math.round((Number(a.priceValue) || 0) * Number(petTaxiKm));
        }
      }
      return {
        ...legacy,
        basePrice: legacy.price,
        addonsTotal,
        petTaxiFee,
        price: legacy.price + addonsTotal + petTaxiFee,
        estimatedDurationMinutes: legacy.estimatedDurationMinutes + addonDur,
        bufferMinutes: 0,
        totalBlockedMinutes: legacy.estimatedDurationMinutes + addonDur,
        isDynamic: false,
      };
    }
    return {
      price: 0,
      basePrice: 0,
      addonsTotal: 0,
      petTaxiFee: 0,
      estimatedDurationMinutes: 0,
      bufferMinutes: 0,
      totalBlockedMinutes: 60,
      breakdown: [],
      isDynamic: false,
    };
  }, [activeDynamicPackage, matchedService, activeSelectedPets, coatType, chosenAddonObjects, selectedAddonCodes, petTaxiKm]);

  // Fetch live slot availability whenever spa, bookingDate, or Duration+Buffer changes (BK04 + Section 2)
  const loadSlots = async () => {
    if (!spa?.id || !bookingDate) return;
    setSlotsLoading(true);
    try {
      const slotOpts = activeDynamicPackage
        ? {
          durationMinutes: estimate.estimatedDurationMinutes || 60,
          bufferMinutes: estimate.bufferMinutes || 15,
        }
        : {};
      const data = await spaService.getSpaSlots(spa.id, bookingDate, slotOpts);
      setSlots(Array.isArray(data?.slots) ? data.slots : []);
      setSpaStatusInfo({
        isOpen: data?.isOpen !== false,
        acceptingBookings: data?.acceptingBookings !== false,
        openTime: data?.openTime || spa.openTime,
      });
    } catch {
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && spa?.id) {
      loadSlots();
    }
  }, [isOpen, spa?.id, bookingDate, activeDynamicPackage?.id, estimate.totalBlockedMinutes]);

  // Distance / booking range check (BK05)
  const distanceKm = useMemo(() => {
    if (!userCoords?.lat || !userCoords?.lng || !spa?.lat || !spa?.lng) return null;
    return calculateDistanceNum(userCoords.lat, userCoords.lng, spa.lat, spa.lng);
  }, [userCoords?.lat, userCoords?.lng, spa?.lat, spa?.lng]);

  const isOutOfRange = distanceKm !== null && distanceKm > MAX_BOOKING_RADIUS_KM;

  const isDepositMode = paymentMethod === 'DEPOSIT_VIETQR';
  const happyHourPreview = useMemo(
    () =>
      evaluateHappyHourDiscount(
        growthState?.happyHourDeals || [],
        spa?.id,
        bookingDate,
        bookingTime,
        estimate.price
      ),
    [growthState?.happyHourDeals, spa?.id, bookingDate, bookingTime, estimate.price]
  );
  const priceAfterHappyHour = Math.max(0, estimate.price - (happyHourPreview.discountAmount || 0));
  const spaTier = getCommissionTier(spa?.commissionTier || 'standard');
  const financePreview = calculateTransactionFinance({
    listedPrice: priceAfterHappyHour,
    tierId: spaTier.id,
    applyWebDiscount: !isDepositMode,
    paymentMode: paymentMethod,
  });
  const depositFinancePreview = calculateTransactionFinance({
    listedPrice: priceAfterHappyHour,
    tierId: spaTier.id,
    applyWebDiscount: false,
    paymentMode: 'DEPOSIT_VIETQR',
  });

  const coinValueVnd = getCoinValueVnd();
  const availableCoins = user ? Number(streakState.coins) || 0 : 0;
  const availableCoinsVnd = availableCoins * coinValueVnd;

  // Validate & apply a Booking Voucher (checks personal wallet first, then platform 'booking' catalog)
  const applyBookingVoucherCode = (rawCode) => {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) {
      setVoucherFeedback({ success: false, message: 'Vui lòng nhập mã voucher đặt lịch.' });
      return;
    }

    // 1. Check user's personal streak vouchers (strictly 'booking' category)
    if (user) {
      const userCheck = validateUserVoucher(user, clean, VOUCHER_CATEGORIES.BOOKING);
      if (userCheck.found) {
        if (!userCheck.valid) {
          setVoucherFeedback({ success: false, message: userCheck.message });
          return;
        }
        setAppliedVoucher({
          code: userCheck.voucher.code,
          title: userCheck.voucher.title,
          discount: Number(userCheck.voucher.discount) || 0,
          isPersonal: true,
        });
        setVoucherInput(userCheck.voucher.code);
        setVoucherFeedback({ success: true, message: userCheck.message });
        return;
      }
    }

    // 2. Check Admin platform vouchers (strictly 'booking' category; blocks 'shop' codes!)
    const platformCheck = promoService.validateVoucher(
      clean,
      financePreview.listedPrice,
      user?.email || '',
      VOUCHER_CATEGORIES.BOOKING
    );
    if (platformCheck.found) {
      if (!platformCheck.valid) {
        setVoucherFeedback({ success: false, message: platformCheck.message });
        return;
      }
      setAppliedVoucher({
        code: platformCheck.voucher.code,
        title: platformCheck.voucher.title,
        discount: platformCheck.discount,
        isPersonal: false,
      });
      setVoucherInput(platformCheck.voucher.code);
      setVoucherFeedback({ success: true, message: platformCheck.message });
      return;
    }

    setVoucherFeedback({
      success: false,
      message: `Mã "${clean}" không hợp lệ hoặc không áp dụng cho đặt lịch Spa / Thú y.`,
    });
  };

  const handleRemoveBookingVoucher = () => {
    setAppliedVoucher(null);
    setVoucherInput('');
    setVoucherFeedback(null);
  };

  // Re-validate platform booking voucher if service / pet estimate changes
  useEffect(() => {
    if (!spa || !appliedVoucher || appliedVoucher.isPersonal) return;
    const check = promoService.validateVoucher(
      appliedVoucher.code,
      financePreview.listedPrice,
      user?.email || '',
      VOUCHER_CATEGORIES.BOOKING
    );
    if (!check.found || !check.valid) {
      setVoucherFeedback({
        success: false,
        message: check.message || `Đã gỡ mã ${appliedVoucher.code} do không còn đủ điều kiện.`,
      });
      setAppliedVoucher(null);
    } else if (check.discount !== appliedVoucher.discount) {
      setAppliedVoucher((prev) => (prev ? { ...prev, discount: check.discount } : null));
    }
  }, [spa, financePreview.listedPrice, appliedVoucher?.code, appliedVoucher?.isPersonal, user?.email]);

  if (!spa) return null;

  const webDiscount = isDepositMode ? 0 : financePreview.customerDiscount;
  const remainingAfterWeb = Math.max(0, financePreview.listedPrice - webDiscount);
  const effectiveVoucherDiscount =
    !isDepositMode && appliedVoucher
      ? Math.min(remainingAfterWeb, Number(appliedVoucher.discount) || 0)
      : 0;
  const remainingAfterVoucher = Math.max(0, remainingAfterWeb - effectiveVoucherDiscount);
  const maxCoinsDiscountForBooking = Math.min(availableCoinsVnd, remainingAfterVoucher);
  const effectiveCoinsDiscount =
    !isDepositMode && user && useCoins ? maxCoinsDiscountForBooking : 0;
  const effectiveCoinsUsed =
    effectiveCoinsDiscount > 0
      ? Math.min(availableCoins, Math.ceil(effectiveCoinsDiscount / coinValueVnd))
      : 0;
  const finalPayable = Math.max(0, remainingAfterVoucher - effectiveCoinsDiscount);
  const onlinePayableNow = isDepositMode ? depositFinancePreview.depositAmount : finalPayable;
  const payAtCounterRemainder = isDepositMode ? depositFinancePreview.payAtCounterAmount : 0;

  const togglePetSelection = (petId) => {
    setFieldErrors((prev) => ({ ...prev, pet: undefined }));
    setSelectedPetIds((prev) =>
      prev.includes(petId) ? prev.filter((id) => id !== petId) : [...prev, petId]
    );
  };

  const saveDraftAndRedirectToLogin = () => {
    try {
      sessionStorage.setItem(
        PENDING_BOOKING_DRAFT_KEY,
        JSON.stringify({
          spa,
          serviceName: selectedService,
          selectedPetIds,
          customPetName,
          customPetType,
          customPetWeight,
          bookingDate,
          bookingTime,
          contactName,
          contactPhone,
          note,
          paymentMethod,
          appliedVoucherCode: appliedVoucher?.code || '',
          useCoins,
        })
      );
    } catch {
      // ignore storage error
    }
    onClose();
    navigate('/login', { state: { from: '/map', reason: 'booking' } });
  };

  const validateFields = () => {
    const errors = {};
    if (!selectedService) {
      errors.service = 'Vui lòng chọn dịch vụ trước khi đặt lịch.';
    }
    if (activeSelectedPets.length === 0) {
      errors.pet = 'Vui lòng chọn ít nhất 1 thú cưng cho lịch hẹn.';
    }
    if (!bookingDate) {
      errors.date = 'Vui lòng chọn ngày hẹn.';
    }
    if (!bookingTime) {
      errors.slot = 'Vui lòng chọn một khung giờ còn trống.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;
    setSubmitError('');

    // BK06: Client-side inline validation (never fires request if required fields missing)
    const errors = validateFields();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    // SC03: Unauthenticated user -> preserve full selections and redirect to login
    if (!user) {
      saveDraftAndRedirectToLogin();
      return;
    }

    // BK05: Guard out-of-range booking immediately + server enforces too
    if (isOutOfRange) {
      setSubmitError(
        `Địa điểm "${spa.name}" cách bạn ${distanceKm.toFixed(
          1
        )}km, nằm ngoài phạm vi đặt lịch cho phép (${MAX_BOOKING_RADIUS_KM}km).`
      );
      return;
    }

    // Re-check personal booking voucher right before submit (only when paying 100% VietQR)
    if (!isDepositMode && appliedVoucher?.isPersonal) {
      const latestCheck = validateUserVoucher(
        user,
        appliedVoucher.code,
        VOUCHER_CATEGORIES.BOOKING
      );
      if (latestCheck.found && !latestCheck.valid) {
        setSubmitError(latestCheck.message);
        setAppliedVoucher(null);
        return;
      }
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const result = await spaService.bookSpaService(
        {
          spaId: spa.id,
          spaName: spa.name,
          spaAddress: spa.address,
          spaPhone: spa.phone || '1900 6868',
          serviceName: activeDynamicPackage ? activeDynamicPackage.name : selectedService,
          packageId: activeDynamicPackage ? activeDynamicPackage.id : null,
          coatType,
          selectedAddonCodes,
          petTaxiKm: selectedAddonCodes.includes('PET_TAXI_PER_KM') ? Number(petTaxiKm) || 0 : 0,
          bufferMinutes: estimate.bufferMinutes || 0,
          preferredGroomerId: preferredGroomerId || null,
          petIds: activeSelectedPets.map((p) => p.id).filter(Boolean),
          pets: activeSelectedPets.map((p) => ({
            id: p.id || null,
            name: p.name,
            type: p.type,
            weightKg: p.weightKg,
          })),
          petName: activeSelectedPets.map((p) => p.name).join(', '),
          petType: activeSelectedPets[0]?.type || 'cat',
          bookingDate,
          bookingTime,
          contactName: contactName || user.fullName,
          contactPhone: contactPhone || user.phone || '0912345678',
          note: note.slice(0, MAX_NOTE_LENGTH),
          paymentMethod,
          applyWebDiscount: !isDepositMode,
          voucherCode: !isDepositMode && appliedVoucher?.code ? appliedVoucher.code : null,
          voucherDiscount: effectiveVoucherDiscount,
          coinsUsed: effectiveCoinsUsed,
          coinDiscount: effectiveCoinsDiscount,
          userLat: userCoords?.lat ?? null,
          userLng: userCoords?.lng ?? null,
        },
        { idempotencyKey: idempotencyKeyRef.current }
      );

      // Consume applied Booking Voucher & Pet Xu only when used on Full 100% VietQR
      if (!isDepositMode && appliedVoucher?.code) {
        if (appliedVoucher.isPersonal) {
          markUserVoucherUsed(user, appliedVoucher.code, result?.id || null);
        } else {
          promoService.incrementVoucherUsage(appliedVoucher.code);
        }
      }
      if (!isDepositMode && effectiveCoinsUsed > 0) {
        spendStreakCoins(user, effectiveCoinsUsed);
      }
      setAppliedVoucher(null);
      setVoucherInput('');
      setVoucherFeedback(null);
      setUseCoins(false);

      try {
        sessionStorage.removeItem(PENDING_BOOKING_DRAFT_KEY);
      } catch {
        // ignore
      }
      setSuccessBooking(result);
    } catch (err) {
      if (err?.status === 401 || err?.code === 'TOKEN_EXPIRED' || err?.code === 'UNAUTHORIZED') {
        await logout().catch(() => { });
        saveDraftAndRedirectToLogin();
        return;
      }
      if (err?.errors && typeof err.errors === 'object') {
        setFieldErrors(err.errors);
      }
      setSubmitError(err?.message || 'Không thể đặt lịch hẹn lúc này.');
      if (err?.code === 'SLOT_FULL' || err?.code === 'SPA_UNAVAILABLE' || err?.code === 'OUTSIDE_WORKING_HOURS') {
        loadSlots();
      }
    } finally {
      setLoading(false);
      submittingRef.current = false;
    }
  };

  const handleClose = () => {
    try {
      sessionStorage.removeItem(PENDING_BOOKING_DRAFT_KEY);
    } catch {
      // ignore
    }
    setSuccessBooking(null);
    onClose();
  };

  const handleSimulateBookingVietQrPaid = async () => {
    if (!successBooking?.id || confirmingQr) return;
    setConfirmingQr(true);
    try {
      const updated = await spaService.confirmBookingVietQrPayment(successBooking.id);
      setSuccessBooking(updated);
    } catch (err) {
      alert(err?.message || 'Không thể xác nhận thanh toán VietQR');
    } finally {
      setConfirmingQr(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        successBooking
          ? 'Đặt lịch thành công!'
          : `${isVet ? 'Đặt lịch khám Thú y' : 'Đặt lịch Spa'} tại ${spa.name}`
      }
      maxWidth="max-w-xl"
    >
      {successBooking ? (
        <div className="text-center py-2 space-y-4" data-testid="booking-success-view">
          <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
              {successBooking.paymentStatus === 'PAID'
                ? successBooking.paymentMethod === 'DEPOSIT_VIETQR'
                  ? 'Đặt lịch & Đặt cọc VietQR thành công!'
                  : 'Đặt lịch & Thanh toán VietQR thành công!'
                : successBooking.paymentMethod === 'DEPOSIT_VIETQR'
                  ? 'Vui lòng quét VietQR đặt cọc để giữ khung giờ!'
                  : 'Yêu cầu đặt lịch đã được ghi nhận!'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Xác nhận lịch hẹn tại <strong>{successBooking.spaName}</strong> đã được gửi thành công.
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-xl text-left text-xs space-y-2 border border-slate-100 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-slate-500 font-semibold">Trạng thái:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  data-testid="booking-success-status"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300"
                >
                  <Clock className="w-3 h-3 text-amber-600" />
                  {successBooking.status === 'CONFIRMED' ? 'ĐÃ XÁC NHẬN' : 'CHỜ XÁC NHẬN'}
                </span>
                {successBooking.paymentStatus === 'PAID' && (
                  <span
                    data-testid="booking-vietqr-paid-badge"
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300"
                  >
                    {successBooking.paymentMethod === 'DEPOSIT_VIETQR'
                      ? `✓ Đã cọc VietQR ${Math.round((successBooking.depositRate || 0.1) * 100)}%`
                      : '✓ Đã thanh toán VietQR'}
                  </span>
                )}
              </div>
            </div>
            <p>
              <strong>Mã lịch hẹn:</strong>{' '}
              <span data-testid="booking-success-id" className="font-mono text-orange-600 font-bold">
                {formatBookingCode(successBooking)}
              </span>
            </p>
            <p>
              <strong>Cơ sở tiếp đón:</strong> {successBooking.spaName}
            </p>
            <p>
              <strong>Dịch vụ:</strong> {successBooking.serviceName} (
              <strong>{formatCurrency(successBooking.price || 0)}</strong>
              {successBooking.discountAmount > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  {' '}
                  • tổng giảm {formatCurrency(successBooking.discountAmount)}
                </span>
              )}
              {successBooking.estimatedDurationMinutes
                ? ` • ${successBooking.estimatedDurationMinutes} phút${successBooking.bufferMinutes ? ` (+${successBooking.bufferMinutes}p đệm)` : ''
                }`
                : ''}
              )
            </p>
            {Array.isArray(successBooking.selectedAddons) && successBooking.selectedAddons.length > 0 && (
              <p data-testid="booking-success-addons" className="text-[11px] text-purple-700 dark:text-purple-300">
                <strong>Add-ons đã chọn:</strong>{' '}
                {successBooking.selectedAddons
                  .map((a) =>
                    a.pricingUnit === 'PER_KM'
                      ? `${a.name} (${successBooking.petTaxiKm || 0} km)`
                      : a.name
                  )
                  .join(', ')}
              </p>
            )}
            {(successBooking.voucherCode || successBooking.coinsUsed > 0) && (
              <div
                data-testid="booking-success-discounts"
                className="flex flex-wrap gap-1.5 pt-0.5"
              >
                {successBooking.voucherCode && successBooking.voucherDiscount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 text-[10.5px] font-bold">
                    <Ticket className="w-3 h-3" />
                    Voucher {successBooking.voucherCode}: -{formatCurrency(successBooking.voucherDiscount)}
                  </span>
                )}
                {successBooking.coinsUsed > 0 && successBooking.coinDiscount > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">
                    <Coins className="w-3 h-3" />
                    Đã dùng {successBooking.coinsUsed.toLocaleString('vi-VN')} Pet Xu: -
                    {formatCurrency(successBooking.coinDiscount)}
                  </span>
                )}
              </div>
            )}
            {successBooking.paymentMethod === 'DEPOSIT_VIETQR' && (
              <div
                data-testid="booking-deposit-success-summary"
                className="p-2.5 rounded-lg bg-orange-50 dark:bg-orange-950/35 border border-orange-200 dark:border-orange-800/60 space-y-1 text-[11px]"
              >
                <div className="flex items-center justify-between font-bold text-orange-800 dark:text-orange-200">
                  <span>
                    Đặt cọc giữ lịch qua VietQR ({Math.round((successBooking.depositRate || 0.1) * 100)}%):
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(successBooking.depositAmount || 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-300 font-semibold">
                  <span>
                    Còn lại thanh toán trực tiếp tại Spa (
                    {Math.round((1 - (successBooking.depositRate || 0.1)) * 100)}%):
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(successBooking.payAtCounterAmount || 0)}
                  </span>
                </div>
              </div>
            )}
            <p data-testid="booking-success-pets">
              <strong>Thú cưng:</strong>{' '}
              {Array.isArray(successBooking.pets) && successBooking.pets.length > 0
                ? successBooking.pets
                  .map(
                    (p) =>
                      `${p.name} (${p.type === 'dog' ? 'Chó' : 'Mèo'}${p.weightKg ? ` - ${p.weightKg}kg` : ''
                      })`
                  )
                  .join(', ')
                : `${successBooking.petName} (${successBooking.petType === 'cat' ? 'Mèo' : 'Chó'})`}
            </p>
            <p data-testid="booking-success-datetime">
              <strong>Ngày & Khung giờ:</strong> {successBooking.bookingTime} ngày{' '}
              {successBooking.bookingDate}
            </p>
            {successBooking.preferredGroomerName && (
              <p data-testid="booking-success-groomer">
                <strong>Thợ Grooming yêu thích đã chọn:</strong>{' '}
                <span className="font-bold text-purple-700 dark:text-purple-300">
                  {successBooking.preferredGroomerName}
                </span>
              </p>
            )}
            {successBooking.note && (
              <p data-testid="booking-success-note">
                <strong>Ghi chú / Triệu chứng:</strong> {successBooking.note}
              </p>
            )}
          </div>

          {/* Shared VietQR Payment Panel (Full 100% VietQR OR Deposit 10%/12%/15% VietQR) */}
          {(successBooking.paymentMethod === 'VIETQR' ||
            successBooking.paymentMethod === 'DEPOSIT_VIETQR') &&
            successBooking.paymentStatus !== 'PAID' && (
              <div className="text-left space-y-2.5" data-testid="booking-vietqr-panel">
                <VietQrPaymentBox
                  amount={
                    successBooking.onlinePayableAmount !== undefined
                      ? successBooking.onlinePayableAmount
                      : successBooking.paymentMethod === 'DEPOSIT_VIETQR'
                        ? successBooking.depositAmount || 0
                        : successBooking.price
                  }
                  orderId={successBooking.id}
                  autoChecking
                  compact
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={confirmingQr}
                  data-testid="booking-confirm-vietqr-btn"
                  onClick={handleSimulateBookingVietQrPaid}
                  className="w-full text-xs border-emerald-400 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                >
                  {successBooking.paymentMethod === 'DEPOSIT_VIETQR'
                    ? `✓ Xác nhận đã chuyển cọc VietQR (${formatCurrency(
                      successBooking.depositAmount || 0
                    )})`
                    : '✓ Xác nhận đã chuyển khoản VietQR (Hoàn tất thanh toán)'}
                </Button>
              </div>
            )}

          <div className="flex items-center gap-2 pt-2">
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                handleClose();
                navigate('/bookings');
              }}
              className="flex-1"
            >
              Xem lịch hẹn của tôi
            </Button>
            <Button variant="outline" size="md" onClick={handleClose} className="flex-1">
              Đóng
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Restored draft banner (SC03) */}
          {savedDraft && user && (
            <div
              data-testid="booking-draft-restored-banner"
              className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-200 font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Đã khôi phục lựa chọn dịch vụ & khung giờ trước khi đăng nhập!</span>
            </div>
          )}

          {/* Out-of-range warning (BK05) */}
          {isOutOfRange && (
            <div
              data-testid="out-of-range-warning"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <MapPin className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                Cơ sở này cách vị trí của bạn <strong>{distanceKm.toFixed(1)}km</strong>, vượt quá phạm vi đặt lịch cho phép ({MAX_BOOKING_RADIUS_KM}km).
              </span>
            </div>
          )}

          {/* Submit error banner (CC01, CC03, BK05, SC01) */}
          {submitError && (
            <div
              role="alert"
              data-testid="booking-error-banner"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Category Filter Pills & Selected Service (Dynamic Matrix + Standard Services) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="booking-service-select"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                {isVet ? 'Chọn dịch vụ khám / gói chăm sóc:' : 'Chọn gói dịch vụ chăm sóc Spa:'}
              </label>
              {dynamicCategories.length > 0 && (
                <div className="flex flex-wrap gap-1" data-testid="booking-category-filters">
                  <button
                    type="button"
                    data-testid="booking-cat-filter-ALL"
                    onClick={() => setServiceCatFilter('ALL')}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${serviceCatFilter === 'ALL'
                      ? 'bg-orange-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                  >
                    Tất cả
                  </button>
                  {dynamicCategories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-testid={`booking-cat-filter-${c.id}`}
                      onClick={() => setServiceCatFilter(c.id)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${serviceCatFilter === c.id
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}
                    >
                      {c.shortLabel || c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <select
              id="booking-service-select"
              data-testid="booking-service-select"
              value={selectedPackageId ? `pkg::${selectedPackageId}` : selectedService}
              onChange={(e) => {
                const v = e.target.value;
                if (v.startsWith('pkg::')) {
                  const pid = v.slice(5);
                  const found = approvedDynamicPackages.find((p) => p.id === pid);
                  setSelectedPackageId(pid);
                  setSelectedService(found?.name || '');
                } else {
                  setSelectedPackageId('');
                  setSelectedService(v);
                }
                setBookingTime('');
                setFieldErrors((prev) => ({ ...prev, service: undefined }));
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              <option value="">-- Chọn dịch vụ --</option>
              {filteredDynamicPackages.length > 0 && (
                <optgroup label="Gói giá động theo Loài × Cân nặng × Loại lông">
                  {filteredDynamicPackages.map((pkg) => {
                    const preview = calculateDynamicPackageEstimate({
                      pkg,
                      pets: activeSelectedPets.length > 0 ? activeSelectedPets : [{ type: 'cat', weightKg: 4 }],
                      coatType,
                    });
                    return (
                      <option key={pkg.id} value={`pkg::${pkg.id}`}>
                        {pkg.name} — ước tính {formatCurrency(preview.basePrice)} ({preview.serviceDurationMinutes}p + {preview.bufferMinutes}p đệm)
                      </option>
                    );
                  })}
                </optgroup>
              )}
              {serviceCatFilter === 'ALL' && (spa.services || []).length > 0 && (
                <optgroup label="Dịch vụ cơ sở khác">
                  {(spa.services || []).map((srv, idx) => (
                    <option key={idx} value={srv.name}>
                      {srv.name} — {formatCurrency(srv.price)} ({srv.duration})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {fieldErrors.service && (
              <p data-testid="error-service" className="mt-1 text-[11px] font-semibold text-rose-600">
                {fieldErrors.service}
              </p>
            )}
          </div>

          {/* Multi-Pet Profile Selector (BK03 + BK07) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Chọn hồ sơ thú cưng (có thể chọn nhiều bé):
            </label>
            {userPets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {userPets.map((pet) => {
                  const checked = selectedPetIds.includes(pet.id);
                  return (
                    <button
                      key={pet.id}
                      type="button"
                      data-testid={`pet-option-${pet.id}`}
                      aria-pressed={checked}
                      onClick={() => togglePetSelection(pet.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${checked
                        ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 ring-1 ring-orange-500'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                        }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                          {pet.type === 'dog' ? '🐶' : '🐱'} {pet.name}
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-bold ${checked
                            ? 'bg-orange-500 text-white'
                            : 'border border-slate-300 text-transparent'
                            }`}
                        >
                          ✓
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {pet.type === 'dog' ? 'Chó' : 'Mèo'} • <strong>{pet.weightKg} kg</strong>
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                <Input
                  id="booking-custom-pet-name"
                  label="Tên thú cưng"
                  value={customPetName}
                  onChange={(e) => {
                    setCustomPetName(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, pet: undefined }));
                  }}
                  placeholder="VD: Mochi..."
                  icon={PawPrint}
                />
                <div className="w-full">
                  <label
                    htmlFor="booking-custom-pet-type"
                    className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Loài
                  </label>
                  <select
                    id="booking-custom-pet-type"
                    data-testid="booking-custom-pet-type"
                    value={customPetType}
                    onChange={(e) => setCustomPetType(e.target.value)}
                    className="w-full h-[42px] rounded-xl border border-slate-300 dark:border-slate-700 focus:border-orange-500 focus:ring-orange-200 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3.5 py-2.5 text-sm transition-colors focus:outline-none focus:ring-3 cursor-pointer"
                  >
                    <option value="cat">🐱 Mèo</option>
                    <option value="dog">🐶 Chó</option>
                  </select>
                </div>
                <Input
                  id="booking-custom-pet-weight"
                  label="Cân nặng (kg)"
                  type="number"
                  value={customPetWeight}
                  onChange={(e) => setCustomPetWeight(e.target.value)}
                  placeholder="4.2"
                />
              </div>
            )}
            {fieldErrors.pet && (
              <p data-testid="error-pet" className="mt-1 text-[11px] font-semibold text-rose-600">
                {fieldErrors.pet}
              </p>
            )}

            {/* Coat Type Selector (affects Multi-Dimensional Pricing Matrix!) */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300">
                Loại lông thú cưng (tự tính giá ma trận):
              </span>
              <div className="flex items-center gap-1.5">
                {COAT_TYPES.map((ct) => (
                  <button
                    key={ct.id}
                    type="button"
                    data-testid={`booking-coat-${ct.id}`}
                    onClick={() => setCoatType(ct.id)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border transition-colors cursor-pointer ${coatType === ct.id
                      ? 'bg-orange-500 text-white border-orange-500'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                  >
                    {ct.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Add-ons Selector + Mandatory Public Surcharge Disclosure (Section 2) */}
          {selectableAddons.length > 0 && (
            <div
              data-testid="booking-addons-section"
              className="p-3.5 rounded-xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/50 space-y-2.5 text-xs"
            >
              <div className="font-black text-purple-900 dark:text-purple-100 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                <span>Chọn thêm dịch vụ cộng thêm (Add-ons) &amp; Đưa đón Pet Taxi:</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {selectableAddons.map((addon) => {
                  const checked = selectedAddonCodes.includes(addon.code);
                  const isTaxi = addon.code === 'PET_TAXI_PER_KM' || addon.pricingUnit === 'PER_KM';
                  return (
                    <div
                      key={addon.code}
                      className={`p-2 rounded-xl border transition-colors ${checked
                        ? 'bg-white dark:bg-slate-800 border-purple-500 ring-1 ring-purple-400/40'
                        : 'bg-white/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700'
                        }`}
                    >
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid={`booking-addon-chk-${addon.code}`}
                          checked={checked}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setSelectedAddonCodes((prev) =>
                              on ? [...new Set([...prev, addon.code])] : prev.filter((c) => c !== addon.code)
                            );
                            if (isTaxi && on && (!petTaxiKm || Number(petTaxiKm) <= 0)) {
                              setPetTaxiKm(4);
                            }
                          }}
                          className="mt-0.5 accent-purple-600 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900 dark:text-white leading-tight flex items-center gap-1">
                            {isTaxi && <Car className="w-3 h-3 text-sky-600 shrink-0" />}
                            <span>{addon.name}</span>
                          </div>
                          <div className="text-[10.5px] font-black text-purple-700 dark:text-purple-300 tabular-nums mt-0.5">
                            {isTaxi
                              ? `${formatCurrency(addon.priceValue)}/km`
                              : `+${formatCurrency(addon.priceValue)}${addon.durationMinutes ? ` (+${addon.durationMinutes}p)` : ''}`}
                          </div>
                        </div>
                      </label>
                      {isTaxi && checked && (
                        <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-600 dark:text-slate-300 font-semibold">Quãng đường (km):</span>
                          <input
                            type="number"
                            min={1}
                            max={25}
                            data-testid="booking-pet-taxi-km"
                            value={petTaxiKm}
                            onChange={(e) => setPetTaxiKm(Math.max(1, Number(e.target.value) || 1))}
                            className="w-16 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-black text-center"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mandatory Public Surcharge Disclosure Table (Admin anti-bait-and-switch rule) */}
              {transparentSurcharges.length > 0 && (
                <div
                  data-testid="booking-surcharge-disclosure"
                  className="p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800/60 space-y-1.5"
                >
                  <div className="text-[10.5px] font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Bảng Phụ phí Công khai Minh bạch (Đã được Admin kiểm duyệt mức trần):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {transparentSurcharges.map((s) => (
                      <span
                        key={s.code}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold"
                      >
                        {s.name}:{' '}
                        <strong className="text-orange-600 dark:text-orange-400">
                          {s.pricingUnit === 'PERCENT'
                            ? `+${s.priceValue}%`
                            : s.pricingUnit === 'PER_KM'
                              ? `${formatCurrency(s.priceValue)}/km`
                              : formatCurrency(s.priceValue)}
                        </strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Dynamic Price, Web Voucher Discount & Payment Method (Checkpoint 3 — Section 2.1/2.4) */}
          {(activeDynamicPackage || matchedService) && activeSelectedPets.length > 0 && (
            <div className="space-y-2.5">
              <div
                data-testid="booking-estimate-box"
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      Giá niêm yết ({activeSelectedPets.length} bé • {coatType === 'long' ? 'Lông dài' : 'Lông ngắn'}):
                    </p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {happyHourPreview.matched ? (
                        <>
                          <span className="line-through text-slate-400 mr-1.5">
                            {formatCurrency(estimate.price)}
                          </span>
                          <span className="text-orange-600 dark:text-amber-300">
                            {formatCurrency(financePreview.listedPrice)}
                          </span>
                        </>
                      ) : (
                        formatCurrency(financePreview.listedPrice)
                      )}
                      {(estimate.addonsTotal > 0 || estimate.petTaxiFee > 0) && (
                        <span className="text-[10.5px] font-semibold text-purple-600 dark:text-purple-400 ml-1">
                          (Gói {formatCurrency(estimate.basePrice)} + Add-ons/Taxi{' '}
                          {formatCurrency((estimate.addonsTotal || 0) + (estimate.petTaxiFee || 0))})
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Thời lượng &amp; Đệm khử khuẩn:</p>
                    <p
                      data-testid="booking-estimated-duration"
                      className="text-xs font-extrabold text-slate-800 dark:text-white"
                    >
                      {estimate.estimatedDurationMinutes} phút
                      {estimate.bufferMinutes > 0 && (
                        <span
                          data-testid="booking-duration-buffer-detail"
                          className="text-[10.5px] font-bold text-purple-600 dark:text-purple-400 ml-1"
                        >
                          (+{estimate.bufferMinutes}p đệm = {estimate.totalBlockedMinutes}p)
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {happyHourPreview.matched && happyHourPreview.deal && (
                  <div
                    data-testid="booking-happy-hour-badge"
                    className="flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-200 font-black bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-amber-600" />
                      🏷️ Giờ Vàng Giảm Giá ({formatDaysVi(happyHourPreview.deal.daysOfWeek)} {happyHourPreview.deal.startHour}h–{happyHourPreview.deal.endHour}h)
                    </span>
                    <span className="tabular-nums text-orange-600 dark:text-amber-300">
                      -{formatCurrency(happyHourPreview.discountAmount)}
                    </span>
                  </div>
                )}

                {isDepositMode ? (
                  <>
                    <div
                      data-testid="booking-deposit-amount-row"
                      className="flex items-center justify-between text-[11px] text-sky-700 dark:text-sky-300 font-bold bg-sky-50 dark:bg-sky-950/40 px-2.5 py-1.5 rounded-lg border border-sky-200/70 dark:border-sky-800/60"
                    >
                      <span className="inline-flex items-center gap-1">
                        <QrCode className="w-3.5 h-3.5" />
                        Đặt cọc giữ chỗ VietQR ({Math.round(spaTier.commissionRate * 100)}% phí sàn)
                      </span>
                      <span className="tabular-nums">{formatCurrency(onlinePayableNow)}</span>
                    </div>
                    <div
                      data-testid="booking-counter-remainder-row"
                      className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 font-semibold px-2.5 py-1"
                    >
                      <span>
                        Trả trực tiếp tại Spa khi đến ({Math.round(spaTier.partnerRate * 100)}%):
                      </span>
                      <span className="tabular-nums font-bold">
                        {formatCurrency(payAtCounterRemainder)}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    {financePreview.customerDiscount > 0 && (
                      <div
                        data-testid="booking-web-discount-row"
                        className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1.5 rounded-lg border border-emerald-200/70 dark:border-emerald-800/60"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          Ưu đãi đặt web Petosory (-{Math.round(financePreview.discountRate * 100)}%)
                        </span>
                        <span>-{formatCurrency(financePreview.customerDiscount)}</span>
                      </div>
                    )}

                    {effectiveVoucherDiscount > 0 && appliedVoucher && (
                      <div
                        data-testid="booking-voucher-discount-row"
                        className="flex items-center justify-between text-[11px] text-violet-700 dark:text-violet-300 font-bold bg-violet-50 dark:bg-violet-950/40 px-2.5 py-1.5 rounded-lg border border-violet-200/70 dark:border-violet-800/60"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Ticket className="w-3.5 h-3.5" />
                          Voucher đặt lịch ({appliedVoucher.code})
                        </span>
                        <span>-{formatCurrency(effectiveVoucherDiscount)}</span>
                      </div>
                    )}

                    {effectiveCoinsDiscount > 0 && (
                      <div
                        data-testid="booking-coins-discount-row"
                        className="flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-300 font-bold bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 rounded-lg border border-amber-200/70 dark:border-amber-800/60"
                      >
                        <span className="inline-flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />
                          Giảm từ Pet Xu ({effectiveCoinsUsed.toLocaleString('vi-VN')} Xu)
                        </span>
                        <span>-{formatCurrency(effectiveCoinsDiscount)}</span>
                      </div>
                    )}
                  </>
                )}

                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                    {isDepositMode ? 'Cần chuyển cọc ngay (VietQR):' : 'Tổng thanh toán:'}
                  </span>
                  <span
                    data-testid="booking-estimated-price"
                    className="text-base font-black text-orange-600 dark:text-orange-400 tabular-nums"
                  >
                    {formatCurrency(onlinePayableNow)}
                  </span>
                </div>
              </div>

              {/* Payment Method Choice: Full 100% VietQR (with promos) vs VietQR Deposit (exact commission %) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  data-testid="booking-pay-vietqr"
                  onClick={() => setPaymentMethod('VIETQR')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${paymentMethod === 'VIETQR'
                    ? 'border-sky-500 bg-sky-50/90 dark:bg-sky-950/40 ring-1 ring-sky-400/50'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-300'
                    }`}
                >
                  <div className="flex items-center justify-between gap-1.5 font-extrabold text-slate-900 dark:text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-sky-600" />
                      Thanh toán 100% VietQR
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-black">
                      -{Math.round(spaTier.maxWebDiscountRate * 100)}%
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Giảm {Math.round(spaTier.maxWebDiscountRate * 100)}% + dùng Voucher &amp; Pet Xu • Hoàn 100% nếu hủy trước 24h
                  </p>
                </button>

                <button
                  type="button"
                  data-testid="booking-pay-deposit"
                  onClick={() => setPaymentMethod('DEPOSIT_VIETQR')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${isDepositMode
                    ? 'border-orange-500 bg-orange-50/80 dark:bg-orange-950/30 ring-1 ring-orange-400/50'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-orange-300'
                    }`}
                >
                  <div className="flex items-center justify-between gap-1.5 font-extrabold text-slate-900 dark:text-white">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="w-3.5 h-3.5 text-orange-500" />
                      Đặt cọc giữ lịch VietQR
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300 font-black">
                      Cọc {Math.round(spaTier.commissionRate * 100)}%
                    </span>
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Cọc {formatCurrency(depositFinancePreview.depositAmount)} qua VietQR • Trả{' '}
                    {formatCurrency(depositFinancePreview.payAtCounterAmount)} (
                    {Math.round(spaTier.partnerRate * 100)}%) tại Spa
                  </p>
                </button>
              </div>

              {/* Booking Voucher Picker & Pet Xu Redemption (exclusive to Full 100% VietQR) */}
              {isDepositMode ? (
                <div
                  data-testid="booking-deposit-promo-note"
                  className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 text-[11px] text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <span>
                    Ưu đãi <strong>-{Math.round(spaTier.maxWebDiscountRate * 100)}%</strong>,{' '}
                    <strong>Voucher đặt lịch</strong> &amp; <strong>Pet Xu</strong> chỉ áp dụng khi
                    chọn <strong>Thanh toán 100% VietQR</strong>. Tiền cọc{' '}
                    <strong>{Math.round(spaTier.commissionRate * 100)}%</strong> được hoàn 100% nếu hủy trước 24h.
                  </span>
                  <button
                    type="button"
                    data-testid="booking-switch-full-vietqr-btn"
                    onClick={() => setPaymentMethod('VIETQR')}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10.5px] font-extrabold shrink-0 cursor-pointer transition-colors"
                  >
                    Dùng VietQR 100%
                  </button>
                </div>
              ) : (
                <div
                  data-testid="booking-voucher-coins-panel"
                  className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3 text-xs"
                >
                  {/* Booking Vouchers */}
                  <div className="space-y-2" data-testid="booking-voucher-section">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Ticket className="w-3.5 h-3.5 text-violet-500" />
                        Voucher đặt lịch của bạn
                      </span>
                      {appliedVoucher && (
                        <button
                          type="button"
                          data-testid="booking-remove-voucher-btn"
                          onClick={handleRemoveBookingVoucher}
                          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          <X className="w-3 h-3" /> Gỡ mã {appliedVoucher.code}
                        </button>
                      )}
                    </div>

                    {user ? (
                      userBookingVouchers.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5" data-testid="booking-user-voucher-list">
                          {userBookingVouchers.map((v) => {
                            const isOutdated = v.status === 'outdated';
                            const isUsed = v.status === 'used';
                            const isDisabled = isOutdated || isUsed;
                            const isSelected = appliedVoucher?.code === v.code;
                            return (
                              <button
                                key={v.id || v.code}
                                type="button"
                                data-testid={`booking-user-voucher-${v.status || 'active'}-${v.code}`}
                                disabled={isDisabled}
                                title={v.expiresAt ? `HSD: ${formatVoucherDateVi(v.expiresAt)}` : undefined}
                                onClick={() => {
                                  if (isDisabled) return;
                                  if (isSelected) {
                                    handleRemoveBookingVoucher();
                                  } else {
                                    applyBookingVoucherCode(v.code);
                                  }
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border transition-colors inline-flex items-center gap-1.5 ${isDisabled
                                  ? 'bg-slate-100 dark:bg-slate-900/60 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60 cursor-not-allowed line-through'
                                  : isSelected
                                    ? 'bg-violet-600 text-white border-violet-600 shadow-xs cursor-pointer'
                                    : 'bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-500/40 hover:bg-violet-100 dark:hover:bg-violet-950/60 cursor-pointer'
                                  }`}
                              >
                                <span>
                                  {v.code} (-{formatCurrency(v.discount)})
                                </span>
                                {isOutdated && (
                                  <span className="no-underline px-1.5 py-0.2 rounded bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-300 text-[9px] font-black uppercase">
                                    Hết hạn
                                  </span>
                                )}
                                {isUsed && (
                                  <span className="no-underline px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-500 text-[9px] font-black uppercase">
                                    Đã dùng
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <p
                          data-testid="booking-no-user-vouchers"
                          className="text-[11px] text-slate-500 dark:text-slate-400"
                        >
                          Bạn chưa có voucher đặt lịch trong ví (chỉ hiển thị voucher đặt lịch, không hiển thị voucher mua hàng).
                        </p>
                      )
                    ) : (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Đăng nhập để chọn Voucher đặt lịch cá nhân &amp; dùng Pet Xu giảm giá.
                      </p>
                    )}

                    {/* Manual Booking Voucher Code Input */}
                    <div className="flex gap-1.5 pt-0.5">
                      <div className="relative flex-1">
                        <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          data-testid="booking-voucher-input"
                          value={voucherInput}
                          onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                          placeholder="Nhập mã ưu đãi đặt lịch (VD: SPABOOK15K)"
                          className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                      </div>
                      <button
                        type="button"
                        data-testid="booking-apply-voucher-btn"
                        onClick={() => applyBookingVoucherCode(voucherInput)}
                        className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-extrabold transition-colors cursor-pointer shrink-0"
                      >
                        Áp dụng
                      </button>
                    </div>

                    {voucherFeedback && (
                      <p
                        role="status"
                        data-testid="booking-voucher-message"
                        className={`text-[11px] font-semibold ${voucherFeedback.success
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-500 dark:text-rose-400'
                          }`}
                      >
                        {voucherFeedback.message}
                      </p>
                    )}
                  </div>

                  {/* Pet Xu Redemption Toggle for Booking */}
                  {user && (
                    <div
                      data-testid="booking-coins-section"
                      className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 dark:text-white truncate">
                            {availableCoins > 0
                              ? `Dùng ${availableCoins.toLocaleString('vi-VN')} Pet Xu`
                              : 'Bạn hiện có 0 Pet Xu'}
                          </p>
                          <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            {availableCoins > 0
                              ? `Giảm thêm ${formatCurrency(maxCoinsDiscountForBooking)} (1 Xu = ${coinValueVnd}₫)`
                              : 'Điểm danh chuỗi hằng ngày để tích Xu giảm giá đặt lịch'}
                          </p>
                        </div>
                      </div>
                      {availableCoins > 0 && (
                        <button
                          type="button"
                          data-testid="booking-use-coins-toggle"
                          onClick={() => setUseCoins((prev) => !prev)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer shrink-0 ${useCoins
                            ? 'bg-emerald-500 text-white shadow-xs'
                            : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-200'
                            }`}
                        >
                          {useCoins ? 'Đang dùng ✓' : 'Áp dụng Xu'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Favorite Groomer Portfolio Picker (Section 3 — gated by Admin feature flag) */}
          {allowGroomerSelection && availableGroomers.length > 0 && (
            <div
              data-testid="booking-groomer-picker"
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-purple-600" />
                  <span>Chọn thợ Grooming yêu thích (Xem Portfolio &amp; đánh giá riêng):</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPreferredGroomerId('')}
                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${!preferredGroomerId
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 border border-slate-200 dark:border-slate-700'
                    }`}
                >
                  Bất kỳ thợ trống nào
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {availableGroomers.map((g) => {
                  const avail = isGroomerAvailableOnDate(g, bookingDate);
                  const picked = preferredGroomerId === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      data-testid={`booking-groomer-opt-${g.id}`}
                      disabled={!avail.available}
                      onClick={() => setPreferredGroomerId(picked ? '' : g.id)}
                      className={`p-2.5 rounded-xl border text-left space-y-1.5 transition-all ${!avail.available
                        ? 'opacity-55 bg-slate-100 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                        : picked
                          ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 ring-1 ring-purple-500 cursor-pointer'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-purple-400 cursor-pointer'
                        }`}
                    >
                      <div className="flex items-center gap-2">
                        <img
                          src={g.avatarUrl}
                          alt={g.fullName}
                          className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200"
                        />
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 dark:text-white truncate">
                            {g.fullName}
                          </div>
                          <div className="text-[10px] text-amber-600 font-black inline-flex items-center gap-0.5">
                            <Star className="w-2.5 h-2.5 fill-amber-400" />
                            {Number(g.rating || 5).toFixed(1)} ({g.reviewCount || 0}) • {g.yearsExperience} năm KN
                          </div>
                        </div>
                      </div>
                      <p className="text-[10px] text-slate-500 line-clamp-1">
                        {(g.specialties || [])[0] || 'Grooming chuyên nghiệp'}
                      </p>
                      {!avail.available ? (
                        <div className="text-[9.5px] font-black text-rose-600">{avail.reason}</div>
                      ) : g.portfolioImages?.[0]?.url ? (
                        <img
                          src={g.portfolioImages[0].url}
                          alt={g.portfolioImages[0].title}
                          className="w-full h-14 rounded-lg object-cover border border-slate-100"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date & Live Slot Picker (BK04) */}
          <div className="space-y-2.5">
            <Input
              label="Ngày đặt hẹn"
              data-testid="booking-date-input"
              type="date"
              value={bookingDate}
              onChange={(e) => {
                setBookingDate(e.target.value);
                setBookingTime('');
                setFieldErrors((prev) => ({ ...prev, date: undefined, slot: undefined }));
              }}
              icon={Calendar}
            />
            {fieldErrors.date && (
              <p data-testid="error-date" className="text-[11px] font-semibold text-rose-600">
                {fieldErrors.date}
              </p>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Chọn khung giờ (Slot):
                </label>
                {spaStatusInfo?.openTime && (
                  <span className="text-[10.5px] text-slate-500">
                    Giờ mở cửa: {spaStatusInfo.openTime}
                  </span>
                )}
              </div>
              {slotsLoading ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span>Đang kiểm tra khung giờ trống...</span>
                </div>
              ) : slots.length === 0 ? (
                <p className="text-xs text-rose-600 py-2">
                  Không có khung giờ khả dụng trong ngày đã chọn.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5" data-testid="slot-picker-grid">
                  {slots.map((slot) => {
                    const isPicked = bookingTime === slot.time;
                    const disabled = !slot.available;
                    const slotHh = evaluateHappyHourDiscount(
                      growthState?.happyHourDeals || [],
                      spa?.id,
                      bookingDate,
                      slot.time,
                      100000
                    );
                    return (
                      <button
                        key={slot.time}
                        type="button"
                        data-testid={`slot-btn-${slot.time}`}
                        data-slot-status={
                          slot.isPast ? 'past' : slot.isBooked ? 'booked' : 'available'
                        }
                        disabled={disabled}
                        onClick={() => {
                          setBookingTime(slot.time);
                          setFieldErrors((prev) => ({ ...prev, slot: undefined }));
                        }}
                        className={`py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all flex flex-col items-center justify-center ${disabled
                          ? 'bg-slate-100 dark:bg-slate-800/60 text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed line-through'
                          : isPicked
                            ? 'bg-orange-500 text-white border-orange-500 shadow-sm cursor-pointer'
                            : slotHh.matched
                              ? 'bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700 hover:border-amber-500 cursor-pointer'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-orange-400 cursor-pointer'
                          }`}
                      >
                        <span>
                          {slot.time}
                          {slot.totalBlockedMinutes > 60 && slot.endTime ? `–${slot.endTime}` : ''}
                        </span>
                        <span className="text-[9px] font-semibold opacity-85 no-underline">
                          {slot.isPast
                            ? 'Đã qua giờ'
                            : slot.isBooked
                              ? 'Đã kín'
                              : slotHh.matched && slotHh.deal
                                ? `🏷️ -${slotHh.deal.discountType === 'percent' ? `${slotHh.deal.discountValue}%` : `${Math.round(slotHh.deal.discountValue / 1000)}k`}`
                                : 'Còn chỗ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {fieldErrors.slot && (
                <p data-testid="error-slot" className="mt-1 text-[11px] font-semibold text-rose-600">
                  {fieldErrors.slot}
                </p>
              )}
            </div>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Tên chủ nuôi"
              data-testid="booking-contact-name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              icon={User}
            />
            <Input
              label="Số điện thoại"
              data-testid="booking-contact-phone"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              icon={Phone}
            />
          </div>

          {/* Note / Symptoms (BK02 + SC04) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="booking-note-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                {isVet
                  ? 'Triệu chứng / Tình trạng sức khỏe thú cưng:'
                  : 'Ghi chú thêm cho Spa (tính cách bé, yêu cầu sấy nhẹ...):'}
              </label>
              <span className="text-[10px] text-slate-400">
                {note.length}/{MAX_NOTE_LENGTH}
              </span>
            </div>
            <textarea
              id="booking-note-input"
              data-testid="booking-note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isVet
                  ? 'VD: Bé bỏ ăn 2 ngày, ho nhẹ, cần kiểm tra tai và tiêm phòng...'
                  : 'VD: Bé hơi nhát nước, xin vui lòng thao tác nhẹ nhàng...'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>

          {/* Policy reminder (CN01/CN02) */}
          <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/40 text-[11px] text-orange-800 dark:text-orange-200 flex items-center gap-2">
            {isVet ? (
              <Stethoscope className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="w-4 h-4 text-orange-600 shrink-0" />
            )}
            <span>
              <strong>Chính sách hủy/đổi lịch:</strong> Miễn phí hủy hoặc đổi lịch trước <strong>24 giờ</strong>. Hủy sát giờ (&lt; 24h) áp dụng phí hủy trễ 20%.
            </span>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="md" onClick={handleClose} disabled={loading}>
              Hủy
            </Button>
            <Button
              type="submit"
              data-testid="confirm-booking-btn"
              variant="primary"
              size="md"
              loading={loading}
              disabled={loading}
            >
              {user ? 'Xác nhận đặt lịch' : 'Đăng nhập & Xác nhận đặt lịch'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
export default BookingModal;
