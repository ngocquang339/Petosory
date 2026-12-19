import apiClient from '@/shared/api/apiClient';

export const cartApiService = {
  async getCart() {
    return apiClient.get('/cart');
  },

  async addItem(item) {
    return apiClient.post('/cart/items', item);
  },

  async syncGuestCart(items) {
    return apiClient.post('/cart/sync', items);
  },

  async updateQuantity(id, quantity) {
    return apiClient.put(`/cart/items/${id}`, { quantity });
  },

  async removeItem(id) {
    return apiClient.delete(`/cart/items/${id}`);
  },

  async clearCart() {
    return apiClient.delete('/cart');
  },
};
