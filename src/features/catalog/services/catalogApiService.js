import apiClient from '@/shared/api/apiClient';

export const catalogApiService = {
  async getCategories() {
    return apiClient.get('/categories');
  },

  async getVariantsByProduct(productId) {
    return apiClient.get(`/products/${productId}/variants`);
  },

  async addVariant(productId, payload) {
    return apiClient.post(`/products/${productId}/variants`, payload);
  },

  async getProductImages(productId) {
    return apiClient.get(`/products/${productId}/images`);
  },

  async adjustInventory(payload) {
    return apiClient.post('/inventory/adjust', payload);
  },

  async getInventoryLogs(variantId) {
    return apiClient.get(`/inventory/logs/${variantId}`);
  },

  async getExpiringBatches(days = 30) {
    return apiClient.get('/inventory/expiring', { params: { days } });
  },
};
