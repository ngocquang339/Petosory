import { storage } from '@/shared/utils/storage';

const API_BASE = '/api';

export const ALLOWED_RETURN_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.mp4', '.webm', '.mov'];
export const ALLOWED_RETURN_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
];
export const MAX_RETURN_FILE_BYTES = 20 * 1024 * 1024; // 20MB
export const MAX_RETURN_FILES = 5;
export const MAX_RETURN_DETAIL_LEN = 1000;

export class ReturnApiError extends Error {
  constructor(message, { status = 500, code = 'RETURN_API_ERROR', data = {} } = {}) {
    super(message);
    this.name = 'ReturnApiError';
    this.status = status;
    this.code = code;
    this.data = data;
    this.errors = data.errors || null;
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
  } else if (user?.role === 'admin') {
    headers.Authorization = 'Bearer mock-jwt-demo-admin';
  } else if (user?.role === 'shop_owner' || user?.role === 'staff') {
    headers.Authorization = 'Bearer mock-jwt-demo-shop_owner';
  } else if (user?.email) {
    headers.Authorization = 'Bearer mock-jwt-demo-customer';
  }
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  return headers;
};

async function requestReturnApi(path, { method = 'GET', body, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: getAuthHeaders(headers),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ReturnApiError('Không thể kết nối máy chủ đổi/trả hàng. Vui lòng thử lại.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    throw new ReturnApiError(data.message || `Lỗi máy chủ (${res.status})`, {
      status: res.status,
      code: data.code || `HTTP_${res.status}`,
      data,
    });
  }

  return data;
}

export const validateReturnFilesClient = (files, existingCount = 0) => {
  const arr = Array.from(files || []);
  if (existingCount + arr.length > MAX_RETURN_FILES) {
    return {
      valid: false,
      error: `Chỉ được tải lên tối đa ${MAX_RETURN_FILES} ảnh/video bằng chứng.`,
    };
  }
  for (const f of arr) {
    const name = String(f.name || '');
    const extMatch = name.toLowerCase().match(/(\.[a-z0-9]+)$/);
    const ext = extMatch ? extMatch[1] : '';
    const mime = String(f.type || '').toLowerCase();

    if (!ext || !ALLOWED_RETURN_EXTS.includes(ext)) {
      return {
        valid: false,
        error: `Định dạng tệp "${name}" không hợp lệ. Chỉ chấp nhận ảnh (JPG, PNG, WEBP, GIF) hoặc video (MP4, WEBM, MOV).`,
      };
    }
    if (mime && !ALLOWED_RETURN_MIMES.includes(mime)) {
      return {
        valid: false,
        error: `Định dạng tệp "${name}" không được hỗ trợ. Chỉ chấp nhận ảnh hoặc video.`,
      };
    }
    if (f.size <= 0) {
      return { valid: false, error: `Tệp "${name}" bị rỗng hoặc lỗi.` };
    }
    if (f.size > MAX_RETURN_FILE_BYTES) {
      return {
        valid: false,
        error: `Tệp "${name}" vượt quá dung lượng tối đa 20MB.`,
      };
    }
  }
  return { valid: true, error: null };
};

export const computeReturnRefundPreview = (order, selectedItemsMap) => {
  if (!order) {
    return { returnedGross: 0, discountShare: 0, refundAmount: 0 };
  }
  const subtotal =
    Number(order.subtotal) > 0
      ? Number(order.subtotal)
      : (order.items || []).reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0);
  const discountAmount = Math.min(subtotal, Math.max(0, Number(order.discountAmount) || 0));
  const paidMerchandise = Math.max(0, subtotal - discountAmount);

  let returnedGross = 0;
  for (const item of order.items || []) {
    const entry = selectedItemsMap[item.id];
    if (entry?.checked) {
      const q = Number(entry.quantity);
      if (Number.isInteger(q) && q > 0) {
        returnedGross += (Number(item.price) || 0) * q;
      }
    }
  }

  const discountShare =
    subtotal > 0 ? Math.min(returnedGross, Math.round((returnedGross / subtotal) * discountAmount)) : 0;
  const refundAmount = Math.min(Math.max(0, returnedGross - discountShare), paidMerchandise);

  return { returnedGross, discountShare, refundAmount, paidMerchandise };
};

export const returnService = {
  async getReturnPolicy() {
    try {
      return await requestReturnApi('/return-policy');
    } catch {
      return {
        enabled: true,
        windowDays: 7,
        returnAddress: 'Số 142 Hoàng Cầu, P. Ô Chợ Dừa, Q. Đống Đa, Hà Nội (Kho Petosory)',
        policyNote: 'Sản phẩm còn nguyên tem mác hoặc có bằng chứng ảnh/video.',
      };
    }
  },

  async updateReturnPolicy(payload) {
    return requestReturnApi('/return-policy', { method: 'PUT', body: payload });
  },

  async getReturns({ status = '', orderId = '' } = {}) {
    const qs = new URLSearchParams();
    if (status && status !== 'ALL') qs.set('status', status);
    if (orderId) qs.set('orderId', orderId);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return requestReturnApi(`/returns${query}`);
  },

  async getReturnById(returnId) {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}`);
  },

  async getNotifications() {
    return requestReturnApi('/returns/notifications');
  },

  async createReturn(payload, idempotencyKey = '') {
    return requestReturnApi('/returns', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: payload,
    });
  },

  async approveReturn(returnId, payload = {}, idempotencyKey = '') {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}/approve`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: payload,
    });
  },

  async rejectReturn(returnId, payload = {}, idempotencyKey = '') {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}/reject`, {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: payload,
    });
  },

  async cancelReturn(returnId) {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}/cancel`, {
      method: 'POST',
      body: {},
    });
  },

  async receiveReturn(returnId, payload = {}) {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}/receive`, {
      method: 'POST',
      body: payload,
    });
  },

  async refundReturn(returnId, payload = {}) {
    return requestReturnApi(`/returns/${encodeURIComponent(returnId)}/refund`, {
      method: 'POST',
      body: payload,
    });
  },
};

export default returnService;
