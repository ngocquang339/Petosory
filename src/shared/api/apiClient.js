import axios from 'axios';
import { storage } from '@/shared/utils/storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.request.use(
  (config) => {
    const token = storage.get('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      const refreshToken = storage.get('refresh_token');
      if (refreshToken) {
        if (isRefreshing) {
          return new Promise((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return apiClient(originalRequest);
          });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const data = await axios.post(`${API_BASE_URL}/auth/refresh`, { refreshToken });
          const authData = data.data;
          storage.set('auth_token', authData.accessToken);
          storage.set('refresh_token', authData.refreshToken);
          if (authData.user) {
            storage.set('current_user', authData.user);
          }
          processQueue(null, authData.accessToken);
          originalRequest.headers.Authorization = `Bearer ${authData.accessToken}`;
          return apiClient(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);
          storage.remove('auth_token');
          storage.remove('refresh_token');
          storage.remove('current_user');
          return Promise.reject({
            message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
            status: 401,
          });
        } finally {
          isRefreshing = false;
        }
      }
    }

    const errorResponse = {
      message: error.response?.data?.message || error.message || 'Đã có lỗi xảy ra',
      status: error.response?.status || 500,
    };
    return Promise.reject(errorResponse);
  }
);

export default apiClient;
