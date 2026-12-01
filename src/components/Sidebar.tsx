import {
  AppWindow,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Joystick,
  LockKeyhole,
  MessageSquare,
  Plus,
  RotateCw,
  Search,
  Share2,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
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
  icon: typeof Joystick;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {route: 'games', label: 'Games', icon: Joystick},
  {route: 'ai', label: 'AI', icon: Cpu},
  {route: 'chat', label: 'Chat', icon: MessageSquare},
  {route: 'vm', label: 'VM', icon: AppWindow},
  {route: 'linkgen', label: 'Linkgen', icon: Share2},
  {route: 'shop', label: 'Shop', icon: ShoppingBag},
  {route: 'admin', label: 'Admin', icon: LockKeyhole, adminOnly: true},
  {route: 'settings', label: 'Settings', icon: SlidersHorizontal},
];

function getTabIcon(route: AppRoute) {
  switch (route) {
    case 'home':
      return Compass;
    case 'games':
      return Joystick;
    case 'ai':
      return Cpu;
    case 'chat':
      return MessageSquare;
    case 'vm':
      return AppWindow;
    case 'linkgen':
      return Share2;
    case 'shop':
      return ShoppingBag;
    case 'admin':
      return LockKeyhole;
    case 'settings':
      return SlidersHorizontal;
    case 'browse':
    default:
      return Search;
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
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  const sidebarBody = (
    <aside className="flex h-full w-[228px] shrink-0 flex-col border-r border-white/[0.08] bg-[#080a09] px-2.5 py-3 select-none">
      {/* Browser navigation row + New tab */}
      <div className="mb-2 flex items-center justify-between gap-1 px-0.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            disabled={!canGoBack}
            title="Back"
            aria-label="Back"
            onClick={onBack}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            title="Forward"
            aria-label="Forward"
            onClick={onForward}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-zinc-400"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Refresh"
            aria-label="Refresh"
            onClick={onRefresh}
            className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-white/[0.07] hover:text-zinc-100"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          title="New tab"
          onClick={() => {
            onNewTab();
            onCloseMobile();
          }}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New tab</span>
        </button>
      </div>

      {/* Open Tabs */}
      <div className="solaris-scroll flex-1 space-y-0.5 overflow-y-auto py-1">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const TabIcon = getTabIcon(tab.route);
          return (
            <div
              key={tab.id}
              title={tab.title}
              onClick={() => {
                onSelectTab(tab.id);
                onCloseMobile();
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                  onCloseMobile();
                }
              }}
              className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                isActive
                  ? 'bg-white/[0.1] font-medium text-white'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <TabIcon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? 'text-white'
                      : 'text-zinc-500 group-hover:text-zinc-300'
                  }`}
                />
                <span className="truncate">{tab.title}</span>
              </div>
              <button
                type="button"
                aria-label={`Close ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(tab.id);
                }}
                className={`rounded p-0.5 transition-opacity hover:bg-white/[0.12] hover:text-white ${
                  isActive
                    ? 'text-zinc-300 opacity-80 hover:opacity-100'
                    : 'text-zinc-500 opacity-0 group-hover:opacity-100'
                }`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="my-2 border-t border-white/[0.07]" />

      {/* Bottom Workspace Links */}
      <nav aria-label="Navigation" className="space-y-0.5">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isCurrent = activeRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              title={item.label}
              onClick={() => {
                onNavigate(item.route, item.label);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                isCurrent
                  ? 'bg-white/[0.09] font-medium text-white'
                  : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isCurrent ? 'text-white' : 'text-zinc-500'
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );

  return (
    <>
      <div className="hidden h-full md:block">{sidebarBody}</div>

      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.18}}
              className="fixed inset-0 bg-black/75"
              onClick={onCloseMobile}
            />
            <motion.div
              initial={{x: -236}}
              animate={{x: 0}}
              exit={{x: -236}}
              transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
              className="relative z-10 h-full"
            >
              {sidebarBody}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
