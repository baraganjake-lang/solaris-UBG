import {Flame, LogOut, Menu} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useCallback, useEffect, useState} from 'react';
import {AdminView} from './components/AdminView';
import {AuthScreen} from './components/AuthScreen';
import {BrowseView} from './components/BrowseView';
import {ChatView} from './components/ChatView';
import {HomeView} from './components/HomeView';
import {HyperbeamView} from './components/HyperbeamView';
import {OrangeAurora} from './components/OrangeAurora';
import {SettingsView} from './components/SettingsView';
import {Sidebar} from './components/Sidebar';
import {UserAvatar} from './components/UserAvatar';
import {
  GamesView,
  LinkgenView,
  ShopView,
} from './components/WorkspaceViews';
import {
  AppRoute,
  AuthUser,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  ShortcutItem,
  SolarisSettings,
  TabHistoryEntry,
  TabItem,
} from './types';
import {resolveCloakValues} from './utils/cloaking';

function createHomeTab(): TabItem {
  const initialEntry: TabHistoryEntry = {route: 'home', title: 'Home'};
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'Home',
    route: 'home',
    history: [initialEntry],
    historyIndex: 0,
  };
}

function loadInitialSettings(): SolarisSettings {
  try {
    const raw = localStorage.getItem('solaris_settings');
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SolarisSettings>;
    if ((parsed.settingsVersion || 1) < 2) {
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        settingsVersion: 2,
        auroraPreset: 'forest',
        badgeText: 'happy holidays!',
      };
    }
    return {...DEFAULT_SETTINGS, ...parsed};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function sanitizeRedirectUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return 'https://classroom.google.com';
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // fallback below
  }
  return 'https://classroom.google.com';
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [tabs, setTabs] = useState<TabItem[]>(() => [
    {
      id: 'tab-home-initial',
      title: 'Home',
      route: 'home',
      history: [{route: 'home', title: 'Home'}],
      historyIndex: 0,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>('tab-home-initial');
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(() => {
    try {
      const saved = localStorage.getItem('solaris_shortcuts');
      return saved ? JSON.parse(saved) : DEFAULT_SHORTCUTS;
    } catch {
      return DEFAULT_SHORTCUTS;
    }
  });

  const [settings, setSettings] = useState<SolarisSettings>(loadInitialSettings);

  useEffect(() => {
    localStorage.setItem('solaris_shortcuts', JSON.stringify(shortcuts));
  }, [shortcuts]);

  useEffect(() => {
    localStorage.setItem('solaris_settings', JSON.stringify(settings));
  }, [settings]);

  // Apply Tab Cloak title & favicon dynamically
  useEffect(() => {
    const {title, icon} = resolveCloakValues(
      settings.cloakPreset,
      settings.cloakTitle,
      settings.cloakIcon,
    );
    document.title = title;

    let iconEl = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconEl) {
      iconEl = document.createElement('link');
      iconEl.rel = 'icon';
      document.head.appendChild(iconEl);
    }
    iconEl.href = icon;
  }, [settings.cloakPreset, settings.cloakTitle, settings.cloakIcon]);

  // Global Panic Key redirect
  useEffect(() => {
    if (settings.panicKey === 'none') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === settings.panicKey) {
        e.preventDefault();
        window.location.assign(sanitizeRedirectUrl(settings.panicUrl));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.panicKey, settings.panicUrl]);

  const refreshUser = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: {Authorization: `Bearer ${authToken}`},
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.user) {
        setAuthUser(data.user);
      }
    } catch {
      // ignore
    }
  }, [authToken]);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  const activeHistory = activeTab.history || [
    {
      route: activeTab.route,
      title: activeTab.title,
      query: activeTab.query,
      url: activeTab.url,
    },
  ];
  const activeHistoryIndex =
    typeof activeTab.historyIndex === 'number'
      ? activeTab.historyIndex
      : activeHistory.length - 1;
  const canGoBack = activeHistoryIndex > 0;
  const canGoForward = activeHistoryIndex < activeHistory.length - 1;

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    setTabs([
      {
        id: 'tab-home-initial',
        title: 'Home',
        route: 'home',
        history: [{route: 'home', title: 'Home'}],
        historyIndex: 0,
      },
    ]);
    setActiveTabId('tab-home-initial');
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setAuthUser(null);
    setMobileOpen(false);
  };

  const handleNewTab = () => {
    const fresh = createHomeTab();
    setTabs((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
  };

  const handleCloseTab = (id: string) => {
    if (tabs.length === 1) {
      const fresh = createHomeTab();
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const idx = tabs.findIndex((t) => t.id === id);
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (id === activeTabId) {
      const fallback = nextTabs[Math.max(0, idx - 1)] || nextTabs[0];
      setActiveTabId(fallback.id);
    }
  };

  const pushTabEntry = (entry: TabHistoryEntry) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const base = t.history || [
          {
            route: t.route,
            title: t.title,
            query: t.query,
            url: t.url,
          },
        ];
        const idx =
          typeof t.historyIndex === 'number' ? t.historyIndex : base.length - 1;
        const nextHistory = [...base.slice(0, idx + 1), entry];
        return {
          ...t,
          route: entry.route,
          title: entry.title,
          query: entry.query,
          url: entry.url,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
        };
      }),
    );
  };

  const handleBack = () => {
    if (!canGoBack) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const base = t.history || [];
        const idx =
          typeof t.historyIndex === 'number' ? t.historyIndex : base.length - 1;
        const nextIdx = Math.max(0, idx - 1);
        const target = base[nextIdx];
        if (!target) return t;
        return {
          ...t,
          route: target.route,
          title: target.title,
          query: target.query,
          url: target.url,
          historyIndex: nextIdx,
        };
      }),
    );
  };

  const handleForward = () => {
    if (!canGoForward) return;
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== activeTab.id) return t;
        const base = t.history || [];
        const idx =
          typeof t.historyIndex === 'number' ? t.historyIndex : base.length - 1;
        const nextIdx = Math.min(base.length - 1, idx + 1);
        const target = base[nextIdx];
        if (!target) return t;
        return {
          ...t,
          route: target.route,
          title: target.title,
          query: target.query,
          url: target.url,
          historyIndex: nextIdx,
        };
      }),
    );
  };

  const handleRefresh = () => {
    setRefreshNonce((n) => n + 1);
  };

  const handleNavigate = (route: AppRoute, label?: string) => {
    if (route === 'admin' && !authUser?.isAdmin) {
      return;
    }
    const resolvedTitle =
      label ||
      (route === 'home'
        ? 'Home'
        : route === 'vm'
          ? 'VM'
          : route.charAt(0).toUpperCase() + route.slice(1));
    pushTabEntry({route, title: resolvedTitle});
  };

  const handleSearch = (queryOrUrl: string) => {
    pushTabEntry({
      route: 'browse',
      title: queryOrUrl,
      query: queryOrUrl,
      url: undefined,
    });
  };

  const handleOpenShortcut = (shortcut: ShortcutItem) => {
    pushTabEntry({
      route: 'browse',
      title: shortcut.label,
      query: shortcut.label,
      url: shortcut.url,
    });
  };

  const handleAddShortcut = (shortcut: Omit<ShortcutItem, 'id'>) => {
    setShortcuts((prev) => [
      ...prev,
      {...shortcut, id: `sc-${Date.now()}`},
    ]);
  };

  const handleRemoveShortcut = (id: string) => {
    setShortcuts((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateSettings = (patch: Partial<SolarisSettings>) => {
    setSettings((prev) => ({...prev, ...patch}));
  };

  const renderMainContent = () => {
    if (!authUser || !authToken) return null;

    switch (activeTab.route) {
      case 'browse':
        return (
          <BrowseView
            initialQuery={activeTab.query || ''}
            initialUrl={activeTab.url}
            settings={settings}
            onBackHome={() => pushTabEntry({route: 'home', title: 'Home'})}
            onNavigateQuery={handleSearch}
          />
        );
      case 'games':
        return <GamesView />;
      case 'chat':
        return (
          <ChatView
            authUser={authUser}
            authToken={authToken}
            settings={settings}
            onOpenSettings={() => handleNavigate('settings', 'Settings')}
            onRefreshUser={refreshUser}
          />
        );
      case 'vm':
        return <HyperbeamView authToken={authToken} />;
      case 'linkgen':
        return <LinkgenView />;
      case 'shop':
        return (
          <ShopView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
          />
        );
      case 'admin':
        return (
          <AdminView
            authUser={authUser}
            authToken={authToken}
            tabCount={tabs.length}
            shortcutCount={shortcuts.length}
            onResetShortcuts={() => setShortcuts(DEFAULT_SHORTCUTS)}
            onResetSettings={() => setSettings(DEFAULT_SETTINGS)}
            onRefreshUser={refreshUser}
          />
        );
      case 'settings':
        return (
          <SettingsView
            authUser={authUser}
            authToken={authToken}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onProfileUpdated={(newToken, updatedUser) => {
              setAuthToken(newToken);
              setAuthUser(updatedUser);
            }}
            onResetShortcuts={() => setShortcuts(DEFAULT_SHORTCUTS)}
          />
        );
      case 'home':
      default:
        return (
          <HomeView
            settings={settings}
            shortcuts={shortcuts}
            onSearch={handleSearch}
            onAddShortcut={handleAddShortcut}
            onRemoveShortcut={handleRemoveShortcut}
            onOpenShortcut={handleOpenShortcut}
          />
        );
    }
  };

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#040605] text-white">
      <OrangeAurora
        speed={settings.auroraSpeed}
        intensity={settings.auroraIntensity}
        preset={settings.auroraPreset}
        reducedMotion={settings.reducedMotion}
      />

      <AnimatePresence mode="wait">
        {!authUser || !authToken ? (
          <motion.div
            key="auth-gate"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.25}}
            className="relative z-10 h-full w-full"
          >
            <AuthScreen onAuthenticated={handleAuthenticated} />
          </motion.div>
        ) : (
          <motion.div
            key="workspace-shell"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.25}}
            className="relative z-10 flex h-full w-full overflow-hidden"
          >
            <Sidebar
              tabs={tabs}
              activeTabId={activeTab.id}
              activeRoute={activeTab.route}
              isAdmin={authUser.isAdmin}
              canGoBack={canGoBack}
              canGoForward={canGoForward}
              onBack={handleBack}
              onForward={handleForward}
              onRefresh={handleRefresh}
              onSelectTab={setActiveTabId}
              onCloseTab={handleCloseTab}
              onNewTab={handleNewTab}
              onNavigate={handleNavigate}
              mobileOpen={mobileOpen}
              onCloseMobile={() => setMobileOpen(false)}
            />

            <main className="relative flex-1 overflow-hidden">
              {/* Mobile menu button */}
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="fixed top-4 left-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-black/55 text-neutral-200 backdrop-blur-md md:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Top-right username & site streak HUD */}
              <motion.div
                initial={settings.reducedMotion ? false : {opacity: 0, y: -10}}
                animate={{opacity: 1, y: 0}}
                transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
                className="solaris-panel fixed top-3 right-4 z-30 flex items-center gap-2.5 rounded-full py-1.5 pr-2 pl-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleNavigate('settings', 'Settings')}
                  className="flex items-center gap-2 rounded-full pr-1 transition-opacity hover:opacity-90"
                >
                  <UserAvatar
                    username={authUser.username}
                    displayName={authUser.displayName}
                    avatarUrl={authUser.avatarUrl}
                    size="xs"
                  />
                  <span className="max-w-[120px] truncate text-xs font-semibold text-white">
                    @{authUser.username}
                  </span>
                </button>

                <div className="h-3.5 w-px bg-white/[0.12]" />

                <div
                  title="Daily site streak"
                  className="flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-950/60 px-2.5 py-0.5 text-xs font-semibold text-emerald-100"
                >
                  <Flame className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="font-mono-tabular">
                    {authUser.streak} {authUser.streak === 1 ? 'day' : 'days'}
                  </span>
                </div>

                <motion.button
                  whileHover={{scale: 1.08}}
                  whileTap={{scale: 0.92}}
                  type="button"
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="rounded-full p-1.5 text-neutral-400 transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </motion.button>
              </motion.div>

              <div className="relative z-10 h-full w-full">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${activeTab.id}-${activeTab.route}-${activeTab.query || ''}-${refreshNonce}`}
                    initial={settings.reducedMotion ? false : {opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={settings.reducedMotion ? undefined : {opacity: 0, y: -6}}
                    transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
                    className="h-full w-full"
                  >
                    {renderMainContent()}
                  </motion.div>
                </AnimatePresence>
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
