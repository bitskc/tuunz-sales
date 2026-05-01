import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { supabase } from './supabase';
import type { User, Session } from '@supabase/supabase-js';
import AuthModal from './components/AuthModal';
import { analytics } from './utils/analytics';

// ── Shared-cookie helper for *.tuunz.com email hint ──
const REF_EMAIL_KEY = 'tuunz-ref-email';
export const RETURN_URL_KEY = 'tuunz-return-url';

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

function storeReturnUrl(url: string) {
  try {
    localStorage.setItem(RETURN_URL_KEY, url);
  } catch (_) {}
}

interface IdentityContextValue {
  user: User | null;
  login: (prefillEmail?: string, message?: string) => boolean;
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
  const [modalMessage, setModalMessage] = useState<string | undefined>(undefined);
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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setAuthReady(true);
      if (newSession?.user) {
        setShowModal(false);
      }
      if (event === 'SIGNED_IN') {
        // For password / OTP flows where the user never visits /auth/callback,
        // clear any stale return URL so a later TOKEN_REFRESHED doesn't redirect.
        // The /auth/callback page captures the return URL on mount *before* this
        // fires, so clearing here does not race with the magic-link redirect.
        try { localStorage.removeItem(RETURN_URL_KEY); } catch (_) {}
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Lightweight admin check — just verifies the token, no Sheets data loaded.
  useEffect(() => {
    if (!authReady || !user) { setIsAdmin(false); return; }
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) { setIsAdmin(false); return; }
        const res = await fetch('/.netlify/functions/sales?admin_check=true', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setIsAdmin(res.ok);
      } catch (err) {
        console.error('Admin check failed:', err);
        setIsAdmin(false);
      }
    })();
  }, [authReady, user]);

  const login = (prefillEmail?: string, message?: string) => {
    if (user) return true;
    if (!authEnabled) return false;
    // Store current URL for redirect after authentication
    storeReturnUrl(window.location.pathname + window.location.search);
    // Use explicit email, then in-memory ref, then re-read from storage at call time
    const hint = prefillEmail ?? refEmailRef.current ?? getStoredRefEmail();
    setModalPrefillEmail(hint);
    setModalMessage(message);
    setShowModal(true);
    return true;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    analytics.userSignedOut();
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
      {showModal && <AuthModal onClose={() => setShowModal(false)} prefillEmail={modalPrefillEmail} message={modalMessage} />}
    </IdentityContext.Provider>
  );
}

export function useIdentity() {
  const ctx = useContext(IdentityContext);
  if (!ctx) throw new Error('useIdentity must be used within IdentityProvider');
  return ctx;
}
