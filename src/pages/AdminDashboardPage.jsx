import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  RefreshCw,
  Store,
  User,
  Phone,
  Mail,
  MapPin,
  Package,
  Truck,
  AlertTriangle,
  RotateCcw,
  Ban,
  CheckCircle2,
  XCircle,
  ExternalLink,
  CreditCard,
  Wallet,
  Scale,
  Clock,
  Building2,
  Boxes,
  FolderTree,
  Ticket,
  Users,
  BarChart3,
  Repeat,
  Gavel,
  Megaphone,
  MessageSquare,
  Scissors,
  LayoutTemplate,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { orderService } from '../services/orderService';
import { spaService } from '../services/spaService';
import { productService } from '../services/productService';
import { promoService } from '../services/promoService';
import { authService } from '../services/authService';
import { shopProfileService, VACATION_MAX_DAYS_BEFORE_HIDE } from '../services/shopProfileService';
import {
  fulfillmentService,
  computeOrderSlaStatus,
} from '../services/fulfillmentService';
import { ROLES } from '../utils/constants';
import { formatCurrency, getOrderStatusInfo } from '../utils/helpers';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import AdminSpaModeration from '../components/admin/AdminSpaModeration';
import AdminShopModeration from '../components/admin/AdminShopModeration';
import AdminProductModeration from '../components/admin/AdminProductModeration';
import AdminCategoryManagement from '../components/admin/AdminCategoryManagement';
import AdminPromotions from '../components/admin/AdminPromotions';
import AdminUserManagement from '../components/admin/AdminUserManagement';
import AdminPlatformAnalytics from '../components/admin/AdminPlatformAnalytics';
import AdminFulfillmentGovernance from '../components/admin/AdminFulfillmentGovernance';
import AdminFinanceGovernance from '../components/admin/AdminFinanceGovernance';
import AdminMarketingGovernance from '../components/admin/AdminMarketingGovernance';
import AdminCrmGovernance from '../components/admin/AdminCrmGovernance';
import AdminComplianceGovernance from '../components/admin/AdminComplianceGovernance';
import AdminShopServicesGovernance from '../components/admin/AdminShopServicesGovernance';
import AdminCmsGovernance from '../components/admin/AdminCmsGovernance';
import AdminSystemOpsGovernance from '../components/admin/AdminSystemOpsGovernance';
import ReturnManagementPanel from '../components/order/ReturnManagementPanel';
import { financeService } from '../services/financeService';
import { marketingService } from '../services/marketingService';
import { crmService } from '../services/crmService';
import { complianceService } from '../services/complianceService';
import { shopServicesBookingService } from '../services/shopServicesBookingService';

