import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Star,
  MapPin,
  Clock,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  PawPrint,
  Route,
  Calendar,
  MessageSquare,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Award,
  Camera,
  Scale,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { spaService } from '../../services/spaService';
import {
  spaProfileService,
  BRANCH_MEDIA_CATEGORIES,
} from '../../services/spaProfileService';
import { spaPricingService } from '../../services/spaPricingService';
import { spaGrowthService } from '../../services/spaGrowthService';
import { formatCurrency } from '../../utils/helpers';
import { isVetLocation } from '../../utils/maps';

const formatReviewDate = (iso) => {
  if (!iso) return 'Gần đây';
  try {
    const d = new Date(iso);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
      2,
      '0'
    )}/${d.getFullYear()}`;
  } catch {
    return 'Gần đây';
  }
};

export const SpaDetailModal = ({
  isOpen,
  onClose,
  spa,
  onBook,
  onGetDirections,
  onRatingUpdated,
  onOpenCompare,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [liveSpa, setLiveSpa] = useState(spa);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [branchProfile, setBranchProfile] = useState(null);
  const [spaceCatFilter, setSpaceCatFilter] = useState('ALL');
  const [pricingData, setPricingData] = useState(null);
  const [pinnedPortfolioReviews, setPinnedPortfolioReviews] = useState([]);

  // Reviews state
  const [reviews, setReviews] = useState([]);
  const [distribution, setDistribution] = useState({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
  const [reviewsLoading, setReviewsLoading] = useState(false);

  // New Review Form state
  const [voteRating, setVoteRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [petName, setPetName] = useState(user?.pets?.[0]?.name || '');
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  useEffect(() => {
    setLiveSpa(spa);
    setActivePhotoIndex(0);
    setReviewError('');
    setReviewSuccess('');
  }, [spa?.id]);

  // Close on Escape key & lock background scroll
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  // Fetch latest facility details (set up by Spa Owner) & customer reviews
  useEffect(() => {
    if (!isOpen || !spa?.id) return;
    let cancelled = false;

    const loadDetailAndReviews = async () => {
      setReviewsLoading(true);
      try {
        const [spaRes, revData, profState, priceState, growthData] = await Promise.all([
          fetch(`/api/spas/${encodeURIComponent(spa.id)}`).then((r) => (r.ok ? r.json() : null)),
          spaService.getSpaReviews(spa.id).catch(() => null),
          spaProfileService.getState().catch(() => null),
          spaPricingService.getState().catch(() => null),
          spaGrowthService.getState().catch(() => null),
        ]);
        if (cancelled) return;
        if (priceState) setPricingData(priceState);
        if (growthData?.verifiedReviews) {
          setPinnedPortfolioReviews(
            growthData.verifiedReviews.filter(
              (r) => r.spaId === spa.id && r.isPinnedPortfolio && r.reportStatus !== 'REMOVED'
            )
          );
        }
        if (profState?.publicBranches) {
          const matched =
            profState.publicBranches.find((b) => b.linkedSpaId === spa.id) ||
            profState.publicBranches[0] ||
            null;
          setBranchProfile(matched);
        }
        if (spaRes) {
          setLiveSpa((prev) => ({
            ...prev,
            ...spaRes,
            distanceNum: prev?.distanceNum,
            distanceText: prev?.distanceText,
          }));
        }
        if (revData) {
          setReviews(Array.isArray(revData.reviews) ? revData.reviews : []);
          if (revData.distribution) setDistribution(revData.distribution);
          setLiveSpa((prev) =>
            prev
              ? {
                  ...prev,
                  rating: revData.rating ?? prev.rating,
                  reviewCount: revData.reviewCount ?? prev.reviewCount,
                }
              : prev
          );
        } else if (Array.isArray(spaRes?.reviews)) {
          setReviews(spaRes.reviews);
        }
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    };

    loadDetailAndReviews();
    return () => {
      cancelled = true;
    };
  }, [isOpen, spa?.id]);

  const galleryPhotos = useMemo(() => {
    if (!liveSpa) return [];
    const list =
      Array.isArray(liveSpa.gallery) && liveSpa.gallery.length > 0
        ? liveSpa.gallery
        : [liveSpa.image].filter(Boolean);
    return list.length > 0
      ? list
      : ['https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=800&auto=format&fit=crop&q=80'];
  }, [liveSpa]);

  const sortedServices = useMemo(() => {
    const list = Array.isArray(liveSpa?.services) ? liveSpa.services : [];
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [liveSpa?.services]);

  if (!isOpen || !liveSpa) return null;

  const isVet = isVetLocation(liveSpa);
  const isOpenNow = liveSpa.isOpen !== false && liveSpa.acceptingBookings !== false;
  const totalReviews = Number(liveSpa.reviewCount || reviews.length) || 0;
  const hasReviews = totalReviews > 0 && Number(liveSpa.rating) > 0;
  const totalDistVotes = Object.values(distribution).reduce((sum, n) => sum + Number(n || 0), 0);

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');

    if (!user) {
      onClose();
      navigate('/login', { state: { from: '/map' } });
      return;
    }

    if (comment.trim().length < 5) {
      setReviewError('Vui lòng nhập nhận xét tối thiểu 5 ký tự để giúp khách hàng khác tham khảo.');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await spaService.addSpaReview(liveSpa.id, {
        rating: voteRating,
        comment: comment.trim(),
        petName: petName.trim(),
      });
      setReviews(Array.isArray(res.reviews) ? res.reviews : []);
      if (res.distribution) setDistribution(res.distribution);
      setLiveSpa((prev) => ({
        ...prev,
        rating: res.rating,
        reviewCount: res.reviewCount,
      }));
      setComment('');
      setVoteRating(5);
      setReviewSuccess('Cảm ơn bạn đã chia sẻ đánh giá thực tế về cơ sở!');
      if (onRatingUpdated) {
        onRatingUpdated(liveSpa.id, { rating: res.rating, reviewCount: res.reviewCount });
      }
    } catch (err) {
      setReviewError(err?.message || 'Không thể gửi đánh giá lúc này.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spa-detail-modal-title"
      data-testid="spa-detail-modal"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Wide Centered Horizontal Rectangle Panel */}
      <div className="relative z-10 w-full max-w-5xl max-h-[90dvh] sm:max-h-[86vh] bg-white dark:bg-[#0f172a] rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-2xl overflow-hidden flex flex-col animate-scale-up">
        {/* Top Header Strip */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-3 bg-slate-50/90 dark:bg-[#0b1320]/95 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${
                isVet
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-500/30'
                  : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300 border border-orange-300/60 dark:border-orange-500/30'
              }`}
            >
              {isVet ? <Stethoscope className="w-3 h-3" /> : <PawPrint className="w-3 h-3" />}
              <span>{isVet ? 'Phòng khám Thú y' : 'Pet Spa & Grooming'}</span>
            </span>
            <h2
              id="spa-detail-modal-title"
              data-testid="spa-detail-name"
              className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate"
            >
              {liveSpa.name}
            </h2>
            {(branchProfile?.verifiedBadge || liveSpa.verified === true) && (
              <span
                data-testid="spa-detail-verified-badge"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black shrink-0"
              >
                <Award className="w-3 h-3" /> Spa Xác Thực
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết cơ sở"
            data-testid="close-spa-detail-btn"
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Horizontal 2-Column Body */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {/* LEFT COLUMN (7 cols): Photo Gallery, Location/Info, Description & Notable Services */}
          <div className="lg:col-span-7 p-5 sm:p-6 space-y-5 lg:h-full lg:overflow-y-auto">
            {/* Photo Gallery */}
            <div className="space-y-2.5">
              <div className="relative h-52 sm:h-60 w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <img
                  src={galleryPhotos[activePhotoIndex] || galleryPhotos[0]}
                  alt={`Không gian tại ${liveSpa.name}`}
                  data-testid="spa-detail-main-photo"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shadow-md backdrop-blur-md ${
                      isOpenNow
                        ? 'bg-emerald-600/90 text-white'
                        : 'bg-rose-600/90 text-white'
                    }`}
                  >
                    {isOpenNow ? '● Đang mở cửa' : '● Tạm đóng cửa'}
                  </span>
                  {liveSpa.distanceText && (
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-900/80 text-white backdrop-blur-md">
                      {liveSpa.distanceText}
                    </span>
                  )}
                </div>
                <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-slate-900/85 text-amber-400 text-xs font-black backdrop-blur-md flex items-center gap-1 shadow-lg">
                  <Star
                    className={`w-3.5 h-3.5 ${
                      hasReviews ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                    }`}
                  />
                  {hasReviews ? (
                    <>
                      <span data-testid="spa-detail-rating-badge">{Number(liveSpa.rating).toFixed(1)}</span>
                      <span className="text-slate-300 font-semibold text-[11px]">({totalReviews})</span>
                    </>
                  ) : (
                    <span data-testid="spa-detail-rating-badge" className="text-slate-300 font-semibold text-[11px]">
                      Chưa có đánh giá
                    </span>
                  )}
                </div>
              </div>

              {galleryPhotos.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {galleryPhotos.map((photoUrl, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActivePhotoIndex(idx)}
                      aria-label={`Xem ảnh ${idx + 1} của ${liveSpa.name}`}
                      className={`w-16 h-12 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-500 ${
                        activePhotoIndex === idx
                          ? 'border-orange-500 scale-105 shadow-md'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={photoUrl}
                        alt={`Ảnh ${idx + 1} - ${liveSpa.name}`}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Key Facility Info Grid */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-2.5 text-xs">
              {liveSpa.tag && (
                <p className="text-[11px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{liveSpa.tag}</span>
                </p>
              )}
              <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                <span data-testid="spa-detail-address" className="font-semibold leading-snug">
                  {liveSpa.address}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-500" />
                  Giờ mở cửa: <strong className="text-slate-900 dark:text-white">{liveSpa.openTime || '08:00 - 20:30'}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-sky-500" />
                  Hotline: <strong className="text-slate-900 dark:text-white">{liveSpa.phone || '1900 6868'}</strong>
                </span>
              </div>
              {liveSpa.description && (
                <p
                  data-testid="spa-detail-description"
                  className="pt-2 border-t border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 leading-relaxed"
                >
                  {liveSpa.description}
                </p>
              )}
            </div>

            {/* Real Space Gallery & Hygiene Standards (Admin-Moderated) */}
            {branchProfile && (
              <div
                data-testid="customer-spa-space-gallery"
                className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-800/50 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-black text-purple-900 dark:text-purple-100">
                    <Camera className="w-4 h-4 text-purple-600" />
                    <span>Không gian Thực tế &amp; Tiêu chuẩn Vệ sinh ({branchProfile.hygieneScore}/100)</span>
                  </div>
                  {onOpenCompare && (
                    <button
                      type="button"
                      data-testid="spa-detail-compare-btn"
                      onClick={() => {
                        onClose();
                        onOpenCompare(branchProfile.id);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Scale className="w-3 h-3" />
                      <span>So sánh vệ sinh các chi nhánh</span>
                    </button>
                  )}
                </div>

                <div className="text-[11px] text-slate-700 dark:text-slate-200 space-y-1">
                  <div>
                    <strong>Quy trình khử trùng:</strong> {branchProfile.sterilizationProtocol}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {branchProfile.hasCatSeparation && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        ✓ Khu tách riêng cho Mèo
                      </span>
                    )}
                    {branchProfile.hasCamera247 && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                        ✓ Camera giám sát 24/7
                      </span>
                    )}
                  </div>
                </div>

                {/* Category Filter Pills */}
                <div className="flex flex-wrap gap-1">
                  <button
                    type="button"
                    data-testid="customer-space-cat-ALL"
                    onClick={() => setSpaceCatFilter('ALL')}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                      spaceCatFilter === 'ALL'
                        ? 'bg-purple-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Tất cả ({(branchProfile.approvedMedia || []).length})
                  </button>
                  {BRANCH_MEDIA_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      data-testid={`customer-space-cat-${c.id}`}
                      onClick={() => setSpaceCatFilter(c.id)}
                      className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                        spaceCatFilter === c.id
                          ? 'bg-purple-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {c.shortLabel}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2" data-testid="customer-spa-approved-media-grid">
                  {(branchProfile.approvedMedia || [])
                    .filter((m) => spaceCatFilter === 'ALL' || m.category === spaceCatFilter)
                    .map((m) => (
                      <div
                        key={m.id}
                        data-testid={`customer-space-media-${m.id}`}
                        className="rounded-xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      >
                        <img src={m.imageUrl} alt={m.title} className="w-full h-24 object-cover" />
                        <div className="p-2">
                          <div className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                            {m.title}
                          </div>
                          {m.caption && (
                            <p className="text-[10px] text-slate-500 line-clamp-1">{m.caption}</p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Dynamic Pricing Matrix & Transparent Surcharge Preview (Section 2) */}
            {pricingData?.publicPackages?.length > 0 && (() => {
              const directPkgs = pricingData.publicPackages.filter((p) => p.linkedSpaId === liveSpa.id);
              const showPkgs =
                directPkgs.length > 0
                  ? directPkgs
                  : pricingData.publicPackages.filter((p) => p.spaAccountId === 'spa-acct-1');
              const showSurcharges = (pricingData.addons || []).filter(
                (a) => a.isActive !== false && a.isPublicDisclosed !== false
              );
              return (
                <div
                  data-testid="spa-detail-dynamic-pricing"
                  className="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      <span>Gói giá động theo Loài/Cân nặng/Lông &amp; Phụ phí minh bạch ({showPkgs.length} gói)</span>
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {showPkgs.slice(0, 4).map((pkg) => {
                      const minP = Math.min(...(pkg.pricingMatrix || []).map((r) => Number(r.shortCoatPrice) || 0));
                      const maxP = Math.max(...(pkg.pricingMatrix || []).map((r) => Number(r.longCoatPrice) || 0));
                      return (
                        <div
                          key={pkg.id}
                          className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] space-y-0.5"
                        >
                          <div className="font-extrabold text-slate-900 dark:text-white leading-snug">
                            {pkg.name}
                          </div>
                          <div className="font-black text-orange-600 dark:text-orange-400 tabular-nums">
                            {formatCurrency(minP)} – {formatCurrency(maxP)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Bao gồm +{pkg.defaultBufferMinutes}p đệm dọn lông &amp; khử khuẩn bàn
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {showSurcharges.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/50 text-[10px]">
                      {showSurcharges.slice(0, 5).map((s) => (
                        <span
                          key={s.code}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
                        >
                          {s.name}:{' '}
                          <strong className="text-purple-700 dark:text-purple-300">
                            {s.pricingUnit === 'PERCENT'
                              ? `+${s.priceValue}%`
                              : s.pricingUnit === 'PER_KM'
                              ? `${formatCurrency(s.priceValue)}/km`
                              : formatCurrency(s.priceValue)}
                          </strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Notable Services */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-orange-500" />
                  <span>Dịch vụ đáng chú ý ({sortedServices.length})</span>
                </h3>
                <span className="text-[11px] text-slate-400">
                  Do Chủ cơ sở thiết lập &amp; niêm yết
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" data-testid="spa-detail-services">
                {sortedServices.map((srv, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl border flex flex-col justify-between gap-2 transition-colors ${
                      srv.featured
                        ? 'bg-orange-50/70 dark:bg-orange-950/25 border-orange-200 dark:border-orange-700/50'
                        : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700/70'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                          {srv.name}
                        </p>
                        {srv.featured && (
                          <span className="px-1.5 py-0.5 rounded-md bg-orange-500 text-white text-[9px] font-extrabold uppercase shrink-0">
                            Nổi bật
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Thời lượng dự kiến: {srv.duration || '60 phút'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/50">
                      <span className="text-xs font-black text-orange-600 dark:text-orange-400">
                        {formatCurrency(srv.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onBook && onBook(liveSpa);
                        }}
                        className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                      >
                        Đặt ngay →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN (5 cols): Star Rating Summary, Customer Reviews & Write Review Form */}
          <div className="lg:col-span-5 p-5 sm:p-6 bg-slate-50/60 dark:bg-[#0b1320]/60 flex flex-col gap-4 lg:h-full lg:overflow-y-auto">
            {pinnedPortfolioReviews.length > 0 && (
              <div
                data-testid="spa-detail-pinned-portfolio"
                className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-700 space-y-2 text-xs"
              >
                <p className="font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-amber-600" />
                  📌 Tác phẩm &amp; Đánh giá Đẹp được Spa ghim đầu trang ({pinnedPortfolioReviews.length})
                </p>
                {pinnedPortfolioReviews.map((pr) => (
                  <div
                    key={pr.id}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 flex items-start gap-2.5"
                  >
                    {pr.photoUrl && (
                      <img src={pr.photoUrl} alt={pr.petName} className="w-14 h-14 rounded-lg object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-black text-slate-900 dark:text-white text-[11.5px]">
                        {pr.customerName} • Bé {pr.petName} ({'★'.repeat(pr.rating)})
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">"{pr.comment}"</p>
                      {pr.spaReply && (
                        <p className="text-[10.5px] font-semibold text-purple-700 dark:text-purple-300">
                          Spa phản hồi: {pr.spaReply}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Rating Breakdown Card */}
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-amber-500" />
                  <span>Đánh giá từ khách hàng</span>
                </h3>
                <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  Đã trải nghiệm
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-center pr-4 border-r border-slate-200 dark:border-slate-700 shrink-0">
                  <p
                    data-testid="spa-detail-avg-rating"
                    className="text-3xl font-black text-slate-900 dark:text-white leading-none"
                  >
                    {hasReviews ? Number(liveSpa.rating).toFixed(1) : '—'}
                  </p>
                  <div className="flex items-center justify-center gap-0.5 mt-1.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          hasReviews && s <= Math.round(Number(liveSpa.rating))
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-1">
                    <strong data-testid="spa-detail-review-count">{totalReviews}</strong> lượt đánh giá
                  </p>
                </div>

                <div className="flex-1 space-y-1">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const cnt = Number(distribution[star] || 0);
                    const pct = totalDistVotes > 0 ? Math.round((cnt / totalDistVotes) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-2 text-[11px]">
                        <span className="w-6 text-right font-bold text-slate-600 dark:text-slate-300 shrink-0">
                          {star}★
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-6 text-slate-400 text-[10px] shrink-0">{cnt}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Interactive Vote Stars & Comment Box */}
            <form
              onSubmit={handleSubmitReview}
              className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-white">
                  Gửi đánh giá &amp; vote sao:
                </span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Chọn số sao">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = star <= (hoverRating || voteRating);
                    return (
                      <button
                        key={star}
                        type="button"
                        data-testid={`review-star-${star}`}
                        aria-label={`Đánh giá ${star} sao`}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setVoteRating(star)}
                        className="p-0.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400 rounded"
                      >
                        <Star
                          className={`w-5 h-5 transition-transform hover:scale-110 ${
                            active
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                type="text"
                data-testid="review-petname-input"
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                placeholder="Tên bé cưng (tuỳ chọn, VD: Bé Mochi - Mèo Anh)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />

              <textarea
                rows={2}
                data-testid="review-comment-input"
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  if (reviewError) setReviewError('');
                }}
                placeholder={
                  user
                    ? 'Chia sẻ trải nghiệm thực tế về dịch vụ, không gian, thái độ nhân viên...'
                    : 'Đăng nhập để chia sẻ đánh giá và vote sao cho cơ sở này...'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
              />

              {reviewError && (
                <div
                  role="alert"
                  data-testid="review-error"
                  className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{reviewError}</span>
                </div>
              )}

              {reviewSuccess && (
                <div
                  role="status"
                  data-testid="review-success"
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{reviewSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                data-testid="submit-review-btn"
                disabled={submittingReview}
                className="w-full py-2 px-3 rounded-xl bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-400"
              >
                {submittingReview ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>{user ? 'Gửi đánh giá của bạn' : 'Đăng nhập để đánh giá'}</span>
              </button>
            </form>

            {/* Reviews List — flows cleanly all the way down to the bottom footer divider */}
            <div className="space-y-2.5 pb-1" data-testid="spa-detail-reviews-list">
              {reviewsLoading ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                  <span>Đang tải đánh giá khách hàng...</span>
                </div>
              ) : reviews.length === 0 ? (
                <p className="text-center py-6 text-xs text-slate-400">
                  Chưa có đánh giá nào. Hãy là người đầu tiên chia sẻ trải nghiệm nhé!
                </p>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 rounded-2xl bg-white dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                          {(rev.authorName || 'K').charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {rev.authorName}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {rev.petName || 'Khách hàng Petosory'} • {formatReviewDate(rev.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                      {rev.comment}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-3.5 sm:px-6 py-3 sm:py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block">
            Sẵn sàng đưa bé trải nghiệm dịch vụ tại <strong className="text-slate-800 dark:text-white">{liveSpa.name}</strong>?
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGetDirections && onGetDirections(liveSpa);
              }}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-600 text-sky-700 dark:text-sky-300 hover:text-white border border-sky-200 dark:border-sky-500/30 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <Route className="w-4 h-4" />
              <span>Chỉ đường</span>
            </button>
            <button
              type="button"
              data-testid="detail-modal-book-btn"
              onClick={() => {
                onClose();
                onBook && onBook(liveSpa);
              }}
              className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl text-white text-xs font-extrabold shadow-md inline-flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                isVet
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25 focus:ring-emerald-500'
                  : 'bg-orange-500 hover:bg-orange-600 shadow-orange-500/25 focus:ring-orange-500'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Đặt lịch ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default SpaDetailModal;
