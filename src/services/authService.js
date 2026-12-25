import { storage } from '../utils/storage';
import { INITIAL_USER, ROLES } from '../utils/constants';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { validateEmail } from '../utils/validators';
import { DEFAULT_USER_AVATAR, extractGoogleAvatar } from '../components/common/UserAvatar';

const DEFAULT_AVATAR = DEFAULT_USER_AVATAR;
const REMEMBER_ME_DAYS = 30;
const REMEMBER_ME_MS = REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000;
const SESSION_PREFIX = 'petosory_';
const SESSION_META_KEY = 'auth_session_meta';
const LAST_IDENTIFIER_KEY = 'last_login_identifier';

const sessionStore = {
  get(key, defaultValue = null) {
    try {
      if (typeof sessionStorage === 'undefined') return defaultValue;
      const raw = sessionStorage.getItem(SESSION_PREFIX + key);
      return raw ? JSON.parse(raw) : defaultValue;
    } catch {
      return defaultValue;
    }
  },
  set(key, value) {
    try {
      if (typeof sessionStorage === 'undefined') return;
      sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(value));
    } catch {
      // ignore
    }
  },
  remove(key) {
    try {
      if (typeof sessionStorage === 'undefined') return;
      sessionStorage.removeItem(SESSION_PREFIX + key);
    } catch {
      // ignore
    }
  },
};

const clearActiveSessionStorage = () => {
  storage.remove('auth_token');
  storage.remove('current_user');
  storage.remove(SESSION_META_KEY);
  sessionStore.remove('auth_token');
  sessionStore.remove('current_user');
  sessionStore.remove(SESSION_META_KEY);
};

const persistAuthSession = ({ user, token, rememberMe = true, identifier = '' }) => {
  const meta = {
    rememberMe: Boolean(rememberMe),
    savedAt: Date.now(),
    expiresAt: rememberMe ? Date.now() + REMEMBER_ME_MS : null,
  };

  const cleanIdentifier = String(identifier || user?.email || '').trim();
  if (rememberMe) {
    sessionStore.remove('auth_token');
    sessionStore.remove('current_user');
    sessionStore.remove(SESSION_META_KEY);
    if (token) storage.set('auth_token', token);
    storage.set('current_user', user);
    storage.set(SESSION_META_KEY, meta);
    if (cleanIdentifier) storage.set(LAST_IDENTIFIER_KEY, cleanIdentifier);
  } else {
    storage.remove('auth_token');
    storage.remove('current_user');
    storage.remove(SESSION_META_KEY);
    storage.remove(LAST_IDENTIFIER_KEY);
    if (token) sessionStore.set('auth_token', token);
    sessionStore.set('current_user', user);
    sessionStore.set(SESSION_META_KEY, meta);
  }
};

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

const buildAuthError = (message, status, data = {}) => {
  const err = new Error(message || 'Xác thực thất bại.');
  err.status = status;
  err.code = data.code || null;
  err.field = data.field || null;
  err.errors = data.errors || null;
  err.locked = Boolean(data.locked);
  err.retryAfterSeconds = data.retryAfterSeconds || null;
  err.attemptsRemaining = data.attemptsRemaining ?? null;
  return err;
};

const postAuthApi = async (path, payload) => {
  let response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    return { networkError: true, ok: false, status: 0, data: {} };
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  return { networkError: false, ok: response.ok, status: response.status, data };
};

