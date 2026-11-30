interface UserAvatarProps {
  username: string;
  displayName?: string;
  avatarUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showOnlineDot?: boolean;
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-20 w-20 text-2xl',
};

export function UserAvatar({
  username,
  displayName,
  avatarUrl,
  size = 'md',
  showOnlineDot = false,
  className = '',
}: UserAvatarProps) {
  const label = (displayName || username || '?').trim();
  const initials = label.slice(0, 2).toUpperCase();

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={label}
          referrerPolicy="no-referrer"
          className={`${SIZE_CLASSES[size]} rounded-full border border-white/15 bg-zinc-900 object-cover`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-full border border-white/15 bg-zinc-800 font-semibold text-zinc-100 select-none`}
        >
          {initials}
        </div>
      )}
      {showOnlineDot && (
        <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0a0a0c] bg-emerald-400" />
      )}
    </div>
  );
}
