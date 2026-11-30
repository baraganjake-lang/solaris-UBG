import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {FormEvent, useEffect, useRef, useState} from 'react';
import {AuroraPreset, SolarisSettings} from '../types';

/* -------------------------------------------------------------------------- */
/* Shared Workspace Shell                                                     */
/* -------------------------------------------------------------------------- */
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
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              {title}
            </h1>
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

/* -------------------------------------------------------------------------- */
/* Games: Snake + Memory                                                      */
/* -------------------------------------------------------------------------- */
function MemoryGame() {
  const SYMBOLS = ['☀', '◐', '✦', '◈', '✧', '❂', '❖', '✴'];
  const buildDeck = () =>
    [...SYMBOLS, ...SYMBOLS]
      .sort(() => Math.random() - 0.5)
      .map((sym, i) => ({id: i, sym, matched: false}));

  const [cards, setCards] = useState(buildDeck);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const reset = () => {
    setCards(buildDeck());
    setFlipped([]);
    setMoves(0);
  };

  const handleFlip = (idx: number) => {
    if (flipped.length === 2 || flipped.includes(idx) || cards[idx].matched) {
      return;
    }
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);
    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (cards[a].sym === cards[b].sym) {
        setCards((prev) =>
          prev.map((c, i) => (i === a || i === b ? {...c, matched: true} : c)),
        );
        setFlipped([]);
      } else {
        setTimeout(() => setFlipped([]), 650);
      }
    }
  };

  const allMatched = cards.every((c) => c.matched);

  return (
    <div className="solaris-panel flex flex-col items-center justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-start">
      <div className="grid w-full max-w-[320px] grid-cols-4 gap-2.5">
        {cards.map((card, idx) => {
          const visible = card.matched || flipped.includes(idx);
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`flex aspect-square items-center justify-center rounded-xl border text-xl font-bold transition-colors ${
                card.matched
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-100'
                  : visible
                    ? 'border-white/25 bg-white/10 text-white'
                    : 'border-white/[0.08] bg-white/[0.03] text-transparent hover:border-white/20 hover:bg-white/[0.07]'
              }`}
            >
              {visible ? card.sym : '·'}
            </button>
          );
        })}
      </div>

      <div className="flex flex-1 flex-col gap-4 sm:pl-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="text-xs text-zinc-400">Moves</div>
            <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
              {moves}
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
            <div className="text-xs text-zinc-400">Pairs Left</div>
            <div className="font-mono-tabular mt-1 text-2xl font-semibold text-zinc-200">
              {cards.filter((c) => !c.matched).length / 2}
            </div>
          </div>
        </div>
        {allMatched && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-100">
            Cleared in {moves} moves.
          </div>
        )}
        <button
          type="button"
          onClick={reset}
          className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-black hover:bg-emerald-400"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>New Board</span>
        </button>
      </div>
    </div>
  );
}

