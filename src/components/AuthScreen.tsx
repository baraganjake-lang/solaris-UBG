import {ArrowRight} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {AuthUser} from '../types';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: AuthUser) => void;
}

const SOLARIS_LOGO_URL =
  '/assets/aistudio/image_af2c75f8-removebg-preview_af27ef64.png';

export function AuthScreen({onAuthenticated}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'register'
          ? {displayName, username, password}
          : {username, password};

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not complete request');
        setSubmitting(false);
        return;
      }

      onAuthenticated(data.token, data.user);
    } catch {
      setError('Unable to reach server. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative z-10 flex h-full w-full items-center justify-center px-5 py-8">
      <div className="w-full max-w-[380px]">
        <div className="mb-3 flex justify-center">
          <img
            src={SOLARIS_LOGO_URL}
            alt="Solaris"
            draggable={false}
            className="-my-4 h-32 w-auto object-contain select-none sm:h-36"
          />
        </div>

        <div className="rounded-xl border border-white/[0.09] bg-[#0a0c0b]/95 p-6">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-black/50 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'signin'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-white text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Display name"
                  maxLength={40}
                  className="w-full rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="username"
                autoComplete="username"
                className="w-full rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-zinc-400">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
                className="w-full rounded-lg border border-white/[0.1] bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2.5 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-60"
            >
              <span>
                {mode === 'register'
                  ? submitting
                    ? 'Creating account...'
                    : 'Create account'
                  : submitting
                    ? 'Signing in...'
                    : 'Sign in'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
