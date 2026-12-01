import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type {NextFunction, Request, Response} from 'express';
import {createServer as createViteServer} from 'vite';

dotenv.config();

interface RolePermissions {
  accessAdminPanel: boolean;
  timeout: boolean;
  warn: boolean;
  seeCoins: boolean;
  manageRoles: boolean;
  createRoles: boolean;
  giveRoles: boolean;
}

interface RoleItem {
  id: string;
  name: string;
  rank: number;
  color1: string;
  color2: string;
  permissions: RolePermissions;
}

interface ModerationEntry {
  id: string;
  type: 'warn' | 'timeout' | 'report' | 'delete_messages' | 'remove_photo';
  reason: string;
  actorUsername: string;
  durationMinutes?: number;
  createdAt: string;
}

interface StoredUser {
  username: string;
  displayName: string;
  passwordHash: string;
  avatarUrl: string;
  bio: string;
  coins: number;
  streak: number;
  lastActiveDate: string;
  lastSeenAt: string;
  createdAt: string;
  roleIds: string[];
  warningsCount: number;
  timeoutsCount: number;
  reportsCount: number;
  timeoutUntil: string | null;
  history: ModerationEntry[];
  friends: string[];
  nameColor?: string;
}

interface ChatMessageRecord {
  id: string;
  channel: string;
  authorUsername: string;
  content: string;
  replyToId?: string;
  replyToAuthor?: string;
  replyToSnippet?: string;
  pinned?: boolean;
  createdAt: string;
}

interface ReportRecord {
  id: string;
  targetUsername: string;
  reporterUsername: string;
  messageId?: string;
  messageContent?: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

interface SolarisStore {
  users: StoredUser[];
  roles: RoleItem[];
  messages: ChatMessageRecord[];
  reports: ReportRecord[];
  voiceMembers: string[];
  raidMode: boolean;
}

interface TokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const OWNER_USERNAMES = new Set(['serpent', 'meta']);
const OWNER_RANK = 1000;

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.solaris-data');
const STATE_FILE = path.resolve(DATA_DIR, 'state.json');
const LEGACY_USERS_FILE = path.resolve(DATA_DIR, 'users.json');

if (
  !STATE_FILE.startsWith(DATA_DIR + path.sep) ||
  !LEGACY_USERS_FILE.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid data storage path configuration');
}

const ALL_TRUE_PERMS: RolePermissions = {
  accessAdminPanel: true,
  timeout: true,
  warn: true,
  seeCoins: true,
  manageRoles: true,
  createRoles: true,
  giveRoles: true,
};

const ALL_FALSE_PERMS: RolePermissions = {
  accessAdminPanel: false,
  timeout: false,
  warn: false,
  seeCoins: false,
  manageRoles: false,
  createRoles: false,
  giveRoles: false,
};

function normalizeStoredUser(raw: Partial<StoredUser>): StoredUser {
  const now = new Date().toISOString();
  return {
    username: String(raw.username || '').toLowerCase(),
    displayName: String(raw.displayName || raw.username || 'User'),
    passwordHash: String(raw.passwordHash || ''),
    avatarUrl: typeof raw.avatarUrl === 'string' ? raw.avatarUrl : '',
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    coins: typeof raw.coins === 'number' ? raw.coins : 100,
    streak: typeof raw.streak === 'number' ? raw.streak : 1,
    lastActiveDate: raw.lastActiveDate || now.slice(0, 10),
    lastSeenAt: raw.lastSeenAt || now,
    createdAt: raw.createdAt || now,
    roleIds: Array.isArray(raw.roleIds) ? raw.roleIds : [],
    warningsCount: typeof raw.warningsCount === 'number' ? raw.warningsCount : 0,
    timeoutsCount: typeof raw.timeoutsCount === 'number' ? raw.timeoutsCount : 0,
    reportsCount: typeof raw.reportsCount === 'number' ? raw.reportsCount : 0,
    timeoutUntil: typeof raw.timeoutUntil === 'string' ? raw.timeoutUntil : null,
    history: Array.isArray(raw.history) ? raw.history : [],
    friends: Array.isArray(raw.friends) ? raw.friends : [],
    nameColor: typeof raw.nameColor === 'string' ? raw.nameColor : '',
  };
}

function readStore(): SolarisStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }

  let store: SolarisStore;

  if (!fs.existsSync(STATE_FILE)) {
    let migratedUsers: StoredUser[] = [];
    if (fs.existsSync(LEGACY_USERS_FILE)) {
      try {
        const legacyRaw = JSON.parse(fs.readFileSync(LEGACY_USERS_FILE, 'utf8'));
        if (Array.isArray(legacyRaw)) {
          migratedUsers = legacyRaw.map(normalizeStoredUser);
        }
      } catch {
        migratedUsers = [];
      }
    }
    store = {
      users: migratedUsers,
      roles: [],
      messages: [],
      reports: [],
      voiceMembers: [],
      raidMode: false,
    };
  } else {
    try {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<SolarisStore>;
      store = {
        users: Array.isArray(parsed.users)
          ? parsed.users.map(normalizeStoredUser)
          : [],
        roles: Array.isArray(parsed.roles) ? parsed.roles : [],
        messages: Array.isArray(parsed.messages) ? parsed.messages : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        voiceMembers: Array.isArray(parsed.voiceMembers) ? parsed.voiceMembers : [],
        raidMode: Boolean(parsed.raidMode),
      };
    } catch {
      store = {
        users: [],
        roles: [],
        messages: [],
        reports: [],
        voiceMembers: [],
        raidMode: false,
      };
    }
  }

  let founderRole = store.roles.find(
    (r) => r.id === 'role-founder' || r.name.toLowerCase() === 'founder',
  );
  if (!founderRole) {
    founderRole = {
      id: 'role-founder',
      name: 'Founder',
      rank: 950,
      color1: '#fcd34d',
      color2: '#f59e0b',
      permissions: {...ALL_TRUE_PERMS},
    };
    store.roles.push(founderRole);
  }

  for (const u of store.users) {
    if (OWNER_USERNAMES.has(u.username.toLowerCase())) {
      u.coins = 999999;
      if (!u.roleIds.includes(founderRole.id)) {
        u.roleIds.push(founderRole.id);
      }
    }
  }

  writeStore(store);
  return store;
}

