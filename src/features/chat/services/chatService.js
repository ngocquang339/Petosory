import apiClient from '@/shared/api/apiClient';
import { storage } from '@/shared/utils/storage';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

export const chatService = {
  async openSession({ partnerId, partnerName, sessionType = 'SHOP' }) {
    return apiClient.post('/chat/sessions', { partnerId, partnerName, sessionType });
  },

  async listSessions() {
    return apiClient.get('/chat/sessions');
  },

  async getMessages(sessionId) {
    return apiClient.get(`/chat/sessions/${sessionId}/messages`);
  },

  async sendMessage(sessionId, { content, mediaUrl, mediaType }) {
    return apiClient.post(`/chat/sessions/${sessionId}/messages`, {
      content,
      mediaUrl,
      mediaType,
    });
  },

  async uploadMedia(file) {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  async markRead(sessionId) {
    return apiClient.put(`/chat/sessions/${sessionId}/read`);
  },

  createWebSocket(sessionId) {
    const token = storage.get('auth_token');
    if (!token || String(token).startsWith('mock-')) return null;
    const wsBase = API_BASE.replace(/^http/i, 'ws').replace(/\/api\/?$/, '');
    return new WebSocket(
      `${wsBase}/ws/chat?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`
    );
  },
};
