import apiClient from '@/shared/api/apiClient';
import { storage } from '@/shared/utils/storage';

const isRealSession = () => {
  const token = storage.get('auth_token');
  return Boolean(token && !String(token).startsWith('mock-'));
};

export const notificationService = {
  async list() {
    if (!isRealSession()) return [];
    try {
      const data = await apiClient.get('/notifications');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  async getUnreadCount() {
    if (!isRealSession()) return 0;
    try {
      const res = await apiClient.get('/notifications/unread-count');
      return res?.count || 0;
    } catch {
      return 0;
    }
  },

  async markRead(id) {
    if (!isRealSession()) return;
    return apiClient.put(`/notifications/${id}/read`);
  },

  async markAllRead() {
    if (!isRealSession()) return;
    return apiClient.put('/notifications/read-all');
  },

  async remove(id) {
    if (!isRealSession()) return;
    return apiClient.delete(`/notifications/${id}`);
  },
};
