import { storage } from '../utils/storage';
import { INITIAL_USER, ROLES } from '../utils/constants';
import { supabase, isSupabaseConfigured } from './supabaseClient';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80';

const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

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
  async login(email, password) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Vui lòng nhập đầy đủ email và mật khẩu');
    }

    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('email not confirmed')) {
          throw new Error('Email của bạn chưa xác thực OTP. Vui lòng kiểm tra hộp thư Gmail.');
        }
        if (msg.includes('invalid login credentials')) {
          throw new Error('Email hoặc mật khẩu không chính xác.');
        }
        throw new Error(error.message || 'Đăng nhập thất bại. Vui lòng thử lại.');
      }

      if (data?.user) {
        const baseUser = {
          id: data.user.id,
          email: data.user.email,
          fullName:
            data.user.user_metadata?.full_name ||
            data.user.user_metadata?.name ||
            cleanEmail.split('@')[0],
          phone: data.user.user_metadata?.phone || '',
          avatar: data.user.user_metadata?.avatar_url || DEFAULT_AVATAR,
          role: ROLES.CUSTOMER,
          pets: [],
        };
        const syncedUser = await syncUserToPublicTable(baseUser);
        storage.set('current_user', syncedUser);
        return { token: data.session?.access_token || 'supabase-session', user: syncedUser };
      }
    }

    throw new Error('Không thể kết nối hệ thống xác thực. Vui lòng thử lại sau.');
  },

  async loginAsDemo(role = ROLES.CUSTOMER) {
    await delay(200);
    const token = 'mock-jwt-demo-' + role;
    storage.set('auth_token', token);

    let user;
    if (role === ROLES.SPA_OWNER) {
      user = {
        id: 'usr-owner-1',
        email: 'owner@petosory.vn',
        fullName: 'Trần Văn Quản Lý',
        phone: '0988 123 456',
        role: ROLES.SPA_OWNER,
        spaName: 'Petosory Flagship Spa',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a99daeb?w=200&auto=format&fit=crop&q=80',
        pets: [],
      };
    } else {
      user = storage.get('current_user') || INITIAL_USER;
      user.role = ROLES.CUSTOMER;
    }

    storage.set('current_user', user);
    return { token, user };
  },

  /**
   * Real registration via Supabase Auth — sends a real 6-digit OTP email to the user's Gmail.
   */
  async register({ fullName, email, password, phone }) {
    if (!isSupabaseConfigured) {
      throw new Error('Hệ thống gửi OTP chưa được cấu hình Supabase.');
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (fullName || '').trim();
    const cleanPhone = (phone || '').trim();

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
        throw new Error('Email này đã được đăng ký. Vui lòng chuyển sang trang Đăng nhập.');
      }
      if (msg.includes('rate limit') || msg.includes('too many') || error.status === 429) {
        throw new Error(
          'Bạn vừa gửi yêu cầu OTP quá nhanh. Vui lòng đợi 60 giây rồi thử lại (hoặc cấu hình Custom SMTP trên Supabase).'
        );
      }
      throw new Error(error.message || 'Không thể gửi mã OTP tới email lúc này.');
    }

    // Save non-sensitive pending metadata for Step 2 profile sync (never store password!)
    storage.set('pending_registration', {
      id: data?.user?.id || null,
      fullName: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: ROLES.CUSTOMER,
      avatar: DEFAULT_AVATAR,
    });

    // If Supabase has "Confirm email" disabled, session is returned immediately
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
   * Verify real 6-digit OTP sent to the user's Gmail via Supabase Auth.
   */
  async verifyEmail(code, emailOverride = null) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase chưa được cấu hình.');
    }

    const pendingUser = storage.get('pending_registration') || {};
    const targetEmail = (emailOverride || pendingUser.email || '').trim().toLowerCase();
    const cleanToken = (code || '').trim();

    if (!targetEmail) {
      throw new Error('Không tìm thấy email đăng ký cần xác thực. Vui lòng thử lại từ Bước 1.');
    }
    if (!/^\d{6}$/.test(cleanToken)) {
      throw new Error('Mã OTP phải gồm đúng 6 chữ số.');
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
      avatar: pendingUser.avatar || DEFAULT_AVATAR,
      role: ROLES.CUSTOMER,
      pets: [],
    });

    storage.set('current_user', finalUser);
    storage.remove('pending_registration');

    return {
      token: data?.session?.access_token || 'supabase-session',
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
    storage.set('current_user', syncedUser);
    return { token: 'google-oauth-session', user: syncedUser };
  },

  setCurrentUser(user) {
    if (user) {
      storage.set('current_user', user);
    }
  },

  getCurrentUser() {
    return storage.get('current_user', null);
  },

  async logout() {
    storage.remove('auth_token');
    storage.remove('current_user');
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
