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
function makeCookieStorage(domain: string) {
  return {
    getItem(key: string): string | null {
      const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]*)` ));
      return match ? decodeURIComponent(match[1]) : null;
    },
    setItem(key: string, value: string): void {
      document.cookie = `${key}=${encodeURIComponent(value)}; domain=${domain}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
    },
    removeItem(key: string): void {
      document.cookie = `${key}=; domain=${domain}; path=/; max-age=0`;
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
