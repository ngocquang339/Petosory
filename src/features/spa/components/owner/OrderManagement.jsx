import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Package,
  PackageCheck,
  Search,
  Truck,
  XCircle,
  User,
  Phone,
  MapPin,
  CreditCard,
  Star,
  AlertTriangle,
  RefreshCw,
  RotateCcw,
  Settings2,
  Clock,
  Save,
  Printer,
  Repeat,
  Scale,
} from 'lucide-react';
import { formatCurrency, getOrderStatusInfo } from '@/shared/utils/helpers';
import { orderService } from '@/features/orders/services/orderService';
import {
  fulfillmentService,
  computeOrderSlaStatus,
} from '../../services/fulfillmentService';
import Button from '@/shared/components/common/Button';
import Modal from '@/shared/components/common/Modal';
import Input from '@/shared/components/common/Input';
import BulkAwbPrintModal from '@/components/shop/BulkAwbPrintModal';
import ShopFulfillmentTabs from '@/components/shop/ShopFulfillmentTabs';

const STATUS_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ duyệt' },
  { id: 'PROCESSING', label: 'Đang đóng gói' },
  { id: 'SHIPPING', label: 'Đang giao' },
  { id: 'DELIVERED', label: 'Đã giao' },
  { id: 'DELIVERY_FAILED', label: 'Giao thất bại / Hoàn' },
  { id: 'RETURN_REQUESTED', label: 'Đổi / Trả hàng' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

const REJECT_PRESETS = [
  'Sản phẩm tạm hết hàng trong kho',
  'Không thể liên hệ xác nhận với người nhận',
  'Địa chỉ giao hàng nằm ngoài khu vực giao nhanh',
  'Khách hàng yêu cầu hủy đơn qua điện thoại',
  'Khác',
];

const CARRIER_OPTIONS = [
  'Petosory Express 2H',
  'Giao Hàng Nhanh (GHN)',
  'Giao Hàng Tiết Kiệm (GHTK)',
  'GrabExpress',
  'AhaMove',
];

export const OrderManagement = ({
  orders = [],
  onOrdersChanged,
  shopId = 'shop-flagship',
  shopName = 'Petosory Flagship Store',
}) => {
  const [subView, setSubView] = useState('orders'); // 'orders' | 'shipping' | 'autoship' | 'disputes'
  const [fulfillmentState, setFulfillmentState] = useState(() => fulfillmentService.getStateSync());
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [awbModalOpen, setAwbModalOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [processingId, setProcessingId] = useState(null);
  const [toast, setToast] = useState(null);

  const refreshFulfillment = async () => {
    const data = await fulfillmentService.getState();
    setFulfillmentState(data);
  };

  useEffect(() => {
    refreshFulfillment();
    const onFul = () => refreshFulfillment();
    window.addEventListener('petosory:fulfillment-updated', onFul);
    return () => window.removeEventListener('petosory:fulfillment-updated', onFul);
  }, []);

  // Handover to Shipping Modal
  const [shipModalOrder, setShipModalOrder] = useState(null);
  const [shipForm, setShipForm] = useState({
    carrier: 'Petosory Express 2H',
    trackingCode: '',
    shipperName: '',
    shipperPhone: '',
  });
  const [isShipping, setIsShipping] = useState(false);

  // Reject / Cancel Modal
  const [rejectModalOrder, setRejectModalOrder] = useState(null);
  const [rejectReason, setRejectReason] = useState(REJECT_PRESETS[0]);
  const [customRejectReason, setCustomRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Shop Owner Return Policy Config
  const [returnPolicy, setReturnPolicy] = useState(() => orderService.getReturnPolicy());
  const [policyExpanded, setPolicyExpanded] = useState(false);
  const [policyDraft, setPolicyDraft] = useState(() => orderService.getReturnPolicy());

  // Return Action Modals (approve | reject | complete)
  const [returnModal, setReturnModal] = useState(null); // { order, mode: 'approve' | 'reject' | 'complete' }
  const [returnOwnerNote, setReturnOwnerNote] = useState('');
  const [returnAddressInput, setReturnAddressInput] = useState('');
  const [returnRestoreStock, setReturnRestoreStock] = useState(true);
  const [submittingReturnAction, setSubmittingReturnAction] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const counts = useMemo(() => {
    const map = {
      ALL: orders.length,
      PENDING: 0,
      PROCESSING: 0,
      SHIPPING: 0,
      DELIVERED: 0,
      DELIVERY_FAILED: 0,
      RETURN_REQUESTED: 0,
      CANCELLED: 0,
    };
    orders.forEach((o) => {
      if (map[o.status] !== undefined) map[o.status] += 1;
      else if (o.returnInfo) map.RETURN_REQUESTED += 1;
    });
    return map;
  }, [orders]);

  const pendingReturnsCount = useMemo(
    () => orders.filter((o) => o.returnInfo?.status === 'REQUESTED').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter === 'RETURN_REQUESTED') {
        if (o.status !== 'RETURN_REQUESTED' && !o.returnInfo) return false;
      } else if (statusFilter !== 'ALL' && o.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.receiver?.fullName || '').toLowerCase().includes(q) ||
        String(o.receiver?.phone || '').toLowerCase().includes(q) ||
        String(o.shippingInfo?.trackingCode || '').toLowerCase().includes(q) ||
        (o.items || []).some((it) => String(it.name || '').toLowerCase().includes(q))
      );
    });
  }, [orders, statusFilter, searchQuery]);

  const handleSaveReturnPolicy = (e) => {
    e.preventDefault();
    const saved = orderService.saveReturnPolicy(policyDraft);
    setReturnPolicy(saved);
    setPolicyDraft(saved);
    setPolicyExpanded(false);
    showToast(
      saved.enabled
        ? `Đã cập nhật chính sách đổi/trả hàng: cho phép trong ${saved.windowDays} ngày kể từ khi nhận hàng!`
        : 'Đã tắt chính sách đổi/trả hàng của Shop.'
    );
  };

  const openReturnActionModal = (order, mode) => {
    setReturnModal({ order, mode });
    setReturnOwnerNote('');
    setReturnAddressInput(order.returnInfo?.returnAddress || returnPolicy.returnAddress);
    setReturnRestoreStock(true);
  };

  const handleConfirmReturnAction = async (e) => {
    e.preventDefault();
    if (!returnModal) return;
    const { order, mode } = returnModal;
    setSubmittingReturnAction(true);
    try {
      if (mode === 'approve') {
        await orderService.approveReturnRequest(order.id, {
          ownerNote: returnOwnerNote,
          returnAddress: returnAddressInput,
        });
        showToast(`Đã duyệt yêu cầu đổi/trả đơn #${order.id} — chờ khách gửi hoàn hàng!`);
      } else if (mode === 'reject') {
        await orderService.rejectReturnRequest(order.id, { ownerNote: returnOwnerNote });
        showToast(`Đã từ chối yêu cầu đổi/trả đơn #${order.id}.`);
      } else if (mode === 'complete') {
        await orderService.completeReturnRequest(order.id, {
          restoreStock: returnRestoreStock,
          ownerNote: returnOwnerNote,
        });
        showToast(
          `Đã xác nhận nhận hàng hoàn & hoàn tất đổi/trả đơn #${order.id}${
            returnRestoreStock ? ' (đã cộng lại tồn kho)' : ''
          }!`
        );
      }
      setReturnModal(null);
      if (onOrdersChanged) await onOrdersChanged();
    } catch (err) {
      showToast(err.message || 'Không thể xử lý yêu cầu đổi/trả', 'error');
    } finally {
      setSubmittingReturnAction(false);
    }
  };

  const handleApprove = async (order) => {
    setProcessingId(order.id);
    try {
      await orderService.approveOrder(order.id);
      if (onOrdersChanged) await onOrdersChanged();
      showToast(`Đã duyệt đơn #${order.id} — chuyển sang Đang đóng gói!`);
    } catch (err) {
      showToast(err.message || 'Không thể duyệt đơn hàng', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleOpenShipModal = (order) => {
    const autoCode = `PS-${String(order.id || '').replace('ORD-', '')}`;
    setShipForm({
      carrier: availableCarrierOptions[0] || 'Shop tự gọi tài xế hỏa tốc 2H (Nội thành)',
      trackingCode: autoCode,
      shipperName: 'Nguyễn Minh Tài (Tài xế/Bưu tá)',
      shipperPhone: '0986 554 321',
    });
    setShipModalOrder(order);
  };

  const handleConfirmShip = async (e) => {
    e.preventDefault();
    if (!shipModalOrder) return;
    setIsShipping(true);
    try {
      await orderService.shipOrder(shipModalOrder.id, shipForm);
      const shippedId = shipModalOrder.id;
      setShipModalOrder(null);
      if (onOrdersChanged) await onOrdersChanged();
      showToast(`Đã bàn giao đơn #${shippedId} cho vận chuyển (${shipForm.trackingCode})!`);
    } catch (err) {
      showToast(err.message || 'Lỗi bàn giao vận chuyển', 'error');
    } finally {
      setIsShipping(false);
    }
  };

  const handleMarkDelivered = async (order) => {
    setProcessingId(order.id);
    try {
      await orderService.markOrderDelivered(order.id);
      if (onOrdersChanged) await onOrdersChanged();
      showToast(`Đơn #${order.id} đã hoàn tất giao hàng thành công!`);
    } catch (err) {
      showToast(err.message || 'Không thể xác nhận giao xong', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleMarkDeliveryFailed = async (order) => {
    setProcessingId(order.id);
    try {
      await fulfillmentService.markOrderDeliveryFailed(
        order.id,
        'Giao thất bại (khách không nghe máy / từ chối nhận) — hoàn kiện về kho Shop'
      );
      if (onOrdersChanged) await onOrdersChanged();
      showToast(`Đã đánh dấu Giao thất bại / Hoàn hàng cho đơn #${order.id} & hoàn tồn kho!`);
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật Giao thất bại', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReviewCancelReq = async (order, decision) => {
    setProcessingId(order.id);
    try {
      await fulfillmentService.reviewCancelRequest(order.id, { decision });
      if (onOrdersChanged) await onOrdersChanged();
      showToast(
        decision === 'APPROVE'
          ? `Đã chấp thuận yêu cầu hủy đơn #${order.id} của khách.`
          : `Đã từ chối yêu cầu hủy đơn #${order.id}.`
      );
    } catch (err) {
      showToast(err.message || 'Không thể xử lý yêu cầu hủy đơn', 'error');
    } finally {
      setProcessingId(null);
    }
  };

  const toggleOrderSelection = (orderId) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId]
    );
  };

  const handleToggleSelectAllVisible = () => {
    const visibleIds = filteredOrders.map((o) => o.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedOrderIds.includes(id));
    setSelectedOrderIds(allSelected ? [] : visibleIds);
  };

  const selectedOrdersForAwb = useMemo(() => {
    if (selectedOrderIds.length > 0) {
      return orders.filter((o) => selectedOrderIds.includes(o.id));
    }
    return filteredOrders.slice(0, 6);
  }, [orders, selectedOrderIds, filteredOrders]);

  const currentShopShippingConfig = useMemo(() => {
    const list = fulfillmentState?.shopShippingConfigs || [];
    return list.find((c) => c.shopId === shopId) || list[0] || null;
  }, [fulfillmentState, shopId]);

  const availableCarrierOptions = useMemo(() => {
    const enabledIds = currentShopShippingConfig?.enabledCarriers || [];
    const platformList = (fulfillmentState?.platformCarriers || []).filter(
      (c) => c.apiContractStatus !== 'SUSPENDED'
    );
    const filtered = enabledIds.length > 0
      ? platformList.filter((c) => enabledIds.includes(c.id))
      : platformList;
    const names = filtered.map((c) => c.name);
    if (
      currentShopShippingConfig?.express2hEnabled !== false &&
      !names.some((n) => n.toLowerCase().includes('hỏa tốc 2h'))
    ) {
      names.unshift('Chủ Shop tự liên hệ & giao Hỏa tốc 2H');
    }
    return names.length > 0 ? names : CARRIER_OPTIONS;
  }, [fulfillmentState, currentShopShippingConfig]);

  const handleOpenRejectModal = (order) => {
    setRejectModalOrder(order);
    setRejectReason(REJECT_PRESETS[0]);
    setCustomRejectReason('');
  };

  const handleConfirmReject = async () => {
    if (!rejectModalOrder) return;
    const finalReason =
      rejectReason === 'Khác' && customRejectReason.trim()
        ? customRejectReason.trim()
        : rejectReason;

    setIsRejecting(true);
    try {
      await orderService.rejectOrderByOwner(rejectModalOrder.id, finalReason);
      const cancelledId = rejectModalOrder.id;
      setRejectModalOrder(null);
      if (onOrdersChanged) await onOrdersChanged();
      showToast(`Đã hủy đơn #${cancelledId} (Lý do: ${finalReason}).`);
    } catch (err) {
      showToast(err.message || 'Không thể hủy đơn hàng', 'error');
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* 4-Sub-Tab Shop Fulfillment Switcher */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-wrap items-center gap-1.5">
        {[
          { id: 'orders', label: '1. Đơn hàng & In AWB hàng loạt', icon: Package, badge: counts.PENDING },
          { id: 'shipping', label: '2. Vận chuyển & Hàng nặng 2H', icon: Truck, badge: 0 },
          {
            id: 'autoship',
            label: '3. Đơn định kỳ (Auto-ship)',
            icon: Repeat,
            badge: (fulfillmentState?.autoships || []).filter((a) => a.status === 'ACTIVE').length,
          },
          {
            id: 'disputes',
            label: '4. Sai lệch cân & Khiếu nại ngược',
            icon: Scale,
            badge:
              (fulfillmentState?.weightDisputes || []).filter((w) => w.status === 'OPEN').length +
              (fulfillmentState?.arbitrationCases || []).filter((c) => c.status !== 'RESOLVED').length,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = subView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              data-testid={`shop-fulfill-subtab-${t.id}`}
              onClick={() => setSubView(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-orange-500 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                    active ? 'bg-white/25 text-white' : 'bg-amber-500 text-white'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Action Toast (shared across sub-views) */}
      {toast && (
        <div
          role="status"
          data-testid="shop-order-toast"
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-300'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {subView !== 'orders' ? (
        <ShopFulfillmentTabs
          view={subView}
          fulfillmentState={fulfillmentState}
          shopId={shopId}
          shopName={shopName}
          onUpdated={refreshFulfillment}
          onNotify={showToast}
        />
      ) : (
        <>
      {/* Shop Owner Return Policy Setup Panel */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-indigo-200/80 dark:border-indigo-800/60 p-4 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Chính sách &amp; Thời gian Đổi / Trả hàng của Shop
                </h3>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    returnPolicy.enabled
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                  }`}
                >
                  {returnPolicy.enabled
                    ? `Hỗ trợ đổi/trả trong ${returnPolicy.windowDays} ngày`
                    : 'Đang tắt đổi/trả'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Khách đã nhận hàng chỉ gửi được yêu cầu đổi/trả khi còn trong thời hạn do Chủ Shop thiết lập.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPolicyDraft(returnPolicy);
              setPolicyExpanded((v) => !v);
            }}
            className="px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <Settings2 className="w-4 h-4" />
            <span>{policyExpanded ? 'Thu gọn cài đặt' : 'Cài đặt thời gian đổi/trả'}</span>
          </button>
        </div>

        {policyExpanded && (
          <form
            onSubmit={handleSaveReturnPolicy}
            className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <label className="flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policyDraft.enabled}
                    onChange={(e) =>
                      setPolicyDraft((prev) => ({
                        ...prev,
                        enabled: e.target.checked,
                        windowDays: e.target.checked && prev.windowDays <= 0 ? 7 : prev.windowDays,
                      }))
                    }
                    className="rounded accent-indigo-600"
                  />
                  <span>Cho phép khách hàng yêu cầu Đổi / Trả hàng sau khi nhận</span>
                </label>

                {policyDraft.enabled && (
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      Số ngày cho phép đổi/trả kể từ lúc nhận hàng (1–60 ngày)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={60}
                        required
                        value={policyDraft.windowDays}
                        onChange={(e) =>
                          setPolicyDraft((prev) => ({
                            ...prev,
                            windowDays: Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                          }))
                        }
                        className="w-24 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-black text-indigo-600 dark:text-indigo-400"
                      />
                      <span className="text-xs font-semibold text-slate-500">ngày</span>
                      {[3, 7, 14, 30].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setPolicyDraft((prev) => ({ ...prev, windowDays: d, enabled: true }))
                          }
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                            Number(policyDraft.windowDays) === d
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-50'
                          }`}
                        >
                          {d} ngày
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Địa chỉ kho nhận hàng hoàn
                  </label>
                  <input
                    type="text"
                    value={policyDraft.returnAddress}
                    onChange={(e) =>
                      setPolicyDraft((prev) => ({ ...prev, returnAddress: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Điều kiện đổi/trả hiển thị cho khách
                  </label>
                  <input
                    type="text"
                    value={policyDraft.policyNote}
                    onChange={(e) =>
                      setPolicyDraft((prev) => ({ ...prev, policyNote: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPolicyExpanded(false)}
              >
                Hủy
              </Button>
              <Button type="submit" variant="primary" size="sm" icon={Save}>
                Lưu chính sách đổi/trả
              </Button>
            </div>
          </form>
        )}
      </div>

      {/* Live Pending Return Request Alert */}
      {pendingReturnsCount > 0 && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-amber-900 dark:text-amber-200">
                Có {pendingReturnsCount} yêu cầu Đổi / Trả hàng đang chờ Shop phản hồi!
              </p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Hãy kiểm tra lý do và chấp thuận hoặc phản hồi sớm trong thời hạn cam kết.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('RETURN_REQUESTED')}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer shrink-0"
          >
            Xem yêu cầu đổi/trả ({pendingReturnsCount})
          </button>
        </div>
      )}

      {/* Live New PENDING Order Notification Banner */}
      {counts.PENDING > 0 && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-gradient-to-r from-orange-500/15 via-amber-500/15 to-rose-500/10 border border-orange-300 dark:border-orange-500/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <BellRing className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-black text-orange-900 dark:text-orange-200">
                Có {counts.PENDING} đơn hàng mới đang chờ xác nhận!
              </p>
              <p className="text-xs text-orange-800/80 dark:text-orange-300/80">
                Hãy duyệt đơn sớm để chuyển sang đóng gói và giao nhanh 2H cho khách hàng.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStatusFilter('PENDING')}
            className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            Xem đơn chờ duyệt ({counts.PENDING})
          </button>
        </div>
      )}

      {/* Filter Tabs + Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              const badgeCount = counts[tab.id] || 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      active
                        ? 'bg-white/20 text-white'
                        : tab.id === 'PENDING' && badgeCount > 0
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {badgeCount}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="shop-select-all-awb-btn"
              onClick={handleToggleSelectAllVisible}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {selectedOrderIds.length > 0 ? `Bỏ chọn (${selectedOrderIds.length})` : 'Chọn tất cả'}
            </button>
            <button
              type="button"
              data-testid="shop-open-bulk-awb-btn"
              disabled={filteredOrders.length === 0}
              onClick={() => setAwbModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-orange-500 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>
                In phiếu AWB hàng loạt ({selectedOrderIds.length || Math.min(filteredOrders.length, 6)})
              </span>
            </button>
            <div className="relative flex-1 lg:w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã đơn, tên khách, SĐT, mã vận đơn..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            {onOrdersChanged && (
              <button
                type="button"
                onClick={onOrdersChanged}
                title="Làm mới danh sách đơn hàng"
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-14 text-center border border-slate-100 dark:border-slate-700 space-y-2">
          <Package className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Không có đơn hàng nào khớp bộ lọc
          </h3>
          <p className="text-xs text-slate-400">
            Khi khách đặt mua sản phẩm từ Pet Shop, đơn mới sẽ hiện ngay tại đây theo thời gian thực.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const statusInfo = getOrderStatusInfo(order.status);
            const isBusy = processingId === order.id;

            return (
              <div
                key={order.id}
                className={`bg-white dark:bg-slate-800 rounded-2xl border p-5 shadow-xs space-y-4 transition-all ${
                  order.status === 'PENDING'
                    ? 'border-orange-300 dark:border-orange-500/50 ring-1 ring-orange-400/20'
                    : 'border-slate-100 dark:border-slate-700'
                }`}
              >
                {/* Header Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="checkbox"
                      aria-label={`Chọn in AWB cho đơn ${order.id}`}
                      data-testid={`shop-select-order-${order.id}`}
                      checked={selectedOrderIds.includes(order.id)}
                      onChange={() => toggleOrderSelection(order.id)}
                      className="rounded accent-orange-500 cursor-pointer"
                    />
                    <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                      #{order.id}
                    </span>
                    {order.isAutoship && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black inline-flex items-center gap-1">
                        <Repeat className="w-3 h-3" /> Auto-ship
                      </span>
                    )}
                    <span className="text-xs text-slate-400">• {order.orderDate}</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-900 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      <CreditCard className="w-3 h-3 text-slate-400" />
                      {order.paymentMethod} ({order.paymentStatus})
                    </span>
                    {(() => {
                      const sla = computeOrderSlaStatus(order, fulfillmentState?.slaConfig);
                      if (!sla.applicable) return null;
                      return (
                        <span
                          data-testid={`shop-order-sla-${order.id}`}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                            sla.breached
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {sla.label}
                        </span>
                      );
                    })()}
                  </div>

                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${statusInfo.color}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                {/* Customer Cancel Request Review Banner (before packing) */}
                {order.cancelRequest?.status === 'PENDING' && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-rose-800 dark:text-rose-200 font-bold">
                      ⚠️ Khách yêu cầu hủy đơn (chưa đóng gói): “{order.cancelRequest.reason}”
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`shop-approve-cancel-${order.id}`}
                        disabled={isBusy}
                        onClick={() => handleReviewCancelReq(order, 'APPROVE')}
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Duyệt hủy đơn
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleReviewCancelReq(order, 'REJECT')}
                        className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-[11px] font-bold cursor-pointer"
                      >
                        Từ chối hủy
                      </button>
                    </div>
                  </div>
                )}

                {/* Body Grid: Items + Receiver & Shipping Info */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left: Items */}
                  <div className="lg:col-span-7 divide-y divide-slate-100 dark:divide-slate-700/80">
                    {(order.items || []).map((item, idx) => (
                      <div key={idx} className="py-2 first:pt-0 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={item.image}
                            alt={item.name}
                            className="w-12 h-12 rounded-xl object-cover bg-slate-50 border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatCurrency(item.price)} x {item.quantity}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white shrink-0">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Right: Customer & Shipping Box */}
                  <div className="lg:col-span-5 space-y-2.5 bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/80 text-xs">
                    <div className="space-y-1">
                      <p className="font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                        <span>{order.receiver?.fullName || 'Khách hàng'}</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{order.receiver?.phone || 'Chưa cung cấp'}</span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{order.receiver?.address || 'Chưa cung cấp'}</span>
                      </p>
                      {order.receiver?.note && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 italic pt-0.5">
                          Ghi chú: “{order.receiver.note}”
                        </p>
                      )}
                    </div>

                    {/* Shipping Tracking Badge */}
                    {order.shippingInfo && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 text-[11px] space-y-0.5">
                        <p className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {order.shippingInfo.carrier} • Mã: <strong className="font-mono">{order.shippingInfo.trackingCode}</strong>
                          </span>
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          Shipper: {order.shippingInfo.shipperName} ({order.shippingInfo.shipperPhone})
                        </p>
                      </div>
                    )}

                    {/* Customer Return / Exchange Request Box */}
                    {order.returnInfo && (
                      <div className="pt-2 border-t border-amber-200 dark:border-amber-800/70 text-[11px] space-y-1">
                        <p className="font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {order.returnInfo.typeLabel} —{' '}
                            {order.returnInfo.status === 'REQUESTED'
                              ? 'Chờ Shop duyệt'
                              : order.returnInfo.status === 'APPROVED'
                              ? 'Đã duyệt • Chờ khách gửi hàng'
                              : order.returnInfo.status === 'SHIPPING_BACK'
                              ? `Khách đang gửi hoàn (${order.returnInfo.returnCarrier}: ${order.returnInfo.returnTrackingCode})`
                              : order.returnInfo.status === 'COMPLETED'
                              ? 'Đã hoàn tất đổi/trả'
                              : 'Đã từ chối'}
                          </span>
                        </p>
                        <p className="text-slate-600 dark:text-slate-300">
                          <strong>Lý do:</strong> {order.returnInfo.reason}
                        </p>
                        {order.returnInfo.detail && (
                          <p className="text-slate-500 dark:text-slate-400 italic">
                            “{order.returnInfo.detail}”
                          </p>
                        )}
                      </div>
                    )}

                    {/* Cancel Reason */}
                    {order.status === 'CANCELLED' && order.cancelReason && (
                      <div className="pt-2 border-t border-rose-200 dark:border-rose-900/50 text-[11px] text-rose-600 dark:text-rose-400 font-semibold flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>Lý do hủy: {order.cancelReason}</span>
                      </div>
                    )}

                    {/* Customer Feedback */}
                    {order.isReviewed && order.feedback && (
                      <div className="pt-2 border-t border-emerald-200 dark:border-emerald-900/50 text-[11px] space-y-0.5">
                        <p className="font-bold text-amber-500 flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <span>Khách đánh giá {order.feedback.rating}/5 sao</span>
                        </p>
                        {order.feedback.comment && (
                          <p className="text-slate-600 dark:text-slate-300 italic">
                            “{order.feedback.comment}”
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer: Total + Fulfillment Action Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-slate-500">Tổng thu đơn này:</span>
                    <span className="text-lg font-black text-orange-600 dark:text-amber-400 tabular-nums">
                      {formatCurrency(order.totalAmount)}
                    </span>
                    {order.discountAmount > 0 && (
                      <span className="text-[11px] text-emerald-600 font-semibold">
                        (Đã giảm {formatCurrency(order.discountAmount)})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* PENDING -> Approve to PROCESSING or Reject */}
                    {order.status === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprove(order)}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <PackageCheck className="w-4 h-4" />
                          <span>{isBusy ? 'Đang duyệt...' : 'Duyệt đơn (Đóng gói)'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOpenRejectModal(order)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Từ chối / Hủy</span>
                        </button>
                      </>
                    )}

                    {/* PROCESSING -> Hand over to SHIPPING or Cancel */}
                    {order.status === 'PROCESSING' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOpenShipModal(order)}
                          className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <Truck className="w-4 h-4" />
                          <span>Bàn giao vận chuyển</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOpenRejectModal(order)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Hủy đơn</span>
                        </button>
                      </>
                    )}

                    {/* SHIPPING -> Mark DELIVERED or DELIVERY_FAILED */}
                    {order.status === 'SHIPPING' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleMarkDelivered(order)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isBusy ? 'Đang cập nhật...' : 'Xác nhận giao xong'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`shop-delivery-failed-${order.id}`}
                          disabled={isBusy}
                          onClick={() => handleMarkDeliveryFailed(order)}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4" />
                          <span>Giao thất bại / Hoàn hàng</span>
                        </button>
                      </>
                    )}

                    {order.status === 'DELIVERED' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Hoàn tất giao hàng</span>
                      </span>
                    )}

                    {/* Return / Exchange Owner Workflow Actions */}
                    {order.returnInfo?.status === 'REQUESTED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => openReturnActionModal(order, 'approve')}
                          className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Chấp thuận đổi/trả</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openReturnActionModal(order, 'reject')}
                          className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>Từ chối đổi/trả</span>
                        </button>
                      </>
                    )}

                    {(order.returnInfo?.status === 'APPROVED' ||
                      order.returnInfo?.status === 'SHIPPING_BACK') && (
                      <button
                        type="button"
                        onClick={() => openReturnActionModal(order, 'complete')}
                        className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                      >
                        <PackageCheck className="w-4 h-4" />
                        <span>Xác nhận nhận hàng hoàn &amp; Hoàn tất</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Handover to Shipping Modal (Chủ Shop tự liên hệ ĐVVC / Tài xế) */}
      {shipModalOrder && (
        <Modal
          isOpen={Boolean(shipModalOrder)}
          onClose={() => setShipModalOrder(null)}
          title={`Bàn giao vận chuyển đơn #${shipModalOrder.id}`}
          size="sm"
        >
          <form onSubmit={handleConfirmShip} className="space-y-3.5">
            <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] text-sky-800 dark:text-sky-200 leading-relaxed">
              <strong>Lưu ý vận hành:</strong> Chủ Shop chủ động liên hệ ĐVVC đã bật hoặc tài xế giao hàng nội thành, sau đó điền mã vận đơn &amp; liên hệ giao nhận để khách hàng theo dõi.
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Đơn vị vận chuyển / Hình thức Shop sắp xếp
              </label>
              <select
                value={shipForm.carrier}
                onChange={(e) => setShipForm({ ...shipForm, carrier: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                {availableCarrierOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Mã vận đơn / Mã chuyến giao"
              required
              value={shipForm.trackingCode}
              onChange={(e) => setShipForm({ ...shipForm, trackingCode: e.target.value })}
              placeholder="VD: PS-889912 hoặc AHAMOVE-2H"
            />

            <Input
              label="Tên bưu tá / Tài xế Shop liên hệ"
              required
              value={shipForm.shipperName}
              onChange={(e) => setShipForm({ ...shipForm, shipperName: e.target.value })}
              placeholder="VD: Nguyễn Minh Tài"
            />

            <Input
              label="SĐT liên hệ người giao hàng"
              required
              value={shipForm.shipperPhone}
              onChange={(e) => setShipForm({ ...shipForm, shipperPhone: e.target.value })}
              placeholder="VD: 0986 554 321"
            />

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setShipModalOrder(null)}
                disabled={isShipping}
              >
                Đóng
              </Button>
              <button
                type="submit"
                disabled={isShipping}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Truck className="w-4 h-4" />
                <span>{isShipping ? 'Đang bàn giao...' : 'Xác nhận đã bàn giao'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reject / Cancel Order Modal */}
      {rejectModalOrder && (
        <Modal
          isOpen={Boolean(rejectModalOrder)}
          onClose={() => setRejectModalOrder(null)}
          title={`Từ chối / Hủy đơn #${rejectModalOrder.id}`}
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Chọn lý do hủy đơn để hiển thị rõ trong lịch sử đơn hàng của khách hàng:
            </p>
            <select
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {REJECT_PRESETS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {rejectReason === 'Khác' && (
              <textarea
                rows={2}
                value={customRejectReason}
                onChange={(e) => setCustomRejectReason(e.target.value)}
                placeholder="Nhập lý do chi tiết..."
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setRejectModalOrder(null)}
                disabled={isRejecting}
              >
                Quay lại
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                loading={isRejecting}
                onClick={handleConfirmReject}
              >
                Xác nhận Hủy đơn
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Owner Return / Exchange Action Modal */}
      {returnModal && (
        <Modal
          isOpen={Boolean(returnModal)}
          onClose={() => setReturnModal(null)}
          title={
            returnModal.mode === 'approve'
              ? `Chấp thuận đổi/trả đơn #${returnModal.order.id}`
              : returnModal.mode === 'reject'
              ? `Từ chối yêu cầu đổi/trả đơn #${returnModal.order.id}`
              : `Xác nhận nhận hàng hoàn đơn #${returnModal.order.id}`
          }
          size="sm"
        >
          <form onSubmit={handleConfirmReturnAction} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs space-y-1">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Hình thức: {returnModal.order.returnInfo?.typeLabel}
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                Lý do khách gửi: {returnModal.order.returnInfo?.reason}
              </p>
              {returnModal.order.returnInfo?.detail && (
                <p className="italic opacity-90">“{returnModal.order.returnInfo.detail}”</p>
              )}
            </div>

            {returnModal.mode === 'approve' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Địa chỉ kho nhận lại hàng hoàn
                </label>
                <input
                  type="text"
                  required
                  value={returnAddressInput}
                  onChange={(e) => setReturnAddressInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            )}

            {returnModal.mode === 'complete' && (
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={returnRestoreStock}
                  onChange={(e) => setReturnRestoreStock(e.target.checked)}
                  className="rounded accent-teal-600"
                />
                <span>
                  <strong>Cộng lại số lượng tồn kho</strong> vào hệ thống sản phẩm của Shop
                </span>
              </label>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                {returnModal.mode === 'reject'
                  ? 'Lý do từ chối (bắt buộc)'
                  : 'Ghi chú phản hồi cho khách hàng'}
              </label>
              <textarea
                rows={3}
                required={returnModal.mode === 'reject'}
                value={returnOwnerNote}
                onChange={(e) => setReturnOwnerNote(e.target.value)}
                placeholder={
                  returnModal.mode === 'reject'
                    ? 'VD: Sản phẩm đã bị xé niêm phong sử dụng quá 50%...'
                    : returnModal.mode === 'approve'
                    ? 'VD: Shop đồng ý đổi mới, nhờ bạn đóng gói kỹ và gửi về kho...'
                    : 'VD: Đã kiểm tra hàng hoàn nguyên vẹn và hoàn tiền đầy đủ...'
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => setReturnModal(null)}
                disabled={submittingReturnAction}
              >
                Đóng
              </Button>
              <Button
                type="submit"
                variant={returnModal.mode === 'reject' ? 'danger' : 'primary'}
                size="md"
                loading={submittingReturnAction}
              >
                {returnModal.mode === 'approve'
                  ? 'Duyệt đổi/trả'
                  : returnModal.mode === 'reject'
                  ? 'Xác nhận Từ chối'
                  : 'Hoàn tất đổi/trả'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {/* Bulk AWB Print Modal */}
      <BulkAwbPrintModal
        isOpen={awbModalOpen}
        onClose={() => setAwbModalOpen(false)}
        orders={selectedOrdersForAwb}
        shopName={shopName}
        shippingConfig={currentShopShippingConfig}
      />
    </div>
  );
};

export default OrderManagement;
