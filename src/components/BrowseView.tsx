import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Home,
  Lock,
  RotateCw,
  Search,
} from 'lucide-react';
import {FormEvent, useEffect, useRef, useState} from 'react';
import {SolarisSettings} from '../types';
import {
  buildServerProxyUrl,
  createScramjetFrame,
  encodeWithScramjet,
  hasActiveServiceWorker,
  initScramjetProxy,
} from '../utils/scramjet';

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

const BOOKMARKS = [
  {label: 'Google', url: 'https://www.google.com'},
  {label: 'YouTube', url: 'https://www.youtube.com'},
  {label: 'Wikipedia', url: 'https://en.wikipedia.org'},
  {label: 'GitHub', url: 'https://github.com'},
];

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
  const [frameLoaded, setFrameLoaded] = useState(false);
  const [proxyError, setProxyError] = useState<string | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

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
      setFrameLoaded(false);
      setProxyError(null);
      setUsingFallback(false);
      return;
    }

    setLoadingProxy(true);
    setFrameLoaded(false);
    setProxyError(null);
    setUsingFallback(false);

    (async () => {
      try {
        await initScramjetProxy();
        if (cancelled) return;

        if (hasActiveServiceWorker()) {
          const encoded = await encodeWithScramjet(resolvedUrl);
          if (!cancelled) {
            setProxiedUrl(encoded);
            setUsingFallback(false);
            setLoadingProxy(false);
          }
        } else {
          if (!cancelled) {
            setProxiedUrl(buildServerProxyUrl(resolvedUrl));
            setUsingFallback(true);
            setLoadingProxy(false);
          }
        }
      } catch {
        if (!cancelled) {
          setProxiedUrl(buildServerProxyUrl(resolvedUrl));
          setUsingFallback(true);
          setLoadingProxy(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resolvedUrl, iframeKey]);

  useEffect(() => {
    if (iframeRef.current && proxiedUrl && !usingFallback) {
      createScramjetFrame(iframeRef.current);
    }
  }, [proxiedUrl, usingFallback, iframeKey]);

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

  return (
    <div className="flex h-full w-full flex-col bg-[#080a09] pt-14 md:pt-0">
      <div className="relative flex h-11 shrink-0 items-center gap-1 border-b border-white/[0.07] bg-[#080a09] px-2.5">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back"
          title="Back"
          className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Home"
          title="Home"
          className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
        >
          <Home className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setIframeKey((k) => k + 1)}
          aria-label="Reload"
          title="Reload"
          className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
        >
          <RotateCw
            className={`h-3.5 w-3.5 ${
              resolvedUrl && (loadingProxy || !frameLoaded) ? 'animate-spin' : ''
            }`}
          />
        </button>

        <form onSubmit={handleSubmit} className="mx-1 flex flex-1 items-center">
          <div className="flex h-7 w-full items-center gap-2 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 transition-colors focus-within:border-white/25 focus-within:bg-black/60">
            {isUrl ? (
              <Lock className="h-3 w-3 shrink-0 text-zinc-500" />
            ) : (
              <Search className="h-3 w-3 shrink-0 text-zinc-500" />
            )}
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Search or enter URL"
              className="w-full bg-transparent text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </form>

        {proxiedUrl && (
          <a
            href={proxiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open in new tab"
            title="Open in new tab"
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {resolvedUrl && (loadingProxy || !frameLoaded) && (
          <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden bg-white/[0.04]">
            <div className="h-full w-1/3 animate-[solaris-load_1.1s_ease-in-out_infinite] bg-white/60" />
          </div>
        )}
      </div>

      <div className="relative flex flex-1 flex-col overflow-hidden bg-[#060807]">
        {!resolvedUrl ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div className="w-full max-w-md space-y-5">
              <form onSubmit={handleSubmit}>
                <div className="flex h-10 items-center gap-2.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 focus-within:border-white/25">
                  <Search className="h-4 w-4 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Search or type a URL"
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                </div>
              </form>

              <div className="grid grid-cols-2 gap-2">
                {BOOKMARKS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => onNavigateQuery(item.url)}
                    className="flex items-center gap-2.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-left text-xs font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : proxyError ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <div className="max-w-sm rounded-lg border border-white/[0.1] bg-[#0b0d0c] p-5 text-center">
              <p className="text-xs text-zinc-300">{proxyError}</p>
              <button
                type="button"
                onClick={() => setIframeKey((k) => k + 1)}
                className="mt-3 rounded-md bg-white px-3.5 py-1.5 text-xs font-medium text-black hover:bg-zinc-200"
              >
                Reload
              </button>
            </div>
          </div>
        ) : proxiedUrl ? (
          <iframe
            ref={iframeRef}
            key={`${proxiedUrl}-${iframeKey}`}
            src={proxiedUrl}
            onLoad={() => setFrameLoaded(true)}
            title={rawTarget || 'Browser'}
            className="h-full w-full flex-1 border-0 bg-white"
            allow="autoplay; clipboard-read; clipboard-write; fullscreen; gamepad; microphone; camera"
          />
        ) : (
          <div className="h-full w-full flex-1 bg-[#060807]" />
        )}
      </div>
    </div>
  );
}
