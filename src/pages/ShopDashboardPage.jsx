import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Package,
  Boxes,
  BarChart3,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import OrderManagement from '../components/owner/OrderManagement';
import ProductManagement from '../components/owner/ProductManagement';
import ShopAnalytics from '../components/shop/ShopAnalytics';
import ReturnManagementPanel from '../components/order/ReturnManagementPanel';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/constants';
import Button from '../components/common/Button';

export const ShopDashboardPage = () => {
  const { user, role, loginAsDemo } = useAuth();
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'products' | 'analytics'
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [switchingRole, setSwitchingRole] = useState(false);

  const refreshOrders = useCallback(async () => {
    const oList = await orderService.getAllOrders('ALL');
    setOrders(Array.isArray(oList) ? oList : []);
  }, []);

  const refreshProducts = useCallback(async () => {
    const pList = await productService.getProducts({ includeHidden: true });
    setProducts(Array.isArray(pList) ? pList : []);
  }, []);

  useEffect(() => {
    if (role !== ROLES.SHOP_OWNER) return;
    refreshOrders();
    refreshProducts();

    const unsubscribeOrders = orderService.subscribeToOrders(() => {
      refreshOrders();
      refreshProducts();
    });
    const handleProductsUpdated = () => refreshProducts();
    window.addEventListener('petosory:products-updated', handleProductsUpdated);

    return () => {
      if (unsubscribeOrders) unsubscribeOrders();
      window.removeEventListener('petosory:products-updated', handleProductsUpdated);
    };
  }, [role, refreshOrders, refreshProducts]);

  const handleQuickShopOwnerLogin = async () => {
    setSwitchingRole(true);
    try {
      await loginAsDemo(ROLES.SHOP_OWNER);
    } finally {
      setSwitchingRole(false);
    }
  };

  // Strict RBAC guard: Only SHOP_OWNER can operate the Pet Shop Partner Portal
  if (role !== ROLES.SHOP_OWNER) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-orange-950/50 border border-orange-200 dark:border-orange-800 text-orange-600 dark:text-orange-400 flex items-center justify-center mx-auto">
            <Store className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Khu vực Chủ Cửa hàng Đối tác (Shop Owner)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Trang này dành riêng cho đối tác <strong>Chủ Shop bán đồ thú cưng</strong> để quản lý đơn hàng, sản phẩm &amp; tồn kho, chính sách đổi/trả hàng và doanh thu bán lẻ (tách biệt hoàn toàn với Chủ Spa chăm sóc thú cưng).
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="md"
              icon={Store}
              loading={switchingRole}
              onClick={handleQuickShopOwnerLogin}
              className="w-full sm:w-auto"
            >
              Chuyển sang tài khoản Chủ Shop (Demo)
            </Button>
            <Link to="/login" className="w-full sm:w-auto">
              <Button variant="outline" size="md" className="w-full">
                Đi tới trang Đăng nhập
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING').length;
  const pendingReturnsCount = orders.filter((o) => o.returnInfo?.status === 'REQUESTED').length;
  const orderAlertCount = pendingOrdersCount + pendingReturnsCount;
  const lowStockCount = products.filter((p) => (Number(p.stock) || 0) <= 10).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-gradient-to-r from-orange-600 via-amber-600 to-emerald-700 p-6 rounded-3xl text-white shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-white/15 rounded-xl">
              <Store className="w-5 h-5 text-amber-200" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black">
              Cổng Đối tác Bán hàng Pet Shop (Shop Owner)
            </h1>
          </div>
          <p className="text-xs text-orange-100">
            Cửa hàng: <b>{user?.shopName || 'Petosory Flagship Store'}</b> • Quản lý Đơn hàng, Đổi/Trả &amp; Kho sản phẩm thú cưng
          </p>
        </div>

        {/* 3 Shop-Only Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/15 p-1.5 rounded-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-white text-orange-700 shadow-md'
                : 'text-orange-100 hover:text-white'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Đơn hàng &amp; Đổi/Trả</span>
            {orderAlertCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black leading-none">
                {orderAlertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="shop-tab-returns"
            onClick={() => setActiveTab('returns')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'returns'
                ? 'bg-white text-orange-700 shadow-md'
                : 'text-orange-100 hover:text-white'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Yêu cầu Trả hàng</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'products'
                ? 'bg-white text-orange-700 shadow-md'
                : 'text-orange-100 hover:text-white'
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>Sản phẩm &amp; Tồn kho</span>
            {lowStockCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-amber-300 text-amber-950 text-[10px] font-black leading-none">
                {lowStockCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-white text-orange-700 shadow-md'
                : 'text-orange-100 hover:text-white'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Thống kê Bán hàng</span>
          </button>
        </div>
      </div>

      {/* Body content */}
      {activeTab === 'orders' ? (
        <OrderManagement
          orders={orders}
          onOrdersChanged={async () => {
            await Promise.all([refreshOrders(), refreshProducts()]);
          }}
        />
      ) : activeTab === 'returns' ? (
        <ReturnManagementPanel
          actorRole="shop_owner"
          onChanged={async () => {
            await Promise.all([refreshOrders(), refreshProducts()]);
          }}
        />
      ) : activeTab === 'products' ? (
        <ProductManagement products={products} onProductsChanged={refreshProducts} />
      ) : (
        <ShopAnalytics orders={orders} products={products} />
      )}
    </div>
  );
};

export default ShopDashboardPage;
