import apiClient from '@/shared/api/apiClient';

export const deliveryService = {
  async getMyTasks() {
    return apiClient.get('/delivery/my-tasks');
  },

  async getByOrderId(orderId) {
    return apiClient.get(`/delivery/order/${orderId}`);
  },

  async updateStatus(deliveryId, { status, proofImageUrl, note }) {
    return apiClient.put(`/delivery/${deliveryId}/status`, {
      status,
      proofImageUrl,
      note,
    });
  },

  async uploadProofImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};
