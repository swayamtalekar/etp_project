import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import type { Business, StaffMember } from '../types';

interface AuthContextValue {
  business: Business | null;
  staff: StaffMember[];
  loading: boolean;
  token: string;
  publicBusinesses: Business[];
  refreshPublicBusinesses: () => Promise<Business[]>;
  signIn: (email: string, password: string) => Promise<void>;
  registerBusiness: (payload: Parameters<typeof api.register>[0]) => Promise<Business>;
  switchDemoBusiness: (slug: string) => Promise<Business>;
  ensureAuthenticated: (preferredSlug?: string) => Promise<Business | null>;
  updateLocalBusiness: (biz: Business) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [business, setBusiness] = useState<Business | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [publicBusinesses, setPublicBusinesses] = useState<Business[]>([]);
  const [token, setToken] = useState<string>(() => getStoredToken());
  const [loading, setLoading] = useState<boolean>(true);

  const refreshPublicBusinesses = useCallback(async () => {
    try {
      const list = await api.listPublicBusinesses();
      setPublicBusinesses(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshPublicBusinesses();
      const existing = getStoredToken();
      if (existing) {
        try {
          const data = await api.me();
          if (active) {
            setBusiness(data.business);
            setStaff(data.staff);
            setToken(existing);
          }
        } catch {
          setStoredToken('');
          if (active) {
            setToken('');
            setBusiness(null);
            setStaff([]);
          }
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshPublicBusinesses]);

  const signIn = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    setStoredToken(res.token);
    setToken(res.token);
    setBusiness(res.business);
    setStaff(res.staff);
  }, []);

  const registerBusiness = useCallback(
    async (payload: Parameters<typeof api.register>[0]) => {
      const res = await api.register(payload);
      setStoredToken(res.token);
      setToken(res.token);
      setBusiness(res.business);
      setStaff(res.staff);
      await refreshPublicBusinesses();
      return res.business;
    },
    [refreshPublicBusinesses]
  );

  const switchDemoBusiness = useCallback(async (slug: string) => {
    const res = await api.demoLogin(slug);
    setStoredToken(res.token);
    setToken(res.token);
    setBusiness(res.business);
    setStaff(res.staff);
    return res.business;
  }, []);

  const ensureAuthenticated = useCallback(
    async (preferredSlug = 'kora-home') => {
      if (business && getStoredToken()) return business;
      try {
        return await switchDemoBusiness(preferredSlug);
      } catch {
        return null;
      }
    },
    [business, switchDemoBusiness]
  );

  const updateLocalBusiness = useCallback(
    (biz: Business) => {
      setBusiness(biz);
      setPublicBusinesses((prev) => prev.map((b) => (b.id === biz.id ? { ...b, ...biz } : b)));
    },
    []
  );

  const signOut = useCallback(() => {
    api.logout().catch(() => {});
    setStoredToken('');
    setToken('');
    setBusiness(null);
    setStaff([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        business,
        staff,
        loading,
        token,
        publicBusinesses,
        refreshPublicBusinesses,
        signIn,
        registerBusiness,
        switchDemoBusiness,
        ensureAuthenticated,
        updateLocalBusiness,
        signOut,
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
