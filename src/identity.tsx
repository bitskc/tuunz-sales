import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import AuthModal from './components/AuthModal';

interface IdentityContextValue {
  user: User | null;
  login: (prefillEmail?: string) => boolean;
  logout: () => void;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
  authReady: boolean;
  authEnabled: boolean;
  authError: string | null;
}

const IdentityContext = createContext<IdentityContextValue | undefined>(undefined);

export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalPrefillEmail, setModalPrefillEmail] = useState('');

  const authEnabled = !!(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );

  const authError = authEnabled
    ? null
    : 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

  useEffect(() => {
    // Load initial session
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    // Keep session in sync
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setAuthReady(true);
      if (newSession?.user) {
        setShowModal(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = (prefillEmail?: string) => {
    if (user) return true;
    if (!authEnabled) return false;
    setModalPrefillEmail(prefillEmail ?? '');
    setShowModal(true);
    return true;
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const getToken = async (forceRefresh?: boolean): Promise<string | null> => {
    if (forceRefresh) {
      const { data } = await supabase.auth.refreshSession();
      return data.session?.access_token ?? null;
    }
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  };

  return (
    <IdentityContext.Provider value={{ user, login, logout, getToken, authReady, authEnabled, authError }}>
      {children}
      {showModal && <AuthModal onClose={() => setShowModal(false)} prefillEmail={modalPrefillEmail} />}
    </IdentityContext.Provider>
  );
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used within IdentityProvider');
  return ctx;
}
