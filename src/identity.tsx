import React, { createContext, useContext, useEffect, useState } from 'react';
import netlifyIdentity, { User } from 'netlify-identity-widget';

interface IdentityContextValue {
  user: User | null;
  login: () => boolean;
  logout: () => void;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
  authReady: boolean;
  authEnabled: boolean;
  authError: string | null;
}

const IdentityContext = createContext<IdentityContextValue | undefined>(undefined);

export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(netlifyIdentity.currentUser());
  const [authReady, setAuthReady] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const endpoint = (
      (import.meta.env.VITE_NETLIFY_IDENTITY_URL as string | undefined) ||
      '/.netlify/identity'
    ).replace(/\/$/, '');

    const onLogin = (u: User) => {
      if (mounted) setUser(u);
      netlifyIdentity.close();
    };
    const onLogout = () => {
      if (mounted) setUser(null);
    };
    const onInit = (u: User | null) => {
      if (!mounted) return;
      setUser(u);
      setAuthReady(true);
      setAuthEnabled(true);
      setAuthError(null);
    };
    const onError = (err: unknown) => {
      console.error('Netlify Identity error', err);
      const message = err instanceof Error ? err.message : String(err);
      if (mounted && message.toLowerCase().includes('failed to load settings')) {
        setAuthEnabled(false);
        setAuthError(
          'Login is not available right now. Enable Netlify Identity for this site to allow posting.'
        );
        setAuthReady(true);
      }
    };

    try {
      netlifyIdentity.on('init', onInit);
      netlifyIdentity.on('login', onLogin);
      netlifyIdentity.on('logout', onLogout);
      netlifyIdentity.on('error', onError);
      netlifyIdentity.init({ APIUrl: endpoint });
    } catch (err) {
      console.error('Failed to initialize Netlify Identity', err);
      if (mounted) {
        setAuthEnabled(false);
        setAuthError('Login failed to initialize.');
        setAuthReady(true);
      }
    }

    return () => {
      mounted = false;
      netlifyIdentity.off('init', onInit);
      netlifyIdentity.off('login', onLogin);
      netlifyIdentity.off('logout', onLogout);
      netlifyIdentity.off('error', onError);
    };
  }, []);

  const login = () => {
    if (user) return true;
    if (!authEnabled) return false;
    try {
      netlifyIdentity.open();
      return true;
    } catch (err) {
      console.error('Failed to open login', err);
      return false;
    }
  };
  const logout = () => netlifyIdentity.logout();
  const getToken = async (forceRefresh = false) => {
    const current = netlifyIdentity.currentUser();
    if (!current) return null;
    if (typeof current.jwt === 'function') {
      try {
        return await current.jwt(forceRefresh);
      } catch (e) {
        console.error('Failed to get token', e);
        return null;
      }
    }
    return (current as any).token?.access_token || null;
  };

  return (
    <IdentityContext.Provider value={{ user, login, logout, getToken, authReady, authEnabled, authError }}>
      {children}
    </IdentityContext.Provider>
  );
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used within IdentityProvider');
  return ctx;
}
