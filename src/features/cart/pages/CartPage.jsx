import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ArrowRight,
  Trash2,
  Tag,
  ShieldCheck,
  ArrowLeft,
  Coins,
  Ticket,
  Lock,
  LogIn,
  UserPlus,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { authService } from '@/features/auth/services/authService';
import { productService } from '@/features/catalog/services/productService';
import { COIN_VALUE_VND, formatVoucherDateVi, getStreakState, syncStreakFromCloud } from '@/features/spa/services/streakService';
import { formatCurrency } from '@/shared/utils/helpers';
import CartItem from '@/features/cart/components/CartItem';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';

export const CartPage = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const {
    items,
    selectedIds,
    selectedItems,
    selectedCount,
    toggleSelectAll,
    cartCount,
    subtotal,
    shippingFee,
    promoDiscount,
    promoCode,
    promoAutoRemovedNotice,
    applyPromoCode,
    coinsDiscount,
    setCoinsDiscount,
    finalTotal,
    clearCart,
  } = useCart();

  const [inputCode, setInputCode] = useState('');
  const [promoMessage, setPromoMessage] = useState(null);
  const [catalogMap, setCatalogMap] = useState({});
  const [streakState, setStreakState] = useState(() => getStreakState(user));
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [googleRedirecting, setGoogleRedirecting] = useState(false);
  const [authModalError, setAuthModalError] = useState('');

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (active) setStreakState(getStreakState(user));
    };
    sync();
    if (user) {
      syncStreakFromCloud(user).then((cloud) => {
        if (active && cloud) setStreakState(cloud);
      });
    }
    window.addEventListener('petosory:streak-updated', sync);
    return () => {
      active = false;
      window.removeEventListener('petosory:streak-updated', sync);
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const list = await productService.getProducts({ includeHidden: true });
        if (!active) return;
        const map = {};
        (list || []).forEach((p) => {
          map[p.id] = p;
        });
        setCatalogMap(map);
      } catch {
        // ignore
      }
    };
    loadCatalog();
    window.addEventListener('petosory:products-updated', loadCatalog);
    return () => {
      active = false;
      window.removeEventListener('petosory:products-updated', loadCatalog);
    };
  }, []);

  const isItemUnavailable = (item) => {
    const prod = catalogMap[item.id];
    if (!prod) return false;
    return Boolean(prod.isHidden || prod.isDeleted || prod.moderationStatus === 'VIOLATION');
  };

  const hasSelectedUnavailable = selectedItems.some((item) => isItemUnavailable(item));
  const allSelected = items.length > 0 && selectedIds.length === items.length;

  const coinsVndValue = streakState.coins * COIN_VALUE_VND;

  const handleToggleCoins = () => {
    if (coinsDiscount > 0) {
      setCoinsDiscount(0);
    } else if (coinsVndValue > 0) {
      setCoinsDiscount(coinsVndValue);
    }
  };

  const handleApplyPromo = (e) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    const res = applyPromoCode(inputCode);
    setPromoMessage(res);
  };

  const handleProceedToCheckout = () => {
    if (selectedItems.length === 0 || hasSelectedUnavailable) return;
    if (!isAuthenticated) {
      setAuthModalError('');
      setAuthModalOpen(true);
      return;
    }
    navigate('/checkout');
  };

  const handleCheckoutGoogleSignIn = async () => {
    setAuthModalError('');
    setGoogleRedirecting(true);
    try {
      sessionStorage.setItem('petosory_post_auth_redirect', '/checkout');
      await authService.signInWithGoogleOAuth();
    } catch (err) {
      setAuthModalError(err.message || 'Không thể kết nối Google lúc này.');
      setGoogleRedirecting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-24 h-24 bg-orange-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto text-4xl shadow-inner">
          🛒
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white">
          Giỏ hàng của bạn đang trống!
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 max-w-sm mx-auto">
          Hãy dạo quanh cửa hàng Petosory để chọn những món hạt thơm ngon và đồ chơi xinh xắn cho boss nhé.
        </p>
        <div className="pt-2">
          <Link to="/shop">
            <Button variant="primary" size="lg" icon={ShoppingBag}>
              Khám phá sản phẩm ngay
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            Quản lý Giỏ hàng ({cartCount} món)
          </h1>
          <p className="text-xs text-slate-500">
            Kiểm tra số lượng và áp dụng mã voucher ưu đãi
          </p>
        </div>

        <button
          onClick={clearCart}
          className="text-xs text-rose-500 hover:text-rose-700 flex items-center gap-1 cursor-pointer font-medium"
        >
          <Trash2 className="w-4 h-4" /> Làm trống giỏ
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Cart Items List (Manage Shopping Cart use case) */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs">
          {/* TC06: Select All Bar */}
          <div className="pb-3 mb-2 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                data-testid="select-all-items"
                checked={allSelected}
                onChange={toggleSelectAll}
                className="w-4 h-4 rounded accent-orange-500 cursor-pointer"
              />
              <span>
                Chọn tất cả ({selectedIds.length}/{items.length} sản phẩm)
              </span>
            </label>
            <span className="text-slate-400">
              Đã chọn thanh toán: <strong className="text-orange-600">{selectedCount} món</strong>
            </span>
          </div>

          <div className="space-y-1">
            {items.map((item) => {
              const liveProd = catalogMap[item.id];
              return (
                <CartItem
                  key={item.id}
                  item={item}
                  isUnavailable={isItemUnavailable(item)}
                  liveStock={liveProd ? Number(liveProd.stock) : null}
                />
              );
            })}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-600 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Tiếp tục mua hàng
            </Link>
          </div>
        </div>

        {/* Right: Order Summary & Voucher */}
        <div className="lg:col-span-4 space-y-6">
          {/* Voucher input */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-orange-500" /> Mã giảm giá / Voucher
            </h4>
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                data-testid="promo-input"
                placeholder="Nhập PETOSORY20 hoặc FREESHIP"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                className="flex-1 text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500 uppercase font-mono"
              />
              <Button type="submit" variant="secondary" size="sm" data-testid="apply-promo-btn">
                Áp dụng
              </Button>
            </form>

            {promoMessage && (
              <p
                role="status"
                data-testid="promo-message"
                className={`text-xs font-semibold ${
                  promoMessage.success ? 'text-emerald-600' : 'text-rose-500'
                }`}
              >
                {promoMessage.message}
              </p>
            )}

            {promoAutoRemovedNotice && (
              <div
                role="alert"
                data-testid="promo-auto-removed-notice"
                className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{promoAutoRemovedNotice}</span>
              </div>
            )}

            <div className="text-[11px] text-slate-400 bg-slate-50 dark:bg-slate-900/60 p-2.5 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
              💡 Thử mã: <b className="text-orange-600">PETOSORY20</b> (giảm 20.000₫) hoặc{' '}
              <b className="text-orange-600">FREESHIP</b> (miễn phí vận chuyển)!
            </div>

            {/* Unlocked Daily Streak Vouchers (Shop-only) & Pet Xu (authenticated accounts only) */}
            {isAuthenticated ? (
              <>
                {(() => {
                  const shopUserVouchers = (streakState.vouchers || []).filter(
                    (v) => (v.voucherCategory || v.voucher_category || 'shop') === 'shop'
                  );
                  if (shopUserVouchers.length === 0) return null;
                  return (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Ticket className="w-3.5 h-3.5 text-orange-500" /> Voucher mua hàng từ chuỗi đăng nhập:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {shopUserVouchers.map((v) => {
                          const isOutdated = v.status === 'outdated';
                          const isUsed = v.status === 'used';
                          const isDisabled = isOutdated || isUsed;
                          return (
                            <button
                              key={v.id || v.code}
                              type="button"
                              data-testid={`cart-user-voucher-${v.status || 'active'}-${v.code}`}
                              disabled={isDisabled}
                              title={
                                v.expiresAt ? `HSD: ${formatVoucherDateVi(v.expiresAt)}` : undefined
                              }
                              onClick={() => {
                                if (isDisabled) return;
                                setInputCode(v.code);
                                const res = applyPromoCode(v.code);
                                setPromoMessage(res);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors inline-flex items-center gap-1.5 ${
                                isDisabled
                                  ? 'bg-slate-100 dark:bg-slate-800/70 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60 cursor-not-allowed line-through'
                                  : promoCode === v.code
                                  ? 'bg-orange-500 text-white border-orange-500 cursor-pointer'
                                  : 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/40 hover:bg-orange-100 cursor-pointer'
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
                    </div>
                  );
                })()}

                {streakState.coins > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                      <div className="text-xs">
                        <p className="font-bold text-slate-800 dark:text-white">
                          Dùng {streakState.coins.toLocaleString('vi-VN')} Pet Xu
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Giảm thêm {formatCurrency(coinsVndValue)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleCoins}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
                        coinsDiscount > 0
                          ? 'bg-emerald-500 text-white'
                          : 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 hover:bg-amber-200'
                      }`}
                    >
                      {coinsDiscount > 0 ? 'Đang dùng ✓' : 'Áp dụng Xu'}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Đăng nhập để dùng Pet Xu &amp; Voucher cá nhân</span>
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/login', { state: { from: '/cart', reason: 'cart' } })}
                  className="text-orange-600 dark:text-orange-400 font-bold hover:underline shrink-0 cursor-pointer"
                >
                  Đăng nhập
                </button>
              </div>
            )}
          </div>

          {/* Pricing breakdown */}
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">Tóm tắt thanh toán</h4>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Tiền hàng ({selectedCount} sản phẩm đã chọn):</span>
                <span data-testid="cart-subtotal" className="font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(subtotal)}
                </span>
              </div>

              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Phí vận chuyển:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {shippingFee === 0 ? (
                    <span className="text-emerald-600 font-bold">MIỄN PHÍ</span>
                  ) : (
                    formatCurrency(shippingFee)
                  )}
                </span>
              </div>

              {promoDiscount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Mã voucher giảm giá ({promoCode}):</span>
                  <span>-{formatCurrency(promoDiscount)}</span>
                </div>
              )}

              {coinsDiscount > 0 && (
                <div className="flex justify-between text-amber-600 dark:text-amber-400 font-semibold">
                  <span>Giảm từ Pet Xu:</span>
                  <span>-{formatCurrency(coinsDiscount)}</span>
                </div>
              )}

              <div className="border-t border-slate-100 dark:border-slate-700 pt-3 flex justify-between items-baseline">
                <span className="text-sm font-bold text-slate-900 dark:text-white">Tổng cộng:</span>
                <span data-testid="cart-total" className="text-xl font-black text-orange-600">
                  {formatCurrency(finalTotal)}
                </span>
              </div>
            </div>

            {hasSelectedUnavailable && (
              <div
                role="alert"
                data-testid="unavailable-checkout-warning"
                className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Có sản phẩm không còn khả dụng trong mục đã chọn. Vui lòng bỏ chọn hoặc xóa sản phẩm đó trước khi thanh toán.
                </span>
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              className="w-full mt-4"
              data-testid="proceed-checkout-btn"
              disabled={selectedItems.length === 0 || hasSelectedUnavailable}
              icon={isAuthenticated ? ArrowRight : Lock}
              onClick={handleProceedToCheckout}
            >
              {selectedItems.length === 0
                ? 'Vui lòng chọn sản phẩm'
                : isAuthenticated
                ? `Tiến hành Đặt hàng (${selectedCount} món)`
                : 'Đăng nhập để Thanh toán'}
            </Button>

            <div className="flex items-center justify-center gap-1 text-[11px] text-slate-400 text-center pt-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Giao dịch bảo mật 100% qua SSL</span>
            </div>
          </div>
        </div>
      </div>

      {/* Guest Checkout Auth Prompt Modal */}
      <Modal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title="Đăng nhập để tiến hành thanh toán"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Để gắn đơn hàng vào tài khoản của bạn, lưu lịch sử theo dõi vận đơn và áp dụng{' '}
            <strong className="text-orange-600 dark:text-orange-400">Pet Xu / Voucher chuỗi</strong>,
            vui lòng đăng nhập hoặc tạo tài khoản (giỏ hàng hiện tại vẫn được giữ nguyên).
          </p>

          {authModalError && (
            <p className="text-xs text-rose-500 font-semibold">{authModalError}</p>
          )}

          <button
            type="button"
            disabled={googleRedirecting}
            onClick={handleCheckoutGoogleSignIn}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-700/70 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-bold flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-70"
          >
            {googleRedirecting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
                <span>Đang chuyển tới Google...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Tiếp tục nhanh bằng Google</span>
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
                navigate('/login', { state: { from: '/checkout', reason: 'checkout' } })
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
                navigate('/register', { state: { from: '/checkout', reason: 'checkout' } })
              }
            >
              Đăng ký mới
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
export default CartPage;
