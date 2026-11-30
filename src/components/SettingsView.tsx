import {
  Camera,
  Check,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  MessageSquare,
  Palette,
  Trash2,
  User,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {ChangeEvent, FormEvent, useEffect, useState} from 'react';
import {
  AuroraPreset,
  AuthUser,
  DEFAULT_SETTINGS,
  PanicKeyOption,
  SolarisSettings,
} from '../types';
import {CLOAK_PRESETS, resolveCloakValues} from '../utils/cloaking';
import {UserAvatar} from './UserAvatar';

interface SettingsViewProps {
  authUser: AuthUser;
  authToken: string;
  settings: SolarisSettings;
  onUpdateSettings: (patch: Partial<SolarisSettings>) => void;
  onProfileUpdated: (newToken: string, updatedUser: AuthUser) => void;
  onResetShortcuts: () => void;
  onSignOut: () => void;
}

const AURORA_PRESETS: Array<{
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
    swatch: 'from-zinc-900 via-zinc-500 to-zinc-200',
  },
  {
    id: 'solaris',
    name: 'Soft Orange',
    swatch: 'from-orange-500 via-amber-400 to-orange-200',
  },
  {
    id: 'apricot',
    name: 'Apricot',
    swatch: 'from-orange-300 via-amber-200 to-zinc-200',
  },
  {
    id: 'ember',
    name: 'Ember',
    swatch: 'from-red-600 via-orange-500 to-amber-300',
  },
];

const PANIC_KEY_OPTIONS: Array<{value: PanicKeyOption; label: string}> = [
  {value: 'none', label: 'Off'},
  {value: '`', label: 'Backtick (`)'},
  {value: 'F9', label: 'F9'},
  {value: '\\', label: 'Backslash (\\)'},
  {value: 'Escape', label: 'Escape'},
];

