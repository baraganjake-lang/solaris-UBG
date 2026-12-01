export type AppRoute =
  | 'home'
  | 'browse'
  | 'games'
  | 'ai'
  | 'chat'
  | 'vm'
  | 'linkgen'
  | 'shop'
  | 'admin'
  | 'settings';

export type AuroraPreset = 'forest' | 'monochrome' | 'solaris' | 'ember' | 'apricot';

export type CloakPreset =
  | 'none'
  | 'classroom'
  | 'docs'
  | 'drive'
  | 'canvas'
  | 'wikipedia'
  | 'custom';

export type PanicKeyOption = 'none' | '`' | 'F9' | '\\' | 'Escape';

export interface HyperbeamSessionInfo {
  sessionId: string;
  embedUrl: string;
  adminToken: string;
  startUrl: string;
  createdAt: string;
}

export interface RolePermissions {
  accessAdminPanel: boolean;
  timeout: boolean;
  warn: boolean;
  seeCoins: boolean;
  manageRoles: boolean;
  createRoles: boolean;
  giveRoles: boolean;
}

export interface RoleItem {
  id: string;
  name: string;
  rank: number;
  color1: string;
  color2: string;
  permissions: RolePermissions;
}

export interface ModerationEntry {
  id: string;
  type: 'warn' | 'timeout' | 'report' | 'delete_messages' | 'remove_photo';
  reason: string;
  actorUsername: string;
  durationMinutes?: number;
  createdAt: string;
}

export interface AuthUser {
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  coins: number;
  streak: number;
  lastActiveDate: string;
  createdAt: string;
  roleIds: string[];
  roles: RoleItem[];
  maxRank: number;
  permissions: RolePermissions;
  isOwner: boolean;
  isAdmin: boolean;
  timeoutUntil: string | null;
  friends: string[];
  nameColor?: string;
}

export interface PublicProfile {
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  streak: number;
  createdAt: string;
  lastActiveDate: string;
  messagesSent: number;
  roles: RoleItem[];
  roleIds: string[];
  maxRank: number;
  isOwner: boolean;
  coins?: number;
  warningsCount: number;
  timeoutsCount: number;
  reportsCount: number;
  timeoutUntil: string | null;
  history: ModerationEntry[];
  isFriend: boolean;
  nameColor?: string;
}

export interface ChatMessage {
  id: string;
  channel: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  authorStreak: number;
  authorRoles: RoleItem[];
  authorMaxRank?: number;
  authorNameColor?: string;
  content: string;
  replyToId?: string;
  replyToAuthor?: string;
  replyToSnippet?: string;
  pinned?: boolean;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  targetUsername: string;
  reporterUsername: string;
  messageId?: string;
  messageContent?: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface TabHistoryEntry {
  route: AppRoute;
  title: string;
  query?: string;
  url?: string;
}

export interface TabItem {
  id: string;
  title: string;
  route: AppRoute;
  query?: string;
  url?: string;
  history?: TabHistoryEntry[];
  historyIndex?: number;
}

export interface ShortcutItem {
  id: string;
  label: string;
  url: string;
  iconType: 'youtube' | 'globe' | 'music' | 'code' | 'gamepad' | 'bookmark';
}

export interface SolarisSettings {
  settingsVersion?: number;
  auroraSpeed: number;
  auroraIntensity: number;
  auroraPreset: AuroraPreset;
  badgeText: string;
  subtitleText: string;
  searchEngine: 'duckduckgo' | 'google' | 'bing';
  proxyEngine: 'scramjet';
  reducedMotion: boolean;
  compactChat: boolean;
  chatSounds: boolean;
  showTimestamps: boolean;
  cloakPreset: CloakPreset;
  cloakTitle: string;
  cloakIcon: string;
  panicKey: PanicKeyOption;
  panicUrl: string;
}

export const DEFAULT_SETTINGS: SolarisSettings = {
  settingsVersion: 2,
  auroraSpeed: 1.15,
  auroraIntensity: 0.85,
  auroraPreset: 'forest',
  badgeText: 'happy holidays!',
  subtitleText: 'solaris.app',
  searchEngine: 'google',
  proxyEngine: 'scramjet',
  reducedMotion: false,
  compactChat: false,
  chatSounds: false,
  showTimestamps: true,
  cloakPreset: 'none',
  cloakTitle: 'Solaris',
  cloakIcon: '',
  panicKey: 'none',
  panicUrl: 'https://classroom.google.com',
};

export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  {
    id: 'yt-default',
    label: 'YouTube',
    url: 'https://www.youtube.com',
    iconType: 'youtube',
  },
];
