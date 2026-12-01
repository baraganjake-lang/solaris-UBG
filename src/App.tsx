import {Menu} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useCallback, useEffect, useState} from 'react';
import {AdminView} from './components/AdminView';
import {AIView} from './components/AIView';
import {AuthScreen} from './components/AuthScreen';
import {BrowseView} from './components/BrowseView';
import {ChatView} from './components/ChatView';
import {HomeView} from './components/HomeView';
import {HyperbeamView} from './components/HyperbeamView';
import {OrangeAurora} from './components/OrangeAurora';
import {SettingsView} from './components/SettingsView';
import {Sidebar} from './components/Sidebar';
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
          : route === 'ai'
            ? 'AI'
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
        return <GamesView authToken={authToken} />;
      case 'ai':
        return <AIView authToken={authToken} />;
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
            authUser={authUser}
            authToken={authToken}
            onRefreshUser={refreshUser}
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
            onSignOut={handleSignOut}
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
                className="fixed top-3.5 left-3.5 z-30 flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#0b0d0c]/90 text-zinc-200 transition-transform duration-150 active:scale-95 md:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${activeTab.id}-${activeTab.route}-${activeTab.query || ''}-${refreshNonce}`}
                  initial={
                    settings.reducedMotion ? {opacity: 0} : {opacity: 0, y: 8}
                  }
                  animate={{opacity: 1, y: 0}}
                  exit={
                    settings.reducedMotion ? {opacity: 0} : {opacity: 0, y: -6}
                  }
                  transition={{
                    duration: settings.reducedMotion ? 0.1 : 0.22,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="relative z-10 h-full w-full"
                >
                  {renderMainContent()}
                </motion.div>
              </AnimatePresence>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
