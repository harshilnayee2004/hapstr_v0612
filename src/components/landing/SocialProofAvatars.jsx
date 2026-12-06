import HapstrLogo from '@/components/brand/HapstrLogo';

/**
 * Quiet brand proof — one HapSTR mark + label, not fake user avatars.
 */
export default function SocialProofAvatars({
  className = '',
  label,
}) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E4DCD2] bg-white">
        <HapstrLogo height={14} variant="ink" />
      </span>
      {label ? (
        <span className="text-xs font-medium tracking-wide text-[#8A847C]">{label}</span>
      ) : null}
    </div>
  );
}
