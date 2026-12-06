import { LANDING_BACKGROUNDS } from '@/components/landing/landingTheme';

/**
 * Short gradient band between landing slides — blends chapter colors while scrolling
 * without adding a large empty gap.
 */
export default function LandingSlideTransition({ from, to, className = '' }) {
  return (
    <div
      aria-hidden
      className={`h-10 md:h-14 pointer-events-none ${className}`}
      style={{ background: `linear-gradient(to bottom, ${from}, ${to})` }}
    />
  );
}

export function CreamToPurpleTransition() {
  return <LandingSlideTransition from={LANDING_BACKGROUNDS.cream} to={LANDING_BACKGROUNDS.purpleSoft} />;
}

export function PurpleToWhiteTransition() {
  return <LandingSlideTransition from={LANDING_BACKGROUNDS.purpleSoft} to={LANDING_BACKGROUNDS.white} />;
}

export function WhiteToPinkTransition() {
  return <LandingSlideTransition from={LANDING_BACKGROUNDS.white} to={LANDING_BACKGROUNDS.pinkWash} />;
}

export function PinkToCreamTransition() {
  return <LandingSlideTransition from={LANDING_BACKGROUNDS.pinkWash} to={LANDING_BACKGROUNDS.cream} />;
}

export function WhiteToDarkTransition() {
  return (
    <div
      aria-hidden
      className="h-16 md:h-24 pointer-events-none"
      style={{
        background: `linear-gradient(to bottom, ${LANDING_BACKGROUNDS.white} 0%, #E8E4F8 35%, #2d3a7c 100%)`,
      }}
    />
  );
}
