import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { CartProvider } from '@/features/cart/context/CartContext';
import { LocationProvider } from '@/app/providers/LocationContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { isManagementRole, getRoleHomePath } from '@/shared/utils/constants';

// Layout components
import Header from '@/shared/components/layout/Header';
import Footer from '@/shared/components/layout/Footer';
import MobileBottomNav from '@/shared/components/layout/MobileBottomNav';

// Pages matching Package Diagram & Use Case Diagram
import HomePage from '@/features/catalog/pages/HomePage';
import MapPage from '@/features/spa/pages/MapPage';
import ShopPage from '@/features/catalog/pages/ShopPage';
import ProductDetailPage from '@/features/catalog/pages/ProductDetailPage';
import SpaDetailPage from '@/features/spa/pages/SpaDetailPage';
import CartPage from '@/features/cart/pages/CartPage';
import CheckoutPage from '@/features/checkout/pages/CheckoutPage';
import OrdersPage from '@/features/orders/pages/OrdersPage';
import OrderDetailPage from '@/features/orders/pages/OrderDetailPage';
import BookingsPage from '@/features/spa/pages/BookingsPage';
import ProfilePage from '@/features/user/pages/ProfilePage';
import PetStatusPage from '@/features/spa/pages/PetStatusPage';
import BlogPage from '@/features/blog/pages/BlogPage';
import BlogDetailPage from '@/features/blog/pages/BlogDetailPage';
import LoginPage from '@/features/auth/pages/LoginPage';
import RegisterPage from '@/features/auth/pages/RegisterPage';
import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage';
import OwnerDashboardPage from '@/features/spa/pages/OwnerDashboardPage';
import ShopDashboardPage from '@/features/spa/pages/ShopDashboardPage';
import AdminDashboardPage from '@/features/spa/pages/AdminDashboardPage';

// Customer-only route guard: management roles (SPA_OWNER, SHOP_OWNER, ADMIN) focus solely on their management portal
function CustomerOnlyRoute({ children }) {
  const { role } = useAuth();
  if (isManagementRole(role)) {
    return <Navigate to={getRoleHomePath(role)} replace />;
  }
  return children;
}

function RoleFallbackRedirect() {
  const { role } = useAuth();
  return <Navigate to={getRoleHomePath(role)} replace />;
}

// Reset window scroll to top (header) on every route/query navigation unless jumping to an explicit #hash anchor
function ScrollToTop() {
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, search, hash]);

  return null;
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <BrowserRouter>
              <ScrollToTop />
              <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors pb-16 md:pb-0">
                <Header />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<CustomerOnlyRoute><HomePage /></CustomerOnlyRoute>} />
                    <Route path="/map" element={<CustomerOnlyRoute><MapPage /></CustomerOnlyRoute>} />
                    <Route path="/shop" element={<CustomerOnlyRoute><ShopPage /></CustomerOnlyRoute>} />
                    <Route path="/product/:id" element={<CustomerOnlyRoute><ProductDetailPage /></CustomerOnlyRoute>} />
                    <Route path="/spa/:id" element={<CustomerOnlyRoute><SpaDetailPage /></CustomerOnlyRoute>} />
                    <Route path="/cart" element={<CustomerOnlyRoute><CartPage /></CustomerOnlyRoute>} />
                    <Route path="/checkout" element={<CustomerOnlyRoute><CheckoutPage /></CustomerOnlyRoute>} />
                    <Route path="/orders" element={<CustomerOnlyRoute><OrdersPage /></CustomerOnlyRoute>} />
                    <Route path="/orders/:id" element={<CustomerOnlyRoute><OrderDetailPage /></CustomerOnlyRoute>} />
                    <Route path="/bookings" element={<CustomerOnlyRoute><BookingsPage /></CustomerOnlyRoute>} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/pet-status" element={<CustomerOnlyRoute><PetStatusPage /></CustomerOnlyRoute>} />
                    <Route path="/blogs" element={<CustomerOnlyRoute><BlogPage /></CustomerOnlyRoute>} />
                    <Route path="/blogs/:id" element={<CustomerOnlyRoute><BlogDetailPage /></CustomerOnlyRoute>} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route path="/owner-dashboard" element={<OwnerDashboardPage />} />
                    <Route path="/shop-dashboard" element={<ShopDashboardPage />} />
                    <Route path="/admin" element={<AdminDashboardPage />} />
                    <Route path="*" element={<RoleFallbackRedirect />} />
                  </Routes>
                </main>
                <Footer />
                <MobileBottomNav />
              </div>
            </BrowserRouter>
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
