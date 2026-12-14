import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAccessToken } from '../services/api.ts';
import type { AuthUser, UserRole } from '../types/index.ts';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  rollNo?: string;
  phone?: string;
  classId?: string;
  adminInviteCode?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  needsBootstrap: boolean;
  dbConnected: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  bootstrapAdmin: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [dbConnected, setDbConnected] = useState(true);

  const checkHealthAndBootstrap = useCallback(async () => {
    try {
      const health = await apiRequest<{
        database?: { connected?: boolean };
      }>('/api/health', { skipAuth: true });
      const connected = Boolean(health.database?.connected);
      setDbConnected(connected);

      if (connected) {
        const boot = await apiRequest<{ needsBootstrap: boolean }>(
          '/api/auth/bootstrap-status',
          { skipAuth: true }
        );
        setNeedsBootstrap(Boolean(boot.needsBootstrap));
      }
    } catch {
      // Ignore network errors during initial health check
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      await checkHealthAndBootstrap();
      const res = await apiRequest<{ accessToken: string; user: AuthUser }>(
        '/api/auth/refresh',
        { method: 'POST', skipAuth: true }
      );
      setAccessToken(res.accessToken);
      setUser(res.user);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [checkHealthAndBootstrap]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = async (identifier: string, password: string): Promise<AuthUser> => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>(
      '/api/auth/login',
      {
        method: 'POST',
        skipAuth: true,
        body: { identifier, password },
      }
    );
    setAccessToken(res.accessToken);
    setUser(res.user);
    setNeedsBootstrap(false);
    return res.user;
  };

  const register = async (payload: RegisterPayload): Promise<AuthUser> => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>(
      '/api/auth/register',
      {
        method: 'POST',
        skipAuth: true,
        body: payload,
      }
    );
    setAccessToken(res.accessToken);
    setUser(res.user);
    if (payload.role === 'admin') {
      setNeedsBootstrap(false);
    }
    return res.user;
  };

  const bootstrapAdmin = async (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }): Promise<AuthUser> => {
    const res = await apiRequest<{ accessToken: string; user: AuthUser }>(
      '/api/auth/bootstrap-admin',
      {
        method: 'POST',
        skipAuth: true,
        body: payload,
      }
    );
    setAccessToken(res.accessToken);
    setUser(res.user);
    setNeedsBootstrap(false);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        needsBootstrap,
        dbConnected,
        login,
        register,
        bootstrapAdmin,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
