import {ArrowRight, Lock, User, UserPlus} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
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
      <motion.div
        initial={{opacity: 0, y: 14}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.32, ease: [0.16, 1, 0.3, 1]}}
        className="w-full max-w-[390px]"
      >
        <div className="mb-6 flex justify-center">
          <img
            src={SOLARIS_LOGO_URL}
            alt="Solaris"
            draggable={false}
            className="h-14 w-auto object-contain drop-shadow-[0_0_20px_rgba(16,185,129,0.16)] select-none sm:h-16"
          />
        </div>

        <div className="solaris-panel rounded-2xl p-6">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-white/[0.08] bg-black/55 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError(null);
              }}
              className={`rounded-full py-2 text-xs font-semibold transition-colors ${
                mode === 'signin'
                  ? 'bg-emerald-500 text-black'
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
              className={`rounded-full py-2 text-xs font-semibold transition-colors ${
                mode === 'register'
                  ? 'bg-emerald-500 text-black'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <AnimatePresence initial={false} mode="popLayout">
              {mode === 'register' && (
                <motion.div
                  key="display-name-field"
                  initial={{opacity: 0, height: 0}}
                  animate={{opacity: 1, height: 'auto'}}
                  exit={{opacity: 0, height: 0}}
                  transition={{duration: 0.2}}
                  className="overflow-hidden"
                >
                  <label className="mb-1.5 block pl-2 text-xs font-medium text-zinc-300">
                    Display name
                  </label>
                  <div className="flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 focus-within:border-emerald-400/50">
                    <User className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="text"
                      required={mode === 'register'}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Display name"
                      maxLength={40}
                      className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="mb-1.5 block pl-2 text-xs font-medium text-zinc-300">
                Username
              </label>
              <div className="flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 focus-within:border-emerald-400/50">
                <User className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="username"
                  autoComplete="username"
                  className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block pl-2 text-xs font-medium text-zinc-300">
                Password
              </label>
              <div className="flex items-center gap-2.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 focus-within:border-emerald-400/50">
                <Lock className="h-4 w-4 shrink-0 text-zinc-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={
                    mode === 'register' ? 'new-password' : 'current-password'
                  }
                  className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500 py-3 text-sm font-semibold text-black transition-colors hover:bg-emerald-400 disabled:opacity-60"
            >
              {mode === 'register' ? (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>{submitting ? 'Creating account...' : 'Create account'}</span>
                </>
              ) : (
                <>
                  <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
