import {
  Asterisk,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Globe,
  Link2,
  MessageSquare,
  Monitor,
  Plus,
  RotateCw,
  Settings,
  Shield,
  Store,
  X,
} from 'lucide-react';
import {useState} from 'react';
import {AppRoute, TabItem} from '../types';

interface SidebarProps {
  tabs: TabItem[];
  activeTabId: string;
  activeRoute: AppRoute;
  isAdmin: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onNavigate: (route: AppRoute, label?: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavItem {
  route: AppRoute;
  label: string;
  tip: string;
  icon: typeof Gamepad2;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    route: 'games',
    label: 'Games',
    tip: 'Games — Play Snake & Memory',
    icon: Gamepad2,
  },
  {
    route: 'chat',
    label: 'Chat',
    tip: 'Chat — Channels & voice',
    icon: MessageSquare,
  },
  {
    route: 'vm',
    label: 'VM',
    tip: 'VM — Cloud browser session',
    icon: Monitor,
  },
  {
    route: 'linkgen',
    label: 'Linkgen',
    tip: 'Linkgen — Save & manage links',
    icon: Link2,
  },
  {
    route: 'shop',
    label: 'Shop',
    tip: 'Shop — Background themes',
    icon: Store,
  },
  {
    route: 'admin',
    label: 'Admin',
    tip: 'Admin — Roles, reports & moderation',
    icon: Shield,
    adminOnly: true,
  },
  {
    route: 'settings',
    label: 'Settings',
    tip: 'Settings — Profile, theme & cloaking',
    icon: Settings,
  },
];

function getTabIcon(route: AppRoute) {
  switch (route) {
    case 'home':
      return Asterisk;
    case 'games':
      return Gamepad2;
    case 'chat':
      return MessageSquare;
    case 'vm':
      return Monitor;
    case 'linkgen':
      return Link2;
    case 'shop':
      return Store;
    case 'admin':
      return Shield;
    case 'settings':
      return Settings;
    case 'browse':
    default:
      return Globe;
  }
}

export function Sidebar({
  tabs,
  activeTabId,
  activeRoute,
  isAdmin,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  onRefresh,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const [tooltip, setTooltip] = useState<{text: string; top: number} | null>(
    null,
  );

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const showTip = (el: HTMLElement, text: string) => {
    const rect = el.getBoundingClientRect();
    setTooltip({text, top: rect.top + rect.height / 2});
  };

  const hideTip = () => setTooltip(null);

  const railContent = (
    <aside className="relative flex h-full w-[56px] shrink-0 flex-col items-center border-r border-white/[0.08] bg-[#050806]/95 py-3 backdrop-blur-xl select-none">
      {/* Top history controls */}
      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          disabled={!canGoBack}
          aria-label="Go back"
          onClick={onBack}
          onMouseEnter={(e) => showTip(e.currentTarget, 'Go back')}
          onMouseLeave={hideTip}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled={!canGoForward}
          aria-label="Go forward"
          onClick={onForward}
          onMouseEnter={(e) => showTip(e.currentTarget, 'Go forward')}
          onMouseLeave={hideTip}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <button
          type="button"
          aria-label="Refresh view"
          onClick={onRefresh}
          onMouseEnter={(e) => showTip(e.currentTarget, 'Refresh current tab')}
          onMouseLeave={hideTip}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-white"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="my-2.5 h-px w-7 bg-white/[0.1]" />

      {/* New tab + open tabs */}
      <div className="flex w-full flex-col items-center gap-1.5">
        <button
          type="button"
          aria-label="New tab"
          onClick={() => {
            onNewTab();
            onCloseMobile();
          }}
          onMouseEnter={(e) => showTip(e.currentTarget, 'New tab')}
          onMouseLeave={hideTip}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Plus className="h-4 w-4" />
        </button>

        <div className="solaris-scroll flex max-h-[240px] w-full flex-col items-center gap-1.5 overflow-y-auto px-1.5 py-0.5">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const TabIcon = getTabIcon(tab.route);
            return (
              <div
                key={tab.id}
                className="group relative flex items-center justify-center"
              >
                <button
                  type="button"
                  aria-label={`Tab: ${tab.title}`}
                  onClick={() => {
                    onSelectTab(tab.id);
                    onCloseMobile();
                  }}
                  onMouseEnter={(e) =>
                    showTip(e.currentTarget, `Tab: ${tab.title}`)
                  }
                  onMouseLeave={hideTip}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                    isActive
                      ? 'border-emerald-500/30 bg-[#122019] text-emerald-100'
                      : 'border-transparent text-zinc-400 hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <TabIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Close ${tab.title} tab`}
                  onClick={(e) => {
                    e.stopPropagation();
                    hideTip();
                    onCloseTab(tab.id);
                  }}
                  className="absolute -top-1 -right-1 hidden h-4 w-4 items-center justify-center rounded-full border border-white/15 bg-[#0b110e] text-zinc-300 shadow-sm group-hover:flex hover:bg-white hover:text-black"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex-1" />

      <div className="my-2.5 h-px w-7 bg-white/[0.1]" />

      {/* Bottom feature icons */}
      <nav
        aria-label="Solaris Navigation"
        className="flex flex-col items-center gap-1"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isCurrent = activeRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              aria-label={item.label}
              onClick={() => {
                onNavigate(item.route, item.label);
                onCloseMobile();
              }}
              onMouseEnter={(e) => showTip(e.currentTarget, item.tip)}
              onMouseLeave={hideTip}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                isCurrent
                  ? 'border-emerald-500/25 bg-[#112119] text-emerald-200'
                  : 'border-transparent text-zinc-400 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Icon className="h-[17px] w-[17px]" />
            </button>
          );
        })}
      </nav>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full md:block">{railContent}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{railContent}</div>
        </div>
      )}

      {tooltip && (
        <div
          style={{top: tooltip.top}}
          className="pointer-events-none fixed left-[64px] z-50 hidden -translate-y-1/2 items-center rounded-lg border border-white/[0.1] bg-[#0a0f0c]/95 px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap text-zinc-100 shadow-lg backdrop-blur-md md:flex"
        >
          {tooltip.text}
        </div>
      )}
    </>
  );
}
