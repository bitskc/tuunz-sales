/**
 * AuthCallbackPage — landing page for Supabase PKCE magic-link redirects.
 *
 * Why a dedicated route?
 * ─────────────────────
 * Supabase uses navigator.locks (Web Locks API) internally, which always
 * yields to the event loop (`await Promise.resolve()`) before acquiring the
 * lock. If emailRedirectTo points to the app root ("/"), React Router's
 * `<Navigate replace>` fires during the synchronous initial render and
 * calls history.replaceState, stripping `?code=xxx` from the URL *before*
 * Supabase reads it. The code exchange never happens and the user appears
 * logged out.
 *
 * This page has no <Navigate> child, so the URL — and the `?code=` query
 * param — is preserved until Supabase's async lock resolves and the exchange
 * completes.
 *
 * Flow
 * ────
 * 1. User lands on /auth/callback?code=xxx
 * 2. This component captures (and immediately clears) the stored return URL
 *    from localStorage — before the SIGNED_IN onAuthStateChange fires.
 * 3. We show a spinner while `authReady` is false (exchange in progress).
 * 4a. Exchange succeeds → `authReady && user` → navigate to captured return
 *     URL, or to the default route if none was stored.
 * 4b. Exchange fails (expired link, reused link, etc.) → `authReady && !user`
 *     → show an error with a link back home.
 */

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useIdentity, RETURN_URL_KEY } from '../identity';

const DEFAULT_ROUTE = window.location.hostname.startsWith('events') ? '/events' : '/table';

export default function AuthCallbackPage() {
  const { authReady, user } = useIdentity();
  const navigate = useNavigate();
  // Capture the return URL synchronously on first render, before
  // onAuthStateChange fires and clears it from localStorage.
  const returnUrlRef = useRef<string | null>(null);
  const captured = useRef(false);

  if (!captured.current) {
    captured.current = true;
    try {
      const stored = localStorage.getItem(RETURN_URL_KEY);
      if (stored) {
        returnUrlRef.current = stored;
        localStorage.removeItem(RETURN_URL_KEY);
      }
    } catch (_) {}
  }

  useEffect(() => {
    if (!authReady) return;
    if (user) {
      navigate(returnUrlRef.current ?? DEFAULT_ROUTE, { replace: true });
    }
  }, [authReady, user, navigate]);

  if (authReady && !user) {
    const params = new URLSearchParams(window.location.search);
    const detail = params.get('error_description') || params.get('error');
    return (
      <main className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8 text-center">
        <p className="text-zinc-800 font-medium text-base">Sign-in link expired or invalid.</p>
        {detail && (
          <p className="text-zinc-500 text-sm max-w-sm">{detail}</p>
        )}
        <p className="text-zinc-500 text-sm">Please request a new sign-in link and try again.</p>
        <a href="/" className="mt-2 text-indigo-600 text-sm underline underline-offset-2">
          Return to home
        </a>
      </main>
    );
  }

  return (
    <main
      className="flex items-center justify-center min-h-[60vh] gap-3"
      aria-live="polite"
      aria-label="Signing you in"
    >
      <Loader2 className="w-6 h-6 animate-spin text-zinc-400" aria-hidden="true" />
      <span className="text-zinc-500 text-sm">Signing you in\u2026</span>
    </main>
  );
}
