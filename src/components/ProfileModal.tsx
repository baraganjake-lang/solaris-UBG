import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Coins,
  Flag,
  ImageOff,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {FormEvent, useEffect, useState} from 'react';
import {AuthUser, PublicProfile, RoleItem} from '../types';
import {UserAvatar} from './UserAvatar';

interface ProfileModalProps {
  username: string;
  authToken: string;
  authUser: AuthUser;
  allRoles: RoleItem[];
  initialReportMessage?: {id: string; content: string} | null;
  onClose: () => void;
  onRefreshChat: () => void;
}

export function ProfileModal({
  username,
  authToken,
  authUser,
  allRoles,
  initialReportMessage = null,
  onClose,
  onRefreshChat,
}: ProfileModalProps) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'profile' | 'mod' | 'report'>(
    initialReportMessage ? 'report' : 'profile',
  );
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Mod controls state
  const [modSubAction, setModSubAction] = useState<'warn' | 'timeout' | null>(null);
  const [warnReason, setWarnReason] = useState('');
  const [timeoutMinutes, setTimeoutMinutes] = useState(10);
  const [timeoutReason, setTimeoutReason] = useState('');

  // Report form state
  const [reportReason, setReportReason] = useState('');

  const loadProfile = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/users/${encodeURIComponent(username.toLowerCase())}`,
        {headers: {Authorization: `Bearer ${authToken}`}},
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not load profile');
      setProfile(data.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [username]);

  const canModerateTarget =
    profile &&
    profile.username !== authUser.username &&
    authUser.maxRank > profile.maxRank &&
    (authUser.isOwner ||
      authUser.permissions.warn ||
      authUser.permissions.timeout ||
      authUser.permissions.giveRoles);

  const handleToggleFriend = async () => {
    if (!profile) return;
    try {
      const res = await fetch(
        `/api/users/${encodeURIComponent(profile.username)}/friend`,
        {
          method: 'POST',
          headers: {Authorization: `Bearer ${authToken}`},
        },
      );
      const data = await res.json();
      if (res.ok) {
        setProfile({...profile, isFriend: data.isFriend});
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !reportReason.trim()) return;
    setError(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          targetUsername: profile.username,
          reason: reportReason.trim(),
          messageId: initialReportMessage?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to submit report');
      setReportReason('');
      setActionNotice('Report submitted to moderators.');
      setViewMode('profile');
      loadProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report failed');
    }
  };

  const handleWarn = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError(null);
    const res = await fetch('/api/mod/warn', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        targetUsername: profile.username,
        reason: warnReason.trim() || 'Rule violation warning',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not warn user');
      return;
    }
    setWarnReason('');
    setModSubAction(null);
    setActionNotice(`Issued warning to @${profile.username}.`);
    loadProfile();
  };

  const handleTimeout = async (mins: number) => {
    if (!profile) return;
    setError(null);
    const res = await fetch('/api/mod/timeout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        targetUsername: profile.username,
        minutes: mins,
        reason: timeoutReason.trim() || (mins === 0 ? 'Timeout cleared' : `Timed out for ${mins}m`),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not time out user');
      return;
    }
    setTimeoutReason('');
    setModSubAction(null);
    setActionNotice(
      mins === 0
        ? `Cleared timeout for @${profile.username}.`
        : `Timed out @${profile.username} for ${mins}m.`,
    );
    loadProfile();
  };

  const handleDeleteMessages = async () => {
    if (!profile) return;
    const res = await fetch('/api/mod/delete-messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({targetUsername: profile.username}),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not delete messages');
      return;
    }
    setActionNotice(`Deleted ${data.removed || 0} message(s) by @${profile.username}.`);
    onRefreshChat();
    loadProfile();
  };

  const handleRemovePhoto = async () => {
    if (!profile) return;
    const res = await fetch('/api/mod/remove-photo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({targetUsername: profile.username}),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not remove photo');
      return;
    }
    setActionNotice(`Removed profile photo for @${profile.username}.`);
    onRefreshChat();
    loadProfile();
  };

  const handleToggleRole = async (roleId: string) => {
    if (!profile) return;
    const has = profile.roleIds.includes(roleId);
    const nextIds = has
      ? profile.roleIds.filter((id) => id !== roleId)
      : [...profile.roleIds, roleId];
    const res = await fetch('/api/mod/give-roles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        targetUsername: profile.username,
        roleIds: nextIds,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error || 'Could not update roles');
      return;
    }
    onRefreshChat();
    loadProfile();
  };

  const topRole = profile?.roles[0];
  const joinedFormatted = profile
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

  return (
    <motion.div
      initial={{opacity: 0}}
      animate={{opacity: 1}}
      exit={{opacity: 0}}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{opacity: 0, scale: 0.94, y: 12}}
        animate={{opacity: 1, scale: 1, y: 0}}
        exit={{opacity: 0, scale: 0.94, y: 10}}
        transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[380px] overflow-hidden rounded-[28px] border border-white/[0.1] bg-[#0b0b0e] shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
      >
        {loading || !profile ? (
          <div className="p-8 text-center text-sm text-neutral-400">
            {error || 'Loading profile...'}
          </div>
        ) : viewMode === 'mod' ? (
          /* ---------------- Picture 3: Moderation / Admin Powers View ---------------- */
          <div>
            {/* Deep crimson top banner matching Picture 3 */}
            <div className="relative h-24 bg-[#6e212e] px-4 pt-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewMode('profile')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-medium text-white/90 hover:bg-black/50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>@{profile.username}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/30 text-white/90 hover:bg-black/50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="solaris-scroll max-h-[75vh] space-y-5 overflow-y-auto p-5">
              {error && (
                <div className="rounded-2xl border border-red-400/30 bg-red-500/15 px-3.5 py-2 text-xs text-red-200">
                  {error}
                </div>
              )}
              {actionNotice && (
                <div className="rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-zinc-200">
                  {actionNotice}
                </div>
              )}

              {/* MODERATION 3 stat cards */}
              <div>
                <div className="mb-2.5 text-[11px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                  MODERATION
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                    <div className="font-mono-tabular text-lg font-bold text-white">
                      {profile.warningsCount}
                    </div>
                    <div className="text-[11px] text-neutral-400">warnings</div>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                    <div className="font-mono-tabular text-lg font-bold text-white">
                      {profile.timeoutsCount}
                    </div>
                    <div className="text-[11px] text-neutral-400">timeouts</div>
                  </div>
                  <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                    <div className="font-mono-tabular text-lg font-bold text-white">
                      {profile.reportsCount}
                    </div>
                    <div className="text-[11px] text-neutral-400">reports</div>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.07]" />

              {/* ACTIONS 2x2 grid matching Picture 3 */}
              <div>
                <div className="mb-2.5 text-[11px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                  ACTIONS
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={!authUser.permissions.warn}
                    onClick={() =>
                      setModSubAction(modSubAction === 'warn' ? null : 'warn')
                    }
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.09] disabled:opacity-40"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Warn</span>
                  </button>

                  <button
                    type="button"
                    disabled={!authUser.permissions.timeout}
                    onClick={() =>
                      setModSubAction(
                        modSubAction === 'timeout' ? null : 'timeout',
                      )
                    }
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.09] disabled:opacity-40"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Time out</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDeleteMessages}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.09]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete messages</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3 text-xs font-semibold text-white transition-colors hover:bg-white/[0.09]"
                  >
                    <ImageOff className="h-3.5 w-3.5" />
                    <span>Remove photo</span>
                  </button>
                </div>

                {/* Inline Warn or Timeout form */}
                <AnimatePresence>
                  {modSubAction === 'warn' && (
                    <motion.form
                      initial={{opacity: 0, height: 0}}
                      animate={{opacity: 1, height: 'auto'}}
                      exit={{opacity: 0, height: 0}}
                      onSubmit={handleWarn}
                      className="mt-3 space-y-2 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3"
                    >
                      <input
                        type="text"
                        value={warnReason}
                        onChange={(e) => setWarnReason(e.target.value)}
                        placeholder="Warning reason..."
                        className="w-full rounded-full border border-white/[0.1] bg-black/40 px-3.5 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setModSubAction(null)}
                          className="rounded-full px-3 py-1 text-xs text-neutral-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-full bg-white px-4 py-1 text-xs font-semibold text-neutral-950"
                        >
                          Send Warning
                        </button>
                      </div>
                    </motion.form>
                  )}

                  {modSubAction === 'timeout' && (
                    <motion.div
                      initial={{opacity: 0, height: 0}}
                      animate={{opacity: 1, height: 'auto'}}
                      exit={{opacity: 0, height: 0}}
                      className="mt-3 space-y-2.5 overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3"
                    >
                      <div className="flex flex-wrap gap-1.5">
                        {[1, 5, 15, 60, 1440].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setTimeoutMinutes(m)}
                            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                              timeoutMinutes === m
                                ? 'bg-white text-neutral-950'
                                : 'bg-white/[0.07] text-neutral-300'
                            }`}
                          >
                            {m >= 60 ? `${m / 60}h` : `${m}m`}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={43200}
                          value={timeoutMinutes}
                          onChange={(e) => setTimeoutMinutes(Number(e.target.value))}
                          className="w-20 rounded-full border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white focus:outline-none"
                        />
                        <input
                          type="text"
                          value={timeoutReason}
                          onChange={(e) => setTimeoutReason(e.target.value)}
                          placeholder="Reason (optional)"
                          className="flex-1 rounded-full border border-white/[0.1] bg-black/40 px-3 py-1.5 text-xs text-white focus:outline-none"
                        />
                      </div>
                      <div className="flex justify-between gap-2">
                        {profile.timeoutUntil &&
                        Date.parse(profile.timeoutUntil) > Date.now() ? (
                          <button
                            type="button"
                            onClick={() => handleTimeout(0)}
                            className="rounded-full border border-white/15 px-3 py-1 text-xs text-zinc-200 hover:bg-white/[0.06]"
                          >
                            Remove Timeout
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => handleTimeout(timeoutMinutes)}
                          className="rounded-full bg-white px-4 py-1 text-xs font-semibold text-neutral-950"
                        >
                          Apply Timeout
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ROLES assignment if actor has giveRoles */}
              {authUser.permissions.giveRoles && allRoles.length > 0 && (
                <>
                  <div className="border-t border-white/[0.07]" />
                  <div>
                    <div className="mb-2.5 text-[11px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                      ASSIGN ROLES (BELOW RANK {authUser.maxRank})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {allRoles
                        .filter(
                          (r) => authUser.isOwner || r.rank < authUser.maxRank,
                        )
                        .map((role) => {
                          const assigned = profile.roleIds.includes(role.id);
                          return (
                            <button
                              key={role.id}
                              type="button"
                              onClick={() => handleToggleRole(role.id)}
                              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-all ${
                                assigned
                                  ? 'border-white/40 text-white shadow-sm'
                                  : 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-white'
                              }`}
                              style={
                                assigned
                                  ? {
                                      background: `linear-gradient(135deg, ${role.color1}, ${role.color2})`,
                                    }
                                  : undefined
                              }
                            >
                              {assigned ? '✓ ' : '+ '}
                              {role.name} · R{role.rank}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                </>
              )}

              <div className="border-t border-white/[0.07]" />

              {/* HISTORY matching Picture 3 */}
              <div>
                <div className="mb-2 text-[11px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                  HISTORY
                </div>
                {profile.history.length === 0 ? (
                  <p className="text-xs leading-relaxed text-neutral-500">
                    Nothing yet. Warnings, timeouts and reports show up here.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {profile.history.slice(0, 8).map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between text-neutral-300">
                          <span className="font-semibold capitalize text-white">
                            {entry.type.replace('_', ' ')}
                          </span>
                          <span className="text-[11px] text-neutral-500">
                            by @{entry.actorUsername}
                          </span>
                        </div>
                        <div className="mt-0.5 text-neutral-400">
                          {entry.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : viewMode === 'report' ? (
          /* ---------------- Report User / Message Sub-View ---------------- */
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewMode('profile')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1 text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              Report @{profile.username}
            </h3>
            {initialReportMessage && (
              <div className="mt-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-xs text-neutral-300">
                Message: &ldquo;{initialReportMessage.content}&rdquo;
              </div>
            )}
            <form onSubmit={handleSubmitReport} className="mt-4 space-y-3">
              <textarea
                required
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full resize-none rounded-2xl border border-white/[0.1] bg-white/[0.04] p-3 text-sm text-white placeholder:text-zinc-500 focus:border-white/40 focus:outline-none"
              />
              {error && <p className="text-xs text-red-300">{error}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('profile')}
                  className="rounded-full px-4 py-2 text-xs text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-black hover:bg-zinc-200"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* ---------------- Picture 2: User Profile Card View ---------------- */
          <div>
            <div
              className="relative h-20 px-4 pt-3"
              style={{
                background: topRole
                  ? `linear-gradient(135deg, ${topRole.color1}55, ${topRole.color2}55)`
                  : 'linear-gradient(135deg, rgba(255,255,255,0.05), rgba(255,255,255,0.015))',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile"
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-neutral-300 hover:bg-black/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 pb-6">
              <div className="-mt-10 mb-3 flex items-end justify-between">
                <UserAvatar
                  username={profile.username}
                  displayName={profile.displayName}
                  avatarUrl={profile.avatarUrl}
                  size="xl"
                  className="ring-4 ring-[#0b0b0e]"
                />
                {canModerateTarget && (
                  <button
                    type="button"
                    onClick={() => setViewMode('mod')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-400/30 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-200 transition-colors hover:bg-red-500/25"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>Mod Powers</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-white">
                  {profile.displayName}
                </h2>
                {profile.isOwner && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-black">
                    Owner
                  </span>
                )}
              </div>
              <div className="text-xs text-neutral-400">@{profile.username}</div>

              {/* User Roles with Two-Color Gradients */}
              {profile.roles.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {profile.roles.map((r) => (
                    <span
                      key={r.id}
                      className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm"
                      style={{
                        background: `linear-gradient(135deg, ${r.color1}, ${r.color2})`,
                      }}
                    >
                      {r.name}
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-3 text-sm text-neutral-400 italic">
                {profile.bio ? profile.bio : 'No bio yet.'}
              </p>

              {actionNotice && (
                <div className="mt-3 rounded-2xl border border-white/15 bg-white/[0.06] px-3 py-2 text-xs text-zinc-200">
                  {actionNotice}
                </div>
              )}

              {/* Action row matching Picture 2 */}
              {profile.username !== authUser.username && (
                <div className="mt-5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleToggleFriend}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold transition-colors ${
                      profile.isFriend
                        ? 'border border-white/15 bg-white/10 text-white hover:bg-white/15'
                        : 'bg-white text-black hover:bg-zinc-200'
                    }`}
                  >
                    {profile.isFriend ? (
                      <>
                        <UserCheck className="h-4 w-4" />
                        <span>Friends</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>Add Friend</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Report user"
                    onClick={() => setViewMode('report')}
                    className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-neutral-300 transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-200"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                </div>
              )}

              <div className="my-5 border-t border-white/[0.08]" />

              {/* Footer stats matching Picture 2 */}
              <div className="space-y-1 text-xs text-neutral-400">
                <div>
                  <span className="font-mono-tabular">{profile.messagesSent}</span>{' '}
                  messages sent · Joined {joinedFormatted} · Last active{' '}
                  {profile.lastActiveDate}
                </div>
                {typeof profile.coins === 'number' && (
                  <div className="flex items-center gap-1.5 pt-1 font-medium text-zinc-200">
                    <Coins className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="font-mono-tabular">
                      {profile.coins} coins
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