function writeStore(store: SolarisStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  const tmpFile = path.resolve(DATA_DIR, `state.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temp path');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, STATE_FILE);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function signToken(username: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    sub: username,
    iat: now,
    exp: now + 60 * 60 * 24 * 7,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encodedPayload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as TokenPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function getDateKey(dateObj: Date): string {
  return dateObj.toISOString().slice(0, 10);
}

function updateUserStreak(user: StoredUser): boolean {
  const now = new Date();
  const today = getDateKey(now);
  let changed = false;
  user.lastSeenAt = now.toISOString();
  if (user.lastActiveDate !== today) {
    const yesterday = getDateKey(new Date(now.getTime() - 86_400_000));
    if (user.lastActiveDate === yesterday) {
      user.streak = (user.streak || 0) + 1;
    } else {
      user.streak = 1;
    }
    user.coins = (user.coins || 0) + 25;
    user.lastActiveDate = today;
    changed = true;
  }
  return changed;
}

function getUserRoles(user: StoredUser, allRoles: RoleItem[]): RoleItem[] {
  const roleMap = new Map(allRoles.map((r) => [r.id, r]));
  return user.roleIds
    .map((id) => roleMap.get(id))
    .filter((r): r is RoleItem => Boolean(r))
    .sort((a, b) => b.rank - a.rank);
}

function getEffectiveAuthority(user: StoredUser, allRoles: RoleItem[]) {
  const isOwner = OWNER_USERNAMES.has(user.username.toLowerCase());
  const roles = getUserRoles(user, allRoles);
  if (isOwner) {
    return {
      isOwner: true,
      roles,
      maxRank: OWNER_RANK,
      permissions: {...ALL_TRUE_PERMS},
      isAdmin: true,
    };
  }
  const perms: RolePermissions = {...ALL_FALSE_PERMS};
  let maxRank = 0;
  for (const r of roles) {
    if (r.rank > maxRank) maxRank = r.rank;
    for (const key of Object.keys(ALL_FALSE_PERMS) as Array<keyof RolePermissions>) {
      if (r.permissions[key]) {
        perms[key] = true;
      }
    }
  }
  return {
    isOwner: false,
    roles,
    maxRank,
    permissions: perms,
    isAdmin: perms.accessAdminPanel,
  };
}

function toAuthUser(user: StoredUser, allRoles: RoleItem[]) {
  const auth = getEffectiveAuthority(user, allRoles);
  const coins = auth.isOwner ? 999999 : user.coins;
  return {
    username: user.username,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    coins,
    streak: user.streak,
    lastActiveDate: user.lastActiveDate,
    createdAt: user.createdAt,
    roleIds: auth.roles.map((r) => r.id),
    roles: auth.roles,
    maxRank: auth.maxRank,
    permissions: auth.permissions,
    isOwner: auth.isOwner,
    isAdmin: auth.isAdmin,
    timeoutUntil: user.timeoutUntil,
    friends: user.friends,
    nameColor: user.nameColor || '',
  };
}

function isValidAvatarInput(val: string): boolean {
  if (val === '') return true;
  if (val.length > 260_000) return false;
  if (/^https:\/\//i.test(val) || /^http:\/\//i.test(val)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return true;
  }
  return false;
}

function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);
}

interface AuthedRequest extends Request {
  authUsername?: string;
}

function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({error: 'Authentication required'});
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({error: 'Invalid or expired session'});
    return;
  }

  const store = readStore();
  const user = store.users.find((u) => u.username === payload.sub);
  if (!user) {
    res.status(401).json({error: 'Account not found'});
    return;
  }

  updateUserStreak(user);
  writeStore(store);
  req.authUsername = user.username;
  next();
}

interface HyperbeamSessionRecord {
  ownerUsername: string;
  sessionId: string;
  embedUrl: string;
  adminToken: string;
  startUrl: string;
  createdAt: string;
  lastActivityAt: number;
}

const activeHyperbeamSessions = new Map<string, HyperbeamSessionRecord>();

function getHyperbeamApiKey(): string | null {
  const candidates = [
    process.env.HYPERBEAM_API_KEY?.trim(),
    process.env.VITE_HYPERBEAM_API_KEY?.trim(),
  ];
  for (const key of candidates) {
    if (key && key !== 'MY_HYPERBEAM_API_KEY') {
      return key;
    }
  }
  return null;
}

async function isHyperbeamSessionAlive(
  sessionId: string,
  apiKey: string,
): Promise<boolean> {
  try {
    const res = await fetch(
      `https://engine.hyperbeam.com/v0/vm/${encodeURIComponent(sessionId)}`,
      {headers: {Authorization: `Bearer ${apiKey}`}},
    );
    if (res.status === 404 || res.status === 410) return false;
    if (!res.ok) return true;
    const data = (await res.json().catch(() => ({}))) as {
      termination_date?: string | null;
    };
    return !data.termination_date;
  } catch {
    return true;
  }
}

async function reclaimIdleHyperbeamVm(apiKey: string): Promise<boolean> {
  try {
    const listRes = await fetch('https://engine.hyperbeam.com/v0/vm', {
      headers: {Authorization: `Bearer ${apiKey}`},
    });
    if (!listRes.ok) return false;
    const raw = (await listRes.json().catch(() => null)) as
      | Array<{id?: string; session_id?: string}>
      | {results?: Array<{id?: string; session_id?: string}>}
      | null;
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.results)
        ? raw.results
        : [];
    const activeIds = list
      .map((item) => item.session_id || item.id)
      .filter((id): id is string => Boolean(id));
    if (activeIds.length === 0) return false;

    const trackedBySessionId = new Map<string, HyperbeamSessionRecord>();
    for (const rec of activeHyperbeamSessions.values()) {
      trackedBySessionId.set(rec.sessionId, rec);
    }

    // Prefer orphaned VMs (not tracked in memory), otherwise oldest idle tracked VM
    let targetId = activeIds.find((id) => !trackedBySessionId.has(id));
    if (!targetId) {
      let oldestRec: HyperbeamSessionRecord | null = null;
      for (const id of activeIds) {
        const rec = trackedBySessionId.get(id);
        if (rec && (!oldestRec || rec.lastActivityAt < oldestRec.lastActivityAt)) {
          oldestRec = rec;
        }
      }
      if (oldestRec && Date.now() - oldestRec.lastActivityAt > 45_000) {
        targetId = oldestRec.sessionId;
      }
    }
    if (!targetId) return false;

    await fetch(
      `https://engine.hyperbeam.com/v0/vm/${encodeURIComponent(targetId)}`,
      {
        method: 'DELETE',
        headers: {Authorization: `Bearer ${apiKey}`},
      },
    ).catch(() => {});

    for (const [uname, rec] of activeHyperbeamSessions.entries()) {
      if (rec.sessionId === targetId) {
        activeHyperbeamSessions.delete(uname);
      }
    }
    return true;
  } catch {
    return false;
  }
}

