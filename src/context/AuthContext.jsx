import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { ROLES } from '../utils/constants';
import { DEFAULT_USER_AVATAR, extractGoogleAvatar } from '../components/common/UserAvatar';

const POST_AUTH_REDIRECT_KEY = 'petosory_post_auth_redirect';

const getSafeInternalPath = (rawPath) => {
  if (typeof rawPath === 'string' && rawPath.startsWith('/') && !rawPath.startsWith('//')) {
    return rawPath;
  }
  return null;
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  // Initialize synchronously from localStorage so dependent providers (CartContext) never observe a spurious Guest -> User flicker on reload
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Listen to Supabase Auth state changes (triggers on OAuth Google redirect return)
    if (isSupabaseConfigured) {
      const hydrateSupabaseSession = async (session) => {
        if (!session?.user) return;
        const email = session.user.email;
        const fullName =
          session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          session.user.email?.split('@')[0] ||
          'Người Dùng Google';
        const googlePhoto = extractGoogleAvatar(session.user);
        const avatar = googlePhoto || DEFAULT_USER_AVATAR;
        const prevStored = authService.getCurrentUser();
        const preservedPets =
          prevStored?.email?.toLowerCase() === String(email || '').toLowerCase() &&
          Array.isArray(prevStored.pets)
            ? prevStored.pets
            : [];

        const googleUser = {
          id: session.user.id,
          email,
          fullName,
          avatar,
          role: ROLES.CUSTOMER,
          phone: session.user.phone || prevStored?.phone || '0988 123 456',
          pets: preservedPets,
        };

        // Lưu / Cập nhật vào bảng 'users' trên Supabase (ưu tiên giữ avatar Gmail thật)
        try {
          const { data: existingUser } = await supabase
            .from('users')
            .select('*')
            .eq('email', email)
            .maybeSingle();

          if (existingUser) {
            googleUser.id = existingUser.id;
            googleUser.role = existingUser.role || ROLES.CUSTOMER;
            if (existingUser.phone) googleUser.phone = existingUser.phone;
            const finalAvatar = googlePhoto || existingUser.avatar_url || DEFAULT_USER_AVATAR;
            googleUser.avatar = finalAvatar;
            if (googlePhoto && existingUser.avatar_url !== googlePhoto) {
              await supabase
                .from('users')
                .update({ avatar_url: googlePhoto })
                .eq('id', existingUser.id);
            }
          } else {
            await supabase.from('users').insert({
              id: session.user.id,
              email,
              full_name: fullName,
              avatar_url: avatar,
              role: 'customer',
              phone: googleUser.phone,
            });
          }
        } catch (err) {
          console.warn('Lỗi lưu Supabase session user vào bảng users:', err);
        }

        setUser(googleUser);
        authService.setCurrentUser(googleUser, { rememberMe: true });

        // If user was redirected to Google OAuth from /checkout, send them right back
        try {
          const pendingRedirect = getSafeInternalPath(
            sessionStorage.getItem(POST_AUTH_REDIRECT_KEY)
          );
          if (pendingRedirect) {
            sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
            if (window.location.pathname !== pendingRedirect) {
              window.location.replace(pendingRedirect);
            }
          }
        } catch {
          // ignore storage errors
        }
      };

      // Silently restore an existing persisted Supabase session on page return
      if (!authService.getCurrentUser()) {
        supabase.auth
          .getSession()
          .then(({ data }) => {
            if (data?.session?.user) {
              hydrateSupabaseSession(data.session);
            }
          })
          .catch(() => {});
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          await hydrateSupabaseSession(session);
        } else if (event === 'SIGNED_OUT') {
          setUser(null);
        }
      });

      const onStorageSync = (e) => {
        if (!e.key || e.key.includes('current_user') || e.key.includes('auth_session_meta')) {
          setUser(authService.getCurrentUser());
        }
      };
      window.addEventListener('storage', onStorageSync);

      return () => {
        subscription?.unsubscribe();
        window.removeEventListener('storage', onStorageSync);
      };
    }
  }, []);

  const login = async (email, password, options = { rememberMe: true }) => {
    const { user: loggedInUser } = await authService.login(email, password, options);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const loginWithGoogle = async (googleProfile) => {
    const { user: googleUser } = await authService.loginWithGoogle(googleProfile);
    setUser(googleUser);
    return googleUser;
  };

  const loginAsDemo = async (role = ROLES.CUSTOMER) => {
    const { user: demoUser } = await authService.loginAsDemo(role);
    setUser(demoUser);
    return demoUser;
  };

  const setAuthenticatedUser = (authedUser) => {
    setUser(authedUser);
    if (authedUser) {
      authService.setCurrentUser(authedUser);
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  const updateUserProfile = async (profileData) => {
    const updated = await userService.updateProfile(profileData);
    setUser({ ...updated });
    return updated;
  };

  const addPet = async (petData, options) => {
    const createdPet = await userService.addPet(petData, options);
    const updated = await userService.getProfile();
    setUser({ ...updated });
    return createdPet;
  };

  const updatePet = async (petId, patch) => {
    const updatedPet = await userService.updatePet(petId, patch);
    const updated = await userService.getProfile();
    setUser({ ...updated });
    return updatedPet;
  };

  const deletePet = async (petId) => {
    await userService.deletePet(petId);
    const updated = await userService.getProfile();
    setUser({ ...updated });
  };

  const isAuthenticated = Boolean(user && user.role !== ROLES.GUEST);
  const role = user?.role || ROLES.GUEST;

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated,
        loading,
        login,
        loginWithGoogle,
        loginAsDemo,
        setAuthenticatedUser,
        logout,
        updateUserProfile,
        addPet,
        updatePet,
        deletePet,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => useContext(AuthContext);

