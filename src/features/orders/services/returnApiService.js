import apiClient from '@/shared/api/apiClient';

export const returnApiService = {
  async createReturnRequest(payload) {
    return apiClient.post('/returns', payload);
  },

  async getMyReturnRequests() {
    return apiClient.get('/returns/my');
  },

  async getAllReturnRequests() {
    return apiClient.get('/returns');
  },

  async decideReturnRequest(id, decision, resolutionNote) {
    return apiClient.put(`/returns/${id}/decide`, { decision, resolutionNote });
  },
};
