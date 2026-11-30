import {
  Check,
  Copy,
  ExternalLink,
  Gamepad2,
  Link2,
  Trash2,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useState} from 'react';
import {AuroraPreset, AuthUser, SolarisSettings} from '../types';

function ViewShell({
  title,
  subtitle,
  rightSlot,
  children,
}: {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="solaris-scroll h-full w-full overflow-y-auto px-5 pt-16 pb-8 sm:px-10 sm:pb-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">{title}</h1>
            {subtitle && (
              <p className="mt-1 text-xs text-zinc-400">{subtitle}</p>
            )}
          </div>
          {rightSlot}
        </div>
        {children}
      </div>
    </div>
  );
}

export function GamesView() {
  return (
    <ViewShell title="Games">
      <motion.div
        initial={{opacity: 0, y: 8}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.24, ease: [0.16, 1, 0.3, 1]}}
        className="solaris-panel flex min-h-[320px] flex-col items-center justify-center rounded-xl p-10 text-center"
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-zinc-300">
          <Gamepad2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-white">
          soon cuz ur in testing mode! :3
        </h2>
      </motion.div>
    </ViewShell>
  );
}

interface GeneratedLink {
  id: string;
  alias: string;
  target: string;
}

export function LinkgenView() {
  const [target, setTarget] = useState('');
  const [alias, setAlias] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [links, setLinks] = useState<GeneratedLink[]>(() => {
    const saved = localStorage.getItem('solaris_links');
    return saved ? JSON.parse(saved) : [];
  });

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    let url = target.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    const slug =
      alias.trim().replace(/\s+/g, '-').toLowerCase() ||
      Math.random().toString(36).slice(2, 7);
    const next = [{id: String(Date.now()), alias: slug, target: url}, ...links];
    setLinks(next);
    localStorage.setItem('solaris_links', JSON.stringify(next));
    setTarget('');
    setAlias('');
  };

  const copyLink = (item: GeneratedLink) => {
    navigator.clipboard?.writeText(item.target);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <ViewShell title="Linkgen">
      <form
        onSubmit={handleGenerate}
        className="solaris-panel flex flex-col gap-2.5 rounded-xl p-4 sm:flex-row"
      >
        <input
          type="text"
          required
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="https://example.com"
          className="flex-1 rounded-lg border border-white/[0.09] bg-black/45 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
        />
        <input
          type="text"
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          placeholder="Label (optional)"
          className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3.5 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none sm:w-44"
        />
        <button
          type="submit"
          className="rounded-lg bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-black hover:bg-zinc-200"
        >
          Save
        </button>
      </form>

      <div className="solaris-panel mt-4 divide-y divide-white/[0.07] rounded-xl">
        {links.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No saved links yet.
          </div>
        ) : (
          links.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Link2 className="h-4 w-4 shrink-0 text-zinc-500" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white">
                    {item.alias}
                  </div>
                  <div className="truncate text-xs text-zinc-500">
                    {item.target}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => copyLink(item)}
                  className="rounded-md p-2 text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                  aria-label="Copy target URL"
                >
                  {copiedId === item.id ? (
                    <Check className="h-3.5 w-3.5 text-white" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <a
                  href={item.target}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md p-2 text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                  aria-label="Open link"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const next = links.filter((l) => l.id !== item.id);
                    setLinks(next);
                    localStorage.setItem('solaris_links', JSON.stringify(next));
                  }}
                  className="rounded-md p-2 text-zinc-500 hover:bg-white/[0.08] hover:text-white"
                  aria-label="Delete link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </ViewShell>
  );
}

const BACKGROUND_THEMES: Array<{
  id: AuroraPreset;
  name: string;
  swatch: string;
}> = [
  {
    id: 'forest',
    name: 'Black & Dark Green',
    swatch: 'from-black via-emerald-900 to-emerald-500',
  },
  {
    id: 'monochrome',
    name: 'Black & White',
    swatch: 'from-zinc-900 via-zinc-400 to-white',
  },
  {
    id: 'solaris',
    name: 'Soft Orange',
    swatch: 'from-orange-500 via-amber-400 to-orange-200',
  },
  {
    id: 'apricot',
    name: 'Apricot',
    swatch: 'from-orange-400 via-amber-300 to-yellow-200',
  },
  {
    id: 'ember',
    name: 'Ember',
    swatch: 'from-red-600 via-orange-500 to-amber-300',
  },
];

