import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  MapPin,
  ShoppingCart,
  User,
  Search,
  Menu,
  X,
  Heart,
  ChevronDown,
  LogOut,
  Package,
  Calendar,
  LayoutDashboard,
  ShieldCheck,
  Store,
  Moon,
  Sun,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useCart } from '../../hooks/useCart';
import { useLocation as useAppLocation } from '../../hooks/useLocation';
import { useThemeContext } from '../../context/ThemeContext';
import { ROLES, isManagementRole, getRoleHomePath } from '../../utils/constants';
import { cmsService } from '../../services/cmsService';
import UserAvatar from '../common/UserAvatar';

export const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, logout } = useAuth();
  const { cartCount } = useCart();
  const { areaNotice, clearAreaNotice } = useAppLocation();
  const { theme, toggleTheme } = useThemeContext();

  const isManager = isManagementRole(role);
  const homePath = getRoleHomePath(role);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [siteContact, setSiteContact] = useState(() => cmsService.getCachedSiteMeta().siteContact);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const syncContact = () => {
      cmsService.getPublicSiteMeta().then((m) => {
        if (m?.siteContact) setSiteContact(m.siteContact);
      });
    };
    syncContact();
    window.addEventListener('petosory:cms-updated', syncContact);
    return () => window.removeEventListener('petosory:cms-updated', syncContact);
  }, []);

  useEffect(() => {
    if (searchOpen && !isManager) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [searchOpen, isManager]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isManager && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isManager]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setSearchOpen(false);
      setMobileMenuOpen(false);
    }
  };

  const handleQuickSearch = (keyword) => {
    navigate(`/shop?search=${encodeURIComponent(keyword)}`);
    setSearchQuery('');
    setSearchOpen(false);
  };

  const navLinks = isManager
    ? []
    : [
      { label: 'Trang chủ', path: '/' },
      { label: 'Cửa hàng', path: '/shop' },
      { label: 'Lịch hẹn', path: '/bookings' },
      { label: 'Tình trạng Pet', path: '/pet-status' },
      { label: 'Cẩm nang Pet', path: '/blogs' },
    ];

  const portalSubtitle =
    role === ROLES.SPA_OWNER
      ? 'Cổng Chủ Spa'
      : role === ROLES.SHOP_OWNER
        ? 'Cổng Chủ Shop'
        : role === ROLES.ADMIN
          ? 'Cổng Quản trị sàn'
          : 'Pet Spa & Store';

  const handleLogout = async () => {
    await logout();
    setUserDropdownOpen(false);
    setMobileMenuOpen(false);
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-[1100] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 transition-colors shadow-xs">
      {/* Top micro bar for demo switch & location */}
      <div className="bg-slate-900 text-slate-300 text-[11px] sm:text-xs px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="flex items-center gap-1.5 text-orange-400 font-medium min-w-0">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate" data-testid="header-brand-tagline">
              {siteContact?.brandTagline || 'PETOSORY-Nền tảng chăm sóc thú cưng One For All'}
            </span>
          </span>
          <span className="hidden sm:inline text-slate-500">|</span>
          <div className="hidden sm:flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-sky-400" />
            <span>Khu vực:</span>
            <span className="text-white font-semibold">{siteContact?.areaLabel || 'Hà Nội'}</span>
          </div>
        </div>

        {/* Contact info & Perks */}
        <div className="hidden sm:flex items-center gap-4 text-slate-400">
          <span>
            Hotline CSKH:{' '}
            <strong className="text-orange-400" data-testid="header-hotline">
              {siteContact?.hotline || '1900 6868'}
            </strong>
          </span>
          <span className="text-slate-600">•</span>
          <span data-testid="header-perk-text">
            {isManager
              ? 'Hệ thống quản lý & vận hành đối tác Petosory'
              : siteContact?.headerPerkText || 'Giao hàng tận nơi • Miễn phí vận chuyển từ 500k'}
          </span>
        </div>
      </div>

      {/* Out-of-Hanoi area notice bar */}
      {areaNotice && (
        <div className="bg-amber-500/15 dark:bg-amber-950/80 border-b border-amber-400/50 dark:border-amber-700/70 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <MapPin className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>{areaNotice}</span>
          </div>
          <button
            type="button"
            onClick={clearAreaNotice}
            aria-label="Đóng thông báo khu vực"
            className="p-1 rounded-lg hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main navigation bar */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between h-15 sm:h-18 gap-1.5 sm:gap-2 xl:gap-3">
          {/* Logo */}
          <Link to={homePath} className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 group min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-400 flex items-center justify-center text-white shadow-md shadow-orange-500/25 group-hover:scale-105 transition-transform shrink-0">
              <span className="text-lg sm:text-2xl">🐾</span>
            </div>
            <div className="min-w-0">
              <span className="text-base sm:text-xl xl:text-2xl font-black bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 bg-clip-text text-transparent tracking-tight">
                Petosory
              </span>
              <span className="hidden xl:block text-[10px] font-semibold text-slate-400 uppercase tracking-widest -mt-1">
                {portalSubtitle}
              </span>
            </div>
          </Link>

          {/* Desktop Nav Links — Customer discovery links for Customer/Guest; focused management links for Managers */}
          <nav
            data-testid="header-desktop-nav"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 min-w-0 overflow-x-auto scrollbar-none"
          >
            {navLinks.map((link) => {
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`px-2 xl:px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${isActive
                    ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-orange-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                >
                  {link.label}
                </Link>
              );
            })}
            {role === ROLES.SPA_OWNER && (
              <Link
                to="/owner-dashboard"
                className="px-2.5 xl:px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors inline-flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span>Quản lý Spa</span>
              </Link>
            )}
            {role === ROLES.SHOP_OWNER && (
              <Link
                to="/shop-dashboard"
                className="px-2.5 xl:px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors inline-flex items-center gap-1.5"
              >
                <Store className="w-3.5 h-3.5 shrink-0" />
                <span>Quản lý Shop</span>
              </Link>
            )}
            {role === ROLES.ADMIN && (
              <Link
                to="/admin"
                className="px-2.5 xl:px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Quản trị sàn</span>
              </Link>
            )}
            {isManager && (
              <Link
                to="/profile"
                className={`px-2.5 xl:px-3 py-2 rounded-xl text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 ${location.pathname === '/profile'
                    ? 'bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-orange-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>Tài khoản</span>
              </Link>
            )}
          </nav>

          {/* Actions: Search Trigger (Customer only), Theme Toggle, Cart (Customer only), User profile */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Compact Square Search Trigger Button — Customer/Guest only */}
            {!isManager && (
              <button
                type="button"
                data-testid="header-search-trigger"
                onClick={() => setSearchOpen((prev) => !prev)}
                aria-label="Mở tìm kiếm sản phẩm"
                aria-expanded={searchOpen}
                title="Tìm kiếm sản phẩm (Ctrl+K)"
                className={`${user ? 'flex' : 'hidden min-[360px]:flex'
                  } w-8 h-8 sm:w-10 sm:h-10 rounded-xl border transition-all items-center justify-center cursor-pointer shadow-xs shrink-0 ${searchOpen
                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-500/20 text-orange-600 dark:text-orange-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-orange-400 hover:text-orange-600'
                  }`}
              >
                <Search className="w-4 h-4 shrink-0" />
              </button>
            )}
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={toggleTheme}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-amber-400 hover:bg-orange-50 dark:hover:bg-slate-700 cursor-pointer transition-all flex items-center justify-center shadow-xs hover:scale-105 active:scale-95 shrink-0"
              title={theme === 'dark' ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 fill-amber-400" />
              ) : (
                <Moon className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
              )}
            </button>

            {/* Cart Icon — Customer/Guest only */}
            {!isManager && (
              <Link
                to="/cart"
                data-testid="header-cart-link"
                className="relative w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-800 hover:text-orange-600 transition-colors group shrink-0"
                title="Giỏ hàng của bạn"
              >
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-110 transition-transform" />
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 sm:-top-1 sm:-right-1 bg-rose-500 text-white text-[10px] sm:text-[11px] font-bold w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shadow-xs animate-scale-up">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </Link>
            )}

            {/* User Dropdown */}
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-1 sm:gap-2 p-1 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-400 bg-white dark:bg-slate-800 cursor-pointer transition-colors"
                >
                  <UserAvatar
                    data-testid="header-avatar-img"
                    src={user.avatar}
                    alt={user.fullName || 'Ảnh đại diện'}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full border border-orange-200 dark:border-slate-600"
                  />
                  <span className="hidden xl:inline text-xs font-semibold text-slate-800 dark:text-slate-200 max-w-[110px] truncate">
                    {user.fullName}
                  </span>
                  <ChevronDown className="hidden sm:inline w-3.5 h-3.5 text-slate-400" />
                </button>

                {userDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-700 py-2 z-50 animate-scale-up"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-700">
                      <p className="text-xs text-slate-400">Đăng nhập với</p>
                      <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
                        {user.fullName}
                      </p>
                      <span className="inline-block mt-0.5 text-[10px] px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-600 dark:text-orange-400 font-semibold uppercase">
                        {user.role}
                      </span>
                    </div>

                    <Link
                      to="/profile"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors"
                    >
                      <User className="w-4 h-4 text-orange-500" />
                      <span>{isManager ? 'Thông tin tài khoản' : 'Hồ sơ & Thú cưng'}</span>
                    </Link>

                    {!isManager && (
                      <>
                        <Link
                          to="/pet-status"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors"
                        >
                          <Heart className="w-4 h-4 text-rose-500" />
                          <span>Cập nhật tình trạng Pet</span>
                        </Link>

                        <Link
                          to="/bookings"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors"
                        >
                          <Calendar className="w-4 h-4 text-emerald-500" />
                          <span>Lịch hẹn của tôi</span>
                        </Link>

                        <Link
                          to="/orders"
                          className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-700 transition-colors"
                        >
                          <Package className="w-4 h-4 text-sky-500" />
                          <span>Đơn hàng của tôi</span>
                        </Link>
                      </>
                    )}

                    {role === ROLES.SPA_OWNER && (
                      <Link
                        to="/owner-dashboard"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-purple-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        <LayoutDashboard className="w-4 h-4 text-purple-500" />
                        <span>Bảng quản lý Spa</span>
                      </Link>
                    )}

                    {role === ROLES.SHOP_OWNER && (
                      <Link
                        to="/shop-dashboard"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        <Store className="w-4 h-4 text-emerald-500" />
                        <span>Bảng quản lý Shop</span>
                      </Link>
                    )}

                    {role === ROLES.ADMIN && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4 text-rose-500" />
                        <span>Bảng Quản trị sàn</span>
                      </Link>
                    )}

                    <div className="border-t border-slate-100 dark:border-slate-700 my-1" />

                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-700 transition-colors text-left cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1 sm:gap-2">
                <Link
                  to="/login"
                  className="px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-sm font-semibold whitespace-nowrap text-slate-700 dark:text-slate-200 hover:text-orange-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap bg-orange-500 hover:bg-orange-600 text-white shadow-sm shadow-orange-500/25 transition-all"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Spacious Expandable Search Drawer — Customer/Guest only */}
      {!isManager && searchOpen && (
        <div
          data-testid="header-search-panel"
          className="border-t border-slate-100 dark:border-slate-800 bg-white/98 dark:bg-slate-900/98 backdrop-blur-md shadow-lg animate-scale-up"
        >
          <div className="max-w-3xl mx-auto px-3 sm:px-6 py-3 sm:py-4 space-y-3">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5 sm:gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  data-testid="header-search-input"
                  placeholder="Tìm kiếm thức ăn hạt, pate mèo, sữa tắm..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl py-2.5 pl-10 sm:pl-11 pr-9 sm:pr-10 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/60 focus:border-orange-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-3 sm:px-5 py-2.5 rounded-2xl bg-orange-500 hover:bg-orange-600 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                Tìm kiếm
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Đóng thanh tìm kiếm"
                className="p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-medium mr-1">Gợi ý nhanh:</span>
              {['Royal Canin', 'Pate Me-O', 'Sữa tắm SOS', 'Cát vệ sinh', 'Đồ chơi'].map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => handleQuickSearch(kw)}
                  className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-orange-500/20 text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-300 font-medium transition-colors cursor-pointer"
                >
                  {kw}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-4 space-y-3">
          {!isManager && (
            <form onSubmit={handleSearchSubmit} className="relative">
              <input
                type="text"
                placeholder="Tìm sản phẩm, dịch vụ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-100 dark:bg-slate-800 rounded-xl py-2 pl-4 pr-10 text-sm focus:outline-none"
              />
              <button type="submit" className="absolute right-3 top-2.5 text-slate-400">
                <Search className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-800"
              >
                {link.label}
              </Link>
            ))}
            {!isManager && (
              <Link
                to="/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-800"
              >
                Đơn hàng của tôi
              </Link>
            )}
            {role === ROLES.SPA_OWNER && (
              <Link
                to="/owner-dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/40 flex items-center gap-2"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Quản lý Spa</span>
              </Link>
            )}
            {role === ROLES.SHOP_OWNER && (
              <Link
                to="/shop-dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>Quản lý Shop</span>
              </Link>
            )}
            {role === ROLES.ADMIN && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Quản trị sàn (Admin)</span>
              </Link>
            )}
            {isManager && (
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-orange-50 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <User className="w-4 h-4 text-orange-500" />
                <span>Thông tin tài khoản</span>
              </Link>
            )}
          </div>

          {!user && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-center rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-center rounded-xl text-xs font-bold bg-orange-500 text-white"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
export default Header;

