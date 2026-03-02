import React, { createContext, useContext, useEffect, useState } from 'react';
import netlifyIdentity, { User } from 'netlify-identity-widget';

interface IdentityContextValue {
  user: User | null;
  login: () => void;
  logout: () => void;
  getToken: () => Promise<string | null>;
}

const IdentityContext = createContext<IdentityContextValue | undefined>(undefined);

export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(netlifyIdentity.currentUser());

  useEffect(() => {
    netlifyIdentity.init();

    const onLogin = (user: User) => setUser(user);
    const onLogout = () => setUser(null);

    netlifyIdentity.on('login', onLogin);
    netlifyIdentity.on('logout', onLogout);
    netlifyIdentity.on('error', (err) => console.error('Netlify Identity error', err));

    return () => {
      netlifyIdentity.off('login', onLogin);
      netlifyIdentity.off('logout', onLogout);
    };
  }, []);

  const login = () => netlifyIdentity.open();
  const logout = () => netlifyIdentity.logout();
  const getToken = async () => {
    const current = netlifyIdentity.currentUser();
    if (!current) return null;
    if (typeof current.jwt === 'function') {
      try {
        return await current.jwt();
      } catch (e) {
        console.error('Failed to get token', e);
        return null;
      }
    }
    return (current as any).token?.access_token || null;
  };

  return (
    <IdentityContext.Provider value={{ user, login, logout, getToken }}>
      {children}
    </IdentityContext.Provider>
  );
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used within IdentityProvider');
  return ctx;
}
