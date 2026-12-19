import apiClient from '@/shared/api/apiClient';

export const checkoutBackendService = {
  async getActivePromotions() {
    return apiClient.get('/promotions/active');
  },

  async validatePromotion(code, subtotal) {
    return apiClient.post('/promotions/validate', { code, subtotal });
  },

  async createOrder(payload) {
    return apiClient.post('/orders', payload);
  },

  async getPaymentTransaction(orderId) {
    return apiClient.get(`/payment/order/${orderId}`);
  },
};
