import {
  ArrowUpRight,
  BookOpen,
  Code2,
  CornerUpLeft,
  Flame,
  Flag,
  Hash,
  HelpCircle,
  Image as ImageIcon,
  Megaphone,
  MessageCircle,
  Paperclip,
  Pin,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  Smile,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useCallback, useEffect, useRef, useState} from 'react';
import {
  AuthUser,
  ChatMessage,
  RoleItem,
  SolarisSettings,
} from '../types';
import {ProfileModal} from './ProfileModal';
import {UserAvatar} from './UserAvatar';

interface ChatViewProps {
  authUser: AuthUser;
  authToken: string;
  settings: SolarisSettings;
  onOpenSettings: () => void;
  onRefreshUser: () => void;
}

const INFO_CHANNELS = [
  {id: 'news', label: 'news', desc: 'Announcements & updates', icon: Megaphone},
  {id: 'rules', label: 'rules', desc: 'Community guidelines', icon: BookOpen},
  {id: 'funding', label: 'funding', desc: 'Support Solaris', icon: Hash},
  {id: 'changes', label: 'changes', desc: 'Release changelog', icon: Megaphone},
  {id: 'status', label: 'status', desc: 'Service uptime', icon: Star},
  {id: 'faq', label: 'faq', desc: 'Common questions', icon: HelpCircle},
  {id: 'event', label: 'event', desc: 'Community events', icon: Star},
];

const PUBLIC_CHANNELS = [
  {id: 'general', label: 'general', desc: 'Chat with everyone', icon: MessageCircle},
  {id: 'media', label: 'media', desc: 'Share clips & images', icon: ImageIcon},
  {id: 'showcase', label: 'showcase', desc: 'Share your creations', icon: Code2},
];

const QUICK_EMOJIS = ['😭', '🔥', '✨', '👀', '💚', '🖤', '⚡', '👑'];

const AUTHOR_PALETTE = [
  '#6ee7b7',
  '#fcd34d',
  '#93c5fd',
  '#fda4af',
  '#c4b5fd',
  '#67e8f9',
  '#fdba74',
  '#a7f3d0',
];

function getAuthorAccentColor(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i += 1) {
    hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
  }
  return AUTHOR_PALETTE[hash % AUTHOR_PALETTE.length];
}

