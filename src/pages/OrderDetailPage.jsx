import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Package,
  MapPin,
  Clock,
  Phone,
  User,
  CreditCard,
  Truck,
  RotateCcw,
  Edit3,
  XCircle,
  MessageSquare,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  Check,
  AlertTriangle,
  Scale,
} from 'lucide-react';
import { orderService } from '../services/orderService';
import { returnService } from '../services/returnService';
import { formatCurrency, getOrderStatusInfo } from '../utils/helpers';
import { useCart } from '../hooks/useCart';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import Input from '../components/common/Input';
import VietnamAddressPicker from '../components/common/VietnamAddressPicker';
import FeedbackModal from '../components/product/FeedbackModal';
import ReturnRequestModal from '../components/order/ReturnRequestModal';

export const OrderDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isNew = searchParams.get('new') === 'true';
  const { addToCart } = useCart();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  // Update receiver address modal (Use Case: Update Submitted Order)
  const [editAddressOpen, setEditAddressOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({ fullName: '', phone: '', address: '', note: '' });
  const [updatingAddress, setUpdatingAddress] = useState(false);

  // Cancel order modal (Use Case: Cancel Submitted Order)
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('Đổi ý không muốn mua nữa');
  const [cancelling, setCancelling] = useState(false);

  // Confirm received modal
  const [confirmReceiveOpen, setConfirmReceiveOpen] = useState(false);
  const [confirmingReceive, setConfirmingReceive] = useState(false);
  const [receiveNotice, setReceiveNotice] = useState('');

  // Feedback modal (Use Case: Give Order Feedback)
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  // Dispute / Refund request modal (Customer -> Admin supervision)
  const [disputeModalOpen, setDisputeModalOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('Sản phẩm bị móp méo / hư hỏng khi nhận');
  const [disputeDetail, setDisputeDetail] = useState('');
  const [disputeAmount, setDisputeAmount] = useState('');
  const [submittingDispute, setSubmittingDispute] = useState(false);

  // Return / Exchange flow (Customer <-> Shop Owner / Admin)
  const [policyTick, setPolicyTick] = useState(0);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [cancellingReturnId, setCancellingReturnId] = useState(null);
  const [returnErrorNotice, setReturnErrorNotice] = useState('');

  // Customer Return Shipment Modal (after Shop Owner approves return)
  const [shipBackOpen, setShipBackOpen] = useState(false);
  const [shipBackCarrier, setShipBackCarrier] = useState('Giao Hàng Nhanh (GHN)');
  const [shipBackCode, setShipBackCode] = useState('');
  const [submittingShipBack, setSubmittingShipBack] = useState(false);

  const fetchOrder = async () => {
    setLoading(true);
    try {
      const data = await orderService.getOrderById(id);
      setOrder(data);
      if (data) {
        setEditFormData({
          fullName: data.receiver.fullName,
          phone: data.receiver.phone,
          address: data.receiver.address,
          note: data.receiver.note || '',
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    const onPolicyChanged = () => setPolicyTick((t) => t + 1);
    window.addEventListener('petosory:return-policy-updated', onPolicyChanged);
    return () => window.removeEventListener('petosory:return-policy-updated', onPolicyChanged);
  }, [id]);

  // Use Case: Update Submitted Order
  const handleUpdateAddress = async (e) => {
    e.preventDefault();
    setUpdatingAddress(true);
    try {
      const updated = await orderService.updateSubmittedOrder(order.id, editFormData);
      setOrder(updated);
      setEditAddressOpen(false);
    } catch (err) {
      alert(err.message || 'Lỗi cập nhật địa chỉ');
    } finally {
      setUpdatingAddress(false);
    }
  };

  // Use Case: Cancel Submitted Order
  const handleCancelOrder = async () => {
    setCancelling(true);
    try {
      const cancelled = await orderService.cancelSubmittedOrder(order.id, cancelReason);
      setOrder(cancelled);
      setCancelModalOpen(false);
    } catch (err) {
      alert(err.message || 'Lỗi hủy đơn');
    } finally {
      setCancelling(false);
    }
  };

  // Use Case: Confirm Order Received
  const handleConfirmReceived = async () => {
    setConfirmingReceive(true);
    try {
      const delivered = await orderService.confirmOrderReceived(order.id);
      setOrder(delivered);
      setConfirmReceiveOpen(false);
      setReceiveNotice('Đã xác nhận nhận hàng thành công! Cảm ơn bạn đã mua sắm tại Petosory.');
      setTimeout(() => setReceiveNotice(''), 5000);
    } catch (err) {
      alert(err.message || 'Lỗi xác nhận đã nhận hàng');
    } finally {
      setConfirmingReceive(false);
    }
  };

  // Use Case: Re-buy Product
  const handleRebuy = () => {
    if (!order) return;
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

  // Use Case: Give Order Feedback
  const handleFeedbackSubmit = async ({ rating, comment }) => {
    const updated = await orderService.giveOrderFeedback(order.id, { rating, comment });
    setOrder(updated);
  };

  // Customer files a dispute / refund request for Admin review
  const openDisputeModal = () => {
    setDisputeAmount(String(order.totalAmount || 0));
    setDisputeDetail('');
    setDisputeModalOpen(true);
  };

  const handleSubmitDispute = async (e) => {
    e.preventDefault();
    setSubmittingDispute(true);
    try {
      const updated = await orderService.fileOrderDispute(order.id, {
        reason: disputeReason,
        detail: disputeDetail,
        requestedAmount: Number(disputeAmount) || order.totalAmount,
        customerName: order.receiver?.fullName || '',
      });
      setOrder(updated);
      setDisputeModalOpen(false);
      setReceiveNotice('Đã gửi yêu cầu khiếu nại / hoàn tiền tới Quản trị viên Petosory!');
      setTimeout(() => setReceiveNotice(''), 6000);
    } catch (err) {
      alert(err.message || 'Không thể gửi khiếu nại lúc này');
    } finally {
      setSubmittingDispute(false);
    }
  };

  // Customer submits Return request via authoritative ReturnRequestModal (RT01-RT12, RT17, RT22)
  const handleReturnSubmitted = async (createdReturn) => {
    await fetchOrder();
    setReturnErrorNotice('');
    setReceiveNotice(
      `Đã gửi yêu cầu trả hàng #${createdReturn.id} (Chờ duyệt)! Thông báo đã gửi tới Nhân viên Shop và Quản trị viên.`
    );
    setTimeout(() => setReceiveNotice(''), 7000);
  };

  // Customer cancels a PENDING_APPROVAL return request (RT18, RT19)
  const handleCancelReturnRequest = async (returnId) => {
    setCancellingReturnId(returnId);
    setReturnErrorNotice('');
    try {
      await returnService.cancelReturn(returnId);
      await fetchOrder();
      setReceiveNotice(`Đã hủy yêu cầu trả hàng #${returnId}. Đơn hàng vẫn giữ nguyên trạng thái ban đầu.`);
      setTimeout(() => setReceiveNotice(''), 6000);
    } catch (err) {
      setReturnErrorNotice(err.message || 'Không thể hủy yêu cầu trả hàng lúc này.');
    } finally {
      setCancellingReturnId(null);
    }
  };

  // Customer submits return shipment tracking code after Shop approves
  const handleSubmitShipBack = async (e) => {
    e.preventDefault();
    setSubmittingShipBack(true);
    try {
      const updated = await orderService.submitReturnShipment(order.id, {
        carrier: shipBackCarrier,
        trackingCode: shipBackCode,
      });
      setOrder(updated);
      setShipBackOpen(false);
      setReceiveNotice('Đã cập nhật mã vận đơn gửi hoàn hàng! Chờ Shop nhận hàng và hoàn tất.');
      setTimeout(() => setReceiveNotice(''), 6000);
    } catch (err) {
      alert(err.message || 'Không thể cập nhật thông tin gửi hoàn hàng');
    } finally {
      setSubmittingShipBack(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full mx-auto mb-4" />
        <p className="text-xs text-slate-500">Đang tải thông tin chi tiết đơn hàng...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <h2 className="text-xl font-bold">Không tìm thấy đơn hàng #{id}</h2>
        <Link to="/orders">
          <Button variant="outline" size="sm">
            Quay lại danh sách đơn hàng
          </Button>
        </Link>
      </div>
    );
  }

  const statusInfo = getOrderStatusInfo(order.status);
  const isPending = order.status === 'PENDING';
  const canCancel = order.status === 'PENDING' || order.status === 'PROCESSING';
  const canConfirmReceived = order.status === 'SHIPPING' || order.status === 'PROCESSING';
  const isDelivered = order.status === 'DELIVERED';
  const returnEligibility = (() => {
    if (policyTick < 0) return { eligible: false };
    const baseCheck = orderService.checkReturnEligibility(order);
    if (order.returnPolicy && order.deliveredAt && isDelivered) {
      const winDays = Number(order.returnPolicy.windowDays) || 7;
      const deliveredMs = new Date(order.deliveredAt).getTime();
      const remainingMs = deliveredMs + winDays * 24 * 60 * 60 * 1000 - Date.now();
      if (!order.returnPolicy.enabled || winDays <= 0 || remainingMs <= 0) {
        return {
          ...baseCheck,
          eligible: false,
          expired: true,
          windowDays: winDays,
          reason: `Đơn hàng đã quá thời hạn yêu cầu trả hàng (${winDays} ngày).`,
        };
      }
      const totalHours = Math.ceil(remainingMs / (1000 * 60 * 60));
      const daysLeft = Math.floor(totalHours / 24);
      const hoursLeft = totalHours % 24;
      return {
        ...baseCheck,
        eligible: true,
        expired: false,
        windowDays: winDays,
        remainingText: daysLeft > 0 ? `${daysLeft} ngày ${hoursLeft} giờ` : `${Math.max(1, hoursLeft)} giờ`,
        policy: order.returnPolicy,
      };
    }
    return baseCheck;
  })();

  const orderReturns = Array.isArray(order.returns) ? order.returns : [];
  const hasAnyRemainingItem = (order.items || []).some((it) => {
    const rem =
      it.remainingReturnableQty !== undefined ? Number(it.remainingReturnableQty) : Number(it.quantity) || 0;
    return rem > 0;
  });
  const canRequestReturn =
    isDelivered &&
    returnEligibility.eligible &&
    hasAnyRemainingItem &&
    (!order.returnInfo || order.returnInfo.status === 'REJECTED');
  const canOpenDispute =
    (order.status === 'SHIPPING' || order.status === 'DELIVERED') &&
    order.disputeInfo?.status !== 'OPEN';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Success banner if just placed */}
      {isNew && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <div>
              <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                Chúc mừng! Bạn đã đặt hàng thành công!
              </h4>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                Đơn hàng của bạn đã được tiếp nhận. Bạn có thể theo dõi tiến trình giao hàng trực tiếp bên dưới.
              </p>
            </div>
          </div>
          <Link to="/orders">
            <Button variant="outline" size="sm" className="hidden sm:inline-flex">
              Xem tất cả đơn
            </Button>
          </Link>
        </div>
      )}

      {receiveNotice && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-2xl flex items-center gap-3 text-xs font-bold text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{receiveNotice}</span>
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/orders" className="hover:text-orange-600 flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Danh sách đơn hàng
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-slate-800 dark:text-white font-medium">Chi tiết đơn hàng</span>
      </nav>

      {/* Header Info */}
      <div
        data-order-id={order.id}
        className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
      >
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
              Chi tiết đơn hàng
            </h1>
            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${statusInfo.color}`}>
              {statusInfo.label}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Đặt lúc: {order.orderDate}
            {order.shopName ? ` • Cửa hàng: ${order.shopName}` : ''}
          </p>
        </div>

        {/* Action Buttons for Use Cases */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Confirm Order Received */}
          {canConfirmReceived && (
            <button
              type="button"
              onClick={() => setConfirmReceiveOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Đã nhận được hàng</span>
            </button>
          )}

          {/* Use Case: Re-buy Product */}
          <Button variant="secondary" size="sm" icon={RotateCcw} onClick={handleRebuy}>
            Mua lại đơn này
          </Button>

          {/* Use Case: Update Submitted Order (Active only when PENDING) */}
          {isPending && (
            <Button
              variant="outline"
              size="sm"
              icon={Edit3}
              onClick={() => setEditAddressOpen(true)}
            >
              Đổi địa chỉ nhận
            </Button>
          )}

          {/* Use Case: Cancel Submitted Order */}
          {canCancel && (
            <Button variant="danger" size="sm" onClick={() => setCancelModalOpen(true)}>
              Hủy đơn hàng
            </Button>
          )}

          {/* Use Case: Give Order Feedback */}
          {isDelivered && (
            <Button
              variant="primary"
              size="sm"
              icon={MessageSquare}
              onClick={() => setFeedbackOpen(true)}
            >
              {order.isReviewed ? 'Sửa đánh giá' : 'Đánh giá đơn'}
            </Button>
          )}

          {/* Customer Return Request (Only when DELIVERED, inside window & has remaining returnable qty) */}
          {canRequestReturn && (
            <button
              type="button"
              data-testid="open-return-modal-btn"
              onClick={() => setReturnModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Yêu cầu trả hàng</span>
            </button>
          )}

          {/* Customer Dispute / Refund Request */}
          {canOpenDispute && (
            <button
              type="button"
              onClick={openDisputeModal}
              className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Khiếu nại / Hoàn tiền</span>
            </button>
          )}
        </div>
      </div>

      {/* Shop Return Window Eligibility Banner (shown for DELIVERED orders) */}
      {isDelivered && !order.returnInfo && orderReturns.length === 0 && (
        <div
          data-testid={returnEligibility.eligible ? 'return-window-eligible-banner' : 'return-window-expired-banner'}
          className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            returnEligibility.eligible
              ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200'
              : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-indigo-500" />
            <div className="space-y-0.5">
              {returnEligibility.eligible ? (
                <>
                  <p className="font-bold">
                    Đơn hàng đang trong thời hạn Đổi / Trả của Shop ({returnEligibility.windowDays} ngày) — Còn{' '}
                    <span className="text-indigo-600 dark:text-indigo-300 underline">
                      {returnEligibility.remainingText}
                    </span>{' '}
                    {returnEligibility.deadlineText ? `(đến ${returnEligibility.deadlineText})` : ''}
                  </p>
                  <p className="opacity-80">{returnEligibility.policy?.policyNote}</p>
                </>
              ) : (
                <p className="font-semibold">{returnEligibility.reason}</p>
              )}
            </div>
          </div>

          {canRequestReturn && (
            <button
              type="button"
              onClick={() => setReturnModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Yêu cầu trả hàng ngay
            </button>
          )}
        </div>
      )}

      {/* Server-backed Return Requests List (RT01, RT02, RT05, RT13-RT23) */}
      {returnErrorNotice && (
        <div
          data-testid="customer-return-error-banner"
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300"
        >
          {returnErrorNotice}
        </div>
      )}
      {orderReturns.length > 0 && (
        <div className="space-y-3" data-testid="customer-returns-section">
          {orderReturns.map((ret) => (
            <div
              key={ret.id}
              data-testid={`customer-return-card-${ret.id}`}
              className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-indigo-200 dark:border-indigo-800 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                    <RotateCcw className="w-4 h-4" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white font-mono">
                        Yêu cầu trả hàng #{ret.id}
                      </h3>
                      <span
                        data-testid={`customer-return-status-${ret.id}`}
                        className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700"
                      >
                        {ret.statusLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Lý do: <strong>{ret.reason}</strong> • Gửi lúc {ret.createdAtVi} • Dự kiến hoàn:{' '}
                      <strong className="text-emerald-600" data-testid={`customer-return-refund-${ret.id}`}>
                        {formatCurrency(ret.refundAmount)}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* RT18: Allow cancel ONLY while PENDING_APPROVAL; RT19: block once APPROVED */}
                {ret.status === 'PENDING_APPROVAL' ? (
                  <button
                    type="button"
                    data-testid={`cancel-return-btn-${ret.id}`}
                    disabled={cancellingReturnId === ret.id}
                    onClick={() => handleCancelReturnRequest(ret.id)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {cancellingReturnId === ret.id ? 'Đang hủy...' : 'Hủy yêu cầu trả hàng'}
                  </button>
                ) : ret.status === 'APPROVED' || ret.status === 'RECEIVED' ? (
                  <span
                    data-testid={`cancel-return-blocked-notice-${ret.id}`}
                    className="text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-900 px-3 py-1.5 rounded-xl"
                  >
                    Đã duyệt — Liên hệ hỗ trợ nếu cần thay đổi
                  </span>
                ) : null}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <p>
                  <strong>Sản phẩm trả:</strong>{' '}
                  {(ret.items || []).map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                </p>
                <p data-testid={`customer-return-detail-${ret.id}`}>
                  <strong>Mô tả:</strong> {ret.detail}
                </p>
                {ret.attachments?.length > 0 && (
                  <p>
                    <strong>Bằng chứng:</strong> {ret.attachments.map((a) => a.name).join(', ')}
                  </p>
                )}
                {ret.approvedBy && (
                  <p className="text-blue-700 dark:text-blue-300 font-semibold">
                    Đã được duyệt bởi: <strong>{ret.approvedBy.name}</strong>
                  </p>
                )}
                {ret.rejectedReason && (
                  <p
                    data-testid={`customer-return-rejected-reason-${ret.id}`}
                    className="text-rose-600 dark:text-rose-300 font-bold"
                  >
                    Lý do từ chối: {ret.rejectedReason}
                  </p>
                )}
                {ret.receiptName && (
                  <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    Hoàn tiền thành công qua {ret.refundMethod} • Biên lai: <span className="font-mono">{ret.receiptName}</span>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active / Completed / Rejected Return & Exchange Progress Banner */}
      {order.returnInfo && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-indigo-200 dark:border-indigo-800 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <RotateCcw className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Tiến trình {order.returnInfo.typeLabel}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Lý do: <strong>{order.returnInfo.reason}</strong> • Gửi lúc {order.returnInfo.requestedAt}
                </p>
              </div>
            </div>

            {order.returnInfo.status === 'APPROVED' && (
              <button
                type="button"
                onClick={() => {
                  setShipBackCode(`RT-${String(order.id).replace('ORD-', '')}`);
                  setShipBackOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Gửi hàng hoàn &amp; Nhập mã vận đơn</span>
              </button>
            )}
          </div>

          {/* 4-Step Visual Progress */}
          {order.returnInfo.status !== 'REJECTED' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {[
                { key: 'REQUESTED', label: '1. Gửi yêu cầu', time: order.returnInfo.requestedAt },
                { key: 'APPROVED', label: '2. Shop duyệt', time: order.returnInfo.approvedAt || 'Đang chờ' },
                {
                  key: 'SHIPPING_BACK',
                  label: '3. Gửi hàng hoàn',
                  time: order.returnInfo.shippedBackAt || 'Chưa gửi',
                },
                {
                  key: 'COMPLETED',
                  label: '4. Hoàn tất đổi/trả',
                  time: order.returnInfo.completedAt || 'Chờ xác nhận',
                },
              ].map((step, idx) => {
                const orderRank = { REQUESTED: 0, APPROVED: 1, SHIPPING_BACK: 2, COMPLETED: 3 };
                const currentRank = orderRank[order.returnInfo.status] ?? 0;
                const done = idx <= currentRank;
                return (
                  <div
                    key={step.key}
                    className={`p-3 rounded-xl border ${
                      done
                        ? 'bg-indigo-50/70 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-700'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-slate-100 dark:border-slate-700 opacity-65'
                    }`}
                  >
                    <p className={`font-bold ${done ? 'text-indigo-800 dark:text-indigo-200' : 'text-slate-500'}`}>
                      {done ? '✓ ' : ''}
                      {step.label}
                    </p>
                    <span className="text-[10px] text-slate-400">{step.time}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-semibold">
              Shop đã từ chối yêu cầu đổi/trả: {order.returnInfo.ownerNote}
            </div>
          )}

          {/* Return Details & Warehouse Address */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700 text-xs space-y-1 text-slate-600 dark:text-slate-300">
            {order.returnInfo.detail && (
              <p>
                <strong>Mô tả của bạn:</strong> “{order.returnInfo.detail}”
              </p>
            )}
            {order.returnInfo.returnAddress && order.returnInfo.status !== 'REJECTED' && (
              <p>
                <strong>Địa chỉ kho nhận hàng hoàn:</strong> {order.returnInfo.returnAddress}
              </p>
            )}
            {order.returnInfo.returnTrackingCode && (
              <p className="text-indigo-700 dark:text-indigo-300 font-semibold">
                Vận đơn gửi hoàn: {order.returnInfo.returnCarrier} • Mã:{' '}
                <span className="font-mono font-bold">{order.returnInfo.returnTrackingCode}</span>
              </p>
            )}
            {order.returnInfo.ownerNote && order.returnInfo.status !== 'REJECTED' && (
              <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                Phản hồi từ Shop: {order.returnInfo.ownerNote}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Dispute / Refund / Special Cancellation Status Banners */}
      {order.disputeInfo && (
        <div
          className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
            order.disputeInfo.status === 'OPEN'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold flex items-center gap-1.5">
              <Scale className="w-4 h-4 shrink-0" />
              {order.disputeInfo.status === 'OPEN'
                ? `Yêu cầu khiếu nại đang chờ Admin xử lý — ${order.disputeInfo.reason}`
                : order.disputeInfo.status === 'REJECTED'
                ? `Khiếu nại đã được Admin đóng (Từ chối) — ${order.disputeInfo.reason}`
                : `Khiếu nại đã được Admin giải quyết — ${order.disputeInfo.reason}`}
            </span>
            <span className="text-[11px] opacity-75">{order.disputeInfo.openedAt}</span>
          </div>
          {order.disputeInfo.detail && (
            <p className="opacity-90 leading-relaxed">"{order.disputeInfo.detail}"</p>
          )}
          {order.disputeInfo.requestedAmount > 0 && (
            <p className="font-semibold">
              Số tiền yêu cầu hoàn: {formatCurrency(order.disputeInfo.requestedAmount)}
            </p>
          )}
          {order.disputeInfo.resolutionNote && (
            <p className="pt-1.5 border-t border-current/15 font-bold">
              Phản hồi từ Quản trị viên ({order.disputeInfo.resolvedAt}): {order.disputeInfo.resolutionNote}
            </p>
          )}
        </div>
      )}

      {order.refundInfo && (
        <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="font-bold flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4 shrink-0" />
              Đã hoàn tiền {formatCurrency(order.refundInfo.amount)} ({order.refundInfo.method})
            </p>
            {order.refundInfo.adminNote && <p className="opacity-85">Ghi chú: {order.refundInfo.adminNote}</p>}
          </div>
          <span className="text-[11px] opacity-75">{order.refundInfo.processedAt}</span>
        </div>
      )}

      {order.cancelReason && !order.refundInfo && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 font-semibold flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>Lý do hủy đơn: {order.cancelReason}</span>
        </div>
      )}

      {/* Order Tracking Timeline — Clean 4-Step E-Commerce Stepper */}
      <div
        data-testid="order-tracking-stepper"
        className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-orange-500" /> Trạng thái tiến trình đơn hàng
          </h3>

          {order.shippingInfo && (
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 text-xs text-purple-800 dark:text-purple-200">
              <span className="font-bold">{order.shippingInfo.carrier}</span>
              <span>•</span>
              <span>
                Shipper: <strong>{order.shippingInfo.shipperName}</strong> ({order.shippingInfo.shipperPhone})
              </span>
            </div>
          )}
        </div>

        {order.status === 'CANCELLED' || order.status === 'REFUNDED' ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-200">
                {order.status === 'REFUNDED' ? 'Đơn hàng đã được hoàn tiền' : 'Đơn hàng đã hủy'}
              </p>
              <p className="text-[11px] text-rose-600/90 dark:text-rose-300/80">
                {order.cancelReason || order.paymentStatus || 'Đơn hàng đã kết thúc.'}
              </p>
            </div>
          </div>
        ) : (
          (() => {
            const isOnlinePaid =
              Boolean(order.paidAt) ||
              (order.paymentMethod !== 'COD' && order.status !== 'PENDING_PAYMENT');
            const paidTimeText = order.paidAt
              ? new Date(order.paidAt).toLocaleString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : null;

            const statusRankMap = {
              PENDING_PAYMENT: 0,
              PENDING: 1,
              PROCESSING: 2,
              SHIPPING: 3,
              DELIVERED: 4,
            };
            const rank = statusRankMap[order.status] ?? 1;

            const steps = [
              {
                key: 'placed',
                title: 'Đặt hàng thành công',
                subtitle: order.orderDate || 'Đã tiếp nhận',
                done: true,
                active: rank === 0,
              },
              {
                key: 'paid_or_confirmed',
                title:
                  order.paymentMethod !== 'COD'
                    ? isOnlinePaid
                      ? 'Đã thanh toán thành công'
                      : 'Chờ thanh toán Online'
                    : rank >= 2
                    ? 'Shop đã xác nhận đơn'
                    : 'Chờ Shop xác nhận',
                subtitle:
                  order.paymentMethod !== 'COD'
                    ? isOnlinePaid
                      ? paidTimeText || 'Đã xác nhận tự động'
                      : 'Đang giữ chỗ tồn kho'
                    : rank >= 2
                    ? 'Đang đóng gói chuẩn bị giao'
                    : 'Đơn đang chờ duyệt',
                done: order.paymentMethod !== 'COD' ? isOnlinePaid : rank >= 2,
                active:
                  order.paymentMethod !== 'COD'
                    ? !isOnlinePaid || rank === 1
                    : rank === 1,
              },
              {
                key: 'shipping',
                title: rank >= 3 ? 'Đang vận chuyển' : 'Chuẩn bị & Giao hàng',
                subtitle:
                  rank >= 3
                    ? order.shippingInfo?.carrier || 'Đơn vị vận chuyển đang giao'
                    : rank === 2
                    ? 'Shop đang đóng gói hàng'
                    : 'Chờ bàn giao vận chuyển',
                done: rank >= 3,
                active: rank === 2 || rank === 3,
              },
              {
                key: 'delivered',
                title: 'Giao hàng thành công',
                subtitle: rank >= 4 ? 'Đã hoàn tất đơn hàng' : 'Chưa hoàn thành',
                done: rank >= 4,
                active: rank === 4,
              },
            ];

            return (
              <div className="relative pt-2">
                {/* Connecting Track (desktop) */}
                <div className="hidden sm:block absolute top-6 left-[12.5%] right-[12.5%] h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          ((steps.filter((s) => s.done).length - 1) / (steps.length - 1)) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 relative z-10">
                  {steps.map((step, idx) => (
                    <div
                      key={step.key}
                      className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2"
                    >
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-black transition-all ${
                          step.done
                            ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                            : step.active
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-2 border-amber-500'
                            : 'bg-slate-100 dark:bg-slate-700 text-slate-400 border border-slate-200 dark:border-slate-600'
                        }`}
                      >
                        {step.done ? '✓' : idx + 1}
                      </div>
                      <div className="space-y-0.5">
                        <h5
                          className={`text-xs font-bold ${
                            step.done
                              ? 'text-slate-900 dark:text-white'
                              : step.active
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {step.title}
                        </h5>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {step.subtitle}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()
        )}
      </div>

      {/* Receiver and Payment Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Receiver Info (Can be edited via Update Submitted Order) */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-orange-500" /> Địa chỉ nhận hàng
            </h4>
            {isPending && (
              <button
                onClick={() => setEditAddressOpen(true)}
                className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" /> Chỉnh sửa
              </button>
            )}
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <p>
              <strong>Người nhận:</strong> {order.receiver.fullName}
            </p>
            <p>
              <strong>Số điện thoại:</strong> {order.receiver.phone}
            </p>
            <p>
              <strong>Địa chỉ:</strong> {order.receiver.address}
            </p>
            {order.receiver.note && (
              <p>
                <strong>Ghi chú:</strong> {order.receiver.note}
              </p>
            )}
          </div>
        </div>

        {/* Payment info */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs space-y-3">
          <div className="border-b border-slate-100 dark:border-slate-700 pb-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-sky-500" /> Phương thức & Tình trạng thanh toán
            </h4>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <p>
              <strong>Phương thức:</strong> {order.paymentMethod}
            </p>
            <p>
              <strong>Trạng thái thanh toán:</strong>{' '}
              <span data-testid="order-payment-status" className="font-semibold text-orange-600">
                {order.paymentStatus}
              </span>
            </p>
            <p>
              <strong>Phí giao hàng:</strong>{' '}
              {order.shippingFee === 0 ? 'Miễn phí' : formatCurrency(order.shippingFee)}
            </p>
          </div>
        </div>
      </div>

      {/* Items List in Order */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 dark:border-slate-700">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            Danh sách sản phẩm trong đơn ({order.items.length} món)
          </h4>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-700 p-5 space-y-2">
          {order.items.map((item, idx) => (
            <div key={idx} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-16 h-16 rounded-xl object-cover bg-slate-50 border border-slate-200"
                />
                <div>
                  <h5 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
                    {item.name}
                  </h5>
                  {item.nonReturnable && (
                    <span
                      data-testid={`order-item-non-returnable-${item.id}`}
                      className="inline-block mt-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold"
                    >
                      Không hỗ trợ đổi trả
                    </span>
                  )}
                  <p className="text-xs text-slate-400 mt-0.5">
                    {formatCurrency(item.price)} x {item.quantity}
                  </p>
                </div>
              </div>

              <span className="text-sm font-black text-slate-900 dark:text-white">
                {formatCurrency(item.price * item.quantity)}
              </span>
            </div>
          ))}
        </div>

        {/* Pricing Summary */}
        <div className="bg-slate-50 dark:bg-slate-900/60 p-6 border-t border-slate-100 dark:border-slate-700 flex flex-col items-end space-y-1.5 text-xs">
          <div className="flex justify-between w-64 text-slate-500">
            <span>Tiền hàng:</span>
            <span className="font-semibold text-slate-800 dark:text-white">
              {formatCurrency(order.subtotal || order.totalAmount - (order.shippingFee || 0))}
            </span>
          </div>
          <div className="flex justify-between w-64 text-slate-500">
            <span>Phí vận chuyển:</span>
            <span className="font-semibold text-slate-800 dark:text-white">
              {formatCurrency(order.shippingFee || 0)}
            </span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between w-64 text-emerald-600 font-semibold">
              <span>Voucher giảm giá:</span>
              <span>-{formatCurrency(order.discountAmount)}</span>
            </div>
          )}
          <div className="flex justify-between w-64 pt-2 border-t border-slate-200 dark:border-slate-700 items-baseline">
            <span className="text-sm font-bold text-slate-900 dark:text-white">Tổng thanh toán:</span>
            <span className="text-xl font-black text-orange-600">
              {formatCurrency(order.totalAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Feedback preview if already reviewed */}
      {order.isReviewed && order.feedback && (
        <div className="bg-amber-50 dark:bg-slate-800/80 p-5 rounded-2xl border border-amber-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-800 dark:text-amber-400">
              ⭐ Đánh giá của bạn ({order.feedback.rating}/5 sao)
            </span>
            <span className="text-[11px] text-slate-400">{order.feedback.date}</span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            "{order.feedback.comment}"
          </p>
        </div>
      )}

      {/* Edit Address Modal (Use case: Update Submitted Order) */}
      <Modal
        isOpen={editAddressOpen}
        onClose={() => setEditAddressOpen(false)}
        title="Cập nhật thông tin nhận hàng"
      >
        <form onSubmit={handleUpdateAddress} className="space-y-4">
          <Input
            label="Họ tên người nhận"
            required
            value={editFormData.fullName}
            onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
          />
          <Input
            label="Số điện thoại"
            required
            value={editFormData.phone}
            onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
          />
          <VietnamAddressPicker
            label="Địa chỉ nhận hàng mới"
            required
            value={editFormData.address}
            onChange={(addr) => setEditFormData({ ...editFormData, address: addr })}
            testIdPrefix="order-edit-addr"
            streetTestId="order-edit-street"
          />
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Ghi chú giao hàng:
            </label>
            <textarea
              rows={2}
              value={editFormData.note}
              onChange={(e) => setEditFormData({ ...editFormData, note: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="md" onClick={() => setEditAddressOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={updatingAddress}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Order Received Modal */}
      <Modal
        isOpen={confirmReceiveOpen}
        onClose={() => setConfirmReceiveOpen(false)}
        title={`Xác nhận đã nhận đơn #${order.id}`}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Bạn đã kiểm tra và nhận đủ sản phẩm của đơn <strong>#{order.id}</strong>? Xác nhận sẽ hoàn tất đơn hàng và mở mục đánh giá sản phẩm.
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => setConfirmReceiveOpen(false)}
              disabled={confirmingReceive}
            >
              Chưa nhận
            </Button>
            <button
              type="button"
              disabled={confirmingReceive}
              onClick={handleConfirmReceived}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{confirmingReceive ? 'Đang xử lý...' : 'Xác nhận đã nhận'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Cancel Order Modal (Use case: Cancel Submitted Order) */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={`Hủy đơn hàng #${order.id}`}
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Bạn có chắc chắn muốn hủy đơn hàng này không?
          </p>
          <div>
            <label className="block text-xs font-bold mb-1.5">Lý do hủy đơn:</label>
            <select
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <option value="Đổi ý không muốn mua nữa">Đổi ý không muốn mua nữa</option>
              <option value="Muốn thay đổi địa chỉ hoặc số điện thoại">Muốn thay đổi địa chỉ hoặc số điện thoại</option>
              <option value="Đặt nhầm sản phẩm / số lượng">Đặt nhầm sản phẩm / số lượng</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="md" onClick={() => setCancelModalOpen(false)}>
              Quay lại
            </Button>
            <Button variant="danger" size="md" loading={cancelling} onClick={handleCancelOrder}>
              Xác nhận Hủy
            </Button>
          </div>
        </div>
      </Modal>

      {/* Customer Return Request Modal (RT01-RT11, RT17, RT22) */}
      <ReturnRequestModal
        isOpen={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        order={order}
        onSubmitted={handleReturnSubmitted}
      />

      {/* Customer Return Shipment Tracking Modal */}
      <Modal
        isOpen={shipBackOpen}
        onClose={() => setShipBackOpen(false)}
        title={`Gửi hoàn hàng đơn #${order.id}`}
        size="sm"
      >
        <form onSubmit={handleSubmitShipBack} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <p className="font-bold text-slate-800 dark:text-slate-200">Địa chỉ nhận hàng hoàn của Shop:</p>
            <p className="text-slate-600 dark:text-slate-300">{order.returnInfo?.returnAddress}</p>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Đơn vị vận chuyển gửi hoàn
            </label>
            <select
              value={shipBackCarrier}
              onChange={(e) => setShipBackCarrier(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Giao Hàng Nhanh (GHN)">Giao Hàng Nhanh (GHN)</option>
              <option value="Giao Hàng Tiết Kiệm (GHTK)">Giao Hàng Tiết Kiệm (GHTK)</option>
              <option value="Petosory Express 2H">Petosory Express 2H</option>
              <option value="Mang trả trực tiếp tại Shop">Mang trả trực tiếp tại Shop</option>
            </select>
          </div>

          <Input
            label="Mã vận đơn gửi trả"
            required
            value={shipBackCode}
            onChange={(e) => setShipBackCode(e.target.value)}
            placeholder="VD: RT-8704"
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setShipBackOpen(false)}
              disabled={submittingShipBack}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" size="md" loading={submittingShipBack}>
              Xác nhận đã gửi hàng
            </Button>
          </div>
        </form>
      </Modal>

      {/* Customer Dispute / Refund Modal */}
      <Modal
        isOpen={disputeModalOpen}
        onClose={() => setDisputeModalOpen(false)}
        title={`Gửi khiếu nại / Hoàn tiền đơn #${order.id}`}
      >
        <form onSubmit={handleSubmitDispute} className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Yêu cầu của bạn sẽ được chuyển trực tiếp tới <strong>Quản trị viên Sàn Petosory</strong> để xác minh và hỗ trợ hoàn tiền nhanh nhất.
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Lý do khiếu nại
            </label>
            <select
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="Sản phẩm bị móp méo / hư hỏng khi nhận">
                Sản phẩm bị móp méo / hư hỏng khi nhận
              </option>
              <option value="Giao thiếu hoặc sai sản phẩm so với đơn đặt">
                Giao thiếu hoặc sai sản phẩm so với đơn đặt
              </option>
              <option value="Sản phẩm hết hạn sử dụng / lỗi chất lượng">
                Sản phẩm hết hạn sử dụng / lỗi chất lượng
              </option>
              <option value="Đơn hàng quá hạn giao nhưng chưa nhận được">
                Đơn hàng quá hạn giao nhưng chưa nhận được
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Số tiền đề nghị hoàn (VNĐ — tối đa {formatCurrency(order.totalAmount)})
            </label>
            <input
              type="number"
              min="1000"
              max={order.totalAmount}
              step="1000"
              required
              value={disputeAmount}
              onChange={(e) => setDisputeAmount(e.target.value)}
              className="w-full text-sm font-bold p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Mô tả chi tiết tình trạng (bắt buộc)
            </label>
            <textarea
              rows={3}
              required
              value={disputeDetail}
              onChange={(e) => setDisputeDetail(e.target.value)}
              placeholder="Mô tả rõ lỗi sản phẩm hoặc sự cố giao nhận để Admin xử lý nhanh..."
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="outline"
              size="md"
              onClick={() => setDisputeModalOpen(false)}
              disabled={submittingDispute}
            >
              Hủy
            </Button>
            <button
              type="submit"
              disabled={submittingDispute}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{submittingDispute ? 'Đang gửi...' : 'Gửi khiếu nại lên Admin'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Give Order Feedback Modal */}
      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        targetTitle={`Đơn hàng #${order.id}`}
        initialRating={order.feedback?.rating || 5}
        onSubmit={handleFeedbackSubmit}
      />
    </div>
  );
};
export default OrderDetailPage;
