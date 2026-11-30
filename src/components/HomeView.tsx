import {
  ArrowRight,
  Bookmark,
  Code2,
  Gamepad2,
  Globe,
  Music,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useState} from 'react';
import {ShortcutItem, SolarisSettings} from '../types';

interface HomeViewProps {
  settings: SolarisSettings;
  shortcuts: ShortcutItem[];
  onSearch: (queryOrUrl: string) => void;
  onAddShortcut: (shortcut: Omit<ShortcutItem, 'id'>) => void;
  onRemoveShortcut: (id: string) => void;
  onOpenShortcut: (shortcut: ShortcutItem) => void;
}

const SOLARIS_LOGO_URL =
  '/assets/aistudio/image_af2c75f8-removebg-preview_af27ef64.png';

function ShortcutIcon({type}: {type: ShortcutItem['iconType']}) {
  switch (type) {
    case 'youtube':
      return (
        <span className="flex h-4 w-5 items-center justify-center rounded-full bg-[#ff1e1e] text-white">
          <Play className="h-2.5 w-2.5 fill-current" />
        </span>
      );
    case 'music':
      return <Music className="h-3.5 w-3.5 text-zinc-200" />;
    case 'code':
      return <Code2 className="h-3.5 w-3.5 text-zinc-200" />;
    case 'gamepad':
      return <Gamepad2 className="h-3.5 w-3.5 text-zinc-200" />;
    case 'bookmark':
      return <Bookmark className="h-3.5 w-3.5 text-zinc-200" />;
    case 'globe':
    default:
      return <Globe className="h-3.5 w-3.5 text-zinc-200" />;
  }
}

export function HomeView({
  settings,
  shortcuts,
  onSearch,
  onAddShortcut,
  onRemoveShortcut,
  onOpenShortcut,
}: HomeViewProps) {
  const [query, setQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newIconType, setNewIconType] = useState<ShortcutItem['iconType']>('globe');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearch(trimmed);
  };

  const handleCreateShortcut = (e: FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    let url = newUrl.trim();
    if (!label || !url) return;
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }
    onAddShortcut({label, url, iconType: newIconType});
    setNewLabel('');
    setNewUrl('');
    setNewIconType('globe');
    setIsAdding(false);
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center px-6 pb-8">
      <div className="flex w-full max-w-[560px] flex-col items-center text-center">
        <motion.img
          src={SOLARIS_LOGO_URL}
          alt="Solaris"
          draggable={false}
          initial={settings.reducedMotion ? false : {opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
          className="h-16 w-auto object-contain drop-shadow-[0_0_24px_rgba(16,185,129,0.16)] select-none sm:h-20"
        />

        {settings.subtitleText && (
          <p className="mt-1.5 text-[13px] text-zinc-400">
            {settings.subtitleText}
          </p>
        )}

        {settings.badgeText && (
          <div className="mt-2.5 inline-flex items-center rounded-full border border-emerald-500/20 bg-black/55 px-4 py-1 text-[11.5px] font-medium text-emerald-100/90 backdrop-blur-md">
            {settings.badgeText}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 w-full max-w-[440px]">
          <label className="group flex w-full items-center gap-3 rounded-full border border-white/[0.1] bg-white/[0.045] px-5 py-3 backdrop-blur-xl transition-colors hover:border-emerald-400/25 focus-within:border-emerald-400/45 focus-within:bg-white/[0.07]">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or enter address"
              aria-label="Search or enter address"
              className="w-full bg-transparent text-[14px] text-white placeholder:text-zinc-500 focus:outline-none"
            />
            {query && (
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="rounded-full p-1 text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-black hover:bg-emerald-400"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </label>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {shortcuts.map((shortcut) => (
            <div
              key={shortcut.id}
              className="group flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.05] py-1.5 pr-2 pl-3.5 text-[12.5px] font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-emerald-400/25 hover:bg-white/[0.09]"
            >
              <button
                type="button"
                onClick={() => onOpenShortcut(shortcut)}
                className="flex items-center gap-2 whitespace-nowrap focus-visible:outline-none"
              >
                <ShortcutIcon type={shortcut.iconType} />
                <span>{shortcut.label}</span>
              </button>
              <button
                type="button"
                aria-label={`Remove ${shortcut.label}`}
                onClick={() => onRemoveShortcut(shortcut.id)}
                className="ml-0.5 rounded-full p-0.5 text-zinc-500 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 rounded-full border border-white/[0.09] bg-white/[0.05] px-4 py-1.5 text-[12.5px] font-medium whitespace-nowrap text-zinc-300 backdrop-blur-md transition-colors hover:border-emerald-400/25 hover:bg-white/[0.1] hover:text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Shortcut</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{opacity: 0, scale: 0.96}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0, scale: 0.96}}
              className="solaris-panel w-full max-w-sm rounded-2xl p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-white">
                  Add Shortcut
                </h2>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  aria-label="Close modal"
                  className="rounded-full p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreateShortcut} className="space-y-3.5">
                <div>
                  <label className="mb-1 block pl-2 text-xs text-zinc-400">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. GitHub"
                    className="w-full rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400/50 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block pl-2 text-xs text-zinc-400">
                    URL
                  </label>
                  <input
                    type="text"
                    required
                    value={newUrl}
                    onChange={(e) => setNewUrl(e.target.value)}
                    placeholder="https://github.com"
                    className="w-full rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400/50 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block pl-2 text-xs text-zinc-400">
                    Icon
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {(
                      [
                        'globe',
                        'youtube',
                        'music',
                        'code',
                        'gamepad',
                        'bookmark',
                      ] as const
                    ).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setNewIconType(t)}
                        className={`flex h-9 items-center justify-center rounded-full border transition-colors ${
                          newIconType === t
                            ? 'border-emerald-400 bg-emerald-500/15'
                            : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08]'
                        }`}
                      >
                        <ShortcutIcon type={t} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="rounded-full px-4 py-2 text-xs text-zinc-300 hover:bg-white/[0.06]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
                  >
                    Save Shortcut
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
