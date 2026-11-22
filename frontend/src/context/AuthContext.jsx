import React, { createContext, useContext, useState, useEffect } from 'react';
import { sound } from '../utils/sound';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('cyber_active_user') || localStorage.getItem('cyber_active_user');
      if (raw) {
        setUser(JSON.parse(raw));
      }
    } catch (e) {
      console.warn('[AUTH] Error loading session:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  const login = (userData, token = '') => {
    const formatted = {
      username: userData.username,
      fullname: userData.fullname || userData.username,
      email: userData.email || '',
      avatar: userData.avatar || '',
      rank: userData.rank || 'Senior Analyst',
      score: userData.score || 1850,
      simulationsCompleted: userData.simulationsCompleted || 18
    };
    setUser(formatted);
    try {
      const serialized = JSON.stringify(formatted);
      sessionStorage.setItem('cyber_active_user', serialized);
      localStorage.setItem('cyber_active_user', serialized);
      if (token) {
        sessionStorage.setItem('cyber_token', token);
        localStorage.setItem('cyber_token', token);
      }
    } catch (e) {}
  };

  const logout = () => {
    sound.alert();
    try {
      sessionStorage.removeItem('cyber_active_user');
      localStorage.removeItem('cyber_active_user');
      sessionStorage.removeItem('cyber_token');
      localStorage.removeItem('cyber_token');
    } catch (e) {}
    setUser(null);
  };

  const updateUser = (updated) => {
    setUser(updated);
    try {
      const serialized = JSON.stringify(updated);
      sessionStorage.setItem('cyber_active_user', serialized);
      localStorage.setItem('cyber_active_user', serialized);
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