const syncUserToPublicTable = async (userObj) => {
  if (!isSupabaseConfigured || !userObj?.email) return userObj;
  try {
    const cleanEmail = userObj.email.trim().toLowerCase();
    const { data: existingUser } = await supabase
      .from('users')
      .select('*')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existingUser) {
      const merged = {
        ...userObj,
        id: existingUser.id,
        email: cleanEmail,
        role: existingUser.role || userObj.role || ROLES.CUSTOMER,
        phone: existingUser.phone || userObj.phone || '',
        fullName: existingUser.full_name || userObj.fullName,
        avatar: existingUser.avatar_url || userObj.avatar || DEFAULT_AVATAR,
      };
      await supabase
        .from('users')
        .update({
          full_name: merged.fullName,
          avatar_url: merged.avatar,
          phone: merged.phone || null,
        })
        .eq('id', existingUser.id);
      return merged;
    }

    await supabase.from('users').insert({
      id: userObj.id,
      email: cleanEmail,
      full_name: userObj.fullName,
      phone: userObj.phone || null,
      avatar_url: userObj.avatar || DEFAULT_AVATAR,
      role: userObj.role || ROLES.CUSTOMER,
    });
    return { ...userObj, email: cleanEmail };
  } catch (err) {
    console.warn('Đồng bộ bảng public.users gặp lỗi nhẹ:', err?.message || err);
    return userObj;
  }
};

