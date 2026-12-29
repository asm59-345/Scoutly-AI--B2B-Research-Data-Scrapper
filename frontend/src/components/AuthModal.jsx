import React, { useState, useEffect } from 'react';
import { X, Mail, Lock, User, AlertTriangle } from 'lucide-react';
import { apiFetch } from '../api/client';

export default function AuthModal({ isOpen, onClose, onAuthenticated }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [providers, setProviders] = useState({ email: true, google: false, linkedin: false, github: false });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      apiFetch('/api/v1/auth/providers').then(setProviders).catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const payload = mode === 'login' ? { email, password } : { email, password, full_name: fullName };
      const data = await apiFetch(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem('scoutly_auth_token', data.token);
      onAuthenticated(data.user, data.token);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const triggerOAuth = async (provider) => {
    setError('');
    try {
      const data = await apiFetch(`/api/v1/auth/oauth/${provider}`);
      if (data.authorize_url) window.location.href = data.authorize_url;
    } catch (err) {
      setError(err.message || `${provider} sign-in is not configured yet.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-[#273449] bg-white dark:bg-[#111827] p-6 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold">{mode === 'login' ? 'Sign in to Scoutly AI' : 'Create your account'}</h2>
            <p className="text-sm text-slate-500 dark:text-[#94A3B8] mt-0.5">Required to launch scraping jobs and save personal dashboards.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* OAuth Providers */}
        <div className="grid grid-cols-3 gap-2 text-xs font-medium">
          {[
            { id: 'google', label: 'Google' },
            { id: 'linkedin', label: 'LinkedIn' },
            { id: 'github', label: 'GitHub' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => triggerOAuth(p.id)}
              title={providers[p.id] ? `Continue with ${p.label}` : `${p.label} OAuth requires backend env key`}
              className="py-2.5 px-2 rounded-lg border border-slate-200 dark:border-[#273449] hover:bg-slate-50 dark:hover:bg-[#182235] transition flex items-center justify-center space-x-1"
            >
              <span>{p.label}</span>
              {!providers[p.id] && <span className="text-[10px] text-slate-400">· env</span>}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#273449]" />
          <span>or with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-[#273449]" />
        </div>

        <form onSubmit={submit} className="space-y-3 text-sm">
          {mode === 'register' && (
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full name"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
              />
            </div>
          )}
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work email"
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
            />
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-50 dark:bg-[#182235] border border-slate-200 dark:border-[#273449]"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300 flex items-start space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#635BDB] dark:bg-[#7567F8] hover:bg-[#6655E8] disabled:opacity-50 text-white font-medium text-sm"
          >
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-500 dark:text-[#94A3B8]">
          {mode === 'login' ? 'New to Scoutly AI? ' : 'Already have an account? '}
          <button
            type="button"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}
            className="font-semibold text-[#635BDB] dark:text-[#7567F8] hover:underline"
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
