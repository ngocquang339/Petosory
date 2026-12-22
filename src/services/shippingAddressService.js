// Self-contained Multi-Address Book Service (synced 2-way between Profile & Checkout via backend + Supabase).

const API_BASE = '/api';

export const SEED_USER_SHIPPING_ADDRESSES = [];

const readStoredJson = (store, key) => {
  try {
    if (!store) return null;
    const raw = store.getItem(`petosory_${key}`);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return null;
  }
};

const getAuthHeaders = () => {
  const headers = { 'Content-Type': 'application/json' };
  if (typeof window === 'undefined') return headers;
  const token =
    readStoredJson(window.sessionStorage, 'auth_token') ||
    readStoredJson(window.localStorage, 'auth_token');
  const user =
    readStoredJson(window.sessionStorage, 'current_user') ||
    readStoredJson(window.localStorage, 'current_user');
  if (token) headers.Authorization = `Bearer ${token}`;
  if (user?.email) headers['x-user-email'] = user.email;
  if (user?.id) headers['x-user-id'] = String(user.id);
  if (user?.role) headers['x-user-role'] = user.role;
  return headers;
};

const emitAddressesUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('petosory:addresses-updated'));
  }
};

async function apiReq(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Lỗi API (${res.status})`);
  }
  return data;
}

export const shippingAddressService = {
  async listMyAddresses() {
    const data = await apiReq('/addresses');
    return Array.isArray(data?.addresses) ? data.addresses : [];
  },

  async createAddress(payload) {
    const data = await apiReq('/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    emitAddressesUpdated();
    return data;
  },

  async updateAddress(id, payload) {
    const data = await apiReq(`/addresses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    emitAddressesUpdated();
    return data;
  },

  async setDefaultAddress(id) {
    const data = await apiReq(`/addresses/${encodeURIComponent(id)}/default`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    emitAddressesUpdated();
    return data;
  },

  async deleteAddress(id) {
    const data = await apiReq(`/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    emitAddressesUpdated();
    return data;
  },
};