export function GamesView() {
  const [activeGame, setActiveGame] = useState<'snake' | 'memory'>('snake');
  const GRID = 16;
  const [snake, setSnake] = useState<Array<[number, number]>>([
    [8, 8],
    [7, 8],
    [6, 8],
  ]);
  const [food, setFood] = useState<[number, number]>([12, 8]);
  const [dir, setDir] = useState<[number, number]>([1, 0]);
  const [running, setRunning] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => {
    const saved = localStorage.getItem('solaris_snake_best');
    return saved ? Number(saved) : 0;
  });

  const dirRef = useRef(dir);
  dirRef.current = dir;

  const resetGame = () => {
    setSnake([
      [8, 8],
      [7, 8],
      [6, 8],
    ]);
    setFood([12, 8]);
    setDir([1, 0]);
    dirRef.current = [1, 0];
    setScore(0);
    setGameOver(false);
    setRunning(true);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!running || activeGame !== 'snake') return;
      const [dx, dy] = dirRef.current;
      if ((e.key === 'ArrowUp' || e.key === 'w') && dy !== 1) setDir([0, -1]);
      else if ((e.key === 'ArrowDown' || e.key === 's') && dy !== -1)
        setDir([0, 1]);
      else if ((e.key === 'ArrowLeft' || e.key === 'a') && dx !== 1)
        setDir([-1, 0]);
      else if ((e.key === 'ArrowRight' || e.key === 'd') && dx !== -1)
        setDir([1, 0]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, activeGame]);

  useEffect(() => {
    if (!running || gameOver || activeGame !== 'snake') return;
    const timer = setInterval(() => {
      setSnake((prev) => {
        const [dx, dy] = dirRef.current;
        const head: [number, number] = [prev[0][0] + dx, prev[0][1] + dy];
        if (
          head[0] < 0 ||
          head[0] >= GRID ||
          head[1] < 0 ||
          head[1] >= GRID ||
          prev.some(([x, y]) => x === head[0] && y === head[1])
        ) {
          setGameOver(true);
          setRunning(false);
          return prev;
        }
        const next = [head, ...prev];
        if (head[0] === food[0] && head[1] === food[1]) {
          setScore((s) => {
            const ns = s + 10;
            if (ns > best) {
              setBest(ns);
              localStorage.setItem('solaris_snake_best', String(ns));
            }
            return ns;
          });
          setFood([
            Math.floor(Math.random() * GRID),
            Math.floor(Math.random() * GRID),
          ]);
        } else {
          next.pop();
        }
        return next;
      });
    }, 125);
    return () => clearInterval(timer);
  }, [running, gameOver, food, best, activeGame]);

  return (
    <ViewShell
      title="Games"
      rightSlot={
        <div className="flex items-center gap-1 rounded-full border border-white/[0.08] bg-black/50 p-1">
          <button
            type="button"
            onClick={() => setActiveGame('snake')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeGame === 'snake'
                ? 'bg-emerald-500 text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Snake
          </button>
          <button
            type="button"
            onClick={() => setActiveGame('memory')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeGame === 'memory'
                ? 'bg-emerald-500 text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Memory
          </button>
        </div>
      }
    >
      {activeGame === 'memory' ? (
        <MemoryGame />
      ) : (
        <div className="solaris-panel flex flex-col items-center gap-6 rounded-2xl p-6 sm:flex-row sm:items-start sm:justify-between">
          <div
            className="grid gap-1 rounded-xl border border-white/[0.09] bg-[#040605] p-3"
            style={{
              gridTemplateColumns: `repeat(${GRID}, minmax(0, 1fr))`,
              width: 'min(340px, 100%)',
              aspectRatio: '1 / 1',
            }}
          >
            {Array.from({length: GRID * GRID}).map((_, idx) => {
              const x = idx % GRID;
              const y = Math.floor(idx / GRID);
              const isHead = snake[0][0] === x && snake[0][1] === y;
              const isBody = snake.slice(1).some(([sx, sy]) => sx === x && sy === y);
              const isFood = food[0] === x && food[1] === y;
              return (
                <div
                  key={idx}
                  className={`rounded-sm transition-colors ${
                    isHead
                      ? 'bg-emerald-400'
                      : isBody
                        ? 'bg-emerald-700'
                        : isFood
                          ? 'bg-amber-300 ring-1 ring-amber-200/50'
                          : 'bg-white/[0.03]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex flex-1 flex-col gap-4 sm:pl-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                <div className="text-xs text-zinc-400">Score</div>
                <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                  {score}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                <div className="text-xs text-zinc-400">Best</div>
                <div className="font-mono-tabular mt-1 text-2xl font-semibold text-zinc-200">
                  {best}
                </div>
              </div>
            </div>

            {gameOver && (
              <div className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs text-zinc-200">
                Game over — score {score}.
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={running ? () => setRunning(false) : resetGame}
                className="rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold text-black transition-colors hover:bg-emerald-400"
              >
                {running ? 'Pause' : gameOver ? 'Play Again' : 'Start'}
              </button>
              <button
                type="button"
                onClick={resetGame}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.09]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="mt-1 grid w-36 grid-cols-3 gap-1.5 self-center sm:self-start">
              <div />
              <button
                type="button"
                onClick={() => dirRef.current[1] !== 1 && setDir([0, -1])}
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.09]"
              >
                ↑
              </button>
              <div />
              <button
                type="button"
                onClick={() => dirRef.current[0] !== 1 && setDir([-1, 0])}
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.09]"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => dirRef.current[1] !== -1 && setDir([0, 1])}
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.09]"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => dirRef.current[0] !== -1 && setDir([1, 0])}
                className="rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 text-xs text-zinc-200 hover:bg-white/[0.09]"
              >
                →
              </button>
            </div>
          </div>
        </div>
      )}
    </ViewShell>
  );
}

/* -------------------------------------------------------------------------- */
/* Linkgen: Link Aliases & Bookmarks                                          */
/* -------------------------------------------------------------------------- */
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
        className="solaris-panel flex flex-col gap-3 rounded-2xl p-4 sm:flex-row"
      >
        <input
          type="text"
          required
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          placeholder="https://example.com"
          className="flex-1 rounded-full border border-white/[0.08] bg-black/40 px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400/50 focus:outline-none"
        />
        <input
          type="text"
          value={alias}
          onChange={(e) => setAlias(e.target.value)}
          placeholder="Label (optional)"
          className="w-full rounded-full border border-white/[0.08] bg-black/40 px-4 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-emerald-400/50 focus:outline-none sm:w-44"
        />
        <button
          type="submit"
          className="rounded-full bg-emerald-500 px-5 py-2 text-xs font-semibold whitespace-nowrap text-black hover:bg-emerald-400"
        >
          Save
        </button>
      </form>

      <div className="solaris-panel mt-4 divide-y divide-white/[0.07] rounded-2xl">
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
                <Link2 className="h-4 w-4 shrink-0 text-emerald-400/80" />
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
                  className="rounded-full p-2 text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                  aria-label="Copy target URL"
                >
                  {copiedId === item.id ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <a
                  href={item.target}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full p-2 text-zinc-300 hover:bg-white/[0.08] hover:text-white"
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
                  className="rounded-full p-2 text-zinc-500 hover:bg-white/[0.08] hover:text-white"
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

/* -------------------------------------------------------------------------- */
/* Shop: Background Themes                                                    */
/* -------------------------------------------------------------------------- */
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

export function ShopView({
  settings,
  onUpdateSettings,
}: {
  settings: SolarisSettings;
  onUpdateSettings: (patch: Partial<SolarisSettings>) => void;
}) {
  return (
    <ViewShell title="Shop" subtitle="Background themes">
      <div className="grid gap-3.5 sm:grid-cols-2">
        {BACKGROUND_THEMES.map((theme) => {
          const active = settings.auroraPreset === theme.id;
          return (
            <div
              key={theme.id}
              className={`solaris-panel flex flex-col justify-between rounded-2xl p-4 transition-colors ${
                active ? '!border-emerald-500/45 !bg-emerald-500/[0.07]' : ''
              }`}
            >
              <div>
                <div
                  className={`mb-3.5 h-12 w-full rounded-xl bg-gradient-to-r ${theme.swatch} opacity-85`}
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
                className={`mt-3.5 rounded-full py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-emerald-500 text-black'
                    : 'border border-white/[0.1] bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                }`}
              >
                {active ? 'Equipped' : 'Equip'}
              </button>
            </div>
          );
        })}
      </div>
    </ViewShell>
  );
}
