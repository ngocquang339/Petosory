import apiClient from '@/shared/api/apiClient';
import { storage } from '@/shared/utils/storage';
import { INITIAL_USER, ROLES } from '@/shared/utils/constants';

const saveSession = (authData) => {
  if (authData?.accessToken) {
    storage.set('auth_token', authData.accessToken);
  }
  if (authData?.refreshToken) {
    storage.set('refresh_token', authData.refreshToken);
  }
  if (authData?.user) {
    const normalizedUser = {
      pets: [],
      ...authData.user,
      avatar: authData.user.avatarUrl || authData.user.avatar,
    };
    storage.set('current_user', normalizedUser);
    return normalizedUser;
  }
  return null;
};

export const authService = {
  async login(email, password) {
    const data = await apiClient.post('/auth/login', { email, password });
    const user = saveSession(data);
    return { token: data.accessToken, refreshToken: data.refreshToken, user };
  },

  async googleLogin({ idToken, accessToken }) {
    const data = await apiClient.post('/auth/google', { idToken, accessToken });
    const user = saveSession(data);
    return { token: data.accessToken, refreshToken: data.refreshToken, user };
  },

  async register({ fullName, email, password, phone }) {
    const res = await apiClient.post('/auth/register', { fullName, email, password, phone });
    storage.set('pending_verification_email', email);
    return res;
  },

  async verifyEmail(email, otp) {
    const targetEmail = email || storage.get('pending_verification_email');
    const data = await apiClient.post('/auth/verify-email', { email: targetEmail, otp });
    storage.remove('pending_verification_email');
    const user = saveSession(data);
    return { token: data.accessToken, refreshToken: data.refreshToken, user };
  },

  async resendOtp(email, purpose = 'REGISTER') {
    const targetEmail = email || storage.get('pending_verification_email');
    return apiClient.post('/auth/resend-otp', { email: targetEmail, purpose });
  },

  async forgotPassword(email) {
    return apiClient.post('/auth/forgot-password', { email });
  },

  async resetPassword(email, otp, newPassword) {
    return apiClient.post('/auth/reset-password', { email, otp, newPassword });
  },

  async changePassword(currentPassword, newPassword) {
    return apiClient.post('/auth/change-password', { currentPassword, newPassword });
  },

  async fetchMe() {
    const user = await apiClient.get('/auth/me');
    const normalized = {
      pets: [],
      ...user,
      avatar: user.avatarUrl || user.avatar,
    };
    storage.set('current_user', normalized);
    return normalized;
  },

  // Demo shortcut for local UI testing when backend is offline
  async loginAsDemo(role = ROLES.CUSTOMER) {
    const token = 'mock-jwt-demo-' + role;
    storage.set('auth_token', token);
    storage.remove('refresh_token');

    let user;
    if (role === ROLES.SPA_OWNER) {
      user = {
        id: 'usr-owner-1',
        email: 'owner@petosory.vn',
        fullName: 'Trần Văn Quản Lý',
        phone: '0988 123 456',
        role: ROLES.SPA_OWNER,
        spaName: 'Petosory Flagship Spa',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        pets: [],
      };
    } else {
      user = { ...(storage.get('current_user') || INITIAL_USER), role: ROLES.CUSTOMER };
    }

    storage.set('current_user', user);
    return { token, user };
  },

  async logout() {
    const refreshToken = storage.get('refresh_token');
    const token = storage.get('auth_token');
    try {
      if (token && !String(token).startsWith('mock-')) {
        await apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {});
      }
    } catch {
      // Clear local session regardless of network failure
    } finally {
      storage.remove('auth_token');
      storage.remove('refresh_token');
      storage.remove('current_user');
    }
  },

  getCurrentUser() {
    return storage.get('current_user');
  },

  getToken() {
    return storage.get('auth_token');
  },
};
