import { Link } from 'react-router-dom';

export const HAPSTR_LOGO_URL =
  'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png';

const LOGO_ASPECT = 1024 / 492;

const VARIANT_COLORS = {
  pink: '#1A1A2E',
  white: '#FFFFFF',
  ink: '#1a1a2e',
  orange: '#F97316',
};

/**
 * Full brand mark via CSS mask so we can tint the asset.
 * Pass `to` to make the logo navigate when clicked.
 */
export default function HapstrLogo({
  className = '',
  height = 34,
  variant = 'pink',
  color,
  to,
}) {
  const fill = color || VARIANT_COLORS[variant] || VARIANT_COLORS.pink;

  const mark = (
    <div
      role="img"
      aria-label="Logo"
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
      <Link to={to} aria-label="Hapstr home" className="inline-flex">
        {mark}
      </Link>
    );
  }
  return mark;
}