const STATUS_TABS = [
  { id: 'ALL', label: 'Tất cả đơn' },
  { id: 'DISPUTE_OPEN', label: 'Tranh chấp mở' },
  { id: 'PENDING', label: 'Chờ duyệt' },
  { id: 'PROCESSING', label: 'Đang đóng gói' },
  { id: 'SHIPPING', label: 'Đang giao' },
  { id: 'DELIVERED', label: 'Đã giao' },
  { id: 'DELIVERY_FAILED', label: 'Giao thất bại' },
  { id: 'REFUNDED', label: 'Đã hoàn tiền' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

const REFUND_METHODS = [
  'Hoàn về VNPAY / Ví điện tử',
  'Chuyển khoản ngân hàng (24/7)',
  'Quy đổi thành Pet Xu (+100%)',
  'Hoàn tiền mặt qua CSKH',
];

const FORCE_CANCEL_REASONS = [
  'Phát hiện gian lận / Đơn hàng ảo',
  'Thất lạc hoặc hư hỏng nặng trong quá trình vận chuyển',
  'Cửa hàng vi phạm chính sách / không phản hồi giao hàng',
  'Yêu cầu can thiệp khẩn cấp từ bộ phận CSKH',
  'Khác',
];

export const AdminDashboardPage = () => {
  const { user, role, loginAsDemo } = useAuth();

  const [portalTab, setPortalTab] = useState('orders'); // 'orders' | 'returns' | 'spas' | 'shops' | 'products' | 'categories' | 'promotions' | 'users' | 'analytics'
  const [ordersSubTab, setOrdersSubTab] = useState('monitor'); // 'monitor' | 'sla' | 'carriers' | 'autoship' | 'arbitration'
  const [fulfillmentState, setFulfillmentState] = useState(() => fulfillmentService.getStateSync());
  const [financeState, setFinanceState] = useState(() => financeService.getStateSync());
  const [marketingState, setMarketingState] = useState(() => marketingService.getStateSync());
  const [crmState, setCrmState] = useState(() => crmService.getStateSync());
  const [complianceState, setComplianceState] = useState(() => complianceService.getStateSync());
  const [shopServicesState, setShopServicesState] = useState(() => shopServicesBookingService.getStateSync());
  const [orders, setOrders] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [spas, setSpas] = useState([]);
  const [shopProfiles, setShopProfiles] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedShop, setSelectedShop] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState(null);

  // Modal 1: Dispute Resolution / Refund Modal
  const [resolveModalOrder, setResolveModalOrder] = useState(null);
  const [resolveMode, setResolveMode] = useState('refund'); // 'refund' | 'reject'
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState(REFUND_METHODS[0]);
  const [restoreStockOnRefund, setRestoreStockOnRefund] = useState(true);
  const [adminNote, setAdminNote] = useState('');
  const [submittingResolve, setSubmittingResolve] = useState(false);

  // Modal 2: Special Force-Cancel Modal
  const [forceCancelOrder, setForceCancelOrder] = useState(null);
  const [forceCancelPreset, setForceCancelPreset] = useState(FORCE_CANCEL_REASONS[0]);
  const [forceCancelDetail, setForceCancelDetail] = useState('');
  const [forceCancelRefund, setForceCancelRefund] = useState('0');
  const [forceCancelRestoreStock, setForceCancelRestoreStock] = useState(true);
  const [submittingForceCancel, setSubmittingForceCancel] = useState(false);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadAllAdminData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const [oData, bData, sData, shData, pData, cData, vData, uData] = await Promise.all([
        orderService.getAllOrders('ALL'),
        spaService.getSpaBookings('ALL'),
        spaService.getSpas({ includePending: true }),
        shopProfileService.getShopProfiles(),
        productService.getProducts({ includeHidden: true }),
        productService.getCategories(),
        promoService.getVouchers(),
        authService.getAllUsers(),
      ]);
      setOrders(Array.isArray(oData) ? oData : []);
      setBookings(Array.isArray(bData) ? bData : []);
      setSpas(Array.isArray(sData) ? sData : []);
      setShopProfiles(Array.isArray(shData) ? shData : []);
      setProducts(Array.isArray(pData) ? pData : []);
      setCategories(Array.isArray(cData) ? cData : []);
      setVouchers(Array.isArray(vData) ? vData : []);
      setUsers(Array.isArray(uData) ? uData : []);
    } catch (err) {
      console.error('Admin loadAllAdminData error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshShopProfiles = useCallback(async () => {
    try {
      const shData = await shopProfileService.getShopProfiles();
      setShopProfiles(Array.isArray(shData) ? shData : []);
    } catch (err) {
      console.error('Admin refreshShopProfiles error:', err);
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    try {
      const pData = await productService.getProducts({ includeHidden: true });
      setProducts(Array.isArray(pData) ? pData : []);
    } catch (err) {
      console.error('Admin refreshProducts error:', err);
    }
  }, []);

  const refreshCategories = useCallback(async () => {
    try {
      const cData = await productService.getCategories();
      setCategories(Array.isArray(cData) ? cData : []);
    } catch (err) {
      console.error('Admin refreshCategories error:', err);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    try {
      const oData = await orderService.getAllOrders('ALL');
      setOrders(Array.isArray(oData) ? oData : []);
    } catch (err) {
      console.error('Admin refreshOrders error:', err);
    }
  }, []);

  const refreshFulfillment = useCallback(async () => {
    try {
      const fData = await fulfillmentService.getState();
      if (fData) setFulfillmentState(fData);
    } catch (err) {
      console.error('Admin refreshFulfillment error:', err);
    }
  }, []);

  const refreshFinance = useCallback(async () => {
    try {
      const fin = await financeService.getState();
      if (fin) setFinanceState(fin);
    } catch (err) {
      console.error('Admin refreshFinance error:', err);
    }
  }, []);

  const refreshMarketing = useCallback(async () => {
    try {
      const mkt = await marketingService.getState();
      if (mkt) setMarketingState(mkt);
    } catch (err) {
      console.error('Admin refreshMarketing error:', err);
    }
  }, []);

  const refreshCrm = useCallback(async () => {
    try {
      const crm = await crmService.getState();
      if (crm) setCrmState(crm);
    } catch (err) {
      console.error('Admin refreshCrm error:', err);
    }
  }, []);

  const refreshCompliance = useCallback(async () => {
    try {
      const comp = await complianceService.getState();
      if (comp) setComplianceState(comp);
    } catch (err) {
      console.error('Admin refreshCompliance error:', err);
    }
  }, []);

  const refreshShopServices = useCallback(async () => {
    try {
      const svc = await shopServicesBookingService.getState();
      if (svc) setShopServicesState(svc);
    } catch (err) {
      console.error('Admin refreshShopServices error:', err);
    }
  }, []);

  useEffect(() => {
    if (role !== ROLES.ADMIN) return;
    refreshOrders();
    refreshFulfillment();
    refreshFinance();
    refreshMarketing();
    refreshCrm();
    refreshCompliance();
    refreshShopServices();
    loadAllAdminData(false);
    const unsubscribe = orderService.subscribeToOrders(() => {
      refreshOrders();
    });
    const onRefresh = () => loadAllAdminData(true);
    const onShopsRefresh = () => refreshShopProfiles();
    const onProdsRefresh = () => refreshProducts();
    const onCatsRefresh = () => refreshCategories();
    const onFulfillmentRefresh = () => refreshFulfillment();
    const onCrmRefresh = () => refreshCrm();
    const onComplianceRefresh = () => refreshCompliance();
    const onShopServicesRefresh = () => refreshShopServices();
    window.addEventListener('petosory:products-updated', onProdsRefresh);
    window.addEventListener('petosory:categories-updated', onCatsRefresh);
    window.addEventListener('petosory:spas-updated', onRefresh);
    window.addEventListener('petosory:shops-updated', onShopsRefresh);
    window.addEventListener('petosory:vouchers-updated', onRefresh);
    window.addEventListener('petosory:fulfillment-updated', onFulfillmentRefresh);
    window.addEventListener('petosory:crm-updated', onCrmRefresh);
    window.addEventListener('petosory:compliance-updated', onComplianceRefresh);
    window.addEventListener('petosory:shop-services-updated', onShopServicesRefresh);
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
      window.removeEventListener('petosory:products-updated', onProdsRefresh);
      window.removeEventListener('petosory:categories-updated', onCatsRefresh);
      window.removeEventListener('petosory:spas-updated', onRefresh);
      window.removeEventListener('petosory:shops-updated', onShopsRefresh);
      window.removeEventListener('petosory:vouchers-updated', onRefresh);
      window.removeEventListener('petosory:fulfillment-updated', onFulfillmentRefresh);
      window.removeEventListener('petosory:crm-updated', onCrmRefresh);
      window.removeEventListener('petosory:compliance-updated', onComplianceRefresh);
      window.removeEventListener('petosory:shop-services-updated', onShopServicesRefresh);
    };
  }, [
    role,
    loadAllAdminData,
    refreshShopProfiles,
    refreshProducts,
    refreshCategories,
    refreshOrders,
    refreshFulfillment,
    refreshFinance,
    refreshMarketing,
    refreshCrm,
    refreshCompliance,
    refreshShopServices,
  ]);

  const pendingSpasCount = useMemo(
    () => spas.filter((s) => s.approvalStatus === 'PENDING').length,
    [spas]
  );

  const pendingShopTasksCount = useMemo(
    () =>
      shopProfiles.filter(
        (s) =>
          s.kyc?.status === 'PENDING_REVIEW' ||
          s.decoration?.moderationStatus === 'FLAGGED' ||
          (s.decoration?.featuredBanners || []).some((b) => b.moderationStatus === 'PENDING') ||
          (s.operations?.vacationMode?.enabled &&
            Number(s.operations?.vacationMode?.daysOnVacation || 0) >=
              VACATION_MAX_DAYS_BEFORE_HIDE &&
            !s.operations?.vacationMode?.hiddenFromSearchByAdmin)
      ).length,
    [shopProfiles]
  );

  const pendingProductsCount = useMemo(
    () =>
      products.filter(
        (p) => p.moderationStatus === 'PENDING' || p.moderationStatus === 'PENDING_REAPPROVAL'
      ).length,
    [products]
  );

  const handleQuickAdminLogin = async () => {
    setSwitchingRole(true);
    try {
      await loginAsDemo(ROLES.ADMIN);
    } finally {
      setSwitchingRole(false);
    }
  };

  // Unique shop names across platform
  const shopOptions = useMemo(() => {
    const names = new Set();
    orders.forEach((o) => {
      names.add(o.shopName || 'Petosory Flagship Store');
    });
    return Array.from(names).sort();
  }, [orders]);

  // Platform KPI Metrics
  const kpis = useMemo(() => {
    let totalOrders = orders.length;
    let gmv = 0;
    let openDisputes = 0;
    let refundedCount = 0;
    let totalRefunded = 0;
    let activeFulfillment = 0;

    orders.forEach((o) => {
      if (o.status !== 'CANCELLED' && o.status !== 'REFUNDED') {
        gmv += Number(o.totalAmount) || 0;
      }
      if (o.disputeInfo?.status === 'OPEN') {
        openDisputes += 1;
      }
      if (o.status === 'REFUNDED' || o.refundInfo?.amount > 0) {
        refundedCount += 1;
        totalRefunded += Number(o.refundInfo?.amount) || 0;
      }
      if (o.status === 'PENDING' || o.status === 'PROCESSING' || o.status === 'SHIPPING') {
        activeFulfillment += 1;
      }
    });

    return {
      totalOrders,
      gmv,
      openDisputes,
      refundedCount,
      totalRefunded,
      activeFulfillment,
    };
  }, [orders]);

  const pendingFinanceTasksCount = useMemo(() => {
    const wdl = (financeState?.withdrawals || []).filter(
      (w) => w.status === 'PENDING_APPROVAL' || w.status === 'TRANSFER_FAILED'
    ).length;
    const clm = (financeState?.shippingClaims || []).filter(
      (c) => c.status === 'OPEN' || c.status === 'REVIEWING_WITH_CARRIER'
    ).length;
    return wdl + clm;
  }, [financeState]);

  const pendingMarketingTasksCount = useMemo(() => {
    const flagged = (marketingState?.shopPromotions || []).filter(
      (p) => p.status === 'FLAGGED_FAKE_DISCOUNT'
    ).length;
    const regs = (marketingState?.campaignRegistrations || []).filter(
      (r) => r.status === 'PENDING'
    ).length;
    const ads = (marketingState?.sponsoredAds || []).filter(
      (a) => a.status === 'PENDING_MODERATION'
    ).length;
    const comm = (marketingState?.communityContents || []).filter(
      (c) => c.status === 'PENDING_MODERATION'
    ).length;
    return flagged + regs + ads + comm;
  }, [marketingState]);

  const pendingCrmTasksCount = useMemo(() => {
    const reported = (crmState?.reviews || []).filter(
      (r) => r.moderationStatus === 'REPORTED'
    ).length;
    const violations = (crmState?.messages || []).filter((m) => m.wasFiltered).length;
    return reported + violations;
  }, [crmState]);

  const pendingComplianceTasksCount = useMemo(() => {
    const appealsPending = (complianceState?.appeals || []).filter(
      (a) => a.status === 'PENDING'
    ).length;
    const ticketsOpen = (complianceState?.tickets || []).filter(
      (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS'
    ).length;
    return appealsPending + ticketsOpen;
  }, [complianceState]);

  const pendingShopServicesCount = useMemo(() => {
    return (shopServicesState?.facilities || []).filter(
      (f) => f.approvalStatus === 'PENDING_REVIEW'
    ).length;
  }, [shopServicesState]);

  const tabCounts = useMemo(() => {
    const counts = {
      ALL: orders.length,
      DISPUTE_OPEN: 0,
      PENDING: 0,
      PROCESSING: 0,
      SHIPPING: 0,
      DELIVERED: 0,
      DELIVERY_FAILED: 0,
      REFUNDED: 0,
      CANCELLED: 0,
    };
    orders.forEach((o) => {
      if (counts[o.status] !== undefined) counts[o.status] += 1;
      if (o.disputeInfo?.status === 'OPEN') counts.DISPUTE_OPEN += 1;
    });
    return counts;
  }, [orders]);

  const fulfillmentBadges = useMemo(() => {
    const slaCfg = fulfillmentState?.slaConfig;
    const overdueSla = orders.filter((o) => computeOrderSlaStatus(o, slaCfg).breached).length;
    const openWeightDisputes = (fulfillmentState?.weightDisputes || []).filter(
      (d) => d.status === 'OPEN'
    ).length;
    const openArbitrations = (fulfillmentState?.arbitrationCases || []).filter(
      (c) => c.status !== 'RESOLVED'
    ).length;
    const leadDays = Number(slaCfg?.autoshipLeadDays) || 3;
    const nowMs = Date.now();
    const dueAutoships = (fulfillmentState?.autoships || []).filter((s) => {
      if (s.status !== 'ACTIVE') return false;
      const daysLeft = (new Date(s.nextDeliveryDate).getTime() - nowMs) / (24 * 3600 * 1000);
      return daysLeft <= leadDays;
    }).length;
    return { overdueSla, openWeightDisputes, openArbitrations, dueAutoships };
  }, [orders, fulfillmentState]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      const shop = o.shopName || 'Petosory Flagship Store';
      if (selectedShop !== 'ALL' && shop !== selectedShop) return false;

      if (activeTab === 'DISPUTE_OPEN') {
        if (o.disputeInfo?.status !== 'OPEN') return false;
      } else if (activeTab !== 'ALL' && o.status !== activeTab) {
        return false;
      }

      if (!q) return true;
      const itemNames = (o.items || []).map((i) => i.name).join(' ');
      const haystack = [
        o.id,
        shop,
        o.customerEmail,
        o.receiver?.fullName,
        o.receiver?.phone,
        o.receiver?.address,
        o.shippingInfo?.trackingCode,
        o.disputeInfo?.reason,
        itemNames,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [orders, selectedShop, activeTab, searchQuery]);

  // Open Dispute / Refund Modal
  const openResolveModal = (order) => {
    setResolveModalOrder(order);
    setResolveMode('refund');
    const suggested =
      order.disputeInfo?.status === 'OPEN' && order.disputeInfo.requestedAmount > 0
        ? order.disputeInfo.requestedAmount
        : order.totalAmount;
    setRefundAmount(String(suggested || 0));
    setRefundMethod(
      order.paymentMethod === 'COD' ? REFUND_METHODS[1] : REFUND_METHODS[0]
    );
    setRestoreStockOnRefund(suggested >= order.totalAmount);
    setAdminNote('');
  };

  const handleConfirmResolve = async (e) => {
    e.preventDefault();
    if (!resolveModalOrder) return;
    setSubmittingResolve(true);
    try {
      if (resolveMode === 'refund') {
        const numericAmount = Number(refundAmount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
          throw new Error('Vui lòng nhập số tiền hoàn hợp lệ lớn hơn 0₫');
        }
        const updated = await orderService.adminResolveDisputeRefund(resolveModalOrder.id, {
          refundAmount: numericAmount,
          refundMethod,
          adminNote,
          restoreStock: restoreStockOnRefund,
        });
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        showToast(
          'success',
          `Đã hoàn tiền ${formatCurrency(updated.refundInfo?.amount || numericAmount)} cho đơn #${updated.id}.`
        );
      } else {
        const updated = await orderService.adminRejectDispute(resolveModalOrder.id, {
          adminNote,
        });
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        showToast('info', `Đã từ chối và đóng tranh chấp cho đơn #${updated.id}.`);
      }
      setResolveModalOrder(null);
    } catch (err) {
      showToast('error', err.message || 'Không thể xử lý yêu cầu lúc này');
    } finally {
      setSubmittingResolve(false);
    }
  };

  // Open Admin Special Force-Cancel Modal
  const openForceCancelModal = (order) => {
    setForceCancelOrder(order);
    setForceCancelPreset(FORCE_CANCEL_REASONS[0]);
    setForceCancelDetail('');
    const paidOnline =
      order.paymentMethod !== 'COD' ||
      String(order.paymentStatus || '').toLowerCase().includes('đã thanh toán');
    setForceCancelRefund(paidOnline ? String(order.totalAmount) : '0');
    setForceCancelRestoreStock(Boolean(order.stockDeducted || order.status === 'DELIVERED'));
  };

  const handleConfirmForceCancel = async (e) => {
    e.preventDefault();
    if (!forceCancelOrder) return;
    const finalReason =
      forceCancelPreset === 'Khác'
        ? forceCancelDetail.trim()
        : forceCancelDetail.trim()
        ? `${forceCancelPreset} — ${forceCancelDetail.trim()}`
        : forceCancelPreset;

    if (!finalReason) {
      showToast('error', 'Vui lòng nhập lý do hủy đơn đặc biệt');
      return;
    }

    setSubmittingForceCancel(true);
    try {
      const numericRefund = Math.max(0, Number(forceCancelRefund) || 0);
      const updated = await orderService.adminForceCancelOrder(forceCancelOrder.id, {
        reason: finalReason,
        refundAmount: numericRefund,
        refundMethod:
          forceCancelOrder.paymentMethod === 'COD'
            ? REFUND_METHODS[1]
            : REFUND_METHODS[0],
        restoreStock: forceCancelRestoreStock,
      });
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      showToast(
        'success',
        numericRefund > 0
          ? `Đã hủy đặc biệt & hoàn ${formatCurrency(numericRefund)} cho đơn #${updated.id}.`
          : `Đã hủy đặc biệt đơn hàng #${updated.id}.`
      );
      setForceCancelOrder(null);
    } catch (err) {
      showToast('error', err.message || 'Không thể hủy đơn đặc biệt');
    } finally {
      setSubmittingForceCancel(false);
    }
  };

  // RBAC Guard: Non-admin view
  if (role !== ROLES.ADMIN) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Khu vực Quản trị viên Sàn (Admin)
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              Trang này dành riêng cho tài khoản <strong>Admin</strong> để giám sát toàn bộ đơn hàng trên sàn, xử lý khiếu nại, hoàn tiền và hủy đơn đặc biệt.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="primary"
              size="md"
              icon={ShieldCheck}
              loading={switchingRole}
              onClick={handleQuickAdminLogin}
              className="w-full sm:w-auto bg-rose-600 hover:bg-rose-700"
            >
              Chuyển sang tài khoản Admin (Demo)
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-600 to-orange-500 text-white flex items-center justify-center shadow-md shadow-rose-500/25 shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Trung tâm Quản trị Sàn Petosory
                </h1>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                  Admin Control
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Giám sát đơn hàng & tranh chấp, kiểm duyệt Spa & sản phẩm, quản lý danh mục, khuyến mãi/chuỗi đăng nhập, phân quyền và báo cáo doanh thu toàn nền tảng.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadAllAdminData(true)}
            disabled={refreshing}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
          </button>
        </div>

        {/* 4-Tab Admin Portal Switcher */}
        <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-slate-100 dark:border-slate-700">
          {[
            {
              id: 'orders',
              label: 'Giám sát Đơn & Tranh chấp',
              icon: Package,
              badge: kpis.openDisputes,
              badgeColor: 'bg-rose-600 text-white',
            },
            {
              id: 'returns',
              label: 'Quản lý Trả hàng',
              icon: RotateCcw,
              badge: 0,
              badgeColor: 'bg-indigo-600 text-white',
            },
            {
              id: 'spas',
              label: 'Kiểm duyệt Chủ Spa',
              icon: Building2,
              badge: pendingSpasCount,
              badgeColor: 'bg-amber-500 text-white',
            },
            {
              id: 'shops',
              label: 'Kiểm duyệt Chủ Shop',
              icon: Store,
              badge: pendingShopTasksCount,
              badgeColor: 'bg-amber-500 text-white',
            },
            {
              id: 'products',
              label: 'Kiểm duyệt Sản phẩm',
              icon: Boxes,
              badge: pendingProductsCount,
              badgeColor: 'bg-amber-500 text-white',
            },
            {
              id: 'categories',
              label: 'Danh mục',
              icon: FolderTree,
              badge: 0,
              badgeColor: '',
            },
            {
              id: 'promotions',
              label: 'Khuyến mãi & Chuỗi',
              icon: Ticket,
              badge: 0,
              badgeColor: '',
            },
            {
              id: 'marketing',
              label: 'Marketing & Ads',
              icon: Megaphone,
              badge: pendingMarketingTasksCount,
              badgeColor: 'bg-orange-600 text-white',
            },
            {
              id: 'crm',
              label: 'CSKH & CRM',
              icon: MessageSquare,
              badge: pendingCrmTasksCount,
              badgeColor: 'bg-rose-600 text-white',
            },
            {
              id: 'compliance',
              label: 'Sức khỏe & Hỗ trợ',
              icon: ShieldAlert,
              badge: pendingComplianceTasksCount,
              badgeColor: 'bg-amber-600 text-white',
            },
            {
              id: 'shop_services',
              label: 'Dịch vụ Shop & Cọc',
              icon: Scissors,
              badge: pendingShopServicesCount,
              badgeColor: 'bg-teal-600 text-white',
            },
            {
              id: 'users',
              label: 'Người dùng & Quyền',
              icon: Users,
              badge: 0,
              badgeColor: '',
            },
            {
              id: 'cms',
              label: 'Giao diện (CMS) & Blog',
              icon: LayoutTemplate,
              badge: 0,
              badgeColor: '',
            },
            {
              id: 'finance',
              label: 'Tài chính & Escrow',
              icon: Wallet,
              badge: pendingFinanceTasksCount,
              badgeColor: 'bg-emerald-600 text-white',
            },
            {
              id: 'analytics',
              label: 'Báo cáo Doanh thu & BI',
              icon: BarChart3,
              badge: 0,
              badgeColor: '',
            },
            {
              id: 'system_ops',
              label: 'Cấu hình Hệ thống',
              icon: SlidersHorizontal,
              badge: 0,
              badgeColor: '',
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = portalTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`admin-tab-${tab.id}`}
                onClick={() => setPortalTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 dark:bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none tabular-nums ${
                      active ? 'bg-white/25 text-white' : tab.badgeColor
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Toast */}
      {toast && (
        <div
          role="status"
          className={`p-4 rounded-2xl border text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : toast.type === 'info'
              ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Active Admin Portal Section */}
      {portalTab === 'returns' ? (
        <ReturnManagementPanel
          actorRole="admin"
          onChanged={() => loadAllAdminData(true)}
        />
      ) : portalTab === 'spas' ? (
        <AdminSpaModeration
          spas={spas}
          onSpasChanged={() => loadAllAdminData(true)}
          onNotify={showToast}
        />
      ) : portalTab === 'shops' ? (
        <AdminShopModeration
          shops={shopProfiles}
          adminUser={user}
          onShopsChanged={refreshShopProfiles}
          onNotify={showToast}
        />
      ) : portalTab === 'products' ? (
        <AdminProductModeration
          products={products}
          categories={categories}
          onProductsChanged={refreshProducts}
          onNotify={showToast}
        />
      ) : portalTab === 'categories' ? (
        <AdminCategoryManagement
          categories={categories}
          products={products}
          onCategoriesChanged={refreshCategories}
          onNotify={showToast}
        />
      ) : portalTab === 'promotions' ? (
        <AdminPromotions
          vouchers={vouchers}
          onVouchersChanged={() => loadAllAdminData(true)}
          onNotify={showToast}
        />
      ) : portalTab === 'marketing' ? (
        <AdminMarketingGovernance
          shopProfiles={shopProfiles}
          onMarketingUpdated={setMarketingState}
          onNotify={showToast}
        />
      ) : portalTab === 'crm' ? (
        <AdminCrmGovernance
          shopProfiles={shopProfiles}
          onCrmUpdated={setCrmState}
          onNotify={showToast}
        />
      ) : portalTab === 'compliance' ? (
        <AdminComplianceGovernance
          shopProfiles={shopProfiles}
          onComplianceUpdated={setComplianceState}
          onProductsChanged={refreshProducts}
          onNotify={showToast}
        />
      ) : portalTab === 'shop_services' ? (
        <AdminShopServicesGovernance
          onServicesUpdated={setShopServicesState}
          onNotify={showToast}
        />
      ) : portalTab === 'users' ? (
        <AdminUserManagement
          users={users}
          currentUserEmail={user?.email || ''}
          onUsersChanged={() => loadAllAdminData(true)}
          onNotify={showToast}
        />
      ) : portalTab === 'cms' ? (
        <AdminCmsGovernance onNotify={showToast} />
      ) : portalTab === 'finance' ? (
        <AdminFinanceGovernance
          shopProfiles={shopProfiles}
          onFinanceUpdated={setFinanceState}
          onNotify={showToast}
        />
      ) : portalTab === 'analytics' ? (
        <AdminPlatformAnalytics
          orders={orders}
          bookings={bookings}
          spas={spas}
          onRefreshData={() => loadAllAdminData(true)}
          onNotify={showToast}
        />
      ) : portalTab === 'system_ops' ? (
        <AdminSystemOpsGovernance onNotify={showToast} />
      ) : (
        <>
          {/* Orders & Fulfillment 5-Module Governance Switcher */}
          <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
            {[
              { id: 'monitor', label: '1. Giám sát Đơn hàng', icon: Package, badge: kpis.openDisputes },
              { id: 'sla', label: '2. SLA & Quét quá hạn', icon: Clock, badge: fulfillmentBadges.overdueSla },
              { id: 'carriers', label: '3. ĐVVC, Trợ giá & Sai lệch cân', icon: Truck, badge: fulfillmentBadges.openWeightDisputes },
              { id: 'autoship', label: '4. Lịch Auto-ship', icon: Repeat, badge: fulfillmentBadges.dueAutoships },
              { id: 'arbitration', label: '5. Trọng tài Phân xử Tranh chấp', icon: Gavel, badge: fulfillmentBadges.openArbitrations },
            ].map((sub) => {
              const Icon = sub.icon;
              const active = ordersSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  data-testid={`admin-orders-sub-${sub.id}`}
                  onClick={() => setOrdersSubTab(sub.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{sub.label}</span>
                  {sub.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${
                        active ? 'bg-white/25 text-white' : 'bg-rose-500 text-white'
                      }`}
                    >
                      {sub.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {ordersSubTab !== 'monitor' ? (
            <AdminFulfillmentGovernance
              view={ordersSubTab}
              orders={orders}
              fulfillmentState={fulfillmentState}
              onRefreshFulfillment={refreshFulfillment}
              onRefreshOrders={refreshOrders}
              onNotify={showToast}
            />
          ) : (
            <>
          {/* 4 Platform KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng đơn & GMV sàn
            </span>
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {kpis.totalOrders} <span className="text-xs font-semibold text-slate-400">đơn</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Giá trị giao dịch: <strong className="text-orange-600 dark:text-orange-400">{formatCurrency(kpis.gmv)}</strong>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('DISPUTE_OPEN')}
          className={`text-left p-5 rounded-2xl border shadow-xs space-y-2 transition-all cursor-pointer ${
            kpis.openDisputes > 0
              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 hover:border-rose-400'
              : 'bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
              Tranh chấp đang mở
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
            {kpis.openDisputes}{' '}
            <span className="text-xs font-semibold text-rose-500/80">cần xử lý</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nhấn để lọc nhanh các đơn có khiếu nại
          </p>
        </button>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tổng tiền đã hoàn
            </span>
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-teal-600 dark:text-teal-400 tabular-nums">
            {formatCurrency(kpis.totalRefunded)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Trên <strong>{kpis.refundedCount}</strong> đơn đã giải quyết hoàn tiền
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Đang vận hành
            </span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {kpis.activeFulfillment}{' '}
            <span className="text-xs font-semibold text-slate-400">đơn</span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Chờ duyệt, đang đóng gói & đang giao
          </p>
        </div>
      </div>

      {/* Filter Bar: Tabs + Search + Shop Filter */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const count = tabCounts[tab.id] || 0;
            const isDisputeTab = tab.id === 'DISPUTE_OPEN';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  active
                    ? isDisputeTab
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-slate-900 dark:bg-orange-500 text-white shadow-xs'
                    : isDisputeTab && count > 0
                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : isDisputeTab && count > 0
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã đơn, tên/email/SĐT khách, cửa hàng, sản phẩm, mã vận đơn..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>

          <div className="sm:w-64 relative">
            <Store className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedShop}
              onChange={(e) => setSelectedShop(e.target.value)}
              aria-label="Lọc theo cửa hàng"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/40 cursor-pointer"
            >
              <option value="ALL">Tất cả cửa hàng ({shopOptions.length})</option>
              {shopOptions.map((shop) => (
                <option key={shop} value={shop}>
                  {shop}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Orders Supervision List */}
      {loading ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-16 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full mx-auto mb-3" />
          <p className="text-xs text-slate-500">Đang tải toàn bộ đơn hàng trên sàn...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-14 text-center space-y-2">
          <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không có đơn hàng nào khớp bộ lọc
          </p>
          <p className="text-xs text-slate-400">
            Thử đổi trạng thái, chọn "Tất cả cửa hàng" hoặc xóa từ khóa tìm kiếm.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const statusInfo = getOrderStatusInfo(order.status);
            const hasOpenDispute = order.disputeInfo?.status === 'OPEN';
            const canRefund = order.status !== 'REFUNDED' && order.status !== 'CANCELLED';
            const canForceCancel = order.status !== 'CANCELLED' && order.status !== 'REFUNDED';

            return (
              <div
                key={order.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border shadow-xs overflow-hidden transition-all ${
                  hasOpenDispute
                    ? 'border-rose-300 dark:border-rose-700 ring-1 ring-rose-500/20'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                {/* Order Top Strip */}
                <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-black text-slate-900 dark:text-white font-mono">
                      #{order.id}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800">
                      <Store className="w-3 h-3" />
                      {order.shopName || 'Petosory Flagship Store'}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusInfo.color}`}
                    >
                      {statusInfo.label}
                    </span>
                    {hasOpenDispute && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-600 text-white animate-pulse">
                        <AlertTriangle className="w-3 h-3" />
                        Đang tranh chấp
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {order.orderDate}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                      <CreditCard className="w-3.5 h-3.5 text-sky-500" />
                      {order.paymentMethod}
                    </span>
                  </div>
                </div>

                {/* Main Content Grid */}
                <div className="p-5 space-y-4">
                  {/* Customer + Shipping Details */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/80 space-y-1.5">
                      <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-orange-500" />
                        Khách hàng: {order.receiver?.fullName || 'Khách lẻ'}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {order.receiver?.phone || '—'}
                        </span>
                        {order.customerEmail && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {order.customerEmail}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500 dark:text-slate-400 flex items-start gap-1">
                        <MapPin className="w-3 h-3 mt-0.5 shrink-0" />
                        <span>{order.receiver?.address || 'Chưa có địa chỉ'}</span>
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/80 space-y-1.5">
                      <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-sky-500" />
                        Thanh toán & Vận chuyển
                      </p>
                      <p className="text-slate-600 dark:text-slate-300">
                        Trạng thái: <strong className="text-orange-600 dark:text-orange-400">{order.paymentStatus}</strong>
                      </p>
                      {order.shippingInfo ? (
                        <p className="text-purple-700 dark:text-purple-300 font-medium">
                          {order.shippingInfo.carrier} • Mã: <span className="font-mono font-bold">{order.shippingInfo.trackingCode}</span> ({order.shippingInfo.shipperName})
                        </p>
                      ) : (
                        <p className="text-slate-400">Chưa có mã vận đơn giao hàng</p>
                      )}
                    </div>
                  </div>

                  {/* Items compact list */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {(order.items || []).map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 pr-3 py-1 pl-1 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700"
                        >
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-9 h-9 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-[200px]">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400 tabular-nums">
                              {formatCurrency(item.price)} × {item.quantity}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] text-slate-400 block">Tổng giá trị đơn</span>
                      <span className="text-lg font-black text-orange-600 dark:text-orange-400 tabular-nums">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Dispute Info Box */}
                  {order.disputeInfo && (
                    <div
                      className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                        hasOpenDispute
                          ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                          : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold flex items-center gap-1.5">
                          <Scale className="w-4 h-4 shrink-0" />
                          {hasOpenDispute
                            ? `Khiếu nại đang mở — Lý do: ${order.disputeInfo.reason}`
                            : order.disputeInfo.status === 'REJECTED'
                            ? `Khiếu nại đã bị từ chối — ${order.disputeInfo.reason}`
                            : `Tranh chấp đã giải quyết — ${order.disputeInfo.reason}`}
                        </span>
                        <span className="text-[11px] opacity-75">
                          Mở lúc: {order.disputeInfo.openedAt}
                        </span>
                      </div>
                      {order.disputeInfo.detail && (
                        <p className="leading-relaxed opacity-90">"{order.disputeInfo.detail}"</p>
                      )}
                      {order.disputeInfo.requestedAmount > 0 && (
                        <p className="font-semibold tabular-nums">
                          Số tiền khách đề nghị hoàn: {formatCurrency(order.disputeInfo.requestedAmount)}
                        </p>
                      )}
                      {order.disputeInfo.resolutionNote && (
                        <p className="pt-1 border-t border-current/15 font-semibold">
                          Quyết định Admin ({order.disputeInfo.resolvedAt}): {order.disputeInfo.resolutionNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Refund Info Box */}
                  {order.refundInfo && (
                    <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <RotateCcw className="w-3.5 h-3.5" />
                          Đã hoàn {formatCurrency(order.refundInfo.amount)} qua {order.refundInfo.method}
                          {order.refundInfo.stockRestored && ' • Đã hoàn tồn kho'}
                        </p>
                        {order.refundInfo.adminNote && (
                          <p className="opacity-85">Ghi chú: {order.refundInfo.adminNote}</p>
                        )}
                      </div>
                      <span className="text-[11px] opacity-75">{order.refundInfo.processedAt}</span>
                    </div>
                  )}

                  {/* Cancel Reason Banner (when cancelled without refund box) */}
                  {order.cancelReason && !order.refundInfo && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/70 text-xs text-red-700 dark:text-red-300 font-medium flex items-center gap-2">
                      <Ban className="w-4 h-4 shrink-0" />
                      <span>{order.cancelReason}</span>
                    </div>
                  )}

                  {/* Admin Action Bar */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {hasOpenDispute ? (
                        <button
                          type="button"
                          onClick={() => openResolveModal(order)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <Scale className="w-3.5 h-3.5" />
                          <span>Xử lý tranh chấp & Hoàn tiền</span>
                        </button>
                      ) : (
                        canRefund && (
                          <button
                            type="button"
                            onClick={() => openResolveModal(order)}
                            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Hoàn tiền đơn hàng</span>
                          </button>
                        )
                      )}

                      {canForceCancel && (
                        <button
                          type="button"
                          onClick={() => openForceCancelModal(order)}
                          className="px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Hủy đơn đặc biệt</span>
                        </button>
                      )}
                    </div>

                    <Link
                      to={`/orders/${order.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
                    >
                      <span>Xem chi tiết & Timeline</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
            </>
          )}

      {/* Modal 1: Dispute Resolution / Refund */}
      <Modal
        isOpen={Boolean(resolveModalOrder)}
        onClose={() => setResolveModalOrder(null)}
        title={
          resolveModalOrder?.disputeInfo?.status === 'OPEN'
            ? `Phân xử tranh chấp đơn #${resolveModalOrder?.id}`
            : `Hoàn tiền đơn hàng #${resolveModalOrder?.id}`
        }
      >
        {resolveModalOrder && (
          <form onSubmit={handleConfirmResolve} className="space-y-4">
            {resolveModalOrder.disputeInfo?.status === 'OPEN' && (
              <>
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs space-y-1">
                  <p className="font-bold text-rose-800 dark:text-rose-200">
                    Khiếu nại từ khách: {resolveModalOrder.disputeInfo.reason}
                  </p>
                  {resolveModalOrder.disputeInfo.detail && (
                    <p className="text-rose-700 dark:text-rose-300">
                      "{resolveModalOrder.disputeInfo.detail}"
                    </p>
                  )}
                  <p className="font-semibold text-rose-800 dark:text-rose-200 tabular-nums">
                    Đề nghị hoàn: {formatCurrency(resolveModalOrder.disputeInfo.requestedAmount)} / Tổng đơn{' '}
                    {formatCurrency(resolveModalOrder.totalAmount)}
                  </p>
                </div>

                {/* Mode switcher: Approve Refund vs Reject Dispute */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => setResolveMode('refund')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      resolveMode === 'refund'
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    Chấp thuận & Hoàn tiền
                  </button>
                  <button
                    type="button"
                    onClick={() => setResolveMode('reject')}
                    className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      resolveMode === 'reject'
                        ? 'bg-slate-800 dark:bg-rose-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    Từ chối khiếu nại
                  </button>
                </div>
              </>
            )}

            {resolveMode === 'refund' ? (
              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Số tiền hoàn (VNĐ) — Tối đa {formatCurrency(resolveModalOrder.totalAmount)}
                    </label>
                  </div>
                  <input
                    type="number"
                    min="1000"
                    max={resolveModalOrder.totalAmount}
                    step="1000"
                    required
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => setRefundAmount(String(resolveModalOrder.totalAmount))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                    >
                      Hoàn 100% ({formatCurrency(resolveModalOrder.totalAmount)})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRefundAmount(String(Math.round(resolveModalOrder.totalAmount / 2)))
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                    >
                      Hoàn 50%
                    </button>
                    {resolveModalOrder.disputeInfo?.requestedAmount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRefundAmount(String(resolveModalOrder.disputeInfo.requestedAmount))
                        }
                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 cursor-pointer"
                      >
                        Đúng mức khách yêu cầu (
                        {formatCurrency(resolveModalOrder.disputeInfo.requestedAmount)})
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Phương thức hoàn tiền
                  </label>
                  <select
                    value={refundMethod}
                    onChange={(e) => setRefundMethod(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
                  >
                    {REFUND_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={restoreStockOnRefund}
                    onChange={(e) => setRestoreStockOnRefund(e.target.checked)}
                    className="rounded accent-teal-600"
                  />
                  <span>
                    <strong>Hoàn lại tồn kho sản phẩm</strong> vào hệ thống cửa hàng sau khi hoàn tiền
                  </span>
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ghi chú quyết định Admin (hiển thị trong lịch sử đơn)
                  </label>
                  <textarea
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="VD: Đã xác minh ảnh bao bì rách từ shipper, đồng ý hoàn tiền 1 gói..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Đơn hàng sẽ giữ nguyên trạng thái hiện tại và đóng yêu cầu tranh chấp.
                </p>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Lý do từ chối khiếu nại (bắt buộc)
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="VD: Đơn hàng có video đóng gói và ký nhận nguyên vẹn, không thuộc diện hoàn tiền..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setResolveModalOrder(null)}
                disabled={submittingResolve}
              >
                Đóng
              </Button>
              <button
                type="submit"
                disabled={submittingResolve}
                className={`px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                  resolveMode === 'refund'
                    ? 'bg-teal-600 hover:bg-teal-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {resolveMode === 'refund' ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>{submittingResolve ? 'Đang xử lý...' : 'Xác nhận Hoàn tiền'}</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>{submittingResolve ? 'Đang xử lý...' : 'Xác nhận Từ chối'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 2: Admin Special Force-Cancel */}
      <Modal
        isOpen={Boolean(forceCancelOrder)}
        onClose={() => setForceCancelOrder(null)}
        title={`Hủy đơn đặc biệt #${forceCancelOrder?.id}`}
      >
        {forceCancelOrder && (
          <form onSubmit={handleConfirmForceCancel} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Quyền <strong>Admin Override</strong> cho phép hủy đơn ở mọi trạng thái (kể cả{' '}
                <strong>Đang giao</strong> hoặc <strong>Đã giao</strong>). Hành động sẽ được ghi vào lịch sử kiểm toán đơn hàng.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Lý do hủy đặc biệt
              </label>
              <select
                value={forceCancelPreset}
                onChange={(e) => setForceCancelPreset(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-100"
              >
                {FORCE_CANCEL_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Chi tiết bổ sung {forceCancelPreset === 'Khác' ? '(bắt buộc)' : '(tùy chọn)'}
              </label>
              <textarea
                rows={2}
                required={forceCancelPreset === 'Khác'}
                value={forceCancelDetail}
                onChange={(e) => setForceCancelDetail(e.target.value)}
                placeholder="Ghi rõ biên bản xác minh hoặc mã ticket CSKH..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Số tiền hoàn kèm theo (VNĐ — để 0 nếu chưa thu tiền COD)
              </label>
              <input
                type="number"
                min="0"
                max={forceCancelOrder.totalAmount}
                step="1000"
                value={forceCancelRefund}
                onChange={(e) => setForceCancelRefund(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-bold text-slate-900 dark:text-white"
              />
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={forceCancelRestoreStock}
                onChange={(e) => setForceCancelRestoreStock(e.target.checked)}
                className="rounded accent-rose-600"
              />
              <span>Hoàn lại tồn kho sản phẩm vào kho cửa hàng</span>
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setForceCancelOrder(null)}
                disabled={submittingForceCancel}
              >
                Quay lại
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="md"
                icon={Ban}
                loading={submittingForceCancel}
              >
                Xác nhận Hủy đặc biệt
              </Button>
            </div>
          </form>
        )}
      </Modal>
        </>
      )}
    </div>
  );
};

export default AdminDashboardPage;
