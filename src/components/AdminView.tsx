import {Edit3, Lock, Plus, Trash2} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useCallback, useEffect, useState} from 'react';
import {
  AuthUser,
  DEFAULT_SHORTCUTS,
  ReportItem,
  RoleItem,
  RolePermissions,
} from '../types';
import {ProfileModal} from './ProfileModal';
import {UserAvatar} from './UserAvatar';

interface AdminViewProps {
  authUser: AuthUser;
  authToken: string;
  tabCount: number;
  shortcutCount: number;
  onResetShortcuts: () => void;
  onResetSettings: () => void;
  onRefreshUser: () => void;
}

interface AdminAccountRow {
  username: string;
  displayName: string;
  avatarUrl: string;
  streak: number;
  createdAt: string;
  lastActiveDate: string;
  isOwner: boolean;
  isAdmin: boolean;
  roles: RoleItem[];
  roleIds: string[];
  maxRank: number;
  coins?: number;
  warningsCount: number;
  timeoutsCount: number;
  reportsCount: number;
  timeoutUntil: string | null;
}

const PERMISSION_META: Array<{key: keyof RolePermissions; label: string}> = [
  {key: 'accessAdminPanel', label: 'Access admin panel'},
  {key: 'timeout', label: 'Time people out'},
  {key: 'warn', label: 'Warn'},
  {key: 'seeCoins', label: 'See peoples coins'},
  {key: 'manageRoles', label: 'Manage roles'},
  {key: 'createRoles', label: 'Create roles'},
  {key: 'giveRoles', label: 'Give roles'},
];

const EMPTY_PERMS: RolePermissions = {
  accessAdminPanel: false,
  timeout: false,
  warn: false,
  seeCoins: false,
  manageRoles: false,
  createRoles: false,
  giveRoles: false,
};

