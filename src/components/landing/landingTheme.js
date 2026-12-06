export const LANDING_COLORS = {
  cream: '#F5F0E8',
  ink: '#1a1a2e',
  pink: '#1A1A2E',
  muted: '#6b7280',
};

export const landingEyebrowClass = 'text-xs font-bold uppercase tracking-widest';
export const landingHeadingClass = "text-3xl md:text-5xl font-light";
export const landingHeadingStyle = { fontFamily: "'Lora', serif", color: LANDING_COLORS.ink };
export const landingBodyClass = 'text-gray-500 text-lg leading-relaxed';
export const landingSectionClass = 'py-24 md:py-32 px-6';
/** First slide after hero — generous top, tighter bottom before next slide. */
export const landingSectionClassEnd = 'pt-24 md:pt-32 pb-10 md:pb-12 px-6';
/** Middle slides — compact vertical rhythm between contrasting bands. */
export const landingSectionClassMid = 'pt-10 md:pt-12 pb-10 md:pb-12 px-6';
/** Slide immediately after a transition band — minimal top padding. */
export const landingSectionClassAfterTransition = 'pt-8 md:pt-10 pb-24 md:pb-32 px-6';
export const landingCardClass = 'rounded-3xl border border-black/5 bg-white shadow-xl overflow-hidden';

/** Background bands used across landing slides (scroll chapter colors). */
export const LANDING_BACKGROUNDS = {
  cream: '#F5F0E8',
  purpleSoft: '#F7F5FC',
  white: '#FFFFFF',
  pinkWash: '#FFF5F9',
};
