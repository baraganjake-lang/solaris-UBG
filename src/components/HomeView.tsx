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
        <span className="flex h-4 w-5 items-center justify-center rounded bg-[#ff1e1e] text-white">
          <Play className="h-2.5 w-2.5 fill-current" />
        </span>
      );
    case 'music':
      return <Music className="h-3.5 w-3.5 text-zinc-300" />;
    case 'code':
      return <Code2 className="h-3.5 w-3.5 text-zinc-300" />;
    case 'gamepad':
      return <Gamepad2 className="h-3.5 w-3.5 text-zinc-300" />;
    case 'bookmark':
      return <Bookmark className="h-3.5 w-3.5 text-zinc-300" />;
    case 'globe':
    default:
      return <Globe className="h-3.5 w-3.5 text-zinc-300" />;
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
      <motion.div
        initial={settings.reducedMotion ? false : {opacity: 0, y: 10}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
        className="flex w-full max-w-[540px] flex-col items-center text-center"
      >
        <img
          src={SOLARIS_LOGO_URL}
          alt="Solaris"
          draggable={false}
          className="-my-5 h-40 w-auto object-contain select-none sm:-my-6 sm:h-48 md:h-52"
        />

        {(settings.subtitleText || settings.badgeText) && (
          <p className="mt-1 flex items-center justify-center gap-2 text-[13px] text-zinc-400">
            {settings.subtitleText && <span>{settings.subtitleText}</span>}
            {settings.subtitleText && settings.badgeText && (
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
            )}
            {settings.badgeText && (
              <span className="text-zinc-300">{settings.badgeText}</span>
            )}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 w-full max-w-[460px]">
          <label className="flex w-full items-center gap-3 rounded-xl border border-white/[0.11] bg-[#0b0e0c]/90 px-4 py-3 transition-colors hover:border-white/[0.2] focus-within:border-white/35">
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
                  className="rounded-md p-1 text-zinc-500 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
                <button
                  type="submit"
                  aria-label="Submit search"
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-black hover:bg-zinc-200"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </label>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {shortcuts.map((shortcut) => (
            <div
              key={shortcut.id}
              className="group flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0d100e]/85 py-1.5 pr-1.5 pl-3 text-[12.5px] font-medium text-zinc-200 transition-colors hover:border-white/[0.16] hover:bg-[#141816]"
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
                className="rounded p-0.5 text-zinc-500 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0d100e]/85 px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap text-zinc-300 transition-all duration-150 hover:border-white/[0.16] hover:bg-[#141816] hover:text-white active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add shortcut</span>
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.16}}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
            onClick={() => setIsAdding(false)}
          >
            <motion.div
              initial={{opacity: 0, scale: 0.96, y: 6}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.96, y: 4}}
              transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl border border-white/[0.1] bg-[#0b0d0c] p-5"
            >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Add shortcut</h2>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                aria-label="Close modal"
                className="rounded-md p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateShortcut} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  Name
                </label>
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="GitHub"
                  className="w-full rounded-lg border border-white/[0.1] bg-black/45 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
                  URL
                </label>
                <input
                  type="text"
                  required
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://github.com"
                  className="w-full rounded-lg border border-white/[0.1] bg-black/45 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-zinc-400">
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
                      className={`flex h-9 items-center justify-center rounded-lg border transition-colors ${
                        newIconType === t
                          ? 'border-white/40 bg-white/15'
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
                  className="rounded-lg px-3.5 py-2 text-xs text-zinc-300 hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                >
                  Save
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
