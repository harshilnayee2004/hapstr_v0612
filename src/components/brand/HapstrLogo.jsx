import { Link } from 'react-router-dom';

export const HAPSTR_LOGO_URL =
  'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png';

/**
 * Public HapSTR landing page. `/` only redirects here (App.jsx), so linking straight to it
 * skips a redirect render. Change it in this one place if the landing route ever moves.
 */
export const HAPSTR_HOME_PATH = '/buyer-open-house';

const LOGO_ASPECT = 1024 / 492;

const VARIANT_COLORS = {
  pink: '#1A1A2E',
  white: '#FFFFFF',
  ink: '#1a1a2e',
  orange: '#F97316',
};

/** 44px tap target + visible keyboard focus ring for every logo link. */
export function hapstrHomeLinkClass(variant = 'ink', extra = '') {
  const ring = variant === 'white' ? 'focus-visible:ring-white focus-visible:ring-offset-[#1A1A2E]' : 'focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-white';
  return `hapstr-home-link inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center rounded-lg outline-none transition-opacity duration-150 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-offset-2 motion-reduce:transition-none ${ring} ${extra}`.trim();
}

/**
 * Full brand mark via CSS mask so we can tint the asset.
 * Pass `to` (normally HAPSTR_HOME_PATH) to make the logo a link: it then gets
 * aria-label "HapSTR home", a 44px tap target and a focus ring.
 * Without `to` it is a static badge (cards, empty states, previews).
 */
export default function HapstrLogo({
  className = '',
  height = 34,
  variant = 'pink',
  color,
  to,
  linkClassName = '',
  onClick,
}) {
  const fill = color || VARIANT_COLORS[variant] || VARIANT_COLORS.pink;

  const mark = (
    <div
      role={to ? undefined : 'img'}
      aria-label={to ? undefined : 'HapSTR'}
      aria-hidden={to ? true : undefined}
      data-hapstr-logo=""
      className={`shrink-0 ${className}`}
      style={{
        height,
        width: height * LOGO_ASPECT,
        backgroundColor: fill,
        WebkitMaskImage: `url(${HAPSTR_LOGO_URL})`,
        maskImage: `url(${HAPSTR_LOGO_URL})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'left center',
        maskPosition: 'left center',
      }}
    />
  );

  if (to) {
    return (
      <Link
        to={to}
        onClick={onClick}
        aria-label="HapSTR home"
        title="HapSTR home"
        className={hapstrHomeLinkClass(variant, linkClassName)}
      >
        {mark}
      </Link>
    );
  }
  return mark;
}
