import {
  ArrowLeft,
  ExternalLink,
  Home,
  Loader2,
  Lock,
  RotateCw,
  Search,
} from 'lucide-react';
import {FormEvent, useEffect, useState} from 'react';
import {SolarisSettings} from '../types';
import {encodeWithScramjet} from '../utils/scramjet';

interface BrowseViewProps {
  initialQuery: string;
  initialUrl?: string;
  settings: SolarisSettings;
  onBackHome: () => void;
  onNavigateQuery: (queryOrUrl: string) => void;
}

function isProbableUrl(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(trimmed)
  );
}

function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function buildSearchUrl(
  query: string,
  engine: SolarisSettings['searchEngine'],
): string {
  const encoded = encodeURIComponent(query);
  switch (engine) {
    case 'duckduckgo':
      return `https://duckduckgo.com/?q=${encoded}`;
    case 'bing':
      return `https://www.bing.com/search?q=${encoded}`;
    case 'google':
    default:
      return `https://www.google.com/search?q=${encoded}`;
  }
}

export function BrowseView({
  initialQuery,
  initialUrl,
  settings,
  onBackHome,
  onNavigateQuery,
}: BrowseViewProps) {
  const rawTarget = (initialUrl || initialQuery || '').trim();
  const [address, setAddress] = useState(rawTarget);
  const [iframeKey, setIframeKey] = useState(0);
  const [proxiedUrl, setProxiedUrl] = useState<string | null>(null);
  const [loadingProxy, setLoadingProxy] = useState(false);
  const [proxyError, setProxyError] = useState<string | null>(null);

  const isUrl = initialUrl ? true : isProbableUrl(initialQuery);
  const resolvedUrl = rawTarget
    ? initialUrl
      ? normalizeUrl(initialUrl)
      : isUrl
        ? normalizeUrl(initialQuery)
        : buildSearchUrl(initialQuery, settings.searchEngine)
    : '';

  useEffect(() => {
    setAddress(initialUrl || initialQuery || '');
  }, [initialUrl, initialQuery]);

  useEffect(() => {
    let cancelled = false;

    if (!resolvedUrl) {
      setProxiedUrl(null);
      setLoadingProxy(false);
      setProxyError(null);
      return;
    }

    setLoadingProxy(true);
    setProxyError(null);

    encodeWithScramjet(resolvedUrl)
      .then((encoded) => {
        if (!cancelled) {
          setProxiedUrl(encoded);
          setLoadingProxy(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setProxyError(
            err instanceof Error
              ? err.message
              : 'Failed to initialize Scramjet proxy.',
          );
          setLoadingProxy(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedUrl]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = address.trim();
    if (!next) return;
    if (next === rawTarget) {
      setIframeKey((k) => k + 1);
      return;
    }
    onNavigateQuery(next);
  };

  const quickDestinations = [
    {label: 'YouTube', url: 'https://www.youtube.com'},
    {label: 'Wikipedia', url: 'https://en.wikipedia.org'},
    {label: 'GitHub', url: 'https://github.com'},
    {label: 'SoundCloud', url: 'https://soundcloud.com'},
  ];

  return (
    <div className="flex h-full w-full flex-col bg-[#080a09]/92 pt-14 md:pt-0">
      <div className="flex items-center gap-1.5 border-b border-white/[0.08] bg-[#070908] px-3 py-2.5">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to Home"
          title="Back to Home"
          className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Solaris Home"
          title="Home"
          className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <Home className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setIframeKey((k) => k + 1)}
          aria-label="Reload page"
          title="Reload"
          className="rounded-md p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-lg border border-white/[0.09] bg-black/50 px-3 py-1.5 focus-within:border-white/30">
            {isUrl ? (
              <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            ) : (
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            )}
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Search or enter address"
              className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </form>

        {proxiedUrl && (
          <a
            href={proxiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open proxied page in new tab"
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium whitespace-nowrap text-zinc-200 transition-colors hover:bg-white/[0.09] hover:text-white"
          >
            <span>Open</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      <div className="relative flex flex-1 flex-col overflow-hidden">
        {!resolvedUrl ? (
          <div className="solaris-scroll flex flex-1 flex-col justify-center overflow-y-auto p-6 sm:p-10">
            <div className="mx-auto w-full max-w-2xl">
              <h2 className="text-lg font-semibold text-white">Browse</h2>
              <p className="mt-1 text-xs text-zinc-400">
                Enter a URL or search query above to load via Scramjet.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {quickDestinations.map((dest) => (
                  <button
                    key={dest.label}
                    type="button"
                    onClick={() => onNavigateQuery(dest.url)}
                    className="group flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
                  >
                    <span>{dest.label}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-500 group-hover:text-white" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : proxyError ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div className="max-w-md rounded-xl border border-red-400/25 bg-red-500/10 p-5 text-center">
              <p className="text-sm font-medium text-red-100">{proxyError}</p>
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                className="mt-3 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-zinc-200"
              >
                Retry
              </button>
            </div>
          </div>
        ) : loadingProxy || !proxiedUrl ? (
          <div className="flex flex-1 items-center justify-center gap-2.5 text-xs text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin text-zinc-300" />
            <span>Connecting via Scramjet...</span>
          </div>
        ) : (
          <iframe
            key={`${proxiedUrl}-${iframeKey}`}
            src={proxiedUrl}
            title={rawTarget || 'Solaris Browser'}
            className="h-full w-full flex-1 border-0 bg-white"
            allow="autoplay; clipboard-read; clipboard-write; fullscreen; gamepad; microphone; camera"
          />
        )}
      </div>
    </div>
  );
}