export function AdminView({
  authUser,
  authToken,
  tabCount,
  shortcutCount,
  onResetShortcuts,
  onResetSettings,
  onRefreshUser,
}: AdminViewProps) {
  const [section, setSection] = useState<'roles' | 'members' | 'reports' | 'workspace'>('roles');
  const [accounts, setAccounts] = useState<AdminAccountRow[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [raidMode, setRaidMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inspectUsername, setInspectUsername] = useState<string | null>(null);

  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleRank, setRoleRank] = useState(10);
  const [color1, setColor1] = useState('#ffffff');
  const [color2, setColor2] = useState('#71717a');
  const [rolePerms, setRolePerms] = useState<RolePermissions>({...EMPTY_PERMS});

  const loadOverview = useCallback(async () => {
    if (!authUser.isAdmin) return;
    try {
      const res = await fetch('/api/admin/overview', {
        headers: {Authorization: `Bearer ${authToken}`},
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not load admin');
      setAccounts(data.accounts || []);
      setRoles(data.roles || []);
      setReports(data.reports || []);
      setRaidMode(Boolean(data.raidMode));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin');
    }
  }, [authUser.isAdmin, authToken]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!authUser.isAdmin) {
    return (
      <div className="solaris-scroll h-full w-full overflow-y-auto px-5 pt-16 pb-10 sm:px-10">
        <div className="mx-auto max-w-xl">
          <div className="solaris-panel flex flex-col items-center justify-center rounded-xl p-10 text-center">
            <Lock className="mb-3 h-6 w-6 text-zinc-400" />
            <h2 className="text-lg font-semibold text-white">Restricted</h2>
            <p className="mt-1.5 text-sm text-zinc-400">
              Admin access is limited to serpent, meta, and roles with admin permission.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleName('');
    setRoleRank(Math.min(10, Math.max(1, authUser.maxRank - 1)));
    setColor1('#ffffff');
    setColor2('#71717a');
    setRolePerms({...EMPTY_PERMS});
  };

  const startEditRole = (role: RoleItem) => {
    setEditingRoleId(role.id);
    setRoleName(role.name);
    setRoleRank(role.rank);
    setColor1(role.color1);
    setColor2(role.color2);
    setRolePerms({...role.permissions});
    setError(null);
  };

  const handleSaveRole = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const url = editingRoleId
      ? `/api/admin/roles/${encodeURIComponent(editingRoleId)}`
      : '/api/admin/roles';
    const method = editingRoleId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name: roleName.trim(),
        rank: Number(roleRank),
        color1,
        color2,
        permissions: rolePerms,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not save role');
      return;
    }

    setNotice(editingRoleId ? `Saved ${data.role.name}.` : `Created ${data.role.name}.`);
    resetRoleForm();
    loadOverview();
    onRefreshUser();
  };

  const handleDeleteRole = async (role: RoleItem) => {
    setError(null);
    const res = await fetch(`/api/admin/roles/${encodeURIComponent(role.id)}`, {
      method: 'DELETE',
      headers: {Authorization: `Bearer ${authToken}`},
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not delete role');
      return;
    }
    setNotice(`Deleted ${role.name}.`);
    if (editingRoleId === role.id) resetRoleForm();
    loadOverview();
    onRefreshUser();
  };

  const handleToggleRaidMode = async () => {
    const res = await fetch('/api/admin/raid-mode', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({enabled: !raidMode}),
    });
    const data = await res.json();
    if (res.ok) {
      setRaidMode(Boolean(data.raidMode));
      setNotice(
        data.raidMode
          ? 'Raid mode turned on (new accounts under 24h cannot chat).'
          : 'Raid mode turned off.',
      );
    }
  };

  const handleReportStatus = async (
    reportId: string,
    status: 'resolved' | 'dismissed',
  ) => {
    const res = await fetch(
      `/api/admin/reports/${encodeURIComponent(reportId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({status}),
      },
    );
    if (res.ok) loadOverview();
  };

  const canCreateOrEdit = editingRoleId
    ? authUser.permissions.manageRoles
    : authUser.permissions.createRoles;

  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  return (
    <div className="solaris-scroll h-full w-full overflow-y-auto px-5 pt-16 pb-10 sm:px-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Admin</h1>
            <p className="mt-0.5 text-xs text-zinc-400">
              @{authUser.username} · Rank {authUser.maxRank}
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleRaidMode}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              raidMode
                ? 'border-red-400/50 bg-red-500/20 text-red-100'
                : 'border-white/[0.12] bg-white/[0.04] text-zinc-300 hover:bg-white/[0.09] hover:text-white'
            }`}
          >
            Raid mode: {raidMode ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-6 border-b border-white/[0.07] text-sm">
          {(
            [
              {id: 'roles', label: 'Roles'},
              {id: 'members', label: `Members (${accounts.length})`},
              {id: 'reports', label: `Reports${openReportsCount ? ` (${openReportsCount})` : ''}`},
              {id: 'workspace', label: 'Workspace'},
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`border-b-2 pb-2.5 text-xs font-medium transition-colors ${
                section === t.id
                  ? 'border-white text-white'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-lg border border-white/[0.12] bg-white/[0.05] px-4 py-2.5 text-xs text-zinc-200">
            {notice}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{opacity: 0, y: 6}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -4}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
          >
        {section === 'roles' && (
          <div className="grid gap-5 lg:grid-cols-5">
            <form
              onSubmit={handleSaveRole}
              className="solaris-panel space-y-4 rounded-xl p-5 lg:col-span-2"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  {editingRoleId ? 'Edit role' : 'New role'}
                </h2>
                {editingRoleId && (
                  <button
                    type="button"
                    onClick={resetRoleForm}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs text-zinc-400">
                    Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={28}
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="Moderator"
                    className="w-full rounded-lg border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    Rank
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={Math.max(1, authUser.maxRank - 1)}
                    value={roleRank}
                    onChange={(e) => setRoleRank(Number(e.target.value))}
                    className="w-full rounded-lg border border-white/[0.1] bg-black/45 px-3 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-black/40 px-3 py-1.5 text-xs text-zinc-300">
                  <span>Color 1</span>
                  <input
                    type="color"
                    value={color1}
                    onChange={(e) => setColor1(e.target.value)}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-black/40 px-3 py-1.5 text-xs text-zinc-300">
                  <span>Color 2</span>
                  <input
                    type="color"
                    value={color2}
                    onChange={(e) => setColor2(e.target.value)}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>Preview</span>
                <span
                  className="rounded px-2.5 py-0.5 text-[11px] font-semibold text-black"
                  style={{
                    background: `linear-gradient(135deg, ${color1}, ${color2})`,
                  }}
                >
                  {roleName.trim() || 'Role'}
                </span>
              </div>

              <div className="space-y-1 border-t border-white/[0.07] pt-3">
                {PERMISSION_META.map((perm) => (
                  <label
                    key={perm.key}
                    className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.04]"
                  >
                    <span>{perm.label}</span>
                    <input
                      type="checkbox"
                      checked={rolePerms[perm.key]}
                      onChange={(e) =>
                        setRolePerms((prev) => ({
                          ...prev,
                          [perm.key]: e.target.checked,
                        }))
                      }
                      className="h-3.5 w-3.5 accent-white"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                disabled={!canCreateOrEdit}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-white py-2.5 text-xs font-semibold text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingRoleId ? 'Save role' : 'Create role'}</span>
              </button>
            </form>

            <div className="solaris-panel divide-y divide-white/[0.07] rounded-xl lg:col-span-3">
              {roles.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  No roles yet.
                </div>
              ) : (
                roles.map((role) => {
                  const canTouch =
                    authUser.permissions.manageRoles &&
                    (authUser.isOwner || role.rank < authUser.maxRank);
                  const activePerms = PERMISSION_META.filter(
                    (p) => role.permissions[p.key],
                  );

                  return (
                    <div key={role.id} className="p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="rounded px-2.5 py-0.5 text-xs font-semibold text-black"
                            style={{
                              background: `linear-gradient(135deg, ${role.color1}, ${role.color2})`,
                            }}
                          >
                            {role.name}
                          </span>
                          <span className="font-mono-tabular text-xs text-zinc-500">
                            Rank {role.rank}
                          </span>
                        </div>

                        {canTouch && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditRole(role)}
                              aria-label={`Edit ${role.name}`}
                              className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRole(role)}
                              aria-label={`Delete ${role.name}`}
                              className="rounded-md p-1.5 text-zinc-400 hover:bg-red-500/15 hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="mt-2 text-[11px] text-zinc-400">
                        {activePerms.length === 0
                          ? 'No permissions'
                          : activePerms.map((p) => p.label).join(' · ')}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {section === 'members' && (
          <div className="solaris-panel divide-y divide-white/[0.07] rounded-xl">
            {accounts.map((acc) => (
              <div
                key={acc.username}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="flex items-center gap-3">
                  <UserAvatar
                    username={acc.username}
                    displayName={acc.displayName}
                    avatarUrl={acc.avatarUrl}
                    size="sm"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium text-white">
                        {acc.displayName}
                      </span>
                      <span className="text-xs text-zinc-500">
                        @{acc.username}
                      </span>
                      {acc.roles.map((r) => (
                        <span
                          key={r.id}
                          className="rounded px-1.5 py-0.5 text-[10px] font-semibold text-black"
                          style={{
                            background: `linear-gradient(135deg, ${r.color1}, ${r.color2})`,
                          }}
                        >
                          {r.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      Rank {acc.maxRank} · {acc.streak}d streak
                      {typeof acc.coins === 'number' && ` · ${acc.coins} coins`}
                      {` · ${acc.warningsCount} warnings · ${acc.timeoutsCount} timeouts`}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectUsername(acc.username)}
                  className="rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white hover:text-black"
                >
                  Manage
                </button>
              </div>
            ))}
          </div>
        )}

        {section === 'reports' && (
          <div className="solaris-panel divide-y divide-white/[0.07] rounded-xl">
            {reports.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500">
                No reports yet.
              </div>
            ) : (
              reports.map((rep) => (
                <div key={rep.id} className="space-y-2 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-zinc-300">
                      <span className="font-semibold text-white">
                        @{rep.targetUsername}
                      </span>{' '}
                      reported by @{rep.reporterUsername}
                      <span className="text-zinc-500">
                        {' '}
                        · {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium capitalize text-zinc-400">
                      {rep.status}
                    </span>
                  </div>

                  {rep.messageContent && (
                    <div className="rounded-lg border border-white/[0.07] bg-black/40 px-3 py-2 text-xs text-zinc-400">
                      &ldquo;{rep.messageContent}&rdquo;
                    </div>
                  )}

                  <p className="text-sm text-zinc-200">{rep.reason}</p>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setInspectUsername(rep.targetUsername)}
                      className="rounded-lg border border-white/[0.12] px-3 py-1 text-xs text-zinc-200 hover:bg-white/[0.08]"
                    >
                      Open user
                    </button>
                    {rep.status === 'open' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReportStatus(rep.id, 'resolved')}
                          className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-black hover:bg-zinc-200"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReportStatus(rep.id, 'dismissed')}
                          className="rounded-lg border border-white/[0.1] px-3 py-1 text-xs text-zinc-400 hover:text-white"
                        >
                          Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {section === 'workspace' && (
          <div className="solaris-panel space-y-4 rounded-xl p-5">
            <div className="flex items-center gap-4 text-xs text-zinc-400">
              <span>{tabCount} open tabs</span>
              <span>·</span>
              <span>{shortcutCount} saved shortcuts</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetShortcuts();
                  setNotice(
                    `Shortcuts reset (${DEFAULT_SHORTCUTS.length} item).`,
                  );
                }}
                className="rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.08]"
              >
                Reset shortcuts
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSettings();
                  setNotice('Settings restored.');
                }}
                className="rounded-lg border border-white/[0.12] px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.08]"
              >
                Restore defaults
              </button>
            </div>
          </div>
        )}
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {inspectUsername && (
          <ProfileModal
            username={inspectUsername}
            authToken={authToken}
            authUser={authUser}
            allRoles={roles}
            onClose={() => setInspectUsername(null)}
            onRefreshChat={() => {
              loadOverview();
              onRefreshUser();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
