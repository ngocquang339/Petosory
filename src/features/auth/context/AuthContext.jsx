import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '@/features/auth/services/authService';
import { userService } from '@/features/user/services/userService';
import { ROLES, INITIAL_USER } from '@/shared/utils/constants';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = authService.getToken();
      const cached = authService.getCurrentUser();

      if (token && !String(token).startsWith('mock-')) {
        try {
          const freshUser = await authService.fetchMe();
          setUser(freshUser);
          setLoading(false);
          return;
        } catch {
          setUser(cached || INITIAL_USER);
          setLoading(false);
          return;
        }
      }

      setUser(cached || INITIAL_USER);
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email, password) => {
    const { user: loggedInUser } = await authService.login(email, password);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const googleLogin = async (tokens) => {
    const { user: googleUser } = await authService.googleLogin(tokens);
    setUser(googleUser);
    return googleUser;
  };

  const verifyEmail = async (email, otp) => {
    const { user: verifiedUser } = await authService.verifyEmail(email, otp);
    setUser(verifiedUser);
    return verifiedUser;
  };

  const loginAsDemo = async (role = ROLES.CUSTOMER) => {
    const { user: demoUser } = await authService.loginAsDemo(role);
    setUser(demoUser);
    return demoUser;
  };

  const logout = async () => {
    await authService.logout();
    setUser(INITIAL_USER);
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
        googleLogin,
        verifyEmail,
        loginAsDemo,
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
