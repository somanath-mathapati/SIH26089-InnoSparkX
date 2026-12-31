import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { getStoredToken, setStoredToken, getRoleHomePath } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken('');
    setToken('');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user || null);
      setToken(activeToken);
      return data.user || null;
    } catch {
      clearSession();
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSession();
    };
    window.addEventListener('gig-services:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('gig-services:unauthorized', handleUnauthorized);
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', {
      email: String(email || '').trim().toLowerCase(),
      password,
    });
    if (data?.token) {
      setStoredToken(data.token);
      setToken(data.token);
    }
    setUser(data?.user || null);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', {
      ...payload,
      email: String(payload?.email || '').trim().toLowerCase(),
    });
    if (data?.token) {
      setStoredToken(data.token);
      setToken(data.token);
    }
    setUser(data?.user || null);
    return data;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      homePath: user ? getRoleHomePath(user.role) : '/login',
      login,
      register,
      logout,
      refreshUser,
      updateUser: setUser,
    }),
    [user, token, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
