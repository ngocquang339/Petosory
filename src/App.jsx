import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { LocationProvider } from './context/LocationContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './hooks/useAuth';
import { isManagementRole, getRoleHomePath } from './utils/constants';
import { cmsService, applyDocumentSeo } from './services/cmsService';

// Layout components
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import MobileBottomNav from './components/layout/MobileBottomNav';
import LegalReconsentModal from './components/common/LegalReconsentModal';
import MaintenanceGateOverlay from './components/common/MaintenanceGateOverlay';

// Pages matching Package Diagram & Use Case Diagram
import HomePage from './pages/HomePage';
import MapPage from './pages/MapPage';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import SpaDetailPage from './pages/SpaDetailPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import BookingsPage from './pages/BookingsPage';
import ProfilePage from './pages/ProfilePage';
import PetStatusPage from './pages/PetStatusPage';
import BlogPage from './pages/BlogPage';
import BlogDetailPage from './pages/BlogDetailPage';
import StaticPageView from './pages/StaticPageView';
import HelpCenterPage from './pages/HelpCenterPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import OwnerDashboardPage from './pages/OwnerDashboardPage';
import ShopDashboardPage from './pages/ShopDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

const normalizePath = (p) => {
  const s = String(p || '/').trim();
  return s.length > 1 ? s.replace(/\/+$/, '').toLowerCase() : '/';
};

// Customer-only route guard: management roles (SPA_OWNER, SHOP_OWNER, ADMIN) focus solely on their management portal
function CustomerOnlyRoute({ children }) {
  const { role } = useAuth();
  if (isManagementRole(role)) {
    return <Navigate to={getRoleHomePath(role)} replace />;
  }
  return children;
}

// Fallback route that FIRST checks Admin-configured 301 Redirects before redirecting home!
function RoleFallbackRedirect() {
  const { role } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const norm = normalizePath(pathname);
    cmsService.getPublicSiteMeta().then((meta) => {
      if (!active) return;
      const hit = (meta?.redirects || []).find(
        (r) => r.isActive !== false && normalizePath(r.fromPath) === norm
      );
      if (hit && hit.toPath) {
        cmsService.recordRedirectHit(hit.id);
        if (/^https?:\/\//i.test(hit.toPath)) {
          window.location.replace(hit.toPath);
        } else {
          navigate(hit.toPath, { replace: true });
        }
        return;
      }
      setChecked(true);
    });
    return () => {
      active = false;
    };
  }, [pathname, navigate]);

  if (!checked) return null;
  return <Navigate to={getRoleHomePath(role)} replace />;
}

// Global SEO & Open Graph route applier + active 301 Redirect handler
function SeoRouteHandler() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const norm = normalizePath(pathname);
    cmsService.getPublicSiteMeta().then((meta) => {
      if (!active || !meta) return;
      const redir = (meta.redirects || []).find(
        (r) => r.isActive !== false && normalizePath(r.fromPath) === norm
      );
      if (redir && redir.toPath) {
        cmsService.recordRedirectHit(redir.id);
        if (/^https?:\/\//i.test(redir.toPath)) {
          window.location.replace(redir.toPath);
        } else {
          navigate(redir.toPath, { replace: true });
        }
        return;
      }
      const seoRule = (meta.pageSeoRules || []).find((r) => normalizePath(r.path) === norm);
      if (seoRule) {
        applyDocumentSeo({
          title: seoRule.metaTitle,
          description: seoRule.metaDescription,
          ogTitle: seoRule.ogTitle || seoRule.metaTitle,
          ogDescription: seoRule.ogDescription || seoRule.metaDescription,
          ogImage: seoRule.ogImage,
        });
      }
    });
    return () => {
      active = false;
    };
  }, [pathname, navigate]);

  return null;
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
              <SeoRouteHandler />
              <LegalReconsentModal />
              <MaintenanceGateOverlay />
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
                    <Route path="/page/:slug" element={<StaticPageView />} />
                    <Route path="/help" element={<HelpCenterPage />} />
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
