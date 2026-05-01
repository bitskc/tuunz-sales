import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string) ?? '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string) ?? '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase credentials not configured. Auth and database features will be unavailable.');
}

// Cookie-based storage so the session is shared across all *.tuunz.com subdomains
// (e.g. sales.tuunz.com ↔ events.tuunz.com). Falls back to default localStorage
// behaviour on localhost and Netlify deploy previews where a shared domain
// isn't available.
//
// Large values (e.g. Supabase session JSON after URI-encoding) can silently
// exceed the browser's 4096-byte per-cookie limit and be dropped. We guard
// against this by falling back to localStorage for any value whose encoded
// length would exceed MAX_COOKIE_BYTES. The cookie read also checks
// localStorage as a fallback so cross-device state isn't lost.
const MAX_COOKIE_BYTES = 3800; // leave comfortable headroom below 4096-byte limit

function makeCookieStorage(domain: string) {
  // Grab localStorage once; if unavailable (private mode, SSR) degrade gracefully.
  const ls = (() => { try { return localStorage; } catch { return null; } })();

  return {
    getItem(key: string): string | null {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)`));
      if (match) return decodeURIComponent(match[1]);
      // Fallback: value may have been stored in localStorage due to size overflow
      return ls?.getItem(key) ?? null;
    },
    setItem(key: string, value: string): void {
      const encoded = encodeURIComponent(value);
      if (encoded.length <= MAX_COOKIE_BYTES) {
        document.cookie = `${key}=${encoded}; domain=${domain}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax; Secure`;
        // Remove any stale localStorage copy so getItem returns the fresh cookie value
        ls?.removeItem(key);
      } else {
        // Too large for a cookie; use localStorage for same-origin reliability
        ls?.setItem(key, value);
        // Evict any stale cookie
        document.cookie = `${key}=; domain=${domain}; path=/; max-age=0; Secure`;
      }
    },
    removeItem(key: string): void {
      document.cookie = `${key}=; domain=${domain}; path=/; max-age=0; Secure`;
      ls?.removeItem(key);
    },
  };
}

const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
const tuunzDomain =
  hostname === 'tuunz.com' || hostname.endsWith('.tuunz.com') ? '.tuunz.com' : null;

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key',
  tuunzDomain
    ? { auth: { storage: makeCookieStorage(tuunzDomain), storageKey: 'tuunz-auth-token' } }
    : {}
);
