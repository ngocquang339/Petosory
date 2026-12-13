import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { userService } from '../services/userService';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import { ROLES, INITIAL_USER } from '../utils/constants';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize user session
    const current = authService.getCurrentUser() || INITIAL_USER;
    setUser(current);
    setLoading(false);

    // Listen to Supabase Auth state changes (triggers on OAuth Google redirect return)
    if (isSupabaseConfigured) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          const email = session.user.email;
          const fullName =
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email?.split('@')[0] ||
            'Người Dùng Google';
          const avatar =
            session.user.user_metadata?.avatar_url ||
            session.user.user_metadata?.picture ||
            'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80';

          let googleUser = {
            id: session.user.id,
            email,
            fullName,
            avatar,
            role: ROLES.CUSTOMER,
            phone: session.user.phone || '0988 123 456',
            pets: [],
          };

          // Lưu / Cập nhật vào bảng 'users' trên Supabase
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
          authService.setCurrentUser(googleUser);
        }
      });

      return () => {
        subscription?.unsubscribe();
      };
    }
  }, []);

  const login = async (email, password) => {
    const { user: loggedInUser } = await authService.login(email, password);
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

  const addPet = async (petData) => {
    await userService.addPet(petData);
    const updated = await userService.getProfile();
    setUser({ ...updated });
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
        deletePet,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuthContext = () => useContext(AuthContext);

