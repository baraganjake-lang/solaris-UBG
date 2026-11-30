import Hyperbeam, {type HyperbeamEmbed} from '@hyperbeam/web';
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Maximize2,
  Power,
  RotateCw,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {HyperbeamSessionInfo} from '../types';

interface HyperbeamViewProps {
  authToken: string;
}

const QUICK_SITES = [
  {label: 'Google', url: 'https://www.google.com'},
  {label: 'YouTube', url: 'https://www.youtube.com'},
  {label: 'Wikipedia', url: 'https://www.wikipedia.org'},
  {label: 'GitHub', url: 'https://github.com'},
];

export function HyperbeamView({authToken}: HyperbeamViewProps) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [session, setSession] = useState<HyperbeamSessionInfo | null>(null);
  const [startUrl, setStartUrl] = useState('https://www.google.com');
  const [addressInput, setAddressInput] = useState('https://www.google.com');
  const [darkMode, setDarkMode] = useState(true);
  const [ublock, setUblock] = useState(true);
  const [launching, setLaunching] = useState(false);
  const [terminating, setTerminating] = useState(false);
  const [connState, setConnState] = useState<
    'idle' | 'connecting' | 'playing' | 'reconnecting' | 'failed'
  >('idle');
  const [volume, setVolume] = useState(0.7);
  const [muted, setMuted] = useState(false);
  const [warningText, setWarningText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hbRef = useRef<HyperbeamEmbed | null>(null);

  const destroyClient = useCallback(() => {
    if (hbRef.current) {
      try {
        hbRef.current.destroy();
      } catch {
        // ignore cleanup failure
      }
      hbRef.current = null;
    }
    if (containerRef.current) {
      containerRef.current.innerHTML = '';
    }
  }, []);

  const loadExistingSession = useCallback(async () => {
    try {
      const res = await fetch('/api/vm/session', {
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = await res.json();
      setConfigured(Boolean(data?.configured));
      if (res.ok && data?.session) {
        setSession(data.session);
        setAddressInput(data.session.startUrl || 'https://www.google.com');
      }
    } catch {
      setError('Could not check VM status.');
    }
  }, [authToken]);

  useEffect(() => {
    loadExistingSession();
    return () => {
      destroyClient();
    };
  }, [loadExistingSession, destroyClient]);

  useEffect(() => {
    if (!session || !containerRef.current) return;
    let cancelled = false;

    destroyClient();
    setConnState('connecting');
    setWarningText(null);

    Hyperbeam(containerRef.current, session.embedUrl, {
      adminToken: session.adminToken,
      delegateKeyboard: true,
      volume: muted ? 0 : volume,
      onConnectionStateChange: (e) => {
        if (!cancelled) {
          setConnState(e.state);
        }
      },
      onCloseWarning: (e) => {
        if (!cancelled) {
          setWarningText(
            e.type === 'inactive'
              ? 'Session will close soon due to inactivity.'
              : 'Session is approaching its maximum duration.',
          );
        }
      },
      onDisconnect: (e) => {
        if (cancelled) return;
        destroyClient();
        setSession(null);
        setConnState('idle');
        if (e.type !== 'request') {
          setError(`VM disconnected (${e.type}).`);
        }
      },
    })
      .then((hb) => {
        if (cancelled) {
          hb.destroy();
          return;
        }
        hbRef.current = hb;
        setConnState('playing');
      })
      .catch((err) => {
        if (cancelled) return;
        setConnState('failed');
        setError(
          err instanceof Error ? err.message : 'Could not connect to VM.',
        );
      });

    return () => {
      cancelled = true;
      destroyClient();
    };
  }, [session?.sessionId, session?.embedUrl, session?.adminToken, destroyClient]);

  useEffect(() => {
    if (hbRef.current) {
      hbRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const handleLaunch = async (forceNew = false, overrideUrl?: string) => {
    setError(null);
    setWarningText(null);
    setLaunching(true);
    const chosenUrl = (overrideUrl || startUrl).trim() || 'https://www.google.com';
    const normalizedUrl = /^https?:\/\//i.test(chosenUrl)
      ? chosenUrl
      : `https://${chosenUrl}`;

    try {
      const res = await fetch('/api/vm/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          startUrl: normalizedUrl,
          dark: darkMode,
          ublock,
          forceNew,
        }),
      });
      const data = await res.json();
      if (typeof data?.configured === 'boolean') {
        setConfigured(data.configured);
      }
      if (!res.ok || !data?.session) {
        throw new Error(data?.error || 'Could not start VM.');
      }
      setSession(data.session);
      setAddressInput(data.session.startUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start VM.');
    } finally {
      setLaunching(false);
    }
  };

  const handleEndSession = async () => {
    setTerminating(true);
    setError(null);
    setWarningText(null);
    destroyClient();
    try {
      await fetch('/api/vm/session', {
        method: 'DELETE',
        headers: {Authorization: `Bearer ${authToken}`},
      });
    } finally {
      setSession(null);
      setConnState('idle');
      setTerminating(false);
    }
  };

  const handleNavigate = async (e: FormEvent) => {
    e.preventDefault();
    const raw = addressInput.trim();
    if (!raw || !hbRef.current) return;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setAddressInput(url);
    try {
      await hbRef.current.tabs.update({url});
    } catch {
      setError('Could not navigate VM tab to that URL.');
    }
  };

  const handleIdleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleLaunch(false, startUrl);
  };

  const handleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageRef.current.requestFullscreen().catch(() => {});
    }
  };

  return (
    <div className="flex h-full w-full flex-col p-3 pt-16 sm:p-5 sm:pt-16 md:pt-5">
      <div
        ref={stageRef}
        className="solaris-panel flex flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.09]"
      >
        {/* Integrated browser window bar */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-white/[0.08] bg-[#070b09] px-3.5 py-2.5 pr-4 md:pr-52">
          <div className="flex items-center gap-2 pr-1">
            <span
              className={`h-2 w-2 rounded-full ${
                connState === 'playing'
                  ? 'bg-emerald-400'
                  : connState === 'connecting' || connState === 'reconnecting'
                    ? 'bg-amber-400'
                    : 'bg-zinc-600'
              }`}
            />
            <span className="text-xs font-semibold tracking-tight text-white">
              VM
            </span>
          </div>

          {session ? (
            <>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  title="Back"
                  onClick={() => hbRef.current?.tabs.goBack().catch(() => {})}
                  className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Forward"
                  onClick={() => hbRef.current?.tabs.goForward().catch(() => {})}
                  className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Reload"
                  onClick={() => hbRef.current?.tabs.reload().catch(() => {})}
                  className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
              </div>

              <form
                onSubmit={handleNavigate}
                className="flex min-w-[160px] flex-1 items-center gap-2 rounded-lg border border-white/[0.08] bg-black/55 px-3 py-1.5 focus-within:border-emerald-400/45"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <input
                  type="text"
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="Enter URL..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-md bg-white/[0.1] px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-emerald-500 hover:text-black"
                >
                  Go
                </button>
              </form>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={muted ? 'Unmute VM' : 'Mute VM'}
                  onClick={() => setMuted((m) => !m)}
                  className="rounded-lg p-1.5 text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="solaris-range hidden w-16 lg:block"
                />
                <button
                  type="button"
                  title="Fullscreen"
                  onClick={handleFullscreen}
                  className="rounded-lg p-1.5 text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={launching}
                  onClick={() => handleLaunch(true)}
                  className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11.5px] font-medium text-zinc-200 hover:bg-white/[0.1] disabled:opacity-50"
                >
                  New
                </button>
                <button
                  type="button"
                  disabled={terminating}
                  onClick={handleEndSession}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-400/25 bg-red-500/10 px-2.5 py-1 text-[11.5px] font-medium text-red-200 hover:bg-red-500/20 disabled:opacity-50"
                >
                  <Power className="h-3 w-3" />
                  <span>{terminating ? 'Ending...' : 'End'}</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <form
                onSubmit={handleIdleSubmit}
                className="flex min-w-[160px] flex-1 items-center gap-2 rounded-lg border border-white/[0.08] bg-black/55 px-3 py-1.5 focus-within:border-emerald-400/45"
              >
                <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                <input
                  type="text"
                  value={startUrl}
                  onChange={(e) => setStartUrl(e.target.value)}
                  placeholder="https://www.google.com"
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                />
              </form>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDarkMode((v) => !v)}
                  className={`rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    darkMode
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  Dark UI
                </button>
                <button
                  type="button"
                  onClick={() => setUblock((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                    ublock
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  <span>uBlock</span>
                </button>
                <button
                  type="button"
                  disabled={launching}
                  onClick={() => handleLaunch(false)}
                  className="rounded-lg bg-emerald-500 px-3.5 py-1 text-[11.5px] font-semibold text-black transition-colors hover:bg-emerald-400 disabled:opacity-50"
                >
                  {launching ? 'Starting...' : 'Launch VM'}
                </button>
              </div>
            </>
          )}
        </div>

        {(error || warningText) && (
          <div className="border-b border-white/[0.06] bg-black/50 px-4 py-2 text-xs">
            {error && <div className="text-red-300">{error}</div>}
            {warningText && <div className="text-zinc-300">{warningText}</div>}
          </div>
        )}

        {/* Viewport Surface */}
        {!session ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-[#040605]/85 px-6 text-center">
            <div className="max-w-md space-y-5">
              <div className="space-y-1">
                <div className="text-sm font-medium text-zinc-200">
                  Remote Chromium session
                </div>
                <p className="text-xs text-zinc-500">
                  Pick a quick destination or enter any URL in the address bar above.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {QUICK_SITES.map((site) => (
                  <button
                    key={site.url}
                    type="button"
                    disabled={launching}
                    onClick={() => {
                      setStartUrl(site.url);
                      handleLaunch(false, site.url);
                    }}
                    className="rounded-lg border border-white/[0.09] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-emerald-500/35 hover:bg-emerald-500/15 hover:text-white disabled:opacity-50"
                  >
                    {site.label}
                  </button>
                ))}
              </div>

              {configured === false && (
                <div className="rounded-xl border border-white/[0.08] bg-black/50 px-4 py-3 text-xs leading-relaxed text-zinc-400">
                  Add{' '}
                  <span className="font-mono-tabular font-semibold text-zinc-200">
                    HYPERBEAM_API_KEY
                  </span>{' '}
                  in your project Secrets panel to start live sessions.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="relative flex-1 bg-black">
            <div ref={containerRef} className="h-full w-full" />
            {connState === 'connecting' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/70 text-xs font-medium text-zinc-300">
                Connecting to VM...
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
