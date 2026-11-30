import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Home,
  Lock,
  RotateCw,
  Search,
} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {SolarisSettings} from '../types';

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
  const [address, setAddress] = useState(initialUrl || initialQuery);
  const [iframeKey, setIframeKey] = useState(0);
  const [showEmbed, setShowEmbed] = useState(false);

  const isUrl = initialUrl ? true : isProbableUrl(initialQuery);
  const resolvedUrl = initialUrl
    ? normalizeUrl(initialUrl)
    : isUrl
      ? normalizeUrl(initialQuery)
      : buildSearchUrl(initialQuery, settings.searchEngine);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!address.trim()) return;
    onNavigateQuery(address.trim());
  };

  const quickDestinations = [
    {label: 'YouTube', url: 'https://www.youtube.com'},
    {label: 'Wikipedia', url: 'https://en.wikipedia.org'},
    {label: 'GitHub', url: 'https://github.com'},
    {label: 'SoundCloud', url: 'https://soundcloud.com'},
  ];

  return (
    <div className="flex h-full w-full flex-col p-4 pt-16 sm:p-6 sm:pt-16">
      <div className="solaris-panel mx-auto flex w-full max-w-4xl items-center gap-1.5 rounded-full p-2">
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Back to Home"
          className="rounded-full p-2 text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onBackHome}
          aria-label="Solaris Home"
          className="rounded-full p-2 text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Home className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setIframeKey((k) => k + 1)}
          aria-label="Refresh"
          className="rounded-full p-2 text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <form onSubmit={handleSubmit} className="flex flex-1 items-center gap-2">
          <div className="flex flex-1 items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-2 focus-within:border-white/35">
            {isUrl ? (
              <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-300" />
            ) : (
              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
            )}
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Search or enter address"
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>
        </form>

        <a
          href={resolvedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-black hover:bg-zinc-200"
        >
          <span>Open</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="solaris-panel mx-auto mt-4 flex w-full max-w-4xl flex-1 flex-col overflow-hidden rounded-2xl">
        {showEmbed ? (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-2.5 text-xs text-zinc-400">
              <span className="truncate font-mono-tabular">{resolvedUrl}</span>
              <button
                type="button"
                onClick={() => setShowEmbed(false)}
                className="ml-3 rounded-full px-3 py-1 text-zinc-300 hover:bg-white/[0.08] hover:text-white"
              >
                Close Preview
              </button>
            </div>
            <iframe
              key={iframeKey}
              src={resolvedUrl}
              title={initialQuery}
              className="h-full w-full flex-1 bg-white"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
            />
          </div>
        ) : (
          <div className="solaris-scroll flex flex-1 flex-col justify-between overflow-y-auto p-6 sm:p-8">
            <div>
              <h2 className="text-xl font-semibold text-white">
                {isUrl ? resolvedUrl : initialQuery}
              </h2>
              <p className="mt-1.5 text-xs text-zinc-400">
                {isUrl ? 'External page' : `${settings.searchEngine} search`}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <a
                  href={resolvedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                >
                  <span>Open in New Tab</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <button
                  type="button"
                  onClick={() => setShowEmbed(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
                >
                  <span>Preview Here</span>
                </button>
              </div>
            </div>

            <div className="mt-8 border-t border-white/[0.08] pt-5">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {quickDestinations.map((dest) => (
                  <a
                    key={dest.label}
                    href={dest.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.07] hover:text-white"
                  >
                    <span>{dest.label}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-500 group-hover:text-white" />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
