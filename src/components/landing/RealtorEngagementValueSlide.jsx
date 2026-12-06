import {
  landingEyebrowClass,
  landingHeadingClass,
  landingHeadingStyle,
  LANDING_COLORS,
  LANDING_BACKGROUNDS,
} from '@/components/landing/landingTheme';

/** Full diptych — halves alone are cropped and look cut into pieces. */
const VALUE_IMG = '/images/realtor-engagement-value.png';

/**
 * Realtor value slide — One Workspace + Actionable Insights.
 * Placed under the Problem slide on the realtor landing page.
 */
export default function RealtorEngagementValueSlide() {
  return (
    <section
      id="realtor-engagement"
      className="px-4 sm:px-6 py-10 sm:py-14 overflow-x-hidden"
      style={{ background: LANDING_BACKGROUNDS.purpleSoft }}
    >
      <div className="max-w-5xl mx-auto w-full min-w-0">
        <div className="text-center mb-8 md:mb-10">
          <p className={`${landingEyebrowClass} mb-4`} style={{ color: LANDING_COLORS.pink }}>
            One WORKSPACE. THREE TOUCHPOINTS
          </p>
          <h2 className={`${landingHeadingClass} mb-3`} style={landingHeadingStyle}>
            One workspace.{' '}
            <span style={{ color: '#6b3fa0' }}>More engagement. More closings.</span>
          </h2>
          <p className="text-gray-500 text-base md:text-lg leading-relaxed max-w-2xl mx-auto">
            HapSTR gives realtors the visibility and tools to close more deals — from open house
            capture to confident follow-up.
          </p>
        </div>

        <figure className="w-full min-w-0 rounded-2xl md:rounded-3xl border border-black/5 bg-white shadow-xl p-2 sm:p-3 md:p-4 overflow-hidden">
          <img
            src={VALUE_IMG}
            alt="One workspace, three touchpoints — open house capture and share, plus actionable insights for confident follow-up"
            className="block w-full max-w-full h-auto max-h-[min(70vh,640px)] object-contain object-center mx-auto"
            loading="lazy"
            decoding="async"
          />
        </figure>
      </div>
    </section>
  );
}
