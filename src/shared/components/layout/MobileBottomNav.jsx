import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  MapPin,
  Heart,
  ShoppingBag,
  Calendar,
  LayoutDashboard,
  Store,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useCart } from '@/features/cart/hooks/useCart';
import { ROLES, isManagementRole } from '../../utils/constants';

export const MobileBottomNav = () => {
  const location = useLocation();
  const { role } = useAuth();
  const { cartCount } = useCart();

  const isManager = isManagementRole(role);

  const items = isManager
    ? [
        role === ROLES.SPA_OWNER
          ? { label: 'Quản lý Spa', path: '/owner-dashboard', icon: LayoutDashboard }
          : role === ROLES.SHOP_OWNER
          ? { label: 'Quản lý Shop', path: '/shop-dashboard', icon: Store }
          : { label: 'Quản trị sàn', path: '/admin', icon: ShieldCheck },
        { label: 'Tài khoản', path: '/profile', icon: User },
      ]
    : [
        { label: 'Trang chủ', path: '/', icon: Home },
        { label: 'Pet Map', path: '/map', icon: MapPin },
        { label: 'Pet 2D', path: '/pet-status', icon: Heart },
        { label: 'Cửa hàng', path: '/shop', icon: ShoppingBag, badge: cartCount },
        { label: 'Lịch hẹn', path: '/bookings', icon: Calendar },
      ];

  return (
    <nav
      data-testid="mobile-bottom-nav"
      aria-label="Điều hướng nhanh trên điện thoại"
      className="md:hidden fixed bottom-0 inset-x-0 z-[1050] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.45)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className={`grid ${isManager ? 'grid-cols-2' : 'grid-cols-5'} h-16 max-w-lg mx-auto px-1`}>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.path === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.path);

          return (
            <Link
              key={item.path}
              to={item.path}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 ${
                isActive
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-8 h-1 rounded-full bg-orange-500"
                />
              )}
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} aria-hidden="true" />
                {item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </div>
              <span className={`text-[10px] leading-none truncate ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
