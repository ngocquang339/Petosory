import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Clock,
  CheckCircle2,
  AlertCircle,
  Truck,
  RotateCcw,
  MessageSquare,
  ChevronRight,
  XCircle,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { orderService } from '../services/orderService';
import { formatCurrency, getOrderStatusInfo } from '../utils/helpers';
import { useCart } from '../hooks/useCart';
import { useAuth } from '../hooks/useAuth';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import FeedbackModal from '../components/product/FeedbackModal';

export const OrdersPage = () => {
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [actionToast, setActionToast] = useState(null);

  // Confirm Received Modal State
  const [confirmReceiveOrder, setConfirmReceiveOrder] = useState(null);
  const [isConfirmingReceive, setIsConfirmingReceive] = useState(false);

  // Cancel Order Modal State
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('Đổi ý không muốn mua nữa');
  const [isCancelling, setIsCancelling] = useState(false);

  // Feedback Modal State
  const [feedbackOrder, setFeedbackOrder] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await orderService.getMyOrders(activeTab, user);
      setOrders(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [activeTab, user]);

  useEffect(() => {
    const unsubscribe = orderService.subscribeToOrders(() => {
      fetchOrders();
    });
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [activeTab, user]);

  // Use Case: Re-buy Product
  const handleRebuy = (order) => {
    order.items.forEach((item) => {
      addToCart(
        {
          id: item.id,
          name: item.name,
          price: item.price,
          image: item.image,
          brand: item.brand || '',
        },
        item.quantity || 1
      );
    });
    navigate('/cart');
  };

  // Use Case: Confirm Order Received
  const handleConfirmReceived = async () => {
    if (!confirmReceiveOrder) return;
    setIsConfirmingReceive(true);
    try {
      await orderService.confirmOrderReceived(confirmReceiveOrder.id);
      setConfirmReceiveOrder(null);
      await fetchOrders();
      setActionToast('Đã xác nhận nhận hàng thành công! Bạn có thể đánh giá đơn ngay bây giờ.');
      setTimeout(() => setActionToast(null), 4500);
    } catch (err) {
      alert(err.message || 'Không thể xác nhận đã nhận hàng');
    } finally {
      setIsConfirmingReceive(false);
    }
  };

  // Use Case: Cancel Submitted Order
  const handleConfirmCancel = async () => {
    if (!cancelModalOrder) return;
    setIsCancelling(true);
    try {
      await orderService.cancelSubmittedOrder(cancelModalOrder.id, cancelReason);
      setCancelModalOrder(null);
      await fetchOrders();
    } catch (err) {
      alert(err.message || 'Không thể hủy đơn hàng');
    } finally {
      setIsCancelling(false);
    }
  };

  // Use Case: Give Order Feedback
  const handleFeedbackSubmit = async ({ rating, comment }) => {
    if (!feedbackOrder) return;
    await orderService.submitOrderFeedback(feedbackOrder.id, { rating, comment });
    await fetchOrders();
  };

  const tabs = [
    { id: 'ALL', label: 'Tất cả đơn hàng' },
    { id: 'PENDING', label: 'Chờ xác nhận' },
    { id: 'PROCESSING', label: 'Đang chuẩn bị' },
    { id: 'SHIPPING', label: 'Đang giao hàng' },
    { id: 'DELIVERED', label: 'Đã giao' },
    { id: 'CANCELLED', label: 'Đã hủy' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Package className="w-6 h-6 text-orange-500" /> Đơn hàng của tôi (My Orders)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Theo dõi tiến trình vận chuyển, chỉnh sửa thông tin hoặc đặt mua lại dễ dàng.
          </p>
        </div>

        <Link to="/shop">
          <Button variant="outline" size="sm" icon={ShoppingBag}>
            Tiếp tục mua hàng
          </Button>
        </Link>
      </div>

      {/* Success Toast */}
      {actionToast && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionToast}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 scrollbar-none">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="bg-white dark:bg-slate-800 h-44 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-16 text-center border border-slate-100 dark:border-slate-700 space-y-3">
          <span className="text-5xl">📦</span>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">
            Không có đơn hàng nào trong mục này
          </h3>
          <p className="text-xs text-slate-400">
            Hãy khám phá các sản phẩm hạt dinh dưỡng và đồ chơi mới nhất tại Petosory Shop!
          </p>
          <div className="pt-2">
            <Link to="/shop">
              <Button variant="primary" size="md">
                Khám phá ngay
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const statusInfo = getOrderStatusInfo(order.status);
            const canCancel = order.status === 'PENDING' || order.status === 'PROCESSING';
            const canConfirmReceived =
              order.status === 'SHIPPING' || order.status === 'PROCESSING';
            const isDelivered = order.status === 'DELIVERED';

            return (
              <div
                key={order.id}
                data-order-id={order.id}
                className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 p-5 shadow-xs hover:shadow-md transition-shadow space-y-4"
              >
                {/* Order Top Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700 pb-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                      <Store className="w-4 h-4 text-orange-500 shrink-0" />
                      <span>{order.shopName || 'Petosory Flagship Store'}</span>
                    </span>
                    <span className="text-xs text-slate-400">
                      Ngày đặt: {order.orderDate}
                    </span>
                  </div>

                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${statusInfo.color}`}
                  >
                    {statusInfo.label}
                  </span>
                </div>

                {/* Items in order */}
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover bg-slate-50 border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white truncate">
                            {item.name}
                          </h4>
                          <span className="text-xs text-slate-400">
                            Số lượng: x{item.quantity}
                          </span>
                        </div>
                      </div>

                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white shrink-0">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Receiver summary */}
                <div className="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong>Người nhận:</strong> {order.receiver.fullName} ({order.receiver.phone}) — {order.receiver.address}
                  </div>
                  <div>
                    <strong>Thanh toán:</strong> {order.paymentMethod} ({order.paymentStatus})
                  </div>
                </div>

                {/* Order Footer & Actions */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs text-slate-500">Tổng thanh toán:</span>
                    <span className="text-lg font-black text-orange-600">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>

                  {/* Customer Order Features Buttons */}
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                    {/* View Details */}
                    <Link to={`/orders/${order.id}`}>
                      <Button variant="outline" size="sm">
                        Xem chi tiết đơn
                      </Button>
                    </Link>

                    {/* Confirm Order Received (when SHIPPING or PROCESSING) */}
                    {canConfirmReceived && (
                      <button
                        type="button"
                        onClick={() => setConfirmReceiveOrder(order)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã nhận được hàng</span>
                      </button>
                    )}

                    {/* Use Case: Re-buy Product */}
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={RotateCcw}
                      onClick={() => handleRebuy(order)}
                    >
                      Mua lại
                    </Button>

                    {/* Use Case: Cancel Submitted Order */}
                    {canCancel && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setCancelModalOrder(order)}
                      >
                        Hủy đơn hàng
                      </Button>
                    )}

                    {/* Use Case: Give Order Feedback */}
                    {isDelivered && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={MessageSquare}
                        onClick={() => setFeedbackOrder(order)}
                      >
                        {order.isReviewed ? 'Đã đánh giá' : 'Đánh giá đơn'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Order Received Modal */}
      {confirmReceiveOrder && (
        <Modal
          isOpen={Boolean(confirmReceiveOrder)}
          onClose={() => setConfirmReceiveOrder(null)}
          title="Xác nhận đã nhận hàng"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn xác nhận đã nhận đủ sản phẩm và hài lòng với đơn hàng này? Sau khi xác nhận, đơn hàng sẽ chuyển sang trạng thái{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">Đã giao thành công</strong> và bạn có thể gửi đánh giá sản phẩm.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="md"
                onClick={() => setConfirmReceiveOrder(null)}
                disabled={isConfirmingReceive}
              >
                Chưa nhận
              </Button>
              <button
                type="button"
                disabled={isConfirmingReceive}
                onClick={handleConfirmReceived}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isConfirmingReceive ? 'Đang xử lý...' : 'Xác nhận đã nhận'}</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Order Modal */}
      {cancelModalOrder && (
        <Modal
          isOpen={Boolean(cancelModalOrder)}
          onClose={() => setCancelModalOrder(null)}
          title="Hủy đơn hàng"
        >
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              Bạn có chắc chắn muốn hủy đơn hàng này không? Sau khi hủy, đơn hàng sẽ không thể khôi phục lại.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Vui lòng chọn lý do hủy:
              </label>
              <select
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="Đổi ý không muốn mua nữa">Đổi ý không muốn mua nữa</option>
                <option value="Muốn thay đổi địa chỉ hoặc số điện thoại">Muốn thay đổi địa chỉ hoặc số điện thoại</option>
                <option value="Tìm thấy giá rẻ hơn ở nơi khác">Tìm thấy giá rẻ hơn ở nơi khác</option>
                <option value="Đặt nhầm sản phẩm / số lượng">Đặt nhầm sản phẩm / số lượng</option>
              </select>
            </div>

            <div className="flex justify-end gap-3 pt-3">
              <Button
                variant="outline"
                size="md"
                onClick={() => setCancelModalOrder(null)}
                disabled={isCancelling}
              >
                Giữ lại đơn
              </Button>
              <Button
                variant="danger"
                size="md"
                loading={isCancelling}
                onClick={handleConfirmCancel}
              >
                Xác nhận Hủy đơn
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Give Order Feedback Modal */}
      {feedbackOrder && (
        <FeedbackModal
          isOpen={Boolean(feedbackOrder)}
          onClose={() => setFeedbackOrder(null)}
          targetTitle={feedbackOrder.items?.[0]?.name || 'Đơn hàng Petosory'}
          onSubmit={handleFeedbackSubmit}
        />
      )}
    </div>
  );
};
export default OrdersPage;
