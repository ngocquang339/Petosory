import { storage } from '../utils/storage';

const API_BASE = '/api';

export class CheckoutApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', data = {} } = {}) {
    super(message);
    this.name = 'CheckoutApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

const getAuthHeaders = (extra = {}) => {
  const token = storage.get('auth_token', '');
  const user = storage.get('current_user', null);
  const headers = {
    'Content-Type': 'application/json',
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (user?.email) {
    headers.Authorization = 'Bearer mock-jwt-demo-customer';
  }
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  return headers;
};

async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new CheckoutApiError(
      'Mất kết nối mạng! Vui lòng kiểm tra Internet rồi bấm đặt hàng lại.',
      { status: 0, code: 'NETWORK_OFFLINE' }
    );
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: getAuthHeaders(headers),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new CheckoutApiError(
      'Mất kết nối tới máy chủ thanh toán. Vui lòng kiểm tra mạng và thử lại thủ công.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new CheckoutApiError(data.message || `Lỗi máy chủ (${res.status})`, {
      status: res.status,
      code: data.code || `HTTP_${res.status}`,
      data,
    });
  }

  return data;
}

export const checkoutApi = {
  async fetchProducts(includeHidden = false) {
    try {
      const res = await fetch(`${API_BASE}/products?includeHidden=${includeHidden ? 'true' : 'false'}`);
      if (!res.ok) return null;
      const data = await res.json();
      return Array.isArray(data) ? data : null;
    } catch {
      return null;
    }
  },

  async fetchProductById(id) {
    try {
      const res = await fetch(`${API_BASE}/products/${encodeURIComponent(id)}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  },

  async patchProduct(id, updates) {
    try {
      await fetch(`${API_BASE}/products/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
    } catch {
      // ignore if backend not running in static preview
    }
  },

  async validateVoucher({ code, subtotal, userEmail }) {
    return apiRequest('/vouchers/validate', {
      method: 'POST',
      body: { code, subtotal, userEmail },
    });
  },

  async createOrder(payload, idempotencyKey) {
    return apiRequest('/orders', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: payload,
    });
  },

  async sendPaymentWebhook(payload) {
    return apiRequest('/payments/webhook', {
      method: 'POST',
      body: payload,
    });
  },

  async getOrderPaymentStatus(orderId) {
    return apiRequest(`/orders/${encodeURIComponent(orderId)}/payment-status`, {
      method: 'GET',
    });
  },

  async switchOrderToCod(orderId) {
    return apiRequest(`/orders/${encodeURIComponent(orderId)}/switch-cod`, {
      method: 'POST',
    });
  },
};

export default checkoutApi;
