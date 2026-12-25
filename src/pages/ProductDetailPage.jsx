import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Star,
  ShoppingCart,
  ShieldCheck,
  Truck,
  RotateCcw,
  Plus,
  Minus,
  Check,
  MessageSquare,
  ChevronRight,
  Heart,
  Share2,
  Zap,
  CalendarClock,
  Layers,
  Repeat,
  MessageCircle,
  HelpCircle,
  Send,
  Store,
} from 'lucide-react';
import { productService } from '../services/productService';
import { crmService } from '../services/crmService';
import {
  PET_SPECIES,
  PET_LIFE_STAGES,
  PET_HEALTH_TAGS,
  analyzeProductExpiry,
} from '../services/catalogGovernanceService';
import {
  fulfillmentService,
  AUTOSHIP_INTERVALS,
} from '../services/fulfillmentService';
import { formatCurrency } from '../utils/helpers';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import RatingStars from '../components/common/RatingStars';
import FeedbackModal from '../components/product/FeedbackModal';
import CustomerChatDrawer from '../components/product/CustomerChatDrawer';
import Button from '../components/common/Button';

export const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, startBuyNow } = useCart();
  const { user, isAuthenticated } = useAuth();

  const [product, setProduct] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [isAdded, setIsAdded] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [autoshipInterval, setAutoshipInterval] = useState(30);
  const [subscribingAutoship, setSubscribingAutoship] = useState(false);
  const [autoshipNotice, setAutoshipNotice] = useState(null);
  const [crmState, setCrmState] = useState(() => crmService.getStateSync());
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [qaInput, setQaInput] = useState('');
  const [submittingQa, setSubmittingQa] = useState(false);
  const [qaNotice, setQaNotice] = useState(null);

  const loadCrmData = async () => {
    const data = await crmService.getState();
    if (data) setCrmState(data);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [prod, revs, crm] = await Promise.all([
        productService.getProductById(id),
        productService.getReviews(id),
        crmService.getState(),
      ]);
      setProduct(prod);
      setReviews(revs);
      if (crm) setCrmState(crm);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const onCrmUpdated = () => loadCrmData();
    window.addEventListener('petosory:crm-updated', onCrmUpdated);
    return () => window.removeEventListener('petosory:crm-updated', onCrmUpdated);
  }, [id]);

  const activeVariant =
    Array.isArray(product?.variants) && product.variants.length > 0
      ? product.variants[selectedVariantIdx] || product.variants[0]
      : null;
  const effectivePrice = activeVariant?.price ? Number(activeVariant.price) : Number(product?.price) || 0;
  const effectiveStock =
    activeVariant && activeVariant.stock !== undefined
      ? Number(activeVariant.stock)
      : Number(product?.stock) || 0;

  const buildCartProduct = () =>
    activeVariant
      ? {
          ...product,
          price: effectivePrice,
          selectedVariant: activeVariant.label,
          name: `${product.name} (${activeVariant.label})`,
        }
      : product;

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(buildCartProduct(), quantity);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  // TC03: Buy Now direct to checkout without mixing existing cart items
  const handleBuyNow = () => {
    if (!product || effectiveStock <= 0) return;
    startBuyNow(buildCartProduct(), quantity);
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/checkout?mode=buynow', reason: 'checkout' } });
      return;
    }
    navigate('/checkout?mode=buynow');
  };

  const handleSubscribeAutoship = async () => {
    if (!product || effectiveStock <= 0) return;
    if (!isAuthenticated || !user?.email) {
      navigate('/login', { state: { from: `/product/${id}`, reason: 'autoship' } });
      return;
    }
    setSubscribingAutoship(true);
    setAutoshipNotice(null);
    try {
      const sub = await fulfillmentService.createAutoship({
        customerEmail: user.email,
        customerName: user.fullName || user.name || 'Khách hàng Petosory',
        shopId: product.shopId || 'shop-flagship',
        shopName: product.shopName || 'Petosory Flagship Store',
        productId: product.id,
        productName: product.name,
        productImage: product.image,
        variantLabel: activeVariant?.label || '',
        quantity,
        unitPrice: effectivePrice,
        intervalDays: Number(autoshipInterval) || 30,
        discountPercent: 5,
        paymentMethod: 'VNPAY',
      });
      setAutoshipNotice({
        type: 'success',
        text: `Đã đăng ký Mua định kỳ mỗi ${sub.intervalDays} ngày (-5%)! Hệ thống sẽ tự nhắc thanh toán & đẩy đơn về Shop trước kỳ giao.`,
      });
    } catch (err) {
      setAutoshipNotice({
        type: 'error',
        text: err.message || 'Không thể đăng ký gói Mua định kỳ lúc này.',
      });
    } finally {
      setSubscribingAutoship(false);
    }
  };

  const handleReviewSubmit = async ({ rating, comment }) => {
    const res = await productService.addReview(id, {
      rating,
      comment,
      userName: user?.fullName || 'Khách hàng',
    });
    setProduct(res.product);
    setReviews((prev) => [res.review, ...prev]);
  };

  const handleOpenChat = () => {
    if (!isAuthenticated || !user?.email) {
      navigate('/login', { state: { from: `/product/${id}`, reason: 'chat' } });
      return;
    }
    setChatDrawerOpen(true);
  };

  const handleAskQuestion = async (e) => {
    e.preventDefault();
    if (!product) return;
    if (!isAuthenticated || !user?.email) {
      navigate('/login', { state: { from: `/product/${id}`, reason: 'qa' } });
      return;
    }
    const q = qaInput.trim();
    if (q.length < 5) {
      setQaNotice({ type: 'error', text: 'Vui lòng nhập câu hỏi rõ ràng (tối thiểu 5 ký tự).' });
      return;
    }
    setSubmittingQa(true);
    setQaNotice(null);
    try {
      await crmService.askProductQuestion({
        productId: product.id,
        productName: product.name,
        shopId: product.shopId || 'shop-flagship',
        question: q,
      });
      setQaInput('');
      await loadCrmData();
      setQaNotice({
        type: 'success',
        text: 'Đã gửi câu hỏi công khai! Chủ Shop sẽ sớm phản hồi ngay bên dưới sản phẩm.',
      });
    } catch (err) {
      setQaNotice({
        type: 'error',
        text: err?.message || 'Không thể gửi câu hỏi lúc này.',
      });
    } finally {
      setSubmittingQa(false);
    }
  };

  // Combine visible CRM reviews (excluding HIDDEN_BY_ADMIN) + local product reviews
  const visibleCrmReviews = (crmState?.reviews || []).filter(
    (r) => r.productId === id && r.moderationStatus !== 'HIDDEN_BY_ADMIN'
  );
  const combinedReviews = [
    ...visibleCrmReviews.map((r) => ({
      id: r.id,
      isCrmReview: true,
      userName: r.customerName || 'Khách hàng',
      rating: r.rating,
      comment: r.comment,
      date: r.createdAt,
      shopReply: r.shopReply,
      shopRepliedAt: r.shopRepliedAt,
      shopName: r.shopName || product?.shopName || 'Petosory Flagship Store',
    })),
    ...reviews.filter(
      (lr) => !visibleCrmReviews.some((cr) => cr.id === lr.id)
    ),
  ];

  const productQAs = (crmState?.qas || []).filter((q) => q.productId === id);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-400">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-sm">Đang tải thông tin sản phẩm...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <h2 className="text-xl font-bold text-slate-800">Không tìm thấy sản phẩm này!</h2>
        <Link to="/shop" className="text-orange-600 text-sm font-semibold underline mt-2 block">
          Quay lại cửa hàng
        </Link>
      </div>
    );
  }

  const discountPercent = product.originalPrice && product.originalPrice > effectivePrice
    ? Math.round(((product.originalPrice - effectivePrice) / product.originalPrice) * 100)
    : 0;
  const expiryInfo = analyzeProductExpiry(product);
  const speciesObj = PET_SPECIES.find(
    (s) => s.id === (product.petAttributes?.species || product.petType || 'all')
  );
  const lifeStageObj = PET_LIFE_STAGES.find(
    (ls) => ls.id === (product.petAttributes?.lifeStage || 'all')
  );
  const healthLabels = (product.petAttributes?.healthTags || [])
    .map((tid) => PET_HEALTH_TAGS.find((h) => h.id === tid)?.label)
    .filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-orange-600">Trang chủ</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/shop" className="hover:text-orange-600">Cửa hàng</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 dark:text-white font-medium truncate max-w-xs">{product.name}</span>
      </nav>

      {/* Main product presentation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Gallery */}
        <div className="lg:col-span-5 space-y-4">
          <div className="relative aspect-square rounded-3xl overflow-hidden bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 shadow-md">
            <img
              src={product.image}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            {discountPercent > 0 && (
              <span className="absolute top-4 left-4 bg-rose-500 text-white text-xs font-black px-3 py-1 rounded-full shadow-md">
                Giảm {discountPercent}%
              </span>
            )}
          </div>
        </div>

        {/* Right: Info & Actions */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-orange-600 uppercase tracking-widest">
                {product.brand}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                Còn {effectiveStock} sản phẩm
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
              {product.name}
            </h1>

            {/* Rating summary */}
            <div className="flex items-center gap-3 pt-1">
              <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-slate-800 px-3 py-1 rounded-xl">
                <RatingStars rating={product.rating} size="sm" />
                <span className="text-xs font-bold text-amber-600">{product.rating}</span>
              </div>
              <span className="text-xs text-slate-400">
                Dựa trên <b>{product.reviewCount}</b> đánh giá của khách hàng
              </span>
            </div>
          </div>

          {/* Pricing Box */}
          <div className="bg-orange-50/70 dark:bg-slate-800/60 p-4 sm:p-5 rounded-2xl border border-orange-100 dark:border-slate-700 flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
            <span data-testid="product-detail-price" className="text-2xl sm:text-3xl font-black text-orange-600">
              {formatCurrency(effectivePrice)}
            </span>
            {product.originalPrice && product.originalPrice > effectivePrice && (
              <span className="text-xs sm:text-sm text-slate-400 line-through">
                {formatCurrency(product.originalPrice)}
              </span>
            )}
            {product.originalPrice && product.originalPrice > effectivePrice && (
              <span className="text-xs text-emerald-600 font-bold sm:ml-auto">
                ✓ Tiết kiệm {formatCurrency(product.originalPrice - effectivePrice)}
              </span>
            )}
          </div>

          {/* Near-Expiry Clearance Callout or Batch Expiry Info */}
          {expiryInfo.hasBatch && (
            <div
              className={`p-3 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                product.isNearExpiryClearance
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                  : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <span className="font-bold flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
                {product.isNearExpiryClearance
                  ? `Xả kho cận date minh bạch • Lô ${expiryInfo.earliestBatchCode} (HSD: ${expiryInfo.earliestExpiry} — còn ${expiryInfo.daysRemaining} ngày)`
                  : `Lô hàng mới nhất: ${expiryInfo.earliestBatchCode} • Hạn sử dụng: ${expiryInfo.earliestExpiry}`}
              </span>
            </div>
          )}

          {/* Product Variants Selector */}
          {Array.isArray(product.variants) && product.variants.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-orange-500" />
                Chọn phân loại hàng:
              </h4>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v, idx) => {
                  const selected = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.id || v.label}
                      type="button"
                      data-testid={`product-variant-option-${idx}`}
                      onClick={() => setSelectedVariantIdx(idx)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        selected
                          ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 ring-1 ring-orange-500'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <span>{v.label}</span>
                      <span className="ml-1.5 text-[11px] opacity-75">
                        ({formatCurrency(v.price)})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pet-Specific Attributes & Ingredients */}
          {(speciesObj || lifeStageObj || healthLabels.length > 0 || product.petAttributes?.breed || product.ingredients) && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 space-y-2 text-xs">
              <h4 className="font-bold text-slate-800 dark:text-white uppercase tracking-wider text-[11px]">
                Thông tin chuyên biệt cho thú cưng
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {speciesObj && (
                  <span className="px-2.5 py-1 rounded-full bg-orange-100/80 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 font-bold text-[11px]">
                    {speciesObj.emoji} {speciesObj.label}
                  </span>
                )}
                {lifeStageObj && (
                  <span className="px-2.5 py-1 rounded-full bg-sky-100/80 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 font-bold text-[11px]">
                    Độ tuổi: {lifeStageObj.label}
                  </span>
                )}
                {healthLabels.map((hl) => (
                  <span
                    key={hl}
                    className="px-2.5 py-1 rounded-full bg-teal-100/80 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-bold text-[11px]"
                  >
                    ✓ {hl}
                  </span>
                ))}
              </div>
              {product.petAttributes?.breed && (
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Giống phù hợp:</strong> {product.petAttributes.breed}
                </p>
              )}
              {product.ingredients && (
                <p className="text-slate-600 dark:text-slate-300">
                  <strong>Thành phần:</strong> {product.ingredients}
                </p>
              )}
            </div>
          )}

          {/* Features Highlights */}
          {product.features && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                Đặc điểm nổi bật:
              </h4>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                {product.features.map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Quantity & Add to Cart button */}
          <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Số lượng:</span>
              <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center text-sm font-bold text-slate-800 dark:text-white">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2.5 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                variant="outline"
                size="lg"
                className="flex-1"
                data-testid="add-to-cart-btn"
                onClick={handleAddToCart}
                disabled={effectiveStock <= 0}
              >
                {isAdded ? (
                  <>
                    <Check className="w-5 h-5 mr-2" /> Đã thêm {quantity} sản phẩm vào giỏ!
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-5 h-5 mr-2" /> Thêm vào giỏ hàng
                  </>
                )}
              </Button>

              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                data-testid="buy-now-btn"
                onClick={handleBuyNow}
                disabled={effectiveStock <= 0}
              >
                <Zap className="w-5 h-5 mr-1.5" /> Mua ngay
              </Button>

              <Link to="/cart" className="sm:w-auto">
                <Button variant="secondary" size="lg" className="w-full">
                  Giỏ hàng
                </Button>
              </Link>
            </div>

            {/* Direct Live Chat with Shop Bar */}
            <div className="p-3.5 rounded-2xl bg-orange-50/70 dark:bg-orange-950/25 border border-orange-200 dark:border-orange-900/60 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
                  <Store className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                    {product.shopName || 'Petosory Flagship Store'}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Cần tư vấn kích thước, thành phần dị ứng hay cách đổi hạt cho bé?
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="product-chat-shop-btn"
                onClick={handleOpenChat}
                className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat trực tiếp với Shop</span>
              </button>
            </div>

            {/* Auto-ship / Recurring Subscription Card */}
            <div
              data-testid="customer-autoship-card"
              className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/70 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Repeat className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-black text-indigo-950 dark:text-indigo-100">
                      Mua định kỳ tự động (Auto-ship) — Giảm thêm 5%
                    </p>
                    <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                      Tự động giao hạt / cát định kỳ, không lo hết đồ cho bé • Tạm dừng hoặc hủy bất kỳ lúc nào.
                    </p>
                  </div>
                </div>
                <span className="text-sm font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
                  {formatCurrency(Math.round(effectivePrice * quantity * 0.95))} / kỳ
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <select
                  data-testid="customer-autoship-interval"
                  value={autoshipInterval}
                  onChange={(e) => setAutoshipInterval(Number(e.target.value))}
                  className="px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white"
                >
                  {AUTOSHIP_INTERVALS.map((opt) => (
                    <option key={opt.days} value={opt.days}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="customer-autoship-subscribe-btn"
                  disabled={effectiveStock <= 0 || subscribingAutoship}
                  onClick={handleSubscribeAutoship}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Repeat className="w-4 h-4" />
                  <span>
                    {subscribingAutoship ? 'Đang đăng ký...' : 'Đăng ký Mua định kỳ (-5%)'}
                  </span>
                </button>
              </div>

              {autoshipNotice && (
                <div
                  data-testid="customer-autoship-notice"
                  className={`p-2.5 rounded-xl text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                    autoshipNotice.type === 'error'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  <span>{autoshipNotice.text}</span>
                  {autoshipNotice.type === 'success' && (
                    <Link
                      to="/orders?tab=AUTOSHIP"
                      className="underline font-black text-indigo-700 dark:text-indigo-300"
                    >
                      Quản lý gói định kỳ →
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Commitments strip */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2.5 sm:gap-3 p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700 text-center text-[11px] text-slate-600 dark:text-slate-400">
            <div className="flex flex-col items-center gap-1">
              <Truck className="w-4 h-4 text-orange-500" />
              <span>Giao hàng tận nơi</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-sky-500" />
              <span>100% Chính hãng</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <RotateCcw className="w-4 h-4 text-emerald-500" />
              <span>Đổi trả 7 ngày</span>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Reviews Tabs */}
      <div className="space-y-6 pt-6">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
          <h3 className="text-lg font-black text-slate-900 dark:text-white">
            Mô tả chi tiết sản phẩm
          </h3>
        </div>
        <div
          data-testid="product-detail-description-box"
          className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
        >
          {product.description ? (
            <p className="whitespace-pre-line">{product.description}</p>
          ) : (
            <p className="text-slate-400 italic">
              Chủ shop chưa cập nhật mô tả chi tiết cho sản phẩm này.
            </p>
          )}
          {product.ingredients && product.ingredients !== product.description && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-white uppercase tracking-wider mb-1">
                Thành phần / Chất liệu chính
              </h4>
              <p className="whitespace-pre-line">{product.ingredients}</p>
            </div>
          )}
          {Array.isArray(product.features) && product.features.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
              <h4 className="text-xs font-extrabold text-slate-800 dark:text-white uppercase tracking-wider mb-1.5">
                Ưu điểm nổi bật
              </h4>
              <ul className="list-disc pl-5 space-y-1">
                {product.features.map((f, idx) => (
                  <li key={idx}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Customer Reviews Section & Submit Feedback */}
        <div className="space-y-4 pt-6" data-testid="product-reviews-section">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Đánh giá từ khách hàng ({combinedReviews.length})
              </h3>
              <p className="text-xs text-slate-400">
                Chia sẻ cảm nhận thực tế sau khi sử dụng • Các đánh giá vi phạm đã được Admin kiểm duyệt ẩn
              </p>
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={MessageSquare}
              onClick={() => setFeedbackModalOpen(true)}
            >
              Viết đánh giá sản phẩm
            </Button>
          </div>

          <div className="space-y-3">
            {combinedReviews.map((rev) => (
              <div
                key={rev.id}
                data-testid={rev.isCrmReview ? `product-crm-review-${rev.id}` : `product-review-${rev.id}`}
                className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 font-bold text-xs flex items-center justify-center">
                      {(rev.userName || 'K')[0]}
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-slate-800 dark:text-white">
                        {rev.userName}
                      </h5>
                      <span className="text-[10px] text-slate-400">{rev.date}</span>
                    </div>
                  </div>
                  <RatingStars rating={rev.rating} size="sm" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-10">
                  {rev.comment}
                </p>
                {rev.shopReply && (
                  <div className="ml-10 p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-900/50 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold text-orange-700 dark:text-orange-300">
                        Phản hồi của {rev.shopName || 'Shop'}
                      </span>
                      {rev.shopRepliedAt && (
                        <span className="text-slate-400">{rev.shopRepliedAt}</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200">{rev.shopReply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Public Product Q&A Section */}
        <div className="space-y-4 pt-6" data-testid="product-qa-section">
          <div>
            <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-orange-500" />
              <span>Hỏi đáp công khai về sản phẩm ({productQAs.length})</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Đặt câu hỏi về kích thước, thành phần dị ứng hoặc bảo quản — Shop sẽ trả lời công khai cho mọi khách tham khảo.
            </p>
          </div>

          <form
            onSubmit={handleAskQuestion}
            className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                data-testid="product-qa-input"
                value={qaInput}
                onChange={(e) => setQaInput(e.target.value)}
                placeholder="VD: Hạt này chó Poodle 5 tháng dị ứng gà có ăn được không shop?"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
              />
              <button
                type="submit"
                data-testid="product-qa-submit-btn"
                disabled={submittingQa}
                className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 dark:hover:bg-orange-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingQa ? 'Đang gửi...' : 'Gửi câu hỏi'}</span>
              </button>
            </div>
            {qaNotice && (
              <div
                className={`text-xs font-bold px-3 py-2 rounded-xl ${
                  qaNotice.type === 'error'
                    ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {qaNotice.text}
              </div>
            )}
          </form>

          <div className="space-y-3" data-testid="product-qa-list">
            {productQAs.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
                Chưa có câu hỏi nào cho sản phẩm này. Hãy là người đầu tiên đặt câu hỏi!
              </div>
            ) : (
              productQAs.map((qa) => (
                <div
                  key={qa.id}
                  data-testid={`product-qa-item-${qa.id}`}
                  className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 space-y-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5">
                      Q
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        {qa.question}
                      </p>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {qa.customerName} • {qa.createdAt}
                      </div>
                    </div>
                  </div>

                  {qa.answer ? (
                    <div className="ml-8 p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-emerald-600 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        A
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                          {qa.answer}
                        </p>
                        <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold mt-1">
                          {qa.answeredBy || qa.shopName} • {qa.answeredAt}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="ml-8 text-[11px] italic text-slate-400">
                      Đang chờ Chủ Shop phản hồi công khai...
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Feedback Modal */}
      <FeedbackModal
        isOpen={feedbackModalOpen}
        onClose={() => setFeedbackModalOpen(false)}
        targetTitle={product.name}
        onSubmit={handleReviewSubmit}
      />

      {/* Customer Live Chat Drawer */}
      <CustomerChatDrawer
        isOpen={chatDrawerOpen}
        onClose={() => setChatDrawerOpen(false)}
        shopId={product.shopId || 'shop-flagship'}
        shopName={product.shopName || 'Petosory Flagship Store'}
        product={product}
        user={user}
      />
    </div>
  );
};
export default ProductDetailPage;
