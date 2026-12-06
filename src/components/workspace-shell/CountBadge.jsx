/**
 * Attention count — the one place the emphasis colour is used in the shell.
 * tone: 'solid' (default, icon corner dots), 'tint' (Daisy's expanded-sidebar pill),
 * 'onDark' (pill inside an active, dark nav item).
 */
const TONES = {
  solid: 'bg-[var(--hs-emphasis)] text-white',
  tint: 'bg-ds-emphasis-tint text-ds-emphasis-on-tint',
  onDark: 'bg-white text-ds-emphasis-on-tint',
};

export default function CountBadge({ count, className = '', tone = 'solid' }) {
  if (!count || count <= 0) return null;
  return (
    <span
      className={`inline-flex h-4 min-w-[16px] items-center justify-center rounded-full ${TONES[tone] || TONES.solid} px-1 text-[10px] font-semibold leading-none tabular-nums ${className}`}
      aria-label={`${count} unread`}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