const NAME_COLORS = [
  {id: 'default', name: 'Default White', color: '#ffffff', price: 0},
  {id: 'emerald', name: 'Emerald Green', color: '#10b981', price: 50},
  {id: 'golden', name: 'Golden Amber', color: '#f59e0b', price: 50},
  {id: 'ruby', name: 'Ruby Red', color: '#ef4444', price: 50},
  {id: 'sapphire', name: 'Sapphire Blue', color: '#3b82f6', price: 50},
  {id: 'amethyst', name: 'Amethyst Purple', color: '#8b5cf6', price: 50},
  {id: 'cyan', name: 'Cyan Neon', color: '#06b6d4', price: 75},
  {id: 'sunset', name: 'Sunset Coral', color: '#f43f5e', price: 75},
  {id: 'lime', name: 'Lime Neon', color: '#84cc16', price: 75},
  {id: 'hotpink', name: 'Hot Pink', color: '#ec4899', price: 75},
  {id: 'obsidian', name: 'Obsidian Dark', color: '#71717a', price: 0},
  {id: 'matrix', name: 'Matrix Green', color: '#22c55e', price: 50},
  {id: 'cyber', name: 'Cyber Yellow', color: '#eab308', price: 75},
  {id: 'aqua', name: 'Aqua Marine', color: '#14b8a6', price: 75},
  {id: 'indigo', name: 'Indigo Royale', color: '#6366f1', price: 75},
];

export function ShopView({
  settings,
  onUpdateSettings,
  authUser,
  authToken,
  onRefreshUser,
}: {
  settings: SolarisSettings;
  onUpdateSettings: (patch: Partial<SolarisSettings>) => void;
  authUser: AuthUser | null;
  authToken: string | null;
  onRefreshUser: () => void;
}) {
  const [activeTab, setActiveTab] = useState<'themes' | 'colors'>('themes');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleEquipColor = async (color: string, price: number) => {
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/account/name-color', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({color, cost: price}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to equip name color');
      }
      onRefreshUser();
      setSuccessMsg('Name color updated successfully!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update name color');
    }
  };

  const rightSlot = authUser ? (
    <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-amber-300">
      <span>🪙</span>
      <span>{authUser.isOwner ? '999,999 (Infinite)' : `${authUser.coins ?? 0} coins`}</span>
    </div>
  ) : null;

  return (
    <ViewShell title="Shop" subtitle="Customize your background themes and custom name colors" rightSlot={rightSlot}>
      <div className="mb-6 flex gap-2 border-b border-white/[0.08] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('themes')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'themes'
              ? 'bg-white text-black'
              : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
          }`}
        >
          Background Themes
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('colors')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'colors'
              ? 'bg-white text-black'
              : 'border border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:bg-white/[0.08]'
          }`}
        >
          Name Colors
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {successMsg}
        </div>
      )}

      <AnimatePresence mode="wait">
        {activeTab === 'themes' ? (
          <motion.div
            key="shop-themes"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="grid gap-3.5 sm:grid-cols-2"
          >
            {BACKGROUND_THEMES.map((theme) => {
              const active = settings.auroraPreset === theme.id;
              return (
                <div
                  key={theme.id}
                  className={`solaris-panel flex flex-col justify-between rounded-xl p-4 transition-all duration-150 hover:border-white/20 ${
                    active ? '!border-white/35 !bg-white/[0.06]' : ''
                  }`}
                >
                  <div>
                    <div
                      className={`mb-3 h-12 w-full rounded-lg bg-gradient-to-r ${theme.swatch} opacity-85`}
                    />
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-white">
                        {theme.name}
                      </h3>
                      <span className="text-xs text-zinc-500">Free</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({auroraPreset: theme.id})}
                    className={`mt-3.5 rounded-lg py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? 'bg-white text-black'
                        : 'border border-white/[0.1] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                    }`}
                  >
                    {active ? 'Equipped' : 'Equip'}
                  </button>
                </div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="shop-colors"
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {NAME_COLORS.map((item) => {
              const currentNameColor = (authUser?.nameColor || '').toLowerCase();
              const targetColor = item.color.toLowerCase();
              const active =
                currentNameColor === targetColor ||
                (!currentNameColor && item.id === 'default');
              return (
                <div
                  key={item.id}
                  className={`solaris-panel flex flex-col justify-between rounded-xl p-4 transition-all duration-150 hover:border-white/20 ${
                    active ? '!border-white/35 !bg-white/[0.06]' : ''
                  }`}
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div
                        className="h-8 w-8 rounded-full border border-white/20 shadow-md"
                        style={{backgroundColor: item.color}}
                      />
                      <span className="font-mono-tabular text-xs font-medium text-amber-300">
                        {item.price === 0 ? 'Free' : `${item.price} coins`}
                      </span>
                    </div>
                    <h3
                      className="text-sm font-semibold"
                      style={{color: item.color}}
                    >
                      {item.name}
                    </h3>
                    <p className="mt-1 text-[11px] text-zinc-400">
                      Preview:{' '}
                      <span style={{color: item.color}}>
                        {authUser?.displayName || 'Your Name'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleEquipColor(
                        item.id === 'default' ? '' : item.color,
                        item.price,
                      )
                    }
                    className={`mt-4 rounded-lg py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                      active
                        ? 'bg-white text-black'
                        : 'border border-white/[0.1] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                    }`}
                  >
                    {active ? 'Equipped' : 'Equip'}
                  </button>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </ViewShell>
  );
}
