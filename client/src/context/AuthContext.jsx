import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  getCsrfToken,
  setAccessToken,
  setCsrfToken,
  setSessionExpiredHandler,
} from '../services/api.js';
import { authApi } from '../services/financeApi.js';

const AuthContext = createContext(null);

function applyThemeClass(theme) {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const shouldDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', shouldDark);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [localTheme, setLocalTheme] = useState(() => {
    try {
      return localStorage.getItem('finpulse_theme') || 'light';
    } catch {
      return 'light';
    }
  });

  const activeTheme = user?.theme || localTheme;

  useEffect(() => {
    applyThemeClass(activeTheme);
  }, [activeTheme]);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setAccessToken(null);
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    async function restoreSession() {
      try {
        if (!getCsrfToken() && authApi.csrf) {
          const csrfToken = await authApi.csrf();
          setCsrfToken(csrfToken);
        }
        const data = await authApi.refresh();
        if (mounted && data?.accessToken) {
          setAccessToken(data.accessToken);
          setUser(data.user);
        }
      } catch {
        if (mounted) {
          setAccessToken(null);
          setUser(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    setAccessToken(data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setAccessToken(null);
      setCsrfToken(null);
      setUser(null);
    }
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser(nextUser);
  }, []);

  const setThemePreference = useCallback((theme) => {
    setLocalTheme(theme);
    try {
      localStorage.setItem('finpulse_theme', theme);
    } catch {
      // ignore storage errors
    }
    setUser((prev) => (prev ? { ...prev, theme } : prev));
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateUser,
        activeTheme,
        setThemePreference,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
