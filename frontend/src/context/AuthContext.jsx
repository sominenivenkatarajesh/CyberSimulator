import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { sound } from '../utils/sound';
import { clearApiCache } from '../utils/apiCache';

const AuthContext = createContext(null);

function clearStoredAuth() {
  try {
    sessionStorage.removeItem('cyber_active_user');
    sessionStorage.removeItem('cyber_token');
    localStorage.removeItem('cyber_active_user');
    localStorage.removeItem('cyber_token');
  } catch (e) {}
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const forceExpireSession = useCallback(() => {
    clearApiCache();
    clearStoredAuth();
    setUser(null);
    if (window.location.pathname !== '/login' && window.location.pathname !== '/register' && window.location.pathname !== '/forgot') {
      window.location.replace('/login');
    }
  }, []);

  // Global fetch interceptor: attach credentials/token and handle 401 from protected /api/* routes
  useEffect(() => {
    const origFetch = window.fetch.bind(window);
    window.fetch = async (input, init = {}) => {
      const url = typeof input === 'string' ? input : (input?.url || '');
      const isApi = url.startsWith('/api/');
      const isAuthEndpoint =
        url.startsWith('/api/auth/login') ||
        url.startsWith('/api/auth/register') ||
        url.startsWith('/api/auth/forgot') ||
        url.startsWith('/api/auth/me');

      if (isApi) {
        const token = sessionStorage.getItem('cyber_token');
        const headers = new Headers(init.headers || {});
        if (token && !headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`);
        }
        init = { ...init, headers, credentials: 'include' };
      }

      const res = await origFetch(input, init);
      if (isApi && !isAuthEndpoint && res.status === 401) {
        forceExpireSession();
      }
      return res;
    };

    return () => {
      window.fetch = origFetch;
    };
  }, [forceExpireSession]);

  // Verify session via HttpOnly session cookie (survives tab switches, clears on browser quit & server restart)
  useEffect(() => {
    let active = true;
    // Purge any legacy localStorage auth keys so browser-close always logs out
    try {
      localStorage.removeItem('cyber_active_user');
      localStorage.removeItem('cyber_token');
    } catch (e) {}

    const verifySession = async () => {
      try {
        const token = sessionStorage.getItem('cyber_token');
        const headers = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch('/api/auth/me', { headers, credentials: 'include' });
        if (!active) return;

        if (res.ok) {
          const data = await res.json();
          if (data.success && data.user) {
            setUser(data.user);
            sessionStorage.setItem('cyber_active_user', JSON.stringify(data.user));
          } else {
            clearStoredAuth();
            setUser(null);
          }
        } else {
          clearStoredAuth();
          setUser(null);
        }
      } catch (e) {
        clearStoredAuth();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };

    verifySession();
    return () => { active = false; };
  }, []);

  const login = (userData, token = '') => {
    clearApiCache();
    const formatted = {
      username: userData.username,
      fullname: userData.fullname || userData.username,
      email: userData.email || '',
      avatar: userData.avatar || '',
      role: userData.role || 'learner',
      rank: userData.rank || 'User',
      score: userData.score ?? 0,
      simulationsCompleted: userData.simulationsCompleted ?? 0
    };
    setUser(formatted);
    try {
      localStorage.removeItem('cyber_active_user');
      localStorage.removeItem('cyber_token');
      sessionStorage.setItem('cyber_active_user', JSON.stringify(formatted));
      if (token) {
        sessionStorage.setItem('cyber_token', token);
      }
    } catch (e) {}
  };

  const logout = () => {
    sound.alert();
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    clearApiCache();
    clearStoredAuth();
    setUser(null);
  };

  const updateUser = (updated) => {
    setUser(updated);
    try {
      sessionStorage.setItem('cyber_active_user', JSON.stringify(updated));
    } catch (e) {}
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: Boolean(user), loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
