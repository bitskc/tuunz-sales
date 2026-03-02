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
  const [authEnabled, setAuthEnabled] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const endpoint = (
      (import.meta.env.VITE_NETLIFY_IDENTITY_URL as string | undefined) ||
      '/.netlify/identity'
    ).replace(/\/$/, '');

    const onLogin = (user: User) => {
      setUser(user);
      netlifyIdentity.close();
    };
    const onLogout = () => setUser(null);
    const onError = (err: unknown) => {
      console.error('Netlify Identity error', err);
      const message = err instanceof Error ? err.message : String(err);
      if (message.toLowerCase().includes('failed to load settings')) {
        setAuthEnabled(false);
        setAuthError(
          'Login is not available right now. Enable Netlify Identity for this site to allow posting.'
        );
      }
    };

    async function initIdentity() {
      try {
        netlifyIdentity.init({ APIUrl: endpoint });
        netlifyIdentity.on('login', onLogin);
        netlifyIdentity.on('logout', onLogout);
        netlifyIdentity.on('error', onError);
        if (!mounted) return;
        setAuthEnabled(true);
        setAuthError(null);
      } catch (err) {
        console.error('Failed to initialize Netlify Identity', err);
        if (!mounted) return;
        setAuthEnabled(true);
        setAuthError(null);
      } finally {
        if (mounted) setAuthReady(true);
      }
    }

    initIdentity();

    return () => {
      mounted = false;
      netlifyIdentity.off('login', onLogin);
      netlifyIdentity.off('logout', onLogout);
      netlifyIdentity.off('error', onError);
    };
  }, []);

  const login = () => {
    if (!authEnabled) return false;
    if (netlifyIdentity.currentUser()) return true;
    netlifyIdentity.open();
    return true;
  };
  const logout = () => netlifyIdentity.logout();
  const getToken = async (forceRefresh = false) => {
    if (!authEnabled) return null;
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
