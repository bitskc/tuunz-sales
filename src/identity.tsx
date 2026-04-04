import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import AuthModal from './components/AuthModal';

// ── Shared-cookie helper for *.tuunz.com email hint ──
const REF_EMAIL_KEY = 'tuunz-ref-email';

function getStoredRefEmail(): string {
  // Try localStorage first (reliable, same-origin)
  try {
    const ls = localStorage.getItem(REF_EMAIL_KEY);
    if (ls) return ls;
  } catch (_) {}
  // Fall back to cookie (shared across *.tuunz.com subdomains)
  const match = document.cookie.match(/(?:^|; )tuunz-ref-email=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : '';
}

function storeRefEmail(email: string) {
  // localStorage for same-origin reliability
  try { localStorage.setItem(REF_EMAIL_KEY, email); } catch (_) {}
  // Cookie for cross-subdomain sharing
  const hostname = window.location.hostname;
  const domain =
    hostname === 'tuunz.com' || hostname.endsWith('.tuunz.com') ? '.tuunz.com' : hostname;
  document.cookie = `${REF_EMAIL_KEY}=${encodeURIComponent(email)}; domain=${domain}; path=/; max-age=${60 * 60 * 24 * 90}; SameSite=Lax`;
}

interface IdentityContextValue {
  user: User | null;
  login: (prefillEmail?: string) => boolean;
  logout: () => void;
  getToken: (forceRefresh?: boolean) => Promise<string | null>;
  authReady: boolean;
  authEnabled: boolean;
  authError: string | null;
  isAdmin: boolean;
}

const IdentityContext = createContext<IdentityContextValue | undefined>(undefined);

export function IdentityProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalPrefillEmail, setModalPrefillEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const refEmailRef = useRef('');

  const authEnabled = !!(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  );

  const authError = authEnabled
    ? null
    : 'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.';

  // On mount: read ?ref_email= from URL, persist to storage, clean URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlEmail = params.get('ref_email')?.trim() ?? '';
    if (urlEmail && urlEmail.includes('@')) {
      storeRefEmail(urlEmail);
      refEmailRef.current = urlEmail;
      // Remove the param from the URL without reloading
      params.delete('ref_email');
      const newSearch = params.toString();
      const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '') + window.location.hash;
      window.history.replaceState(null, '', newUrl);
    } else {
      refEmailRef.current = getStoredRefEmail();
    }
  }, []);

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

  // Admin check — runs whenever user changes.
  // Fast path: app_metadata.is_admin is embedded in the JWT (set via Supabase dashboard).
  // Fallback: hit the backend (requires ADMIN_USER_IDS env var on the server).
  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    if (user.app_metadata?.is_admin === true) { setIsAdmin(true); return; }
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      if (!token) { setIsAdmin(false); return; }
      fetch('/.netlify/functions/sales?admin=true', {
        headers: { Authorization: `Bearer ${token}` },
      }).then((res) => setIsAdmin(res.ok)).catch(() => setIsAdmin(false));
    });
  }, [user]);

  const login = (prefillEmail?: string) => {
    if (user) return true;
    if (!authEnabled) return false;
    // Use explicit email, then in-memory ref, then re-read from storage at call time
    const hint = prefillEmail ?? refEmailRef.current ?? getStoredRefEmail();
    setModalPrefillEmail(hint);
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
    <IdentityContext.Provider value={{ user, login, logout, getToken, authReady, authEnabled, authError, isAdmin }}>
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
