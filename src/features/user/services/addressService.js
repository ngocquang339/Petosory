import apiClient from '@/shared/api/apiClient';
import { storage } from '@/shared/utils/storage';

const STORAGE_KEY = 'user_addresses';

const isRealSession = () => {
  const token = storage.get('auth_token');
  return Boolean(token && !String(token).startsWith('mock-'));
};

const getLocalAddresses = () => storage.get(STORAGE_KEY) || [];
const saveLocalAddresses = (list) => storage.set(STORAGE_KEY, list);

export const addressService = {
  async getAddresses() {
    if (isRealSession()) {
      try {
        const list = await apiClient.get('/user/addresses');
        if (Array.isArray(list)) {
          saveLocalAddresses(list);
          return list;
        }
      } catch {
        // Fallback to local cache if backend is offline
      }
    }
    return getLocalAddresses();
  },

  async createAddress(payload) {
    if (isRealSession()) {
      try {
        return await apiClient.post('/user/addresses', payload);
      } catch {
        // Fallback to local storage
      }
    }
    const list = getLocalAddresses();
    const shouldBeDefault = Boolean(payload.isDefault) || list.length === 0;
    const nextList = shouldBeDefault
      ? list.map((a) => ({ ...a, isDefault: false }))
      : [...list];
    const created = {
      id: Date.now(),
      ...payload,
      isDefault: shouldBeDefault,
      createdAt: new Date().toISOString(),
    };
    saveLocalAddresses([created, ...nextList]);
    return created;
  },

  async updateAddress(id, payload) {
    if (isRealSession()) {
      try {
        return await apiClient.put(`/user/addresses/${id}`, payload);
      } catch {
        // Fallback to local storage
      }
    }
    const list = getLocalAddresses();
    const nextList = list.map((a) => {
      if (a.id === id) {
        return { ...a, ...payload };
      }
      return payload.isDefault ? { ...a, isDefault: false } : a;
    });
    saveLocalAddresses(nextList);
    return nextList.find((a) => a.id === id);
  },

  async setDefault(id) {
    if (isRealSession()) {
      try {
        return await apiClient.put(`/user/addresses/${id}/default`);
      } catch {
        // Fallback to local storage
      }
    }
    const nextList = getLocalAddresses().map((a) => ({
      ...a,
      isDefault: a.id === id,
    }));
    saveLocalAddresses(nextList);
    return nextList.find((a) => a.id === id);
  },

  async deleteAddress(id) {
    if (isRealSession()) {
      try {
        await apiClient.delete(`/user/addresses/${id}`);
        return true;
      } catch {
        // Fallback to local storage
      }
    }
    const nextList = getLocalAddresses().filter((a) => a.id !== id);
    saveLocalAddresses(nextList);
    return true;
  },
};
