import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Package,
  Boxes,
  BarChart3,
  RotateCcw,
  ShieldCheck,
  Award,
  Moon,
  UserCheck,
  Lock,
  Wallet,
  Megaphone,
  MessageSquare,
  Scissors,
  Handshake,
} from 'lucide-react';
import OrderManagement from '../components/owner/OrderManagement';
import ProductManagement from '../components/owner/ProductManagement';
import ShopAnalytics from '../components/shop/ShopAnalytics';
import ShopProfileSettings from '../components/shop/ShopProfileSettings';
import ShopFinancePanel from '../components/shop/ShopFinancePanel';
import ShopMarketingPanel from '../components/shop/ShopMarketingPanel';
import ShopCrmPanel from '../components/shop/ShopCrmPanel';
import ShopServicesPanel from '../components/shop/ShopServicesPanel';
import ShopEcosystemPanel from '../components/shop/ShopEcosystemPanel';
import ReturnManagementPanel from '../components/order/ReturnManagementPanel';
import { orderService } from '../services/orderService';
import { productService } from '../services/productService';
import { crmService } from '../services/crmService';
import {
  shopProfileService,
  KYC_STATUS_META,
  SHOP_BADGE_META,
  SUB_ACCOUNT_ROLES,
  canSubAccountAccessTab,
} from '../services/shopProfileService';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/constants';
import Button from '../components/common/Button';