export const authService = {
  async login(identifier, password, { rememberMe = true } = {}) {
    const cleanId = String(identifier || '').trim();
    if (!cleanId || !password) {
      throw buildAuthError('Vui lòng nhập đầy đủ email/số điện thoại và mật khẩu.', 400, {
        code: 'VALIDATION_ERROR',
      });
    }

    // Primary hardened backend login (supports email & phone, scrypt verification, account status, injection guard, rate limiting)
    const apiRes = await postAuthApi('/api/auth/login', {
      identifier: cleanId,
      password,
    });

    if (!apiRes.networkError) {
      if (apiRes.ok && apiRes.data?.user) {
        const userObj = {
          avatar: DEFAULT_AVATAR,
          pets: [],
          ...apiRes.data.user,
        };
        const token = apiRes.data.token || 'petosory-session';
        persistAuthSession({ user: userObj, token, rememberMe, identifier: cleanId });
        return { token, user: userObj };
      }

      // Immediately propagate format errors (400), banned/unverified (403), and brute-force lockout (429)
      if (apiRes.status === 400 || apiRes.status === 403 || apiRes.status === 429) {
        throw buildAuthError(apiRes.data?.message, apiRes.status, apiRes.data);
      }

      // On 401: optionally check real Supabase email accounts when online and not a local/test domain
      const lowerEmail = cleanId.toLowerCase();
      const isLocalTestDomain = /@(petosory\.vn|example\.com|test\.com|mail\.com)$/i.test(lowerEmail);
      if (apiRes.status === 401 && isSupabaseConfigured && validateEmail(lowerEmail) && !isLocalTestDomain) {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: lowerEmail,
            password,
          });
          if (!error && data?.user) {
            const baseUser = {
              id: data.user.id,
              email: data.user.email,
              fullName:
                data.user.user_metadata?.full_name ||
                data.user.user_metadata?.name ||
                lowerEmail.split('@')[0],
              phone: data.user.user_metadata?.phone || '',
              avatar: extractGoogleAvatar(data.user) || DEFAULT_AVATAR,
              role: ROLES.CUSTOMER,
              pets: [],
            };
            const syncedUser = await syncUserToPublicTable(baseUser);
            const token = data.session?.access_token || 'supabase-session';
            persistAuthSession({ user: syncedUser, token, rememberMe, identifier: cleanId });
            return { token, user: syncedUser };
          }
          if (error && (error.message || '').toLowerCase().includes('email not confirmed')) {
            throw buildAuthError(
              'Tài khoản chưa được xác thực Email/OTP. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.',
              403,
              { code: 'ACCOUNT_UNVERIFIED' }
            );
          }
        } catch (supaErr) {
          if (supaErr?.status === 403) throw supaErr;
        }
      }

      // Anti-enumeration generic error (LG03, LG04, LG06)
      throw buildAuthError(
        apiRes.data?.message || 'Email/SĐT hoặc mật khẩu không chính xác.',
        apiRes.status || 401,
        apiRes.data
      );
    }

    // Fallback when local backend API is unavailable: Supabase direct
    if (isSupabaseConfigured && validateEmail(cleanId)) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanId.toLowerCase(),
        password,
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('email not confirmed')) {
          throw buildAuthError(
            'Tài khoản chưa được xác thực Email/OTP. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.',
            403,
            { code: 'ACCOUNT_UNVERIFIED' }
          );
        }
        throw buildAuthError('Email/SĐT hoặc mật khẩu không chính xác.', 401, {
          code: 'INVALID_CREDENTIALS',
        });
      }

      if (data?.user) {
        const baseUser = {
          id: data.user.id,
          email: data.user.email,
          fullName:
            data.user.user_metadata?.full_name ||
            data.user.user_metadata?.name ||
            cleanId.split('@')[0],
          phone: data.user.user_metadata?.phone || '',
          avatar: extractGoogleAvatar(data.user) || DEFAULT_AVATAR,
          role: ROLES.CUSTOMER,
          pets: [],
        };
        const syncedUser = await syncUserToPublicTable(baseUser);
        const token = data.session?.access_token || 'supabase-session';
        persistAuthSession({ user: syncedUser, token, rememberMe, identifier: cleanId });
        return { token, user: syncedUser };
      }
    }

    throw new Error('Không thể kết nối hệ thống xác thực. Vui lòng thử lại sau.');
  },

  async loginAsDemo(role = ROLES.CUSTOMER) {
    await delay(200);
    const token = 'mock-jwt-demo-' + role;

    let user;
    if (role === ROLES.SPA_OWNER) {
      user = {
        id: 'usr-spa-owner-1',
        email: 'spa-owner@petosory.vn',
        fullName: 'Trần Văn Quản Lý (Chủ Spa)',
        phone: '0988 123 456',
        role: ROLES.SPA_OWNER,
        spaName: 'Petosory Flagship Spa',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a99daeb?w=200&auto=format&fit=crop&q=80',
        pets: [],
      };
    } else if (role === ROLES.SHOP_OWNER) {
      user = {
        id: 'usr-shop-owner-1',
        email: 'shop-owner@petosory.vn',
        fullName: 'Nguyễn Minh Khôi (Chủ Pet Shop)',
        phone: '0977 889 900',
        role: ROLES.SHOP_OWNER,
        shopName: 'Petosory Flagship Store',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        pets: [],
      };
    } else if (role === ROLES.ADMIN) {
      user = {
        id: 'usr-admin-1',
        email: 'admin@petosory.vn',
        fullName: 'Quản trị viên Petosory',
        phone: '1900 6868',
        role: ROLES.ADMIN,
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80',
        pets: [],
      };
    } else {
      const prev = storage.get('current_user');
      const isSavedDemoCustomer =
        prev &&
        prev.role === ROLES.CUSTOMER &&
        String(prev.email || '').toLowerCase() === String(INITIAL_USER.email).toLowerCase();
      user = isSavedDemoCustomer
        ? { ...prev, role: ROLES.CUSTOMER }
        : { ...INITIAL_USER, role: ROLES.CUSTOMER };
    }

    persistAuthSession({ user, token, rememberMe: true, identifier: user.email });
    return { token, user };
  },

  /**
   * Hardened registration: validates & deduplicates via backend API (RG01-RG09)
   * and triggers real Gmail 6-digit OTP via Supabase Auth when running in live mode.
   */
  async register({ fullName, email, password, confirmPassword, phone, acceptedTerms = true }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(fullName || '').trim();
    const cleanPhone = String(phone || '').trim();

    const apiRes = await postAuthApi('/api/auth/register', {
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      password,
      confirmPassword: confirmPassword !== undefined ? confirmPassword : password,
      acceptedTerms,
    });

    if (!apiRes.networkError) {
      if (!apiRes.ok) {
        throw buildAuthError(
          apiRes.data?.message || 'Không thể đăng ký tài khoản lúc này.',
          apiRes.status,
          apiRes.data
        );
      }

      // Save non-sensitive pending metadata for Step 2 verification (never store password!)
      storage.set('pending_registration', {
        id: apiRes.data?.user?.id || null,
        fullName: apiRes.data?.user?.fullName || cleanName,
        email: apiRes.data?.email || cleanEmail,
        phone: apiRes.data?.user?.phone || cleanPhone,
        role: ROLES.CUSTOMER,
        avatar: DEFAULT_AVATAR,
      });

      // In live mode (not test sandbox), also send real OTP email via Supabase Auth
      if (!apiRes.data?.sandboxMode && isSupabaseConfigured) {
        try {
          await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: {
                full_name: cleanName,
                phone: cleanPhone,
              },
            },
          });
        } catch (supaErr) {
          console.warn('Supabase signup email dispatch note:', supaErr?.message || supaErr);
        }
      }

      return {
        autoConfirmed: false,
        email: apiRes.data?.email || cleanEmail,
        user: apiRes.data?.user,
        message:
          apiRes.data?.message ||
          `Mã xác thực OTP đã được gửi thật tới hộp thư ${cleanEmail}. Vui lòng kiểm tra cả mục Thư rác (Spam) nếu chưa thấy.`,
      };
    }

    if (!isSupabaseConfigured) {
      throw new Error('Hệ thống gửi OTP chưa được cấu hình Supabase.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: cleanName,
          phone: cleanPhone,
        },
      },
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('already registered') || msg.includes('user already')) {
        throw buildAuthError(
          'Email này đã được sử dụng. Vui lòng dùng email khác hoặc chuyển sang Đăng nhập.',
          409,
          { code: 'EMAIL_ALREADY_EXISTS', field: 'email' }
        );
      }
      if (msg.includes('rate limit') || msg.includes('too many') || error.status === 429) {
        throw new Error(
          'Bạn vừa gửi yêu cầu OTP quá nhanh. Vui lòng đợi 60 giây rồi thử lại (hoặc cấu hình Custom SMTP trên Supabase).'
        );
      }
      throw new Error(error.message || 'Không thể gửi mã OTP tới email lúc này.');
    }

    storage.set('pending_registration', {
      id: data?.user?.id || null,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: ROLES.CUSTOMER,
      avatar: DEFAULT_AVATAR,
    });

    const autoConfirmed = Boolean(data?.session && data?.user);
    if (autoConfirmed) {
      const syncedUser = await syncUserToPublicTable({
        id: data.user.id,
        email: cleanEmail,
        fullName: cleanName,
        phone: cleanPhone,
        avatar: DEFAULT_AVATAR,
        role: ROLES.CUSTOMER,
        pets: [],
      });
      storage.set('current_user', syncedUser);
      storage.remove('pending_registration');
      return {
        autoConfirmed: true,
        user: syncedUser,
        message: 'Đăng ký tài khoản thành công!',
      };
    }

    return {
      autoConfirmed: false,
      email: cleanEmail,
      message: `Mã xác thực OTP đã được gửi thật tới hộp thư ${cleanEmail}. Vui lòng kiểm tra cả mục Thư rác (Spam) nếu chưa thấy.`,
    };
  },

  async resendSignupOtp(email) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase chưa được cấu hình.');
    }
    const cleanEmail = (email || '').trim().toLowerCase();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });
    if (error) {
      if (error.status === 429 || (error.message || '').toLowerCase().includes('rate')) {
        throw new Error('Vui lòng đợi khoảng 60 giây trước khi gửi lại mã OTP.');
      }
      throw new Error(error.message || 'Không thể gửi lại mã OTP lúc này.');
    }
    return { message: `Đã gửi lại mã OTP mới tới ${cleanEmail}!` };
  },

  /**
   * Verify 6-digit OTP via backend API or Supabase Auth.
   */
  async verifyEmail(code, emailOverride = null) {
    const pendingUser = storage.get('pending_registration') || {};
    const targetEmail = (emailOverride || pendingUser.email || '').trim().toLowerCase();
    const cleanToken = (code || '').trim();

    if (!targetEmail) {
      throw new Error('Không tìm thấy email đăng ký cần xác thực. Vui lòng thử lại từ Bước 1.');
    }
    if (!/^\d{6}$/.test(cleanToken)) {
      throw new Error('Mã OTP phải gồm đúng 6 chữ số.');
    }

    const apiRes = await postAuthApi('/api/auth/verify-otp', {
      email: targetEmail,
      otp: cleanToken,
    });
    if (!apiRes.networkError && apiRes.ok && apiRes.data?.user) {
      const userObj = { avatar: DEFAULT_AVATAR, pets: [], ...apiRes.data.user };
      if (apiRes.data.token) storage.set('auth_token', apiRes.data.token);
      storage.set('current_user', userObj);
      storage.remove('pending_registration');
      return { token: apiRes.data.token || 'petosory-session', user: userObj };
    }

    if (!isSupabaseConfigured) {
      throw new Error(apiRes.data?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email: targetEmail,
      token: cleanToken,
      type: 'signup',
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('expired')) {
        throw new Error('Mã OTP đã hết hạn. Vui lòng bấm "Gửi lại mã OTP".');
      }
      throw new Error('Mã OTP không chính xác. Vui lòng kiểm tra lại email Gmail của bạn.');
    }

    const authUser = data?.user;
    const finalUser = await syncUserToPublicTable({
      id: authUser?.id || pendingUser.id || 'usr-' + Date.now(),
      email: authUser?.email || targetEmail,
      fullName:
        pendingUser.fullName ||
        authUser?.user_metadata?.full_name ||
        targetEmail.split('@')[0],
      phone: pendingUser.phone || authUser?.user_metadata?.phone || '',
      avatar: extractGoogleAvatar(authUser) || pendingUser.avatar || DEFAULT_AVATAR,
      role: ROLES.CUSTOMER,
      pets: [],
    });

    const token = data?.session?.access_token || 'supabase-session';
    persistAuthSession({ user: finalUser, token, rememberMe: true, identifier: finalUser.email });
    storage.remove('pending_registration');

    return {
      token,
      user: finalUser,
    };
  },

  async resetPassword(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Vui lòng nhập email');

    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        throw new Error(error.message || 'Không thể gửi email đặt lại mật khẩu.');
      }
      return {
        message: `Liên kết đặt lại mật khẩu đã được gửi tới ${cleanEmail}. Vui lòng kiểm tra hộp thư Gmail.`,
      };
    }

    throw new Error('Hệ thống email chưa được cấu hình.');
  },

  async changePassword(currentPassword, newPassword) {
    if (newPassword.length < 6) {
      throw new Error('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message || 'Không thể đổi mật khẩu');
    }
    return { message: 'Đổi mật khẩu thành công!' };
  },

  /**
   * Real Google OAuth redirect — opens Google's official Gmail account picker (accounts.google.com).
   */
  async signInWithGoogleOAuth() {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase chưa được cấu hình.');
    }
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
        throw new Error(
          'Google Provider chưa được bật trong Supabase Dashboard (Authentication → Providers → Google).'
        );
      }
      throw new Error(error.message || 'Không thể kết nối đăng nhập Google.');
    }
    return data;
  },

  async loginWithGoogle(profile = {}) {
    const syncedUser = await syncUserToPublicTable({
      id: profile.id || 'usr-google-' + Date.now(),
      email: profile.email || 'customer@gmail.com',
      fullName: profile.fullName || 'Người Dùng Google',
      avatar: profile.avatar || DEFAULT_AVATAR,
      role: ROLES.CUSTOMER,
      phone: profile.phone || '',
      pets: [],
    });
    persistAuthSession({
      user: syncedUser,
      token: 'google-oauth-session',
      rememberMe: true,
      identifier: syncedUser.email,
    });
    return { token: 'google-oauth-session', user: syncedUser };
  },

  setCurrentUser(user, { rememberMe } = {}) {
    if (!user) return;
    const sessionMeta = sessionStore.get(SESSION_META_KEY, null);
    const useSession =
      rememberMe === false || (rememberMe === undefined && Boolean(sessionMeta && !sessionMeta.rememberMe));
    if (useSession) {
      sessionStore.set('current_user', user);
    } else {
      storage.set('current_user', user);
      if (sessionStore.get('current_user', null)) {
        sessionStore.set('current_user', user);
      }
      const existingMeta = storage.get(SESSION_META_KEY, null);
      storage.set(SESSION_META_KEY, {
        rememberMe: true,
        savedAt: existingMeta?.savedAt || Date.now(),
        expiresAt: Date.now() + REMEMBER_ME_MS,
      });
      if (user.email) {
        storage.set(LAST_IDENTIFIER_KEY, user.email);
      }
    }
  },

  getAuthToken() {
    const sessionToken = sessionStore.get('auth_token', '');
    if (sessionToken) return sessionToken;

    const meta = storage.get(SESSION_META_KEY, null);
    if (meta?.expiresAt && Date.now() > Number(meta.expiresAt)) {
      clearActiveSessionStorage();
      return '';
    }
    return storage.get('auth_token', '');
  },

  getCurrentUser() {
    const sessionUser = sessionStore.get('current_user', null);
    if (sessionUser) return sessionUser;

    const meta = storage.get(SESSION_META_KEY, null);
    if (meta?.expiresAt && Date.now() > Number(meta.expiresAt)) {
      clearActiveSessionStorage();
      return null;
    }

    const savedUser = storage.get('current_user', null);
    if (savedUser && meta?.rememberMe) {
      // Sliding 30-day session extension whenever returning user opens the app
      storage.set(SESSION_META_KEY, {
        ...meta,
        expiresAt: Date.now() + REMEMBER_ME_MS,
      });
    }
    return savedUser;
  },

  getSessionMeta() {
    return sessionStore.get(SESSION_META_KEY, null) || storage.get(SESSION_META_KEY, null);
  },

  getLastLoginIdentifier() {
    return String(storage.get(LAST_IDENTIFIER_KEY, '') || '').trim();
  },

  /**
   * Admin User Directory: Merge Supabase public.users with local platform users
   */
  async getAllUsers() {
    const SEED_DIRECTORY = [
      {
        id: 'usr-admin-1',
        email: 'admin@petosory.vn',
        fullName: 'Quản trị viên Petosory',
        phone: '1900 6868',
        role: ROLES.ADMIN,
        avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80',
        joinedAt: '01/01/2026',
      },
      {
        id: 'usr-spa-owner-1',
        email: 'spa-owner@petosory.vn',
        fullName: 'Trần Văn Quản Lý (Petosory Flagship Spa)',
        phone: '0988 123 456',
        role: ROLES.SPA_OWNER,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a99daeb?w=200&auto=format&fit=crop&q=80',
        joinedAt: '15/02/2026',
      },
      {
        id: 'usr-shop-owner-1',
        email: 'shop-owner@petosory.vn',
        fullName: 'Nguyễn Minh Khôi (Petosory Flagship Store)',
        phone: '0977 889 900',
        role: ROLES.SHOP_OWNER,
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        joinedAt: '18/02/2026',
      },
      {
        id: 'usr-101',
        email: 'customer@petosory.vn',
        fullName: 'Nguyễn Thị Hương',
        phone: '0912 345 678',
        role: ROLES.CUSTOMER,
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        joinedAt: '20/03/2026',
      },
      {
        id: 'usr-102',
        email: 'minh.tran@gmail.com',
        fullName: 'Trần Quang Minh',
        phone: '0966 882 314',
        role: ROLES.CUSTOMER,
        avatar: DEFAULT_AVATAR,
        joinedAt: '05/06/2026',
      },
      {
        id: 'usr-owner-2',
        email: 'hoangnam.spa@gmail.com',
        fullName: 'Lê Hoàng Nam (Happy Paws Mỹ Đình)',
        phone: '0936 772 889',
        role: ROLES.SPA_OWNER,
        avatar: DEFAULT_AVATAR,
        joinedAt: '10/12/2026',
      },
      {
        id: 'usr-owner-3',
        email: 'minhanh.vet@gmail.com',
        fullName: 'BS. Phạm Minh Anh (Mèo Béo Long Biên)',
        phone: '0918 554 201',
        role: ROLES.SPA_OWNER,
        avatar: DEFAULT_AVATAR,
        joinedAt: '12/12/2026',
      },
    ];

    let localDir = storage.get('platform_users');
    if (!Array.isArray(localDir) || localDir.length === 0) {
      localDir = SEED_DIRECTORY;
      storage.set('platform_users', localDir);
    } else if (!localDir.some((u) => u.role === ROLES.SHOP_OWNER)) {
      const shopSeed = SEED_DIRECTORY.find((u) => u.role === ROLES.SHOP_OWNER);
      if (shopSeed) {
        localDir = [shopSeed, ...localDir];
        storage.set('platform_users', localDir);
      }
    }

    const byEmail = new Map();
    localDir.forEach((u) => {
      if (u?.email) byEmail.set(u.email.toLowerCase(), u);
    });

    const current = storage.get('current_user', null);
    if (current?.email && !byEmail.has(current.email.toLowerCase())) {
      byEmail.set(current.email.toLowerCase(), {
        id: current.id,
        email: current.email.toLowerCase(),
        fullName: current.fullName || current.email.split('@')[0],
        phone: current.phone || '',
        role: current.role || ROLES.CUSTOMER,
        avatar: current.avatar || DEFAULT_AVATAR,
        joinedAt: new Date().toLocaleDateString('vi-VN'),
      });
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('users').select('*');
        if (!error && Array.isArray(data)) {
          data.forEach((row) => {
            const cleanEmail = String(row.email || '').trim().toLowerCase();
            if (!cleanEmail) return;
            const prev = byEmail.get(cleanEmail);
            byEmail.set(cleanEmail, {
              id: row.id || prev?.id || 'usr-' + Date.now(),
              email: cleanEmail,
              fullName: row.full_name || prev?.fullName || cleanEmail.split('@')[0],
              phone: row.phone || prev?.phone || '',
              role: row.role || prev?.role || ROLES.CUSTOMER,
              avatar: row.avatar_url || prev?.avatar || DEFAULT_AVATAR,
              joinedAt: row.created_at
                ? new Date(row.created_at).toLocaleDateString('vi-VN')
                : prev?.joinedAt || '—',
              fromCloud: true,
            });
          });
        }
      } catch (err) {
        console.warn('Supabase getAllUsers fallback to local:', err?.message || err);
      }
    }

    const merged = Array.from(byEmail.values());
    storage.set('platform_users', merged);
    return merged;
  },

  /**
   * Admin RBAC: Assign role (customer | spa_owner | shop_owner | admin) to a user
   */
  async updateUserRole(email, newRole) {
    const allowedRoles = [ROLES.CUSTOMER, ROLES.SPA_OWNER, ROLES.SHOP_OWNER, ROLES.ADMIN];
    if (!allowedRoles.includes(newRole)) {
      throw new Error(
        'Vai trò không hợp lệ (chỉ chấp nhận customer, spa_owner, shop_owner hoặc admin)'
      );
    }

    const cleanEmail = String(email || '').trim().toLowerCase();
    const list = await this.getAllUsers();
    const targetIdx = list.findIndex((u) => u.email.toLowerCase() === cleanEmail);
    if (targetIdx === -1) throw new Error('Không tìm thấy người dùng');

    const target = list[targetIdx];
    const adminCount = list.filter((u) => u.role === ROLES.ADMIN).length;
    if (target.role === ROLES.ADMIN && newRole !== ROLES.ADMIN && adminCount <= 1) {
      throw new Error('Không thể hạ quyền tài khoản Quản trị viên duy nhất của hệ thống!');
    }

    const updatedUser = { ...target, role: newRole };
    list[targetIdx] = updatedUser;
    storage.set('platform_users', list);

    if (isSupabaseConfigured) {
      try {
        await supabase
          .from('users')
          .update({ role: newRole })
          .eq('email', cleanEmail);
      } catch (err) {
        console.warn('Supabase updateUserRole sync skipped:', err?.message || err);
      }
    }

    // Keep current_user synced if Admin edited their own account
    const current = storage.get('current_user', null);
    if (current?.email && current.email.toLowerCase() === cleanEmail) {
      storage.set('current_user', { ...current, role: newRole });
    }

    return updatedUser;
  },

  async logout() {
    clearActiveSessionStorage();
    storage.remove('pending_registration');
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore signOut errors
      }
    }
  },
};
