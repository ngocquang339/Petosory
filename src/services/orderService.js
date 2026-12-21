import { storage } from '../utils/storage';
import { INITIAL_ORDERS } from '../utils/constants';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { productService } from './productService';
import { checkoutApi } from './checkoutApi';

const formatNowVi = () => {
  const now = new Date();
  return `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1)
    .toString()
    .padStart(2, '0')}/${now.getFullYear()} ${now
    .getHours()
    .toString()
    .padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
};

const RETURN_POLICY_KEY = 'shop_return_policy';
const DEFAULT_RETURN_POLICY = {
  enabled: true,
  windowDays: 7,
  returnAddress: 'Số 142 Hoàng Cầu, P. Ô Chợ Dừa, Q. Đống Đa, Hà Nội (Kho Petosory)',
  policyNote: 'Sản phẩm còn nguyên tem mác, chưa qua sử dụng hoặc có video mở hộp chứng minh lỗi từ Shop/vận chuyển.',
  updatedAt: null,
};

const initOrdersStorage = () => {
  let orders = storage.get('orders');
  const twoDaysAgoIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  if (!orders || !Array.isArray(orders) || !orders.length) {
    orders = INITIAL_ORDERS.map((o) =>
      o.id === 'ORD-8704' && !o.deliveredAt ? { ...o, deliveredAt: twoDaysAgoIso } : o
    );
    storage.set('orders', orders);
    storage.set('orders_admin_dispute_seeded', true);
  } else {
    let changed = false;
    if (!storage.get('orders_admin_dispute_seeded')) {
      const sampleDispute = INITIAL_ORDERS.find((o) => o.id === 'ORD-8650');
      if (sampleDispute && !orders.some((o) => o.id === sampleDispute.id)) {
        orders = [sampleDispute, ...orders];
        changed = true;
      }
      storage.set('orders_admin_dispute_seeded', true);
    }
    // Ensure sample DELIVERED order ORD-8704 has a deliveredAt timestamp so return window countdown works cleanly
    orders = orders.map((o) => {
      if (o.id === 'ORD-8704' && o.status === 'DELIVERED' && !o.deliveredAt) {
        changed = true;
        return { ...o, deliveredAt: twoDaysAgoIso };
      }
      return o;
    });
    if (changed) storage.set('orders', orders);
  }
  return orders;
};

const mapDbToOrder = (row) => ({
  id: row.id,
  shopName: row.shop_name || 'Petosory Flagship Store',
  customerId: row.customer_id || null,
  customerEmail: row.customer_email || null,
  orderDate: row.order_date,
  status: row.status,
  subtotal: Number(row.subtotal) || 0,
  shippingFee: Number(row.shipping_fee) || 0,
  discountAmount: Number(row.discount_amount) || 0,
  totalAmount: Number(row.total_amount) || 0,
  paymentMethod: row.payment_method || 'COD',
  paymentStatus: row.payment_status || 'Chưa thanh toán (COD)',
  receiver: row.receiver || { fullName: '', phone: '', address: '', note: '' },
  items: Array.isArray(row.items) ? row.items : [],
  timeline: Array.isArray(row.timeline) ? row.timeline : [],
  shippingInfo: row.shipping_info || null,
  disputeInfo: row.dispute_info || null,
  refundInfo: row.refund_info || null,
  returnInfo: row.return_info || null,
  adminNote: row.admin_note || null,
  cancelReason: row.cancel_reason || null,
  isReviewed: Boolean(row.is_reviewed),
  feedback: row.feedback || null,
  deliveredAt: row.delivered_at || null,
  createdAt: row.created_at || null,
});

const mapOrderToDb = (o) => ({
  id: o.id,
  shop_name: o.shopName || 'Petosory Flagship Store',
  customer_id: o.customerId ? String(o.customerId) : null,
  customer_email: o.customerEmail ? String(o.customerEmail).trim().toLowerCase() : null,
  order_date: o.orderDate || formatNowVi(),
  status: o.status || 'PENDING',
  subtotal: Number(o.subtotal) || 0,
  shipping_fee: Number(o.shippingFee) || 0,
  discount_amount: Number(o.discountAmount) || 0,
  total_amount: Number(o.totalAmount) || 0,
  payment_method: o.paymentMethod || 'COD',
  payment_status: o.paymentStatus || 'Chưa thanh toán (COD)',
  receiver: o.receiver || {},
  items: Array.isArray(o.items) ? o.items : [],
  timeline: Array.isArray(o.timeline) ? o.timeline : [],
  shipping_info: o.shippingInfo || null,
  dispute_info: o.disputeInfo || null,
  refund_info: o.refundInfo || null,
  return_info: o.returnInfo || null,
  admin_note: o.adminNote || null,
  cancel_reason: o.cancelReason || null,
  is_reviewed: Boolean(o.isReviewed),
  feedback: o.feedback || null,
  delivered_at: o.deliveredAt || null,
  updated_at: new Date().toISOString(),
});

const OPTIONAL_ORDER_COLUMNS = [
  'shipping_info',
  'shop_name',
  'dispute_info',
  'refund_info',
  'return_info',
  'admin_note',
  'delivered_at',
];

const upsertOrderToCloud = async (order) => {
  if (!isSupabaseConfigured || !order?.id) return;
  const payload = mapOrderToDb(order);
  try {
    const { error } = await supabase.from('orders').upsert(payload, { onConflict: 'id' });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      const missingOptional = OPTIONAL_ORDER_COLUMNS.some((col) => msg.includes(col));
      if (missingOptional) {
        const fallbackPayload = { ...payload };
        OPTIONAL_ORDER_COLUMNS.forEach((col) => delete fallbackPayload[col]);
        const { error: retryErr } = await supabase
          .from('orders')
          .upsert(fallbackPayload, { onConflict: 'id' });
        if (retryErr) {
          console.warn('Supabase orders upsert retry warning:', retryErr.message);
        }
      } else {
        console.warn('Supabase orders upsert warning:', error.message);
      }
    }
  } catch (err) {
    console.warn('Supabase orders sync skipped:', err?.message || err);
  }
};

const saveLocalOrder = (updatedOrder) => {
  const orders = initOrdersStorage();
  const idx = orders.findIndex((o) => o.id === updatedOrder.id);
  if (idx > -1) {
    orders[idx] = updatedOrder;
  } else {
    orders.unshift(updatedOrder);
  }
  storage.set('orders', orders);
  return updatedOrder;
};

const mergeCloudAndLocalOrders = (cloudOrders, localOrders) => {
  const byId = new Map();
  cloudOrders.forEach((o) => byId.set(o.id, o));
  localOrders.forEach((o) => {
    if (!byId.has(o.id)) byId.set(o.id, o);
  });
  return Array.from(byId.values());
};

export const orderService = {
  async getMyOrders(statusFilter = 'ALL', user = null) {
    const localOrders = initOrdersStorage();
    let merged = localOrders;
    const cleanEmail = user?.email ? String(user.email).trim().toLowerCase() : null;

    // 1. Merge authoritative live backend API orders first (captures Auto-ship, SLA auto-cancels, Delivery Failed, Cancel Requests)
    try {
      const url = cleanEmail
        ? `/api/orders?customerEmail=${encodeURIComponent(cleanEmail)}`
        : '/api/orders';
      const res = await fetch(url);
      if (res.ok) {
        const apiOrders = await res.json();
        if (Array.isArray(apiOrders) && apiOrders.length > 0) {
          const relevantLocal = cleanEmail
            ? localOrders.filter(
                (o) =>
                  !o.customerEmail ||
                  String(o.customerEmail).trim().toLowerCase() === cleanEmail
              )
            : localOrders;
          merged = mergeCloudAndLocalOrders(apiOrders, relevantLocal);
          storage.set('orders', mergeCloudAndLocalOrders(apiOrders, localOrders));
        }
      }
    } catch {
      // ignore if backend unavailable
    }

    if (isSupabaseConfigured) {
      try {
        let query = supabase.from('orders').select('*').order('created_at', { ascending: false });
        if (cleanEmail) {
          query = query.eq('customer_email', cleanEmail);
        }
        const { data, error } = await query;
        if (!error && Array.isArray(data)) {
          const cloudOrders = data.map(mapDbToOrder);
          merged = mergeCloudAndLocalOrders(merged, cloudOrders);
          storage.set('orders', mergeCloudAndLocalOrders(merged, localOrders));
        }
      } catch (err) {
        console.warn('Supabase getMyOrders fallback to local:', err?.message || err);
      }
    }

    if (statusFilter && statusFilter !== 'ALL') {
      return merged.filter((o) => o.status === statusFilter);
    }
    return merged;
  },

  async getAllOrders(statusFilter = 'ALL') {
    return this.getMyOrders(statusFilter, null);
  },

  async getOrderById(orderId) {
    // 1. Authoritative backend API first (returns enriched items, active return requests & policy)
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`);
      if (res.ok) {
        const apiOrder = await res.json();
        if (apiOrder?.id) {
          saveLocalOrder(apiOrder);
          return apiOrder;
        }
      }
    } catch {
      // fallback to Supabase/local when backend API is unavailable
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('orders')
          .select('*')
          .eq('id', orderId)
          .maybeSingle();
        if (!error && data) {
          const cloudOrder = mapDbToOrder(data);
          saveLocalOrder(cloudOrder);
          return cloudOrder;
        }
      } catch (err) {
        console.warn('Supabase getOrderById fallback to local:', err?.message || err);
      }
    }

    const orders = initOrdersStorage();
    const order = orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Không tìm thấy đơn hàng #' + orderId);
    return order;
  },

  async createOrder({
    items,
    receiver,
    paymentMethod,
    shippingRegion = 'hanoi_inner',
    voucherCode = '',
    coinsDiscount = 0,
    discountAmount = 0,
    shippingFee = 25000,
    customerId = null,
    customerEmail = null,
    idempotencyKey = '',
    confirmPriceChange = false,
  }) {
    const apiPayload = {
      items: items.map((i) => ({
        id: i.id,
        quantity: Number(i.quantity),
        expectedPrice: Number(i.price),
      })),
      receiver,
      paymentMethod,
      shippingRegion,
      voucherCode: voucherCode || '',
      coinsDiscount: Number(coinsDiscount) || 0,
      confirmPriceChange: Boolean(confirmPriceChange),
    };

    // Call authoritative Checkout API (handles atomic stock lock, DB pricing, idempotency, vouchers, auth/ban/IDOR)
    const createdOrder = await checkoutApi.createOrder(apiPayload, idempotencyKey);

    saveLocalOrder(createdOrder);
    // Refresh local products snapshot so deducted stock is reflected immediately across UI
    await productService.getProducts({ includeHidden: true });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('petosory:products-updated'));
    }
    // Authoritative checkoutServer.mjs already persists createdOrder to Supabase cleanly (with schema-awareness & sandbox isolation)
    return createdOrder;
  },

  async sendPaymentWebhook({ orderId, status, gateway, transactionId, failureReason }) {
    const res = await checkoutApi.sendPaymentWebhook({
      orderId,
      status,
      gateway,
      transactionId,
      failureReason,
    });
    if (res?.order) {
      saveLocalOrder(res.order);
      await upsertOrderToCloud(res.order);
    }
    if (res?.stockRestored) {
      await productService.getProducts({ includeHidden: true });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('petosory:products-updated'));
      }
    }
    return res;
  },

  async checkOrderPaymentStatus(orderId) {
    const res = await checkoutApi.getOrderPaymentStatus(orderId);
    if (res?.paid && res?.order) {
      saveLocalOrder(res.order);
      await upsertOrderToCloud(res.order);
    }
    return res;
  },

  async switchOrderToCod(orderId) {
    const updated = await checkoutApi.switchOrderToCod(orderId);
    if (updated?.id) {
      saveLocalOrder(updated);
      await upsertOrderToCloud(updated);
    }
    return updated;
  },

  async updateSubmittedOrder(orderId, updatedReceiver) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'PENDING') {
      throw new Error('Chỉ có thể chỉnh sửa thông tin giao hàng khi đơn ở trạng thái Chờ xác nhận');
    }

    const updated = {
      ...order,
      receiver: { ...order.receiver, ...updatedReceiver },
    };
    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  async cancelSubmittedOrder(orderId, reason = 'Đổi ý không muốn mua nữa') {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'PENDING' && order.status !== 'PROCESSING') {
      throw new Error('Không thể hủy đơn hàng đã hoặc đang được giao');
    }

    const updated = {
      ...order,
      status: 'CANCELLED',
      cancelReason: reason,
      timeline: [
        ...order.timeline,
        { status: `Đã hủy đơn hàng (Lý do: ${reason})`, time: formatNowVi(), done: true },
      ],
    };
    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Action 1: Approve PENDING order -> PROCESSING (Đang đóng gói)
   */
  async approveOrder(orderId) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'PENDING') {
      throw new Error('Chỉ có thể duyệt đơn đang ở trạng thái Chờ xác nhận');
    }

    const nowText = formatNowVi();
    const cleanedTimeline = (order.timeline || []).filter(
      (s) => !String(s.status || '').toLowerCase().includes('chờ người bán')
    );
    const updatedTimeline = [
      ...cleanedTimeline.map((s) => ({ ...s, done: true })),
      { status: 'Chủ shop đã xác nhận & đang đóng gói hàng', time: nowText, done: true },
      { status: 'Chờ bàn giao đơn vị vận chuyển', time: 'Đang chuẩn bị', done: false },
    ];

    const updated = {
      ...order,
      status: 'PROCESSING',
      timeline: updatedTimeline,
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Action 2: Hand over to delivery -> SHIPPING (Đang giao hàng + mã vận đơn / shipper)
   */
  async shipOrder(orderId, { trackingCode = '', shipperName = '', shipperPhone = '', carrier = 'Petosory Express 2H' } = {}) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'PROCESSING' && order.status !== 'PENDING') {
      throw new Error('Chỉ có thể bàn giao vận chuyển cho đơn Chờ xác nhận hoặc Đang chuẩn bị');
    }

    const nowText = formatNowVi();
    const finalTracking = trackingCode.trim() || `PS-${order.id.replace('ORD-', '')}`;
    const shippingInfo = {
      carrier: carrier.trim() || 'Petosory Express 2H',
      trackingCode: finalTracking,
      shipperName: shipperName.trim() || 'Nhân viên giao hàng Petosory',
      shipperPhone: shipperPhone.trim() || '1900 6868',
      shippedAt: nowText,
    };

    const cleanedTimeline = (order.timeline || []).filter((s) => s.done);
    const updatedTimeline = [
      ...cleanedTimeline,
      {
        status: `Đã bàn giao vận chuyển (${shippingInfo.carrier} • Mã: ${shippingInfo.trackingCode})`,
        time: nowText,
        done: true,
      },
      { status: `Đang giao hàng (${shippingInfo.shipperName})`, time: 'Đang trên đường', done: false },
    ];

    const updated = {
      ...order,
      status: 'SHIPPING',
      shippingInfo,
      timeline: updatedTimeline,
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Action 3: Mark SHIPPING order as DELIVERED (Giao hàng thành công + tự động trừ tồn kho)
   */
  async markOrderDelivered(orderId) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'SHIPPING' && order.status !== 'PROCESSING') {
      throw new Error('Chỉ có thể hoàn tất giao hàng cho đơn Đang giao hoặc Đang chuẩn bị');
    }

    if (!order.stockDeducted) {
      await productService.deductStockForOrder(order.items);
    }

    const nowText = formatNowVi();
    const updatedTimeline = (order.timeline || []).map((step) => ({ ...step, done: true }));
    updatedTimeline.push({
      status: 'Giao hàng thành công (Shop xác nhận)',
      time: nowText,
      done: true,
    });

    const updated = {
      ...order,
      status: 'DELIVERED',
      stockDeducted: true,
      paymentStatus:
        order.paymentMethod === 'COD' ? 'Đã thanh toán (COD)' : order.paymentStatus,
      deliveredAt: new Date().toISOString(),
      timeline: updatedTimeline,
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Action 4: Reject / Cancel order with explicit reason
   */
  async rejectOrderByOwner(orderId, reason = 'Sản phẩm tạm hết hàng') {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'PENDING' && order.status !== 'PROCESSING') {
      throw new Error('Không thể từ chối/hủy đơn đã giao hoặc đang vận chuyển');
    }

    const nowText = formatNowVi();
    const updated = {
      ...order,
      status: 'CANCELLED',
      cancelReason: `Chủ shop hủy: ${reason}`,
      timeline: [
        ...(order.timeline || []).filter((s) => s.done),
        { status: `Chủ shop đã hủy đơn (Lý do: ${reason})`, time: nowText, done: true },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Customer confirms they have received the package -> transitions to DELIVERED & deducts stock once
   */
  async confirmOrderReceived(orderId) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'SHIPPING' && order.status !== 'PROCESSING') {
      throw new Error('Chỉ có thể xác nhận đã nhận hàng khi đơn đang chuẩn bị hoặc đang giao');
    }

    if (!order.stockDeducted) {
      await productService.deductStockForOrder(order.items);
    }

    const nowText = formatNowVi();
    const updatedTimeline = (order.timeline || []).map((step) => ({ ...step, done: true }));
    updatedTimeline.push({
      status: 'Khách hàng đã xác nhận nhận hàng',
      time: nowText,
      done: true,
    });

    const updated = {
      ...order,
      status: 'DELIVERED',
      stockDeducted: true,
      paymentStatus:
        order.paymentMethod === 'COD' ? 'Đã thanh toán (COD)' : order.paymentStatus,
      deliveredAt: new Date().toISOString(),
      timeline: updatedTimeline,
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  async giveOrderFeedback(orderId, { rating, comment }) {
    const order = await this.getOrderById(orderId);
    const updated = {
      ...order,
      isReviewed: true,
      feedback: {
        rating,
        comment,
        date: formatNowVi(),
      },
    };
    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  // Alias so both OrdersPage & OrderDetailPage calls work reliably
  async submitOrderFeedback(orderId, payload) {
    return this.giveOrderFeedback(orderId, payload);
  },

  /**
   * Customer Action: File a dispute / refund request on SHIPPING or DELIVERED orders
   */
  async fileOrderDispute(orderId, { reason, detail = '', requestedAmount = null, customerName = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (order.status !== 'SHIPPING' && order.status !== 'DELIVERED') {
      throw new Error('Chỉ có thể gửi khiếu nại cho đơn đang giao hoặc đã giao hàng');
    }
    if (order.disputeInfo?.status === 'OPEN') {
      throw new Error('Đơn hàng này đang có một yêu cầu khiếu nại chờ Admin xử lý');
    }

    const cleanReason = String(reason || '').trim() || 'Sản phẩm không đúng mô tả / bị hư hỏng';
    const cleanDetail = String(detail || '').trim();
    const numericAmount =
      requestedAmount !== null && requestedAmount !== ''
        ? Math.min(order.totalAmount, Math.max(0, Number(requestedAmount) || 0))
        : order.totalAmount;

    const nowText = formatNowVi();
    const disputeInfo = {
      status: 'OPEN',
      reason: cleanReason,
      detail: cleanDetail,
      requestedAmount: numericAmount,
      customerName: customerName || order.receiver?.fullName || 'Khách hàng',
      openedAt: nowText,
    };

    const updated = {
      ...order,
      disputeInfo,
      timeline: [
        ...(order.timeline || []),
        {
          status: `Khách mở khiếu nại / yêu cầu hoàn tiền (${cleanReason})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Admin Action 1: Approve refund (either from an open dispute or proactively)
   */
  async adminResolveDisputeRefund(
    orderId,
    {
      refundAmount,
      refundMethod = 'Hoàn về VNPAY / Ví điện tử',
      adminNote = '',
      restoreStock = false,
    } = {}
  ) {
    const order = await this.getOrderById(orderId);
    if (order.status === 'REFUNDED') {
      throw new Error('Đơn hàng này đã được hoàn tiền trước đó');
    }

    const safeAmount = Math.min(
      order.totalAmount,
      Math.max(0, Number(refundAmount !== undefined ? refundAmount : order.totalAmount) || 0)
    );
    if (safeAmount <= 0) {
      throw new Error('Số tiền hoàn phải lớn hơn 0₫');
    }

    if (restoreStock && !order.stockRestored) {
      await productService.restoreStockForOrder(order.items);
    }

    const nowText = formatNowVi();
    const cleanNote = String(adminNote || '').trim() || 'Admin xác minh và chấp thuận hoàn tiền';
    const isFullRefund = safeAmount >= order.totalAmount;
    const formattedAmount = new Intl.NumberFormat('vi-VN').format(safeAmount);

    const updatedDispute = order.disputeInfo
      ? {
          ...order.disputeInfo,
          status: 'RESOLVED_REFUNDED',
          resolvedAt: nowText,
          resolutionNote: cleanNote,
        }
      : null;

    const refundInfo = {
      amount: safeAmount,
      isFullRefund,
      method: refundMethod,
      processedAt: nowText,
      adminNote: cleanNote,
      stockRestored: Boolean(restoreStock),
    };

    const updated = {
      ...order,
      status: 'REFUNDED',
      paymentStatus: `Đã hoàn tiền ${formattedAmount}₫ (${refundMethod})`,
      disputeInfo: updatedDispute,
      refundInfo,
      adminNote: cleanNote,
      stockRestored: Boolean(restoreStock) || Boolean(order.stockRestored),
      timeline: [
        ...(order.timeline || []).map((step) => ({ ...step, done: true })),
        {
          status: `Admin hoàn tiền ${formattedAmount}₫ qua ${refundMethod} (${cleanNote})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Admin Action 2: Reject an open dispute with audit reason
   */
  async adminRejectDispute(orderId, { adminNote = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (!order.disputeInfo || order.disputeInfo.status !== 'OPEN') {
      throw new Error('Đơn hàng này không có tranh chấp đang mở');
    }

    const cleanNote = String(adminNote || '').trim();
    if (!cleanNote) {
      throw new Error('Vui lòng nhập lý do từ chối khiếu nại');
    }

    const nowText = formatNowVi();
    const updated = {
      ...order,
      disputeInfo: {
        ...order.disputeInfo,
        status: 'REJECTED',
        resolvedAt: nowText,
        resolutionNote: cleanNote,
      },
      adminNote: cleanNote,
      timeline: [
        ...(order.timeline || []),
        {
          status: `Admin đóng & từ chối khiếu nại (${cleanNote})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Admin Action 3: Special Force-Cancel at ANY active status (including SHIPPING / DELIVERED)
   */
  async adminForceCancelOrder(
    orderId,
    {
      reason = '',
      refundAmount = 0,
      refundMethod = 'Hoàn về phương thức thanh toán gốc',
      restoreStock = false,
    } = {}
  ) {
    const order = await this.getOrderById(orderId);
    if (order.status === 'CANCELLED' || order.status === 'REFUNDED') {
      throw new Error('Đơn hàng này đã ở trạng thái Hủy hoặc Đã hoàn tiền');
    }

    const cleanReason = String(reason || '').trim();
    if (!cleanReason) {
      throw new Error('Vui lòng nhập lý do hủy đơn đặc biệt');
    }

    const safeRefund = Math.min(order.totalAmount, Math.max(0, Number(refundAmount) || 0));
    if (restoreStock && !order.stockRestored) {
      await productService.restoreStockForOrder(order.items);
    }

    const nowText = formatNowVi();
    const formattedRefund = new Intl.NumberFormat('vi-VN').format(safeRefund);
    const hasRefund = safeRefund > 0;

    const refundInfo = hasRefund
      ? {
          amount: safeRefund,
          isFullRefund: safeRefund >= order.totalAmount,
          method: refundMethod,
          processedAt: nowText,
          adminNote: `Hủy đơn đặc biệt: ${cleanReason}`,
          stockRestored: Boolean(restoreStock),
        }
      : order.refundInfo || null;

    const updatedDispute =
      order.disputeInfo?.status === 'OPEN'
        ? {
            ...order.disputeInfo,
            status: hasRefund ? 'RESOLVED_REFUNDED' : 'RESOLVED_CANCELLED',
            resolvedAt: nowText,
            resolutionNote: `Admin hủy đơn đặc biệt: ${cleanReason}`,
          }
        : order.disputeInfo || null;

    const updated = {
      ...order,
      status: hasRefund ? 'REFUNDED' : 'CANCELLED',
      cancelReason: `Admin hủy đặc biệt: ${cleanReason}`,
      adminNote: cleanReason,
      paymentStatus: hasRefund
        ? `Đã hoàn tiền ${formattedRefund}₫ (${refundMethod})`
        : order.paymentStatus,
      refundInfo,
      disputeInfo: updatedDispute,
      stockRestored: Boolean(restoreStock) || Boolean(order.stockRestored),
      timeline: [
        ...(order.timeline || []).filter((s) => s.done),
        {
          status: hasRefund
            ? `Admin hủy đơn đặc biệt & hoàn ${formattedRefund}₫ (Lý do: ${cleanReason})`
            : `Admin hủy đơn đặc biệt (Lý do: ${cleanReason})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  subscribeToOrders(callback) {
    if (!isSupabaseConfigured) return () => {};
    const channel = supabase
      .channel('petosory-orders-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'orders' },
        () => {
          if (callback) callback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  /**
   * Shop Owner Return Policy Configuration
   */
  getReturnPolicy() {
    const saved = storage.get(RETURN_POLICY_KEY, null);
    if (!saved) return { ...DEFAULT_RETURN_POLICY };
    return {
      ...DEFAULT_RETURN_POLICY,
      ...saved,
      windowDays: Math.max(0, Math.min(60, Math.floor(Number(saved.windowDays) || 0))),
      enabled: saved.enabled !== false && Number(saved.windowDays) > 0,
    };
  },

  saveReturnPolicy(input) {
    const windowDays = Math.max(0, Math.min(60, Math.floor(Number(input.windowDays) || 0)));
    const enabled = Boolean(input.enabled) && windowDays > 0;
    const next = {
      enabled,
      windowDays,
      returnAddress:
        String(input.returnAddress || '').trim() || DEFAULT_RETURN_POLICY.returnAddress,
      policyNote:
        String(input.policyNote || '').trim() || DEFAULT_RETURN_POLICY.policyNote,
      updatedAt: formatNowVi(),
    };
    storage.set(RETURN_POLICY_KEY, next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('petosory:return-policy-updated', { detail: next }));
    }
    return next;
  },

  /**
   * Compute whether a DELIVERED order is still within Shop Owner's return window
   */
  checkReturnEligibility(order) {
    const policy = this.getReturnPolicy();
    if (!order || order.status !== 'DELIVERED') {
      return {
        eligible: false,
        expired: false,
        disabled: !policy.enabled,
        windowDays: policy.windowDays,
        policy,
        reason: 'Chỉ áp dụng cho đơn hàng đã giao thành công.',
      };
    }

    if (!policy.enabled || policy.windowDays <= 0) {
      return {
        eligible: false,
        expired: false,
        disabled: true,
        windowDays: 0,
        policy,
        reason: 'Cửa hàng hiện không áp dụng chính sách đổi trả cho đơn hàng này.',
      };
    }

    const parseDeliveredMs = () => {
      if (order.deliveredAt) {
        const ms = new Date(order.deliveredAt).getTime();
        if (!Number.isNaN(ms)) return ms;
      }
      // Fallback: parse DD/MM/YYYY HH:mm from orderDate
      const m = String(order.orderDate || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
      if (m) {
        return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])).getTime();
      }
      return Date.now();
    };

    const deliveredMs = parseDeliveredMs();
    const deadlineMs = deliveredMs + policy.windowDays * 24 * 60 * 60 * 1000;
    const remainingMs = deadlineMs - Date.now();

    const deadlineDate = new Date(deadlineMs);
    const deadlineText = `${String(deadlineDate.getDate()).padStart(2, '0')}/${String(
      deadlineDate.getMonth() + 1
    ).padStart(2, '0')}/${deadlineDate.getFullYear()} ${String(deadlineDate.getHours()).padStart(
      2,
      '0'
    )}:${String(deadlineDate.getMinutes()).padStart(2, '0')}`;

    if (remainingMs <= 0) {
      return {
        eligible: false,
        expired: true,
        disabled: false,
        windowDays: policy.windowDays,
        deadlineText,
        policy,
        reason: `Đã quá thời hạn đổi trả ${policy.windowDays} ngày của Shop (hạn chót: ${deadlineText}).`,
      };
    }

    const totalHours = Math.ceil(remainingMs / (1000 * 60 * 60));
    const daysLeft = Math.floor(totalHours / 24);
    const hoursLeft = totalHours % 24;
    const remainingText =
      daysLeft > 0
        ? hoursLeft > 0
          ? `${daysLeft} ngày ${hoursLeft} giờ`
          : `${daysLeft} ngày`
        : `${Math.max(1, hoursLeft)} giờ`;

    return {
      eligible: true,
      expired: false,
      disabled: false,
      windowDays: policy.windowDays,
      deadlineText,
      remainingText,
      policy,
    };
  },

  /**
   * Customer Step 1: Request Return or Exchange within Shop Owner's allowed window
   */
  async requestOrderReturn(orderId, { type = 'RETURN_REFUND', reason, detail = '' } = {}) {
    const order = await this.getOrderById(orderId);
    const check = this.checkReturnEligibility(order);
    if (!check.eligible) {
      throw new Error(check.reason || 'Đơn hàng không đủ điều kiện đổi trả');
    }

    const cleanReason = String(reason || '').trim();
    const cleanDetail = String(detail || '').trim();
    if (!cleanReason) throw new Error('Vui lòng chọn lý do đổi / trả hàng');
    if (cleanDetail.length < 5) {
      throw new Error('Vui lòng mô tả chi tiết tình trạng sản phẩm (ít nhất 5 ký tự)');
    }

    const safeType = type === 'EXCHANGE' ? 'EXCHANGE' : 'RETURN_REFUND';
    const typeLabel = safeType === 'EXCHANGE' ? 'Đổi sản phẩm mới' : 'Trả hàng & Hoàn tiền';
    const nowText = formatNowVi();

    const returnInfo = {
      status: 'REQUESTED',
      type: safeType,
      typeLabel,
      reason: cleanReason,
      detail: cleanDetail,
      windowDaysApplied: check.windowDays,
      returnAddress: check.policy.returnAddress,
      requestedAt: nowText,
      approvedAt: null,
      shippedBackAt: null,
      completedAt: null,
      returnCarrier: null,
      returnTrackingCode: null,
      ownerNote: null,
    };

    const updated = {
      ...order,
      status: 'RETURN_REQUESTED',
      returnInfo,
      timeline: [
        ...(order.timeline || []),
        {
          status: `Khách yêu cầu ${typeLabel} (${cleanReason})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Step 2a: Approve return/exchange request & provide return warehouse address
   */
  async approveReturnRequest(orderId, { ownerNote = '', returnAddress = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (!order.returnInfo || order.returnInfo.status !== 'REQUESTED') {
      throw new Error('Đơn hàng không có yêu cầu đổi/trả đang chờ duyệt');
    }

    const policy = this.getReturnPolicy();
    const finalAddress = String(returnAddress || '').trim() || order.returnInfo.returnAddress || policy.returnAddress;
    const cleanNote = String(ownerNote || '').trim() || 'Shop đã đồng ý yêu cầu đổi/trả. Quý khách vui lòng gửi lại hàng về địa chỉ kho.';
    const nowText = formatNowVi();

    const updated = {
      ...order,
      status: 'RETURN_REQUESTED',
      returnInfo: {
        ...order.returnInfo,
        status: 'APPROVED',
        returnAddress: finalAddress,
        ownerNote: cleanNote,
        approvedAt: nowText,
      },
      timeline: [
        ...(order.timeline || []),
        {
          status: `Shop đã duyệt yêu cầu ${order.returnInfo.typeLabel} — Chờ khách gửi hoàn hàng`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Customer Step 3: Submit return parcel tracking code after Owner approved
   */
  async submitReturnShipment(orderId, { carrier = 'Giao Hàng Nhanh (GHN)', trackingCode = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (!order.returnInfo || order.returnInfo.status !== 'APPROVED') {
      throw new Error('Yêu cầu đổi/trả cần được Shop duyệt trước khi gửi hoàn hàng');
    }

    const cleanCode = String(trackingCode || '').trim() || `RT-${String(order.id).replace('ORD-', '')}`;
    const cleanCarrier = String(carrier || '').trim() || 'Giao Hàng Nhanh (GHN)';
    const nowText = formatNowVi();

    const updated = {
      ...order,
      status: 'RETURN_REQUESTED',
      returnInfo: {
        ...order.returnInfo,
        status: 'SHIPPING_BACK',
        returnCarrier: cleanCarrier,
        returnTrackingCode: cleanCode,
        shippedBackAt: nowText,
      },
      timeline: [
        ...(order.timeline || []),
        {
          status: `Khách đã gửi hoàn hàng qua ${cleanCarrier} (Mã: ${cleanCode})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Step 4: Confirm receiving returned parcel -> Complete Exchange or Refund & restore stock
   */
  async completeReturnRequest(orderId, { restoreStock = true, ownerNote = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (
      !order.returnInfo ||
      (order.returnInfo.status !== 'APPROVED' && order.returnInfo.status !== 'SHIPPING_BACK')
    ) {
      throw new Error('Chỉ có thể hoàn tất đổi/trả khi yêu cầu đã được duyệt hoặc hàng đang gửi hoàn');
    }

    if (restoreStock && !order.stockRestored) {
      await productService.restoreStockForOrder(order.items);
    }

    const nowText = formatNowVi();
    const isRefund = order.returnInfo.type === 'RETURN_REFUND';
    const cleanNote =
      String(ownerNote || '').trim() ||
      (isRefund
        ? 'Shop đã nhận hàng hoàn nguyên vẹn và hoàn tiền cho khách.'
        : 'Shop đã nhận hàng hoàn và gửi sản phẩm đổi mới cho khách.');
    const formattedAmount = new Intl.NumberFormat('vi-VN').format(order.totalAmount);

    const updated = {
      ...order,
      status: isRefund ? 'REFUNDED' : 'RETURNED',
      paymentStatus: isRefund
        ? `Đã hoàn tiền ${formattedAmount}₫ (Trả hàng)`
        : order.paymentStatus,
      stockRestored: Boolean(restoreStock) || Boolean(order.stockRestored),
      refundInfo: isRefund
        ? {
            amount: order.totalAmount,
            isFullRefund: true,
            method: 'Hoàn tiền theo chính sách Đổi/Trả của Shop',
            processedAt: nowText,
            adminNote: cleanNote,
            stockRestored: Boolean(restoreStock),
          }
        : order.refundInfo || null,
      returnInfo: {
        ...order.returnInfo,
        status: 'COMPLETED',
        ownerNote: cleanNote,
        completedAt: nowText,
        stockRestored: Boolean(restoreStock),
      },
      timeline: [
        ...(order.timeline || []),
        {
          status: isRefund
            ? `Hoàn tất trả hàng & hoàn ${formattedAmount}₫ (${cleanNote})`
            : `Hoàn tất đổi sản phẩm mới (${cleanNote})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },

  /**
   * Owner Step 2b: Reject return request with mandatory reason (returns order status back to DELIVERED)
   */
  async rejectReturnRequest(orderId, { ownerNote = '' } = {}) {
    const order = await this.getOrderById(orderId);
    if (!order.returnInfo || order.returnInfo.status !== 'REQUESTED') {
      throw new Error('Không tìm thấy yêu cầu đổi/trả đang chờ duyệt');
    }

    const cleanNote = String(ownerNote || '').trim();
    if (!cleanNote) {
      throw new Error('Vui lòng nhập lý do từ chối yêu cầu đổi / trả hàng');
    }

    const nowText = formatNowVi();
    const updated = {
      ...order,
      status: 'DELIVERED',
      returnInfo: {
        ...order.returnInfo,
        status: 'REJECTED',
        ownerNote: cleanNote,
        completedAt: nowText,
      },
      timeline: [
        ...(order.timeline || []),
        {
          status: `Shop từ chối yêu cầu đổi/trả (Lý do: ${cleanNote})`,
          time: nowText,
          done: true,
        },
      ],
    };

    saveLocalOrder(updated);
    await upsertOrderToCloud(updated);
    return updated;
  },
};
