import Hyperbeam, {type HyperbeamEmbed} from '@hyperbeam/web';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Globe,
  Maximize2,
  Power,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {HyperbeamSessionInfo} from '../types';

interface HyperbeamViewProps {
  authToken: string;
}

const BOOKMARKS = [
  {label: 'Google', host: 'google.com', url: 'https://www.google.com'},
  {label: 'YouTube', host: 'youtube.com', url: 'https://www.youtube.com'},
  {label: 'Wikipedia', host: 'wikipedia.org', url: 'https://www.wikipedia.org'},
  {label: 'GitHub', host: 'github.com', url: 'https://github.com'},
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

  useEffect(() => {
    if (!session) return;
    const id = window.setInterval(() => {
      fetch('/api/vm/heartbeat', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      }).catch(() => {});
    }, 30_000);
    return () => window.clearInterval(id);
  }, [session?.sessionId, authToken]);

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
    <div
      ref={stageRef}
      className="flex h-full w-full flex-col bg-[#080a09] pt-14 md:pt-0"
    >
      {/* Browser Bar (shown when active) */}
      {session && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] bg-[#080a09] px-3 py-2">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Back"
              aria-label="Back"
              onClick={() => hbRef.current?.tabs.goBack().catch(() => {})}
              className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Forward"
              aria-label="Forward"
              onClick={() => hbRef.current?.tabs.goForward().catch(() => {})}
              className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Reload"
              aria-label="Reload"
              onClick={() => hbRef.current?.tabs.reload().catch(() => {})}
              className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <form
            onSubmit={handleNavigate}
            className="flex min-w-[160px] flex-1 items-center gap-2 rounded-md border border-white/[0.09] bg-black/50 px-3 py-1.5 focus-within:border-white/30"
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              placeholder="Enter URL"
              className="w-full bg-transparent text-xs text-white placeholder:text-zinc-600 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-white/[0.09] px-2 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-white hover:text-black"
            >
              Go
            </button>
          </form>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label={muted ? 'Unmute VM' : 'Mute VM'}
              onClick={() => setMuted((m) => !m)}
              className="rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-white/[0.07] hover:text-white"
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
              aria-label="Fullscreen"
              onClick={handleFullscreen}
              className="rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={launching}
              onClick={() => handleLaunch(true)}
              className="rounded-md border border-white/[0.09] bg-white/[0.03] px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
            >
              New
            </button>
            <button
              type="button"
              disabled={terminating}
              onClick={handleEndSession}
              className="inline-flex items-center gap-1 rounded-md border border-red-400/25 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-200 hover:bg-red-500/20 disabled:opacity-50"
            >
              <Power className="h-3 w-3" />
              <span>{terminating ? 'Ending...' : 'End'}</span>
            </button>
          </div>
        </div>
      )}

      {(error || warningText) && (
        <div className="border-b border-white/[0.06] bg-black/50 px-4 py-2 text-xs">
          {error && <div className="text-red-300">{error}</div>}
          {warningText && <div className="text-zinc-300">{warningText}</div>}
        </div>
      )}

      {/* Viewport */}
      {!session ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6">
          <div className="w-full max-w-lg space-y-6">
            <div>
              <h1 className="text-lg font-semibold text-white">Browser VM</h1>
              <p className="mt-1 text-xs text-zinc-400">
                Open a remote browser session at any URL.
              </p>
            </div>

            <form onSubmit={handleIdleSubmit} className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-white/[0.1] bg-black/50 px-3.5 py-2.5 focus-within:border-white/35">
                  <Globe className="h-4 w-4 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={startUrl}
                    onChange={(e) => setStartUrl(e.target.value)}
                    placeholder="https://www.google.com"
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-600 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={launching}
                  className="rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 disabled:opacity-50"
                >
                  {launching ? 'Starting...' : 'Open'}
                </button>
              </div>

              <div className="flex items-center gap-5 text-xs text-zinc-400">
                <label className="flex cursor-pointer items-center gap-2 hover:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={darkMode}
                    onChange={(e) => setDarkMode(e.target.checked)}
                    className="h-3.5 w-3.5 accent-white"
                  />
                  <span>Dark appearance</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2 hover:text-zinc-200">
                  <input
                    type="checkbox"
                    checked={ublock}
                    onChange={(e) => setUblock(e.target.checked)}
                    className="h-3.5 w-3.5 accent-white"
                  />
                  <span>uBlock Origin</span>
                </label>
              </div>
            </form>

            <div className="border-t border-white/[0.08] pt-5">
              <div className="mb-2.5 text-xs text-zinc-500">Quick links</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {BOOKMARKS.map((site) => (
                  <button
                    key={site.url}
                    type="button"
                    disabled={launching}
                    onClick={() => {
                      setStartUrl(site.url);
                      handleLaunch(false, site.url);
                    }}
                    className="group flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-left transition-colors hover:border-white/[0.18] hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
                        {site.label}
                      </div>
                      <div className="truncate text-[11px] text-zinc-500">
                        {site.host}
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                  </button>
                ))}
              </div>
            </div>

            {configured === false && (
              <div className="text-xs text-zinc-500">
                Browser VM service is currently unavailable.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="relative flex-1 bg-black">
          <div ref={containerRef} className="h-full w-full" />
          {connState === 'connecting' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/75 text-xs text-zinc-300">
              Connecting...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
