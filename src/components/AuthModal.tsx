import React, { useEffect, useRef, useState } from 'react';
import { X, Loader2, Mail, Lock, ArrowRight } from 'lucide-react';
import { supabase } from '../supabase';
import { useFocusTrap } from '../hooks/useFocusTrap';

type PasswordTab = 'signin' | 'signup';

interface Props {
  onClose: () => void;
  prefillEmail?: string;
  message?: string;
}

export default function AuthModal({ onClose, prefillEmail = '', message }: Props) {
  const [email, setEmail] = useState(prefillEmail);
  const [usePassword, setUsePassword] = useState(false);
  const [passwordTab, setPasswordTab] = useState<PasswordTab>('signin');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [magicSent, setMagicSent] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(dialogRef);

  // Escape key + scroll lock
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading) onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose, loading]);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true, emailRedirectTo: window.location.origin },
      });
      if (err) throw err;
      setMagicSent(true);
    } catch (err: any) {
      setError(err.message || 'Failed to send magic link.');
    } finally {
      setLoading(false);
    }
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (passwordTab === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const emailField = (
    <div>
      <label htmlFor="auth-email" className="block text-sm font-medium text-zinc-700 mb-1">
        Email
      </label>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
        <input
          id="auth-email"
          type="email"
          required
          autoComplete="email"
          autoFocus={!usePassword}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="pl-9 w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-900"
          placeholder="you@example.com"
        />
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-zinc-100">
          <img src="/Tuunz_with_excla.avif" alt="Tuunz" id="auth-modal-title" className="h-7 w-auto" />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {message && (
          <div className="px-6 pt-4 pb-2">
            <p className="text-sm text-zinc-600 text-center">{message}</p>
          </div>
        )}

        {magicSent ? (
          <div className="p-6 text-center">
            <Mail className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-900 mb-1">Check your email</p>
            <p className="text-sm text-zinc-500">
              We sent a sign-in link to <span className="font-medium">{email}</span>. Click it to sign in — no password needed.
            </p>
            <button
              type="button"
              onClick={() => { setMagicSent(false); setError(''); }}
              className="mt-4 text-xs text-zinc-500 underline"
            >
              Use a different method
            </button>
          </div>
        ) : usePassword ? (
          <>
            <div role="tablist" className="flex border-b border-zinc-100">
              <button
                type="button"
                role="tab"
                aria-selected={passwordTab === 'signin'}
                onClick={() => { setPasswordTab('signin'); setError(''); }}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${passwordTab === 'signin' ? 'text-zinc-900 border-b-2 border-zinc-900 -mb-px' : 'text-zinc-500 hover:text-zinc-700'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={passwordTab === 'signup'}
                onClick={() => { setPasswordTab('signup'); setError(''); }}
                className={`flex-1 py-3 text-sm font-medium transition-colors ${passwordTab === 'signup' ? 'text-zinc-900 border-b-2 border-zinc-900 -mb-px' : 'text-zinc-500 hover:text-zinc-700'}`}
              >
                Sign Up
              </button>
            </div>
            <form onSubmit={handlePassword} className="p-6 space-y-4">
              {error && (
                <p role="alert" aria-live="assertive" className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{error}</p>
              )}
              {emailField}
              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-zinc-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    autoComplete={passwordTab === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder={passwordTab === 'signup' ? 'At least 6 characters' : '••••••••'}
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-zinc-900 text-white py-2.5 px-4 rounded-md text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Signing in…</span></>
                  : <>{passwordTab === 'signin' ? 'Sign In' : 'Create Account'}<ArrowRight className="w-4 h-4" /></>}
              </button>
              <button
                type="button"
                onClick={() => { setUsePassword(false); setError(''); setPassword(''); }}
                className="w-full text-xs text-zinc-500 hover:text-zinc-700 underline"
              >
                Use magic link instead
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleMagicLink} className="p-6 space-y-4">
            {error && (
              <p role="alert" aria-live="assertive" className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-md">{error}</p>
            )}
            {emailField}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-zinc-900 text-white py-2.5 px-4 rounded-md text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading
                ? <><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /><span className="sr-only">Sending…</span></>
                : <><Mail className="w-4 h-4" />Send sign-in link</>}
            </button>
            <button
              type="button"
              onClick={() => { setUsePassword(true); setError(''); }}
              className="w-full text-xs text-zinc-500 hover:text-zinc-700 underline"
            >
              Use password instead
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