function Switch({
  checked,
  onToggle,
}: {
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
        checked ? 'bg-white' : 'bg-white/15'
      }`}
    >
      <span
        className={`block h-4 w-4 translate-y-0.5 rounded-full transition-transform ${
          checked ? 'translate-x-4.5 bg-black' : 'translate-x-0.5 bg-zinc-200'
        }`}
      />
    </button>
  );
}

export function SettingsView({
  authUser,
  authToken,
  settings,
  onUpdateSettings,
  onProfileUpdated,
  onResetShortcuts,
  onSignOut,
}: SettingsViewProps) {
  const [section, setSection] = useState<
    'account' | 'appearance' | 'cloaking' | 'chat' | 'browser'
  >('account');

  const [displayName, setDisplayName] = useState(authUser.displayName);
  const [username, setUsername] = useState(authUser.username);
  const [bio, setBio] = useState(authUser.bio);
  const [avatarUrl, setAvatarUrl] = useState(authUser.avatarUrl);
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(authUser.displayName);
    setUsername(authUser.username);
    setBio(authUser.bio);
    setAvatarUrl(authUser.avatarUrl);
  }, [authUser.displayName, authUser.username, authUser.bio, authUser.avatarUrl]);

  const handleAvatarFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErr(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 220;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setAvatarUrl(canvas.toDataURL('image/jpeg', 0.85));
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProfileErr(null);
    setProfileMsg(null);
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          displayName: displayName.trim(),
          username: username.trim().toLowerCase(),
          bio: bio.trim(),
          avatarUrl: avatarUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not update profile');
      }
      onProfileUpdated(data.token, data.user);
      setProfileMsg('Profile saved.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordErr(null);
    setPasswordMsg(null);

    if (newPassword.length < 6) {
      setPasswordErr('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordErr('New passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not change password');
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMsg('Password updated.');
    } catch (err) {
      setPasswordErr(
        err instanceof Error ? err.message : 'Could not change password',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const resolvedCloak = resolveCloakValues(
    settings.cloakPreset,
    settings.cloakTitle,
    settings.cloakIcon,
  );

  const navItems = [
    {id: 'account', label: 'Account', icon: User},
    {id: 'appearance', label: 'Appearance', icon: Palette},
    {id: 'cloaking', label: 'Cloaking', icon: EyeOff},
    {id: 'chat', label: 'Chat', icon: MessageSquare},
    {id: 'browser', label: 'Browser', icon: Globe},
  ] as const;

  return (
    <div className="solaris-scroll h-full w-full overflow-y-auto px-5 pt-16 pb-10 sm:px-10">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
          <h1 className="text-xl font-semibold text-white">Settings</h1>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-all duration-150 hover:border-red-400/35 hover:bg-red-500/15 hover:text-red-200 active:scale-[0.98]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          <nav
            aria-label="Settings sections"
            className="flex gap-1 overflow-x-auto md:w-44 md:shrink-0 md:flex-col"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-all duration-150 ${
                    active
                      ? 'bg-white/[0.09] text-white'
                      : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? 'text-white' : 'text-zinc-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={{opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={{opacity: 0, y: -4}}
                transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
              >
            {section === 'account' && (
              <div className="space-y-4">
              <form
                onSubmit={handleSaveProfile}
                className="solaris-panel divide-y divide-white/[0.06] rounded-xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="flex items-center gap-3.5">
                    <UserAvatar
                      username={username || authUser.username}
                      displayName={displayName || authUser.displayName}
                      avatarUrl={avatarUrl}
                      size="lg"
                    />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {displayName || authUser.displayName}
                      </div>
                      <div className="text-xs text-zinc-400">
                        @{username || authUser.username} · {authUser.streak}d streak ·{' '}
                        {authUser.coins} coins
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]">
                      <Camera className="h-3.5 w-3.5" />
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleAvatarFile}
                        className="hidden"
                      />
                    </label>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl('')}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      Avatar URL
                    </label>
                    <input
                      type="text"
                      value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                      onChange={(e) => setAvatarUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Display Name
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={40}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={24}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      Bio
                    </label>
                    <textarea
                      rows={2}
                      maxLength={180}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Write a short bio..."
                      className="w-full resize-none rounded-lg border border-white/[0.09] bg-black/45 p-3 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                    />
                  </div>

                  {profileErr && (
                    <div className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      {profileErr}
                    </div>
                  )}
                  {profileMsg && (
                    <div className="flex items-center gap-1.5 text-xs text-zinc-200">
                      <Check className="h-3.5 w-3.5" />
                      <span>{profileMsg}</span>
                    </div>
                  )}

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-60"
                    >
                      {saving ? 'Saving...' : 'Save profile'}
                    </button>
                  </div>
                </div>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="solaris-panel space-y-4 rounded-xl p-5"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-zinc-400" />
                  <h2 className="text-sm font-semibold text-white">
                    Change Password
                  </h2>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-zinc-400">
                    Current Password
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                    />
                  </div>
                </div>

                {passwordErr && (
                  <div className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    {passwordErr}
                  </div>
                )}
                {passwordMsg && (
                  <div className="flex items-center gap-1.5 text-xs text-zinc-200">
                    <Check className="h-3.5 w-3.5" />
                    <span>{passwordMsg}</span>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="rounded-lg border border-white/[0.12] bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition-all duration-150 hover:bg-white hover:text-black active:scale-[0.98] disabled:opacity-60"
                  >
                    {savingPassword ? 'Updating...' : 'Update password'}
                  </button>
                </div>
              </form>

              <div className="solaris-panel flex items-center justify-between gap-4 rounded-xl p-5">
                <div>
                  <div className="text-sm font-medium text-white">Session</div>
                  <div className="text-xs text-zinc-500">
                    Signed in as @{authUser.username}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-200 transition-all duration-150 hover:bg-red-500/20 active:scale-[0.98]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </button>
              </div>
              </div>
            )}

            {section === 'appearance' && (
              <div className="solaris-panel divide-y divide-white/[0.06] rounded-xl">
                <div className="p-5">
                  <div className="mb-3 text-xs font-medium text-zinc-400">
                    Theme
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {AURORA_PRESETS.map((p) => {
                      const active = settings.auroraPreset === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onUpdateSettings({auroraPreset: p.id})}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            active
                              ? 'border-white/35 bg-white/[0.08]'
                              : 'border-white/[0.08] bg-black/40 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div
                            className={`mb-2 h-6 w-full rounded bg-gradient-to-r ${p.swatch}`}
                          />
                          <div className="text-xs font-medium text-white">
                            {p.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-5 p-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs text-zinc-300">
                      <span>Wave Speed</span>
                      <span className="font-mono-tabular text-zinc-400">
                        {settings.auroraSpeed.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.6}
                      step={0.05}
                      value={settings.auroraSpeed}
                      onChange={(e) =>
                        onUpdateSettings({auroraSpeed: Number(e.target.value)})
                      }
                      className="solaris-range w-full"
                    />
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs text-zinc-300">
                      <span>Wave Brightness</span>
                      <span className="font-mono-tabular text-zinc-400">
                        {Math.round(settings.auroraIntensity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.3}
                      step={0.05}
                      value={settings.auroraIntensity}
                      onChange={(e) =>
                        onUpdateSettings({
                          auroraIntensity: Number(e.target.value),
                        })
                      }
                      className="solaris-range w-full"
                    />
                  </div>
                </div>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      Home Subtitle
                    </label>
                    <input
                      type="text"
                      value={settings.subtitleText}
                      onChange={(e) =>
                        onUpdateSettings({subtitleText: e.target.value})
                      }
                      className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-zinc-400">
                      Home Tag
                    </label>
                    <input
                      type="text"
                      value={settings.badgeText}
                      onChange={(e) =>
                        onUpdateSettings({badgeText: e.target.value})
                      }
                      className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-sm text-white focus:border-white/35 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-5">
                  <div>
                    <div className="text-sm font-medium text-white">
                      Reduced Motion
                    </div>
                    <div className="text-xs text-zinc-500">
                      Pause background animation
                    </div>
                  </div>
                  <Switch
                    checked={settings.reducedMotion}
                    onToggle={() =>
                      onUpdateSettings({reducedMotion: !settings.reducedMotion})
                    }
                  />
                </div>
              </div>
            )}

            {section === 'cloaking' && (
              <div className="solaris-panel divide-y divide-white/[0.06] rounded-xl">
                <div className="space-y-4 p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-white">
                        Tab Cloak
                      </div>
                      <div className="text-xs text-zinc-500">
                        Disguise browser tab title and icon
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/50 px-3 py-1.5">
                      <img
                        src={resolvedCloak.icon}
                        alt=""
                        className="h-4 w-4 rounded-sm object-contain"
                      />
                      <span className="max-w-[170px] truncate text-xs text-zinc-200">
                        {resolvedCloak.title}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {CLOAK_PRESETS.map((preset) => {
                      const active = settings.cloakPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              cloakPreset: preset.id,
                              cloakTitle: preset.title,
                              cloakIcon: preset.icon,
                            })
                          }
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'border-white/35 bg-white/[0.1] text-white'
                              : 'border-white/[0.08] bg-black/40 text-zinc-300 hover:bg-white/[0.06]'
                          }`}
                        >
                          <img
                            src={preset.icon}
                            alt=""
                            className="h-3.5 w-3.5 rounded-sm object-contain"
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({cloakPreset: 'custom'})}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        settings.cloakPreset === 'custom'
                          ? 'border-white/35 bg-white/[0.1] text-white'
                          : 'border-white/[0.08] bg-black/40 text-zinc-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      Custom
                    </button>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Tab Title
                      </label>
                      <input
                        type="text"
                        value={
                          settings.cloakPreset === 'custom'
                            ? settings.cloakTitle
                            : resolvedCloak.title
                        }
                        onChange={(e) =>
                          onUpdateSettings({
                            cloakPreset: 'custom',
                            cloakTitle: e.target.value,
                          })
                        }
                        placeholder="Custom tab title"
                        className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Favicon URL
                      </label>
                      <input
                        type="text"
                        value={
                          settings.cloakPreset === 'custom'
                            ? settings.cloakIcon
                            : resolvedCloak.icon.startsWith('data:')
                              ? ''
                              : resolvedCloak.icon
                        }
                        onChange={(e) =>
                          onUpdateSettings({
                            cloakPreset: 'custom',
                            cloakIcon: e.target.value,
                          })
                        }
                        placeholder="https://example.com/favicon.ico"
                        className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div>
                    <div className="text-sm font-medium text-white">
                      Panic Key
                    </div>
                    <div className="text-xs text-zinc-500">
                      Press outside text boxes to redirect immediately
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Hotkey
                      </label>
                      <select
                        value={settings.panicKey}
                        onChange={(e) =>
                          onUpdateSettings({
                            panicKey: e.target.value as PanicKeyOption,
                          })
                        }
                        className="w-full rounded-lg border border-white/[0.09] bg-black/60 px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                      >
                        {PANIC_KEY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-zinc-400">
                        Redirect URL
                      </label>
                      <input
                        type="text"
                        value={settings.panicUrl}
                        onChange={(e) =>
                          onUpdateSettings({panicUrl: e.target.value})
                        }
                        placeholder="https://classroom.google.com"
                        className="w-full rounded-lg border border-white/[0.09] bg-black/45 px-3 py-2 text-xs text-white focus:border-white/35 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {section === 'chat' && (
              <div className="solaris-panel divide-y divide-white/[0.06] rounded-xl">
                {[
                  {
                    key: 'compactChat' as const,
                    title: 'Compact Message Spacing',
                    desc: 'Show tighter spacing between messages',
                  },
                  {
                    key: 'showTimestamps' as const,
                    title: 'Show Timestamps',
                    desc: 'Display message send time beside usernames',
                  },
                  {
                    key: 'chatSounds' as const,
                    title: 'Sound Effects',
                    desc: 'Play subtle sounds for interactions',
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-5 py-4"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">
                        {item.title}
                      </div>
                      <div className="text-xs text-zinc-500">{item.desc}</div>
                    </div>
                    <Switch
                      checked={settings[item.key]}
                      onToggle={() =>
                        onUpdateSettings({[item.key]: !settings[item.key]})
                      }
                    />
                  </div>
                ))}
              </div>
            )}

            {section === 'browser' && (
              <div className="solaris-panel divide-y divide-white/[0.06] rounded-xl">
                <div className="p-5">
                  <label className="mb-2.5 block text-xs font-medium text-zinc-400">
                    Search Engine
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['google', 'duckduckgo', 'bing'] as const).map((eng) => (
                      <button
                        key={eng}
                        type="button"
                        onClick={() => onUpdateSettings({searchEngine: eng})}
                        className={`rounded-lg border px-4 py-1.5 text-xs font-semibold capitalize transition-colors ${
                          settings.searchEngine === eng
                            ? 'border-white bg-white text-black'
                            : 'border-white/[0.08] bg-black/40 text-zinc-300 hover:bg-white/[0.07]'
                        }`}
                      >
                        {eng}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 p-5">
                  <button
                    type="button"
                    onClick={onResetShortcuts}
                    className="rounded-lg border border-white/[0.1] px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                  >
                    Reset Shortcuts
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings(DEFAULT_SETTINGS)}
                    className="rounded-lg border border-white/[0.1] px-3.5 py-2 text-xs text-zinc-200 hover:bg-white/[0.06]"
                  >
                    Restore Defaults
                  </button>
                </div>
              </div>
            )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
