import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { CartProvider } from '@/features/cart/context/CartContext';
import { LocationProvider } from '@/app/providers/LocationContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';

// Layout components
import Header from '@/shared/components/layout/Header';
import Footer from '@/shared/components/layout/Footer';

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
import BlogPage from '@/features/blog/pages/BlogPage';
import BlogDetailPage from '@/features/blog/pages/BlogDetailPage';
import LoginPage from '@/features/auth/pages/LoginPage';
import RegisterPage from '@/features/auth/pages/RegisterPage';
import ResetPasswordPage from '@/features/auth/pages/ResetPasswordPage';
import OwnerDashboardPage from '@/features/spa/pages/OwnerDashboardPage';
import DeliveryDashboardPage from '@/features/delivery/pages/DeliveryDashboardPage';
import PetAiAssistantPage from '@/features/pet-ai/pages/PetAiAssistantPage';
import RealtimeChatWidget from '@/features/chat/components/RealtimeChatWidget';
import ProtectedRoute from '@/features/auth/components/ProtectedRoute';
import { ROLES } from '@/shared/utils/constants';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LocationProvider>
          <CartProvider>
            <BrowserRouter>
              <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
                <Header />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/map" element={<MapPage />} />
                    <Route path="/shop" element={<ShopPage />} />
                    <Route path="/product/:id" element={<ProductDetailPage />} />
                    <Route path="/spa/:id" element={<SpaDetailPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
                    <Route path="/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
                    <Route path="/orders/:id" element={<ProtectedRoute><OrderDetailPage /></ProtectedRoute>} />
                    <Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
                    <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
                    <Route path="/blogs" element={<BlogPage />} />
                    <Route path="/blogs/:id" element={<BlogDetailPage />} />
                    <Route path="/pet-ai" element={<ProtectedRoute><PetAiAssistantPage /></ProtectedRoute>} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/reset-password" element={<ResetPasswordPage />} />
                    <Route
                      path="/owner-dashboard"
                      element={
                        <ProtectedRoute allowedRoles={[ROLES.SPA_OWNER, ROLES.ADMIN]}>
                          <OwnerDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/delivery"
                      element={
                        <ProtectedRoute allowedRoles={[ROLES.DELIVERY, ROLES.SPA_OWNER, ROLES.ADMIN]}>
                          <DeliveryDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </main>
                <Footer />
                <RealtimeChatWidget />
              </div>
            </BrowserRouter>
          </CartProvider>
        </LocationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