function sanitizeVmStartUrl(raw: unknown): string | null {
  const input = typeof raw === 'string' ? raw.trim() : '';
  if (!input) return 'https://www.google.com';
  if (input.length > 500) return null;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(input)
    ? input
    : `https://${input}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({limit: '512kb'}));

  /* ---------------------------- Auth Routes ---------------------------- */
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const rawDisplayName =
      typeof req.body?.displayName === 'string'
        ? req.body.displayName.trim()
        : '';
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (rawDisplayName.length < 1 || rawDisplayName.length > 40) {
      res
        .status(400)
        .json({error: 'Display name must be between 1 and 40 characters'});
      return;
    }

    const normalizedUsername = rawUsername.toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(normalizedUsername)) {
      res.status(400).json({
        error:
          'Username must be 3–24 characters using letters, numbers, or underscores',
      });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({error: 'Password must be between 6 and 128 characters'});
      return;
    }

    const store = readStore();
    if (store.users.some((u) => u.username === normalizedUsername)) {
      res.status(409).json({error: 'That username is already taken'});
      return;
    }

    const now = new Date().toISOString();
    const newUser: StoredUser = {
      username: normalizedUsername,
      displayName: rawDisplayName,
      passwordHash: hashPassword(password),
      avatarUrl: '',
      bio: '',
      coins: 100,
      streak: 1,
      lastActiveDate: now.slice(0, 10),
      lastSeenAt: now,
      createdAt: now,
      roleIds: [],
      warningsCount: 0,
      timeoutsCount: 0,
      reportsCount: 0,
      timeoutUntil: null,
      history: [],
      friends: [],
    };

    store.users.push(newUser);
    writeStore(store);

    const token = signToken(newUser.username);
    res.status(201).json({token, user: toAuthUser(newUser, store.roles)});
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const rawUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    const normalizedUsername = rawUsername.toLowerCase();
    if (!normalizedUsername || !password) {
      res.status(400).json({error: 'Username and password are required'});
      return;
    }

    const store = readStore();
    const user = store.users.find((u) => u.username === normalizedUsername);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({error: 'Invalid username or password'});
      return;
    }

    updateUserStreak(user);
    writeStore(store);

    const token = signToken(user.username);
    res.json({token, user: toAuthUser(user, store.roles)});
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const user = store.users.find((u) => u.username === req.authUsername);
    if (!user) {
      res.status(401).json({error: 'Account not found'});
      return;
    }
    res.json({user: toAuthUser(user, store.roles)});
  });

  /* --------------------------- Account Profile ------------------------- */
  app.patch(
    '/api/account/profile',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const user = store.users.find((u) => u.username === req.authUsername);
      if (!user) {
        res.status(404).json({error: 'Account not found'});
        return;
      }

      const oldUsername = user.username;
      let nextUsername = oldUsername;

      if (typeof req.body?.username === 'string') {
        const candidate = req.body.username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,24}$/.test(candidate)) {
          res.status(400).json({
            error:
              'Username must be 3–24 characters using letters, numbers, or underscores',
          });
          return;
        }
        if (
          candidate !== oldUsername &&
          store.users.some((u) => u.username === candidate)
        ) {
          res.status(409).json({error: 'That username is already taken'});
          return;
        }
        nextUsername = candidate;
      }

      if (typeof req.body?.displayName === 'string') {
        const dn = req.body.displayName.trim();
        if (dn.length < 1 || dn.length > 40) {
          res.status(400).json({
            error: 'Display name must be between 1 and 40 characters',
          });
          return;
        }
        user.displayName = dn;
      }

      if (typeof req.body?.bio === 'string') {
        user.bio = req.body.bio.trim().slice(0, 180);
      }

      if (typeof req.body?.avatarUrl === 'string') {
        const av = req.body.avatarUrl.trim();
        if (!isValidAvatarInput(av)) {
          res.status(400).json({
            error:
              'Avatar must be a valid https:// URL or PNG/JPEG/WEBP/GIF image under 200KB',
          });
          return;
        }
        user.avatarUrl = av;
      }

      if (nextUsername !== oldUsername) {
        user.username = nextUsername;
        for (const msg of store.messages) {
          if (msg.authorUsername === oldUsername) {
            msg.authorUsername = nextUsername;
          }
          if (msg.replyToAuthor === oldUsername) {
            msg.replyToAuthor = nextUsername;
          }
        }
        for (const rep of store.reports) {
          if (rep.targetUsername === oldUsername) rep.targetUsername = nextUsername;
          if (rep.reporterUsername === oldUsername) rep.reporterUsername = nextUsername;
        }
        for (const u of store.users) {
          u.friends = u.friends.map((f) => (f === oldUsername ? nextUsername : f));
        }
        store.voiceMembers = store.voiceMembers.map((v) =>
          v === oldUsername ? nextUsername : v,
        );
      }

      writeStore(store);
      const token = signToken(user.username);
      res.json({token, user: toAuthUser(user, store.roles)});
    },
  );

  app.post(
    '/api/account/name-color',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const user = store.users.find((u) => u.username === req.authUsername);
      if (!user) {
        res.status(404).json({error: 'Account not found'});
        return;
      }
      const color =
        typeof req.body?.color === 'string' ? req.body.color.trim() : '';
      const cost = typeof req.body?.cost === 'number' ? req.body.cost : 0;

      if (color && !isValidHexColor(color)) {
        res.status(400).json({error: 'Invalid color hex'});
        return;
      }

      const isOwner = user.username === 'serpent' || user.username === 'meta';
      if (cost > 0 && !isOwner) {
        if ((user.coins || 0) < cost) {
          res.status(400).json({error: 'Not enough coins'});
          return;
        }
        user.coins = (user.coins || 0) - cost;
      }

      user.nameColor = color;
      writeStore(store);
      const token = signToken(user.username);
      res.json({ok: true, token, user: toAuthUser(user, store.roles)});
    },
  );

  app.post(
    '/api/account/password',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const currentPassword =
        typeof req.body?.currentPassword === 'string'
          ? req.body.currentPassword
          : '';
      const newPassword =
        typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!currentPassword) {
        res.status(400).json({error: 'Current password is required'});
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res
          .status(400)
          .json({error: 'New password must be between 6 and 128 characters'});
        return;
      }

      const store = readStore();
      const user = store.users.find((u) => u.username === req.authUsername);
      if (!user) {
        res.status(404).json({error: 'Account not found'});
        return;
      }

      if (!verifyPassword(currentPassword, user.passwordHash)) {
        res.status(401).json({error: 'Current password is incorrect'});
        return;
      }

      user.passwordHash = hashPassword(newPassword);
      writeStore(store);
      res.json({ok: true});
    },
  );

  /* ----------------------------- Chat Routes --------------------------- */
  app.get('/api/chat/state', requireAuth, (req: AuthedRequest, res: Response) => {
    const channel =
      typeof req.query.channel === 'string' && req.query.channel.trim()
        ? req.query.channel.trim().toLowerCase()
        : 'general';

    const store = readStore();
    const userMap = new Map(store.users.map((u) => [u.username, u]));

    const messages = store.messages
      .filter((m) => m.channel === channel)
      .map((m) => {
        const author = userMap.get(m.authorUsername);
        const authorAuth = author
          ? getEffectiveAuthority(author, store.roles)
          : {roles: [], maxRank: 0};
        return {
          ...m,
          authorDisplayName: author?.displayName || m.authorUsername,
          authorAvatarUrl: author?.avatarUrl || '',
          authorStreak: author?.streak || 1,
          authorRoles: authorAuth.roles,
          authorMaxRank: authorAuth.maxRank,
          authorNameColor: author?.nameColor || '',
        };
      });

    const voiceUsers = store.voiceMembers
      .map((uname) => userMap.get(uname))
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => ({
        username: u.username,
        displayName: u.displayName,
        avatarUrl: u.avatarUrl,
      }));

    const members = store.users
      .map((u) => {
        const auth = getEffectiveAuthority(u, store.roles);
        return {
          username: u.username,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          streak: u.streak,
          maxRank: auth.maxRank,
          roles: auth.roles,
          nameColor: u.nameColor || '',
        };
      })
      .sort((a, b) => b.maxRank - a.maxRank);

    res.json({
      channel,
      messages,
      raidMode: store.raidMode,
      voiceUsers,
      roles: store.roles,
      members,
    });
  });

  app.post(
    '/api/chat/messages',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const channel =
        typeof req.body?.channel === 'string' && req.body.channel.trim()
          ? req.body.channel.trim().toLowerCase()
          : 'general';
      const content =
        typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      const replyToId =
        typeof req.body?.replyToId === 'string' ? req.body.replyToId : undefined;

      if (!content || content.length > 1000) {
        res
          .status(400)
          .json({error: 'Message must be between 1 and 1000 characters'});
        return;
      }

      const store = readStore();
      const user = store.users.find((u) => u.username === req.authUsername);
      if (!user) {
        res.status(401).json({error: 'Account not found'});
        return;
      }

      const auth = getEffectiveAuthority(user, store.roles);

      if (user.timeoutUntil && Date.parse(user.timeoutUntil) > Date.now()) {
        const minsLeft = Math.max(
          1,
          Math.ceil((Date.parse(user.timeoutUntil) - Date.now()) / 60_000),
        );
        res.status(403).json({
          error: `You are timed out for ${minsLeft} more minute${minsLeft === 1 ? '' : 's'}.`,
        });
        return;
      }

      if (store.raidMode && !auth.isOwner) {
        const accountAgeMs = Date.now() - Date.parse(user.createdAt);
        if (accountAgeMs < 24 * 60 * 60 * 1000) {
          res.status(403).json({
            error:
              'Raid mode is enabled. Accounts created less than 24 hours ago cannot chat until raid mode is disabled.',
          });
          return;
        }
      }

      let replyToAuthor: string | undefined;
      let replyToSnippet: string | undefined;
      if (replyToId) {
        const targetMsg = store.messages.find((m) => m.id === replyToId);
        if (targetMsg) {
          replyToAuthor = targetMsg.authorUsername;
          replyToSnippet = targetMsg.content.slice(0, 72);
        }
      }

      const msg: ChatMessageRecord = {
        id: `msg-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        channel,
        authorUsername: user.username,
        content,
        replyToId,
        replyToAuthor,
        replyToSnippet,
        pinned: false,
        createdAt: new Date().toISOString(),
      };

      store.messages.push(msg);
      user.coins = (user.coins || 0) + 5;
      writeStore(store);

      res.status(201).json({
        message: {
          ...msg,
          authorDisplayName: user.displayName,
          authorAvatarUrl: user.avatarUrl,
          authorStreak: user.streak,
          authorRoles: auth.roles,
          authorMaxRank: auth.maxRank,
          authorNameColor: user.nameColor || '',
        },
        coins: user.coins,
      });
    },
  );

  app.post('/api/chat/voice', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const uname = req.authUsername!;
    const idx = store.voiceMembers.indexOf(uname);
    if (idx >= 0) {
      store.voiceMembers.splice(idx, 1);
    } else {
      store.voiceMembers.push(uname);
    }
    writeStore(store);
    res.json({joined: idx < 0, voiceMembers: store.voiceMembers});
  });

  app.delete(
    '/api/chat/messages/:id',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername);
      if (!actor) {
        res.status(401).json({error: 'Account not found'});
        return;
      }

      const msgIdx = store.messages.findIndex((m) => m.id === req.params.id);
      if (msgIdx < 0) {
        res.status(404).json({error: 'Message not found'});
        return;
      }

      const msg = store.messages[msgIdx];
      const actorAuth = getEffectiveAuthority(actor, store.roles);
      const author = store.users.find((u) => u.username === msg.authorUsername);
      const authorAuth = author
        ? getEffectiveAuthority(author, store.roles)
        : {maxRank: 0};

      const canModDelete =
        (actorAuth.isOwner ||
          actorAuth.permissions.warn ||
          actorAuth.permissions.timeout) &&
        actorAuth.maxRank > authorAuth.maxRank;

      if (msg.authorUsername !== actor.username && !canModDelete) {
        res.status(403).json({error: 'Not permitted to delete this message'});
        return;
      }

      store.messages.splice(msgIdx, 1);
      writeStore(store);
      res.json({deleted: true});
    },
  );

  app.post(
    '/api/chat/messages/:id/pin',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername);
      if (!actor) {
        res.status(401).json({error: 'Account not found'});
        return;
      }
      const actorAuth = getEffectiveAuthority(actor, store.roles);
      if (!actorAuth.isOwner && !actorAuth.permissions.accessAdminPanel) {
        res.status(403).json({error: 'Pinning requires moderator/admin permissions'});
        return;
      }
      const msg = store.messages.find((m) => m.id === req.params.id);
      if (!msg) {
        res.status(404).json({error: 'Message not found'});
        return;
      }
      msg.pinned = !msg.pinned;
      writeStore(store);
      res.json({pinned: msg.pinned});
    },
  );

  /* -------------------------- Profile & Social ------------------------- */
  app.get(
    '/api/users/:username',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetName = String(req.params.username || '').toLowerCase();
      const store = readStore();
      const viewer = store.users.find((u) => u.username === req.authUsername);
      const target = store.users.find((u) => u.username === targetName);
      if (!viewer || !target) {
        res.status(404).json({error: 'User not found'});
        return;
      }

      const viewerAuth = getEffectiveAuthority(viewer, store.roles);
      const targetAuth = getEffectiveAuthority(target, store.roles);
      const messagesSent = store.messages.filter(
        (m) => m.authorUsername === target.username,
      ).length;

      const canSeeCoins =
        viewer.username === target.username || viewerAuth.permissions.seeCoins;
      const canSeeModDetails =
        viewer.username === target.username ||
        viewerAuth.isAdmin ||
        viewerAuth.permissions.warn ||
        viewerAuth.permissions.timeout ||
        viewerAuth.permissions.giveRoles;

      res.json({
        profile: {
          username: target.username,
          displayName: target.displayName,
          avatarUrl: target.avatarUrl,
          bio: target.bio,
          streak: target.streak,
          createdAt: target.createdAt,
          lastActiveDate: target.lastActiveDate,
          messagesSent,
          roles: targetAuth.roles,
          roleIds: targetAuth.roles.map((r) => r.id),
          maxRank: targetAuth.maxRank,
          isOwner: targetAuth.isOwner,
          coins: canSeeCoins ? target.coins : undefined,
          warningsCount: target.warningsCount,
          timeoutsCount: target.timeoutsCount,
          reportsCount: target.reportsCount,
          timeoutUntil: target.timeoutUntil,
          history: canSeeModDetails ? target.history : [],
          isFriend: viewer.friends.includes(target.username),
        },
      });
    },
  );

  app.post(
    '/api/users/:username/friend',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetName = String(req.params.username || '').toLowerCase();
      const store = readStore();
      const viewer = store.users.find((u) => u.username === req.authUsername);
      const target = store.users.find((u) => u.username === targetName);
      if (!viewer || !target) {
        res.status(404).json({error: 'User not found'});
        return;
      }
      if (viewer.username === target.username) {
        res.status(400).json({error: 'Cannot add yourself as a friend'});
        return;
      }
      const idx = viewer.friends.indexOf(target.username);
      if (idx >= 0) {
        viewer.friends.splice(idx, 1);
      } else {
        viewer.friends.push(target.username);
      }
      writeStore(store);
      res.json({isFriend: idx < 0});
    },
  );

  /* ------------------------------- Reports ----------------------------- */
  app.post('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const targetUsername =
      typeof req.body?.targetUsername === 'string'
        ? req.body.targetUsername.trim().toLowerCase()
        : '';
    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const messageId =
      typeof req.body?.messageId === 'string' ? req.body.messageId : undefined;

    if (!targetUsername || !reason || reason.length > 300) {
      res.status(400).json({error: 'Target user and report reason are required'});
      return;
    }

    const store = readStore();
    const target = store.users.find((u) => u.username === targetUsername);
    if (!target) {
      res.status(404).json({error: 'Reported user not found'});
      return;
    }

    const msg = messageId
      ? store.messages.find((m) => m.id === messageId)
      : undefined;

    const report: ReportRecord = {
      id: `rep-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      targetUsername: target.username,
      reporterUsername: req.authUsername!,
      messageId: msg?.id,
      messageContent: msg?.content.slice(0, 200),
      reason,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    store.reports.unshift(report);
    target.reportsCount += 1;
    target.history.unshift({
      id: `hist-${Date.now()}`,
      type: 'report',
      reason,
      actorUsername: req.authUsername!,
      createdAt: report.createdAt,
    });
    writeStore(store);

    res.status(201).json({report});
  });

  /* --------------------------- Moderation Actions ---------------------- */
  function resolveModPair(
    store: SolarisStore,
    actorUsername: string,
    targetUsername: string,
  ) {
    const actor = store.users.find((u) => u.username === actorUsername);
    const target = store.users.find(
      (u) => u.username === targetUsername.toLowerCase(),
    );
    if (!actor || !target) return null;
    const actorAuth = getEffectiveAuthority(actor, store.roles);
    const targetAuth = getEffectiveAuthority(target, store.roles);
    return {actor, target, actorAuth, targetAuth};
  }

  app.post('/api/mod/warn', requireAuth, (req: AuthedRequest, res: Response) => {
    const targetUsername = String(req.body?.targetUsername || '');
    const reason =
      typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 240)
        : 'Issued warning';

    const store = readStore();
    const pair = resolveModPair(store, req.authUsername!, targetUsername);
    if (!pair) {
      res.status(404).json({error: 'User not found'});
      return;
    }
    const {actor, target, actorAuth, targetAuth} = pair;
    if (!actorAuth.permissions.warn) {
      res.status(403).json({error: 'Missing warn permission'});
      return;
    }
    if (actorAuth.maxRank <= targetAuth.maxRank) {
      res
        .status(403)
        .json({error: 'You can only moderate users below your role rank'});
      return;
    }

    target.warningsCount += 1;
    target.history.unshift({
      id: `hist-${Date.now()}`,
      type: 'warn',
      reason,
      actorUsername: actor.username,
      createdAt: new Date().toISOString(),
    });
    writeStore(store);
    res.json({ok: true});
  });

  app.post(
    '/api/mod/timeout',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetUsername = String(req.body?.targetUsername || '');
      const minutes = Number(req.body?.minutes);
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 240)
          : `Timed out for ${minutes}m`;

      if (!Number.isFinite(minutes) || minutes < 0 || minutes > 43200) {
        res.status(400).json({error: 'Invalid timeout duration in minutes'});
        return;
      }

      const store = readStore();
      const pair = resolveModPair(store, req.authUsername!, targetUsername);
      if (!pair) {
        res.status(404).json({error: 'User not found'});
        return;
      }
      const {actor, target, actorAuth, targetAuth} = pair;
      if (!actorAuth.permissions.timeout) {
        res.status(403).json({error: 'Missing timeout permission'});
        return;
      }
      if (actorAuth.maxRank <= targetAuth.maxRank) {
        res
          .status(403)
          .json({error: 'You can only moderate users below your role rank'});
        return;
      }

      if (minutes === 0) {
        target.timeoutUntil = null;
      } else {
        target.timeoutUntil = new Date(
          Date.now() + minutes * 60_000,
        ).toISOString();
        target.timeoutsCount += 1;
        target.history.unshift({
          id: `hist-${Date.now()}`,
          type: 'timeout',
          reason,
          durationMinutes: minutes,
          actorUsername: actor.username,
          createdAt: new Date().toISOString(),
        });
      }
      writeStore(store);
      res.json({ok: true, timeoutUntil: target.timeoutUntil});
    },
  );

  app.post(
    '/api/mod/delete-messages',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetUsername = String(req.body?.targetUsername || '');
      const store = readStore();
      const pair = resolveModPair(store, req.authUsername!, targetUsername);
      if (!pair) {
        res.status(404).json({error: 'User not found'});
        return;
      }
      const {actor, target, actorAuth, targetAuth} = pair;
      if (
        !actorAuth.isOwner &&
        !actorAuth.permissions.timeout &&
        !actorAuth.permissions.warn
      ) {
        res.status(403).json({error: 'Missing moderation permission'});
        return;
      }
      if (actorAuth.maxRank <= targetAuth.maxRank) {
        res
          .status(403)
          .json({error: 'You can only moderate users below your role rank'});
        return;
      }

      const before = store.messages.length;
      store.messages = store.messages.filter(
        (m) => m.authorUsername !== target.username,
      );
      const removed = before - store.messages.length;
      target.history.unshift({
        id: `hist-${Date.now()}`,
        type: 'delete_messages',
        reason: `Removed ${removed} message(s)`,
        actorUsername: actor.username,
        createdAt: new Date().toISOString(),
      });
      writeStore(store);
      res.json({ok: true, removed});
    },
  );

  app.post(
    '/api/mod/remove-photo',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetUsername = String(req.body?.targetUsername || '');
      const store = readStore();
      const pair = resolveModPair(store, req.authUsername!, targetUsername);
      if (!pair) {
        res.status(404).json({error: 'User not found'});
        return;
      }
      const {actor, target, actorAuth, targetAuth} = pair;
      if (
        !actorAuth.isOwner &&
        !actorAuth.permissions.warn &&
        !actorAuth.permissions.timeout
      ) {
        res.status(403).json({error: 'Missing moderation permission'});
        return;
      }
      if (actorAuth.maxRank <= targetAuth.maxRank) {
        res
          .status(403)
          .json({error: 'You can only moderate users below your role rank'});
        return;
      }

      target.avatarUrl = '';
      target.history.unshift({
        id: `hist-${Date.now()}`,
        type: 'remove_photo',
        reason: 'Profile photo removed by moderator',
        actorUsername: actor.username,
        createdAt: new Date().toISOString(),
      });
      writeStore(store);
      res.json({ok: true});
    },
  );

  app.post(
    '/api/mod/give-roles',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const targetUsername = String(req.body?.targetUsername || '');
      const roleIds = Array.isArray(req.body?.roleIds)
        ? req.body.roleIds.filter((x: unknown): x is string => typeof x === 'string')
        : [];

      const store = readStore();
      const pair = resolveModPair(store, req.authUsername!, targetUsername);
      if (!pair) {
        res.status(404).json({error: 'User not found'});
        return;
      }
      const {actor, target, actorAuth, targetAuth} = pair;
      if (!actorAuth.permissions.giveRoles) {
        res.status(403).json({error: 'Missing give roles permission'});
        return;
      }
      if (!actorAuth.isOwner && actor.username !== target.username && actorAuth.maxRank <= targetAuth.maxRank) {
        res
          .status(403)
          .json({error: 'You cannot edit roles of someone at or above your rank'});
        return;
      }

      const roleMap = new Map(store.roles.map((r) => [r.id, r]));
      const validIds: string[] = [];
      for (const id of roleIds) {
        const r = roleMap.get(id);
        if (!r) continue;
        if (!actorAuth.isOwner && r.rank >= actorAuth.maxRank) {
          res.status(403).json({
            error: `You cannot assign role "${r.name}" because its rank is not below yours`,
          });
          return;
        }
        validIds.push(id);
      }

      // Preserve any higher-ranked roles the actor couldn't touch if editing self
      const preservedHigher = target.roleIds.filter((id) => {
        const r = roleMap.get(id);
        return r && !actorAuth.isOwner && r.rank >= actorAuth.maxRank;
      });
      target.roleIds = Array.from(new Set([...preservedHigher, ...validIds]));
      writeStore(store);
      res.json({ok: true, roleIds: target.roleIds});
    },
  );

  /* ----------------------------- Admin Panel --------------------------- */
  function requireAdminPanelAccess(
    req: AuthedRequest,
    res: Response,
    next: NextFunction,
  ) {
    const store = readStore();
    const user = store.users.find((u) => u.username === req.authUsername);
    if (!user) {
      res.status(401).json({error: 'Account not found'});
      return;
    }
    const auth = getEffectiveAuthority(user, store.roles);
    if (!auth.permissions.accessAdminPanel) {
      res.status(403).json({
        error:
          'Admin panel access requires a role with Admin Panel permission or owner status (serpent / meta)',
      });
      return;
    }
    next();
  }

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername)!;
      const actorAuth = getEffectiveAuthority(actor, store.roles);

      const accounts = store.users.map((u) => {
        const auth = getEffectiveAuthority(u, store.roles);
        return {
          username: u.username,
          displayName: u.displayName,
          avatarUrl: u.avatarUrl,
          streak: u.streak,
          createdAt: u.createdAt,
          lastActiveDate: u.lastActiveDate,
          isOwner: auth.isOwner,
          isAdmin: auth.isAdmin,
          roles: auth.roles,
          roleIds: auth.roles.map((r) => r.id),
          maxRank: auth.maxRank,
          coins: actorAuth.permissions.seeCoins ? u.coins : undefined,
          warningsCount: u.warningsCount,
          timeoutsCount: u.timeoutsCount,
          reportsCount: u.reportsCount,
          timeoutUntil: u.timeoutUntil,
        };
      });

      res.json({
        totalAccounts: accounts.length,
        accounts,
        roles: [...store.roles].sort((a, b) => b.rank - a.rank),
        reports: store.reports,
        raidMode: store.raidMode,
      });
    },
  );

  app.post(
    '/api/admin/roles',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername)!;
      const actorAuth = getEffectiveAuthority(actor, store.roles);

      if (!actorAuth.permissions.createRoles) {
        res.status(403).json({error: 'Missing Create Roles permission'});
        return;
      }

      const name =
        typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const rank = Number(req.body?.rank);
      const color1 = req.body?.color1;
      const color2 = req.body?.color2;
      const rawPerms = req.body?.permissions || {};

      if (!name || name.length > 28) {
        res.status(400).json({error: 'Role name must be 1–28 characters'});
        return;
      }
      if (!Number.isInteger(rank) || rank < 1 || rank >= OWNER_RANK) {
        res.status(400).json({error: 'Rank must be an integer between 1 and 999'});
        return;
      }
      if (!actorAuth.isOwner && rank >= actorAuth.maxRank) {
        res.status(403).json({
          error: 'Role rank must be lower than your own highest rank',
        });
        return;
      }
      if (!isValidHexColor(color1) || !isValidHexColor(color2)) {
        res.status(400).json({error: 'Both role colors must be valid hex colors'});
        return;
      }

      const role: RoleItem = {
        id: `role-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        name,
        rank,
        color1,
        color2,
        permissions: {
          accessAdminPanel: Boolean(rawPerms.accessAdminPanel),
          timeout: Boolean(rawPerms.timeout),
          warn: Boolean(rawPerms.warn),
          seeCoins: Boolean(rawPerms.seeCoins),
          manageRoles: Boolean(rawPerms.manageRoles),
          createRoles: Boolean(rawPerms.createRoles),
          giveRoles: Boolean(rawPerms.giveRoles),
        },
      };

      store.roles.push(role);
      writeStore(store);
      res.status(201).json({role});
    },
  );

  app.patch(
    '/api/admin/roles/:id',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername)!;
      const actorAuth = getEffectiveAuthority(actor, store.roles);

      if (!actorAuth.permissions.manageRoles) {
        res.status(403).json({error: 'Missing Manage Roles permission'});
        return;
      }

      const role = store.roles.find((r) => r.id === req.params.id);
      if (!role) {
        res.status(404).json({error: 'Role not found'});
        return;
      }

      if (!actorAuth.isOwner && role.rank >= actorAuth.maxRank) {
        res.status(403).json({
          error: 'You cannot edit a role with rank equal to or above yours',
        });
        return;
      }

      if (typeof req.body?.name === 'string' && req.body.name.trim()) {
        role.name = req.body.name.trim().slice(0, 28);
      }
      if (req.body?.rank !== undefined) {
        const rank = Number(req.body.rank);
        if (!Number.isInteger(rank) || rank < 1 || rank >= OWNER_RANK) {
          res.status(400).json({error: 'Rank must be 1–999'});
          return;
        }
        if (!actorAuth.isOwner && rank >= actorAuth.maxRank) {
          res.status(403).json({error: 'Cannot set rank >= your own rank'});
          return;
        }
        role.rank = rank;
      }
      if (isValidHexColor(req.body?.color1)) role.color1 = req.body.color1;
      if (isValidHexColor(req.body?.color2)) role.color2 = req.body.color2;
      if (req.body?.permissions && typeof req.body.permissions === 'object') {
        const p = req.body.permissions;
        role.permissions = {
          accessAdminPanel: Boolean(p.accessAdminPanel),
          timeout: Boolean(p.timeout),
          warn: Boolean(p.warn),
          seeCoins: Boolean(p.seeCoins),
          manageRoles: Boolean(p.manageRoles),
          createRoles: Boolean(p.createRoles),
          giveRoles: Boolean(p.giveRoles),
        };
      }

      writeStore(store);
      res.json({role});
    },
  );

  app.delete(
    '/api/admin/roles/:id',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      const actor = store.users.find((u) => u.username === req.authUsername)!;
      const actorAuth = getEffectiveAuthority(actor, store.roles);

      if (!actorAuth.permissions.manageRoles) {
        res.status(403).json({error: 'Missing Manage Roles permission'});
        return;
      }

      const idx = store.roles.findIndex((r) => r.id === req.params.id);
      if (idx < 0) {
        res.status(404).json({error: 'Role not found'});
        return;
      }
      if (!actorAuth.isOwner && store.roles[idx].rank >= actorAuth.maxRank) {
        res.status(403).json({error: 'Cannot delete role at or above your rank'});
        return;
      }

      const [removed] = store.roles.splice(idx, 1);
      for (const u of store.users) {
        u.roleIds = u.roleIds.filter((id) => id !== removed.id);
      }
      writeStore(store);
      res.json({deleted: true});
    },
  );

  app.post(
    '/api/admin/raid-mode',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const store = readStore();
      store.raidMode = Boolean(req.body?.enabled);
      writeStore(store);
      res.json({raidMode: store.raidMode});
    },
  );

  app.patch(
    '/api/admin/reports/:id',
    requireAuth,
    requireAdminPanelAccess,
    (req: AuthedRequest, res: Response) => {
      const status = req.body?.status;
      if (status !== 'open' && status !== 'resolved' && status !== 'dismissed') {
        res.status(400).json({error: 'Invalid report status'});
        return;
      }
      const store = readStore();
      const report = store.reports.find((r) => r.id === req.params.id);
      if (!report) {
        res.status(404).json({error: 'Report not found'});
        return;
      }
      report.status = status;
      writeStore(store);
      res.json({report});
    },
  );

  /* ------------------------- Hyperbeam Browser VM ---------------------- */
  app.get(
    '/api/vm/session',
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const apiKey = getHyperbeamApiKey();
      const configured = Boolean(apiKey);
      let existing = activeHyperbeamSessions.get(req.authUsername!) || null;

      if (existing && apiKey) {
        const alive = await isHyperbeamSessionAlive(existing.sessionId, apiKey);
        if (!alive) {
          activeHyperbeamSessions.delete(req.authUsername!);
          existing = null;
        } else {
          existing.lastActivityAt = Date.now();
        }
      }

      res.json({
        configured,
        session: existing
          ? {
              sessionId: existing.sessionId,
              embedUrl: existing.embedUrl,
              adminToken: existing.adminToken,
              startUrl: existing.startUrl,
              createdAt: existing.createdAt,
            }
          : null,
      });
    },
  );

  app.post(
    '/api/vm/heartbeat',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const existing = activeHyperbeamSessions.get(req.authUsername!);
      if (existing) {
        existing.lastActivityAt = Date.now();
      }
      res.json({ok: true});
    },
  );

  app.post(
    '/api/vm/session',
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const apiKey = getHyperbeamApiKey();
      if (!apiKey) {
        res.status(503).json({
          configured: false,
          error: 'Browser VM service is currently unavailable.',
        });
        return;
      }

      const startUrl = sanitizeVmStartUrl(req.body?.startUrl);
      if (!startUrl) {
        res
          .status(400)
          .json({error: 'Starting URL must be a valid http or https URL'});
        return;
      }

      const dark = req.body?.dark !== false;
      const ublock = req.body?.ublock !== false;
      const forceNew = Boolean(req.body?.forceNew);

      const username = req.authUsername!;
      let existing = activeHyperbeamSessions.get(username);
      if (existing && !forceNew) {
        const alive = await isHyperbeamSessionAlive(existing.sessionId, apiKey);
        if (alive) {
          existing.lastActivityAt = Date.now();
          res.json({
            configured: true,
            session: {
              sessionId: existing.sessionId,
              embedUrl: existing.embedUrl,
              adminToken: existing.adminToken,
              startUrl: existing.startUrl,
              createdAt: existing.createdAt,
            },
          });
          return;
        }
        activeHyperbeamSessions.delete(username);
        existing = undefined;
      }

      if (existing && forceNew) {
        activeHyperbeamSessions.delete(username);
        try {
          await fetch(
            `https://engine.hyperbeam.com/v0/vm/${encodeURIComponent(existing.sessionId)}`,
            {
              method: 'DELETE',
              headers: {Authorization: `Bearer ${apiKey}`},
            },
          );
        } catch {
          // Best-effort cleanup before creating fresh VM
        }
      }

      const createVm = async () => {
        const hbRes = await fetch('https://engine.hyperbeam.com/v0/vm', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            start_url: startUrl,
            dark,
            ublock,
            width: 1280,
            height: 720,
            timeout: {
              offline: 120,
              inactive: 300,
              warning: 60,
            },
          }),
        });
        const hbData = (await hbRes.json().catch(() => ({}))) as {
          session_id?: string;
          embed_url?: string;
          admin_token?: string;
          message?: string;
          error?: string;
        };
        return {hbRes, hbData};
      };

      try {
        let {hbRes, hbData} = await createVm();

        if (!hbRes.ok && (hbRes.status === 402 || hbRes.status === 403 || hbRes.status === 429)) {
          const reclaimed = await reclaimIdleHyperbeamVm(apiKey);
          if (reclaimed) {
            ({hbRes, hbData} = await createVm());
          }
        }

        if (
          !hbRes.ok ||
          !hbData.session_id ||
          !hbData.embed_url ||
          !hbData.admin_token
        ) {
          res.status(hbRes.status >= 400 ? hbRes.status : 502).json({
            configured: true,
            error:
              hbData.message ||
              hbData.error ||
              'Hyperbeam rejected the VM launch request.',
          });
          return;
        }

        const session: HyperbeamSessionRecord = {
          ownerUsername: username,
          sessionId: hbData.session_id,
          embedUrl: hbData.embed_url,
          adminToken: hbData.admin_token,
          startUrl,
          createdAt: new Date().toISOString(),
          lastActivityAt: Date.now(),
        };
        activeHyperbeamSessions.set(username, session);

        res.status(201).json({
          configured: true,
          session: {
            sessionId: session.sessionId,
            embedUrl: session.embedUrl,
            adminToken: session.adminToken,
            startUrl: session.startUrl,
            createdAt: session.createdAt,
          },
        });
      } catch {
        res.status(502).json({
          configured: true,
          error: 'Could not reach Hyperbeam API to create a VM session.',
        });
      }
    },
  );

  app.delete(
    '/api/vm/session',
    requireAuth,
    async (req: AuthedRequest, res: Response) => {
      const username = req.authUsername!;
      const existing = activeHyperbeamSessions.get(username);
      activeHyperbeamSessions.delete(username);

      const apiKey = getHyperbeamApiKey();
      if (existing && apiKey) {
        try {
          await fetch(
            `https://engine.hyperbeam.com/v0/vm/${encodeURIComponent(existing.sessionId)}`,
            {
              method: 'DELETE',
              headers: {Authorization: `Bearer ${apiKey}`},
            },
          );
        } catch {
          // Session cleared locally even if Hyperbeam already timed it out
        }
      }

      res.json({terminated: true});
    },
  );

  /* ------------------- Scramjet / BareMux / Epoxy Assets ---------------- */
  const scramjetDir = path.resolve(
    process.cwd(),
    'node_modules/@mercuryworkshop/scramjet/dist',
  );
  const baremuxDir = path.resolve(
    process.cwd(),
    'node_modules/@mercuryworkshop/bare-mux/dist',
  );
  const epoxyDir = path.resolve(
    process.cwd(),
    'node_modules/@mercuryworkshop/epoxy-transport/dist',
  );

  app.use(
    '/scram',
    express.static(scramjetDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.wasm')) {
          res.setHeader('Content-Type', 'application/wasm');
        }
      },
    }),
  );
  app.use('/baremux', express.static(baremuxDir));
  app.use(
    '/epoxy',
    express.static(epoxyDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.mjs') || filePath.endsWith('.js')) {
          res.setHeader(
            'Content-Type',
            'application/javascript; charset=utf-8',
          );
        }
      },
    }),
  );

  if (!IS_PROD) {
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const {search, hash} = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + hash;
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Solaris server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Solaris server:', err);
  process.exit(1);
});