export function ChatView({
  authUser,
  authToken,
  settings,
  onOpenSettings,
  onRefreshUser,
}: ChatViewProps) {
  const [channel, setChannel] = useState('general');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allRoles, setAllRoles] = useState<RoleItem[]>([]);
  const [raidMode, setRaidMode] = useState(false);
  const [voiceUsers, setVoiceUsers] = useState<
    Array<{username: string; displayName: string; avatarUrl: string}>
  >([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<ChatMessage | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [showEmojis, setShowEmojis] = useState(false);
  const [profileTarget, setProfileTarget] = useState<{
    username: string;
    reportMessage?: {id: string; content: string} | null;
  } | null>(null);

  const feedRef = useRef<HTMLDivElement | null>(null);

  const fetchChatState = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/chat/state?channel=${encodeURIComponent(channel)}`,
        {headers: {Authorization: `Bearer ${authToken}`}},
      );
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
      setRaidMode(Boolean(data.raidMode));
      setVoiceUsers(data.voiceUsers || []);
      setAllRoles(data.roles || []);
    } catch {
      // ignore transient poll errors
    }
  }, [channel, authToken]);

  useEffect(() => {
    fetchChatState();
    const id = window.setInterval(fetchChatState, 4000);
    return () => window.clearInterval(id);
  }, [fetchChatState]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages.length, channel]);

  const activeChannelMeta =
    [...INFO_CHANNELS, ...PUBLIC_CHANNELS].find((c) => c.id === channel) ||
    PUBLIC_CHANNELS[0];

  const isTimedOut =
    authUser.timeoutUntil && Date.parse(authUser.timeoutUntil) > Date.now();
  const accountAgeMs = Date.now() - Date.parse(authUser.createdAt);
  const isRaidBlocked =
    raidMode && !authUser.isOwner && accountAgeMs < 24 * 60 * 60 * 1000;

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content) return;
    setError(null);

    try {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          channel,
          content,
          replyToId: replyTarget?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Could not send message');
        return;
      }
      setDraft('');
      setReplyTarget(null);
      setMessages((prev) => [...prev, data.message]);
      onRefreshUser();
    } catch {
      setError('Failed to send message');
    }
  };

  const handleToggleVoice = async () => {
    try {
      await fetch('/api/chat/voice', {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      });
      fetchChatState();
    } catch {
      // ignore
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    const res = await fetch(`/api/chat/messages/${encodeURIComponent(msgId)}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${authToken}`},
    });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
    }
  };

  const handleTogglePin = async (msgId: string) => {
    const res = await fetch(
      `/api/chat/messages/${encodeURIComponent(msgId)}/pin`,
      {
        method: 'POST',
        headers: {Authorization: `Bearer ${authToken}`},
      },
    );
    if (res.ok) {
      fetchChatState();
    }
  };

  const filteredMessages = messages.filter((m) => {
    if (onlyPinned && !m.pinned) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        m.content.toLowerCase().includes(q) ||
        m.authorUsername.toLowerCase().includes(q) ||
        m.authorDisplayName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderMessageContent = (text: string) => {
    const parts = text.split(/(@[a-zA-Z0-9_]+)/g);
    return parts.map((part, i) => {
      if (part.startsWith('@') && part.length > 1) {
        const mentionedName = part.slice(1).toLowerCase();
        return (
          <button
            key={i}
            type="button"
            onClick={() => setProfileTarget({username: mentionedName})}
            className="mx-0.5 inline-block rounded-md bg-emerald-500/18 px-1.5 py-0.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/28"
          >
            {part}
          </button>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="flex h-full w-full overflow-hidden pt-14 md:pt-0">
      {/* Left Channel Rail */}
      <aside className="flex h-full w-[224px] shrink-0 flex-col border-r border-white/[0.07] bg-[#060907]/90 backdrop-blur-xl select-none">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
          <span className="text-sm font-semibold text-white">Chat</span>
          {raidMode && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-semibold text-red-300">
              <ShieldAlert className="h-3 w-3" />
              Raid
            </span>
          )}
        </div>

        <div className="solaris-scroll flex-1 space-y-5 overflow-y-auto px-2.5 py-3">
          <div>
            <div className="mb-1.5 px-2 text-[10.5px] font-semibold tracking-[0.08em] text-zinc-500">
              INFO
            </div>
            <div className="space-y-0.5">
              {INFO_CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const active = channel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannel(ch.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-colors ${
                      active
                        ? 'bg-emerald-500/12 font-semibold text-emerald-100'
                        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{ch.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 px-2 text-[10.5px] font-semibold tracking-[0.08em] text-zinc-500">
              PUBLIC
            </div>
            <div className="space-y-0.5">
              {PUBLIC_CHANNELS.map((ch) => {
                const Icon = ch.icon;
                const active = channel === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setChannel(ch.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-colors ${
                      active
                        ? 'bg-emerald-500/12 font-semibold text-emerald-100'
                        : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-emerald-400' : 'text-zinc-400'
                      }`}
                    />
                    <span className="truncate">{ch.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleToggleVoice}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-[13px] transition-colors ${
                  voiceUsers.some((v) => v.username === authUser.username)
                    ? 'bg-emerald-500/15 font-semibold text-emerald-100'
                    : 'text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
                  <span>voice-chat</span>
                </span>
                {voiceUsers.length > 0 && (
                  <span className="font-mono-tabular text-[11px] text-emerald-300">
                    {voiceUsers.length}
                  </span>
                )}
              </button>

              {voiceUsers.length > 0 && (
                <div className="mt-1 space-y-1 pl-5">
                  {voiceUsers.map((vu) => (
                    <button
                      key={vu.username}
                      type="button"
                      onClick={() => setProfileTarget({username: vu.username})}
                      className="flex w-full items-center gap-2 rounded-lg py-0.5 text-left text-xs text-zinc-300 hover:text-white"
                    >
                      <UserAvatar
                        username={vu.username}
                        displayName={vu.displayName}
                        avatarUrl={vu.avatarUrl}
                        size="xs"
                      />
                      <span className="truncate">{vu.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/[0.07] bg-black/45 px-3 py-2.5">
          <button
            type="button"
            onClick={() => setProfileTarget({username: authUser.username})}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <UserAvatar
              username={authUser.username}
              displayName={authUser.displayName}
              avatarUrl={authUser.avatarUrl}
              size="sm"
              showOnlineDot
            />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {authUser.username}
              </div>
              <div className="text-[10.5px] text-emerald-400">Online</div>
            </div>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="rounded-full p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <SettingsIcon className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Main Chat Feed */}
      <div className="flex flex-1 flex-col overflow-hidden bg-black/25 backdrop-blur-md">
        <header className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3 pr-52">
          <div className="flex min-w-0 items-center gap-2.5">
            <activeChannelMeta.icon className="h-4 w-4 shrink-0 text-emerald-400/80" />
            <span className="text-sm font-semibold text-white">
              {activeChannelMeta.label}
            </span>
            <span className="hidden text-xs text-zinc-500 sm:inline">
              · {activeChannelMeta.desc}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {showSearch && (
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages..."
                className="w-40 rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1 text-xs text-white focus:border-emerald-400/45 focus:outline-none"
              />
            )}
            <button
              type="button"
              onClick={() => setShowSearch((s) => !s)}
              aria-label="Search messages"
              className={`rounded-full p-2 transition-colors ${
                showSearch
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOnlyPinned((p) => !p)}
              aria-label="Toggle pinned messages"
              className={`rounded-full p-2 transition-colors ${
                onlyPinned
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <Pin className="h-4 w-4" />
            </button>
          </div>
        </header>

        {raidMode && (
          <div className="flex items-center gap-2 border-b border-red-400/20 bg-red-500/10 px-5 py-2 text-xs text-red-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-300" />
            <span>
              Raid mode is active — members who joined less than 24 hours ago cannot chat until raid mode is disabled.
            </span>
          </div>
        )}

        <div
          ref={feedRef}
          className="solaris-scroll flex-1 space-y-3.5 overflow-y-auto px-5 py-5"
        >
          {filteredMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="text-sm font-semibold text-white">
                #{activeChannelMeta.label}
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {onlyPinned ? 'No pinned messages.' : 'No messages yet.'}
              </p>
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const topRole = msg.authorRoles[0];
              const fallbackColor = getAuthorAccentColor(msg.authorUsername);
              const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              const canDelete =
                msg.authorUsername === authUser.username ||
                authUser.isOwner ||
                authUser.permissions.warn ||
                authUser.permissions.timeout;

              return (
                <div
                  key={msg.id}
                  className={`group relative rounded-2xl px-2.5 transition-colors hover:bg-white/[0.03] ${
                    settings.compactChat ? 'py-1' : 'py-1.5'
                  }`}
                >
                  {msg.replyToAuthor && (
                    <div className="mb-1 flex items-center gap-1.5 pl-11 text-[11.5px] text-zinc-400">
                      <span className="inline-block h-2.5 w-3 rounded-tl-md border-t border-l border-emerald-500/40" />
                      <span className="font-semibold text-emerald-300">
                        @{msg.replyToAuthor}
                      </span>
                      <span className="truncate">{msg.replyToSnippet}</span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setProfileTarget({username: msg.authorUsername})
                      }
                      className="mt-0.5 shrink-0"
                    >
                      <UserAvatar
                        username={msg.authorUsername}
                        displayName={msg.authorDisplayName}
                        avatarUrl={msg.authorAvatarUrl}
                        size="md"
                      />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setProfileTarget({username: msg.authorUsername})
                          }
                          className="text-sm font-semibold hover:underline"
                          style={
                            topRole
                              ? {
                                  background: `linear-gradient(90deg, ${topRole.color1}, ${topRole.color2})`,
                                  WebkitBackgroundClip: 'text',
                                  color: 'transparent',
                                }
                              : {color: fallbackColor}
                          }
                        >
                          {msg.authorDisplayName}
                        </button>

                        <span className="inline-flex items-center gap-0.5 text-xs font-medium text-amber-200/85">
                          <Flame className="h-3.5 w-3.5 text-amber-400" />
                          <span className="font-mono-tabular">
                            {msg.authorStreak}
                          </span>
                        </span>

                        {topRole && (
                          <span
                            className="rounded-full px-2 py-[1px] text-[10.5px] font-semibold text-white"
                            style={{
                              background: `linear-gradient(135deg, ${topRole.color1}, ${topRole.color2})`,
                            }}
                          >
                            {topRole.name}
                          </span>
                        )}

                        {settings.showTimestamps && (
                          <span className="font-mono-tabular text-[11px] text-zinc-500">
                            {timeStr}
                          </span>
                        )}

                        {msg.pinned && (
                          <span className="text-[10.5px] font-medium text-emerald-300">
                            · Pinned
                          </span>
                        )}
                      </div>

                      <div className="mt-0.5 text-[14px] leading-relaxed break-words text-zinc-100">
                        {renderMessageContent(msg.content)}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => setReplyTarget(msg)}
                        title="Reply"
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                      >
                        <CornerUpLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setProfileTarget({
                            username: msg.authorUsername,
                            reportMessage: {id: msg.id, content: msg.content},
                          })
                        }
                        title="Report message"
                        className="rounded-full p-1.5 text-zinc-400 hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                      {(authUser.isOwner ||
                        authUser.permissions.accessAdminPanel) && (
                        <button
                          type="button"
                          onClick={() => handleTogglePin(msg.id)}
                          title="Pin message"
                          className="rounded-full p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(msg.id)}
                          title="Delete message"
                          className="rounded-full p-1.5 text-zinc-400 hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="px-4 pb-4">
          {error && (
            <div className="mb-2 rounded-full border border-red-400/30 bg-red-500/15 px-4 py-1.5 text-xs text-red-200">
              {error}
            </div>
          )}

          {replyTarget && (
            <div className="mb-2 flex items-center justify-between rounded-full border border-emerald-500/25 bg-emerald-950/40 px-4 py-1.5 text-xs text-zinc-300">
              <span className="truncate">
                Replying to{' '}
                <strong className="text-emerald-300">
                  @{replyTarget.authorUsername}
                </strong>
                : {replyTarget.content.slice(0, 60)}
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="ml-2 rounded-full p-0.5 text-zinc-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {isTimedOut ? (
            <div className="rounded-full border border-red-400/30 bg-red-500/10 px-5 py-3 text-center text-xs text-red-200">
              You are timed out until{' '}
              {new Date(authUser.timeoutUntil!).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
              .
            </div>
          ) : isRaidBlocked ? (
            <div className="rounded-full border border-red-400/30 bg-red-500/10 px-5 py-3 text-center text-xs text-red-200">
              Raid mode is enabled — accounts created less than 24 hours ago cannot chat until raid mode is disabled.
            </div>
          ) : (
            <div className="relative flex items-center gap-2.5">
              <AnimatePresence>
                {showEmojis && (
                  <motion.div
                    initial={{opacity: 0, y: 8}}
                    animate={{opacity: 1, y: 0}}
                    exit={{opacity: 0, y: 8}}
                    className="solaris-panel absolute right-14 bottom-14 z-20 flex items-center gap-1.5 rounded-full px-3 py-2"
                  >
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setDraft((d) => d + em);
                          setShowEmojis(false);
                        }}
                        className="rounded-full p-1 text-base transition-transform hover:scale-125"
                      >
                        {em}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <form
                onSubmit={handleSend}
                className="flex flex-1 items-center gap-2.5"
              >
                <div className="flex flex-1 items-center gap-2.5 rounded-full border border-white/[0.1] bg-[#080d0a]/90 px-4 py-2.5 focus-within:border-emerald-400/45">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message #${channel}`}
                    className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft((d) => d + ' @')}
                    title="Mention user"
                    className="rounded-full p-1 text-zinc-400 hover:text-white"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEmojis((s) => !s)}
                    title="Emoji"
                    className="rounded-full p-1 text-zinc-400 hover:text-white"
                  >
                    <Smile className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="submit"
                  aria-label="Send message"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-200 transition-colors hover:bg-emerald-500 hover:text-black"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {profileTarget && (
          <ProfileModal
            username={profileTarget.username}
            authToken={authToken}
            authUser={authUser}
            allRoles={allRoles}
            initialReportMessage={profileTarget.reportMessage}
            onClose={() => setProfileTarget(null)}
            onRefreshChat={fetchChatState}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
