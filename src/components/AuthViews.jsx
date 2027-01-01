import React, { useState } from 'react';
import { Film, Shield, CheckCircle2, ArrowLeft } from 'lucide-react';
import { authApi, setToken } from '../services/api';

/* 11 • REGISTER, 12 • LOGIN, 13 • FORGOT PASSWORD, 26 • ADMIN LOGIN */
export function AuthView({ mode, initialResetToken = '', onClearResetToken, onSuccessAuth, navigate }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState(initialResetToken ? 'confirm' : 'request'); // 'request' | 'confirm'
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    setSubmitting(true);

    try {
      if (mode === 'forgot-password') {
        if (step === 'request') {
          const res = await authApi.forgotPassword({ email });
          setStatusMessage(res.message);
          setStep('confirm');
        } else {
          const res = await authApi.resetPassword({ token: resetToken, newPassword });
          setStatusMessage(res.message);
          setStep('request');
          setResetToken('');
          setNewPassword('');
          if (onClearResetToken) onClearResetToken();
          navigate('login');
        }
        return;
      }

      if (mode === 'register') {
        const res = await authApi.register({ name, email, password });
        setToken(res.token);
        onSuccessAuth(res.user);
        return;
      }

      // Login (handles both 'login' and 'admin-login')
      const res = await authApi.login({ email, password });
      const role = res.user?.role;
      const isStaffOrAdmin = role === 'admin' || role === 'moderator';

      if (mode === 'admin-login' && !isStaffOrAdmin) {
        setToken('');
        throw new Error('This account does not have staff or admin access.');
      }

      setToken(res.token);
      onSuccessAuth(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="rounded-2xl border border-[#252a3a] bg-[#171b26] p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div
            className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl ${
              mode === 'admin-login'
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-[#e50914] text-white'
            }`}
          >
            {mode === 'admin-login' ? (
              <Shield className="h-6 w-6" />
            ) : (
              <Film className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-white">
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Create CineBook Account'}
            {mode === 'forgot-password' && 'Reset Password'}
            {mode === 'admin-login' && 'Staff & Admin Portal'}
          </h1>
          <p className="text-xs text-slate-400">
            {mode === 'login' && 'Sign in to manage tickets, profile, and reports'}
            {mode === 'register' && 'Join CineBook for instant QR tickets & member perks'}
            {mode === 'forgot-password' && 'Generate a reset token and set a new password'}
            {mode === 'admin-login' && 'Authorized cinema operations & user management'}
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Full Name
              </label>
              <input
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </div>
          )}

          {(mode !== 'forgot-password' || step === 'request') && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Email Address
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={mode === 'admin-login' ? 'owner@cinebook.com' : 'you@example.com'}
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
            </div>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'admin-login') && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Password
              </label>
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
              />
              {mode === 'login' && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('request');
                      setStatusMessage('');
                      setError('');
                      navigate('forgot-password');
                    }}
                    className="text-xs font-medium text-slate-400 transition hover:text-white hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'forgot-password' && step === 'confirm' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Reset Token
                </label>
                <input
                  required
                  type="text"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 font-mono text-xs text-white focus:border-[#e50914] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  New Password
                </label>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 characters)"
                  className="w-full rounded-lg border border-[#252a3a] bg-[#12151e] px-3.5 py-2.5 text-sm text-white focus:border-[#e50914] focus:outline-none"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#e50914] py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-[#f40612] disabled:opacity-50"
          >
            {submitting && 'Please wait...'}
            {!submitting && mode === 'login' && 'Sign In'}
            {!submitting && mode === 'register' && 'Create Account'}
            {!submitting && mode === 'forgot-password' && step === 'request' && 'Request Reset Token'}
            {!submitting && mode === 'forgot-password' && step === 'confirm' && 'Reset Password'}
            {!submitting && mode === 'admin-login' && 'Access Dashboard'}
          </button>
        </form>

        <div className="border-t border-[#252a3a] pt-4 text-center text-xs text-slate-400">
          {mode === 'login' && (
            <>
              New to CineBook?{' '}
              <button
                type="button"
                onClick={() => navigate('register')}
                className="font-bold text-white hover:underline"
              >
                Create Account
              </button>
            </>
          )}
          {mode === 'register' && (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('login')}
                className="font-bold text-white hover:underline"
              >
                Sign In
              </button>
            </>
          )}
          {(mode === 'forgot-password' || mode === 'admin-login') && (
            <button
              type="button"
              onClick={() => navigate('login')}
              className="inline-flex items-center gap-1 font-bold text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Customer Login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}