export const ShopDashboardPage = () => {
  const { user, role, loginAsDemo } = useAuth();
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'returns' | 'products' | 'analytics' | 'storefront'
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [shopProfile, setShopProfile] = useState(null);
  const [crmThreads, setCrmThreads] = useState([]);
  const [activeSubAccount, setActiveSubAccount] = useState(null);
  const [switchingRole, setSwitchingRole] = useState(false);

  const refreshOrders = useCallback(async () => {
    const oList = await orderService.getAllOrders('ALL');
    setOrders(Array.isArray(oList) ? oList : []);
  }, []);

  const refreshProducts = useCallback(async () => {
    const pList = await productService.getProducts({ includeHidden: true });
    setProducts(Array.isArray(pList) ? pList : []);
  }, []);

  const refreshShopProfile = useCallback(async () => {
    const profile = await shopProfileService.getShopForOwner(user);
    setShopProfile(profile || null);
  }, [user]);

  const refreshCrmThreads = useCallback(async () => {
    try {
      const data = await crmService.getState();
      setCrmThreads(Array.isArray(data?.threads) ? data.threads : []);
    } catch {
      // ignore transient poll errors
    }
  }, []);

  useEffect(() => {
    if (role !== ROLES.SHOP_OWNER) return;
    refreshOrders();
    refreshProducts();
    refreshShopProfile();
    refreshCrmThreads();

    const unsubscribeOrders = orderService.subscribeToOrders(() => {
      refreshOrders();
      refreshProducts();
    });
    const handleProductsUpdated = () => refreshProducts();
    const handleShopsUpdated = () => refreshShopProfile();
    window.addEventListener('petosory:products-updated', handleProductsUpdated);
    window.addEventListener('petosory:shops-updated', handleShopsUpdated);
    const unsubscribeCrm = crmService.subscribeToCrmEvents(() => {
      refreshCrmThreads();
    });

    return () => {
      if (unsubscribeOrders) unsubscribeOrders();
      if (unsubscribeCrm) unsubscribeCrm();
      window.removeEventListener('petosory:products-updated', handleProductsUpdated);
      window.removeEventListener('petosory:shops-updated', handleShopsUpdated);
    };
  }, [role, refreshOrders, refreshProducts, refreshShopProfile, refreshCrmThreads]);

  const handleQuickShopOwnerLogin = async () => {
    setSwitchingRole(true);
    try {
      await loginAsDemo(ROLES.SHOP_OWNER);
    } finally {
      setSwitchingRole(false);
    }
  };

  const handleSelectSubAccount = (sub) => {
    setActiveSubAccount(sub);
    if (sub) {
      const allowed = SUB_ACCOUNT_ROLES[sub.staffRole]?.allowedTabs || [];
      if (allowed.length > 0 && !allowed.includes(activeTab)) {
        setActiveTab(allowed[0]);
      }
      if (shopProfile?.id) {
        shopProfileService
          .recordAuditLog(shopProfile.id, {
            actor: {
              actorType: 'SUB_ACCOUNT',
              fullName: sub.fullName,
              email: sub.email,
              staffRole: sub.staffRole,
            },
            action: 'SUB_ACCOUNT_SESSION_STARTED',
            module: 'Phân quyền nhân viên',
            detail: `Đăng nhập phiên làm việc nhân viên phụ (${SUB_ACCOUNT_ROLES[sub.staffRole]?.label || sub.staffRole}).`,
          })
          .then((updated) => {
            if (updated) setShopProfile(updated);
          });
      }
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
              Trang này dành riêng cho đối tác <strong>Chủ Shop bán đồ thú cưng</strong> để quản lý KYC &amp; hồ sơ gian hàng, đơn hàng, sản phẩm &amp; tồn kho, chính sách đổi/trả hàng và doanh thu bán lẻ.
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
  const activeShopId = shopProfile?.id || 'shop-flagship';
  const unreadChatCount = crmThreads
    .filter((t) => t.shopId === activeShopId)
    .reduce((sum, t) => sum + (Number(t.unreadByShop) || 0), 0);

  const kycMeta = KYC_STATUS_META[shopProfile?.kyc?.status] || KYC_STATUS_META.UNVERIFIED;
  const badgeMeta = SHOP_BADGE_META[shopProfile?.kyc?.badge] || SHOP_BADGE_META.NONE;
  const isOnVacation = Boolean(shopProfile?.operations?.vacationMode?.enabled);

  const tabDefinitions = [
    { id: 'orders', label: 'Đơn hàng & Đổi/Trả', icon: Package, badge: orderAlertCount, badgeColor: 'bg-rose-500 text-white' },
    { id: 'returns', label: 'Yêu cầu Trả hàng', icon: RotateCcw, badge: 0 },
    { id: 'products', label: 'Sản phẩm & Tồn kho', icon: Boxes, badge: lowStockCount, badgeColor: 'bg-amber-300 text-amber-950' },
    { id: 'services', label: 'Dịch vụ & Đặt lịch', icon: Scissors, badge: 0 },
    { id: 'ecosystem', label: 'Liên kết Spa & B2B', icon: Handshake, badge: 0 },
    { id: 'marketing', label: 'Marketing & Ads', icon: Megaphone, badge: 0 },
    { id: 'crm', label: 'CSKH & CRM', icon: MessageSquare, badge: unreadChatCount, badgeColor: 'bg-rose-500 text-white' },
    { id: 'finance', label: 'Ví & Tài chính', icon: Wallet, badge: 0 },
    { id: 'analytics', label: 'Thống kê & Sức khỏe', icon: BarChart3, badge: 0 },
    { id: 'storefront', label: 'KYC & Hồ sơ Shop', icon: ShieldCheck, badge: shopProfile?.kyc?.status === 'REJECTED' ? 1 : 0, badgeColor: 'bg-rose-500 text-white' },
  ];

  const canAccessActiveTab = canSubAccountAccessTab(activeSubAccount, activeTab);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Sub-Account Active Session Banner (RBAC enforcement) */}
      {activeSubAccount && (
        <div
          data-testid="shop-active-sub-banner"
          className="p-3.5 rounded-2xl bg-sky-50 dark:bg-sky-950/50 border border-sky-300 dark:border-sky-700 text-xs text-sky-900 dark:text-sky-200 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 font-bold">
            <UserCheck className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              Đang mô phỏng phiên nhân viên phụ: <strong>{activeSubAccount.fullName}</strong> (
              {SUB_ACCOUNT_ROLES[activeSubAccount.staffRole]?.label}) — Quyền truy cập bị giới hạn đúng vai trò &amp; ghi nhận Audit Log.
            </span>
          </div>
          <button
            type="button"
            data-testid="shop-exit-sub-btn"
            onClick={() => setActiveSubAccount(null)}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold cursor-pointer"
          >
            Quay lại quyền Chủ Shop gốc
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 bg-gradient-to-r from-orange-600 via-amber-600 to-emerald-700 p-6 rounded-3xl text-white shadow-xl">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-2 bg-white/15 rounded-xl">
              <Store className="w-5 h-5 text-amber-200" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black">
              Cổng Đối tác Bán hàng Pet Shop (Shop Owner)
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-orange-100">
            <span>
              Cửa hàng: <b>{shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}</b>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10.5px] font-extrabold">
              {kycMeta.label}
            </span>
            {badgeMeta.shortLabel && (
              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10.5px] font-black inline-flex items-center gap-1">
                <Award className="w-3 h-3" />
                {badgeMeta.shortLabel}
              </span>
            )}
            {isOnVacation && (
              <span className="px-2 py-0.5 rounded-full bg-indigo-500 text-white text-[10.5px] font-black inline-flex items-center gap-1">
                <Moon className="w-3 h-3" />
                Đang Tạm nghỉ
              </span>
            )}
          </div>
        </div>

        {/* 5 Shop-Only Tabs (strictly gated by activeSubAccount permissions) */}
        <div className="flex flex-wrap items-center gap-1.5 bg-white/15 p-1.5 rounded-2xl backdrop-blur-md">
          {tabDefinitions.map((tab) => {
            const Icon = tab.icon;
            const allowed = canSubAccountAccessTab(activeSubAccount, tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`shop-tab-${tab.id}`}
                disabled={!allowed}
                onClick={() => allowed && setActiveTab(tab.id)}
                title={!allowed ? 'Vai trò nhân viên hiện tại không có quyền truy cập mục này' : undefined}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  !allowed
                    ? 'opacity-40 cursor-not-allowed text-orange-100'
                    : activeTab === tab.id
                    ? 'bg-white text-orange-700 shadow-md cursor-pointer'
                    : 'text-orange-100 hover:text-white cursor-pointer'
                }`}
              >
                {allowed ? <Icon className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
                {tab.badge > 0 && allowed && (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${tab.badgeColor}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Body content */}
      {!canAccessActiveTab ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center space-y-2">
          <Lock className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-black text-slate-800 dark:text-white">
            Tài khoản nhân viên phụ không có quyền truy cập mục này
          </p>
        </div>
      ) : activeTab === 'orders' ? (
        <OrderManagement
          orders={orders}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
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
        <ProductManagement
          products={products}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
          onProductsChanged={refreshProducts}
        />
      ) : activeTab === 'services' ? (
        <ShopServicesPanel
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
        />
      ) : activeTab === 'ecosystem' ? (
        <ShopEcosystemPanel />
      ) : activeTab === 'marketing' ? (
        <ShopMarketingPanel
          products={products}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
        />
      ) : activeTab === 'crm' ? (
        <ShopCrmPanel
          products={products}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
        />
      ) : activeTab === 'finance' ? (
        <ShopFinancePanel
          shopProfile={shopProfile}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
          activeSubAccount={activeSubAccount}
        />
      ) : activeTab === 'storefront' ? (
        shopProfile ? (
          <ShopProfileSettings
            key={shopProfile.id}
            shopProfile={shopProfile}
            activeSubAccount={activeSubAccount}
            onProfileUpdated={(updated) => setShopProfile(updated)}
            onImpersonateSubAccount={handleSelectSubAccount}
          />
        ) : (
          <div className="p-8 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-center text-xs text-slate-500">
            Đang tải hồ sơ gian hàng...
          </div>
        )
      ) : (
        <ShopAnalytics
          orders={orders}
          products={products}
          shopId={shopProfile?.id || 'shop-flagship'}
          shopName={shopProfile?.shopName || user?.shopName || 'Petosory Flagship Store'}
          onProductsChanged={refreshProducts}
        />
      )}
    </div>
  );
};

export default ShopDashboardPage;
