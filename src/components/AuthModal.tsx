import React, { useState } from 'react';
import { X, Loader2, Mail, Lock, ArrowRight } from 'lucide-react';
import { supabase } from '../supabase';

type Tab = 'signin' | 'signup';

interface Props {
  onClose: () => void;
}

export default function AuthModal({ onClose }: Props) {
  const [tab, setTab] = useState<Tab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [magicSent, setMagicSent] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onClose();
      } else {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleMagicLink = async () => {
    if (!email) {
      setError('Enter your email address above first.');
      return;
    }
    setError('');
    setMagicLoading(true);
    try {
      const { error: err } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (err) throw err;
      setMagicSent(true);
    } catch (err: any) {
      setError(err.message || 'Failed to send magic link.');
    } finally {
      setMagicLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-zinc-100">
          <img src="/Tuunz_with_excla.avif" alt="Tuunz" className="h-7 w-auto" />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex border-b border-zinc-100">
          <button
            type="button"
            onClick={() => { setTab('signin'); setError(''); setMagicSent(false); }}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === 'signin' ? 'text-zinc-900 border-b-2 border-zinc-900 -mb-px' : 'text-zinc-500 hover:text-zinc-700'}`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setTab('signup'); setError(''); setMagicSent(false); }}
            className={`flex-1 py-3 text-sm font-medium transition-colors ${tab === 'signup' ? 'text-zinc-900 border-b-2 border-zinc-900 -mb-px' : 'text-zinc-500 hover:text-zinc-700'}`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 px-3 py-2 rounded-md">
              {error}
            </p>
          )}

          {magicSent ? (
            <div className="text-center py-4">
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
          ) : (
            <>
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
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9 w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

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
                    autoComplete={tab === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 w-full border border-zinc-300 rounded-md py-2 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder={tab === 'signup' ? 'At least 6 characters' : '••••••••'}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-zinc-900 text-white py-2.5 px-4 rounded-md text-sm font-medium hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {tab === 'signin' ? 'Sign In' : 'Create Account'}
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {tab === 'signin' && (
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-zinc-200" />
                  </div>
                  <div className="relative flex justify-center text-xs text-zinc-400 bg-white px-2">
                    or
                  </div>
                </div>
              )}

              {tab === 'signin' && (
                <button
                  type="button"
                  onClick={handleMagicLink}
                  disabled={magicLoading}
                  className="w-full flex items-center justify-center gap-2 border border-zinc-300 text-zinc-700 py-2.5 px-4 rounded-md text-sm font-medium hover:bg-zinc-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {magicLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Mail className="w-4 h-4" />
                      Send magic link
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  );
}
