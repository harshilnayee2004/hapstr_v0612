import { MessageSquare } from 'lucide-react';
import {
  landingBodyClass,
  landingCardClass,
  landingEyebrowClass,
  landingHeadingClass,
  landingHeadingStyle,
  landingSectionClassEnd,
  LANDING_COLORS,
} from '@/components/landing/landingTheme';
import { useI18n } from '@/lib/i18n';

const COMIC_SRC = '/images/why-hapstr-comic.png';
const SCATTERED_CHANNELS = ['iMessage', 'WhatsApp', 'Maps', 'Email'];

/**
 * "Problem (Classic)" — the original comic version of the Problem slide.
 * Retained for reference; no longer rendered on the ThinkAboutIt flow.
 */
export default function ProblemClassicSlide() {
  const { t } = useI18n();
  return (
    <section id="problem-classic" className={`${landingSectionClassEnd} bg-[#F5F0E8]`}>
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10 md:mb-12">
          <p className={`${landingEyebrowClass} mb-4`} style={{ color: LANDING_COLORS.pink }}>
            {t('problemClassic.eyebrow')}
          </p>
          <h2 className={`${landingHeadingClass} mb-4`} style={landingHeadingStyle}>
            {t('problemClassic.heading')}<br />{t('problemClassic.heading2')}
          </h2>
          <p className={`max-w-2xl mx-auto ${landingBodyClass}`}>
            {t('problemClassic.sub')}
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-6">
            {SCATTERED_CHANNELS.map((ch) => (
              <span
                key={ch}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white rounded-full text-[11px] font-medium text-gray-600 border border-black/5"
              >
                <MessageSquare className="w-3 h-3" style={{ color: '#6b3fa0' }} />
                {ch}
              </span>
            ))}
          </div>
        </div>

        <div className={`${landingCardClass} bg-white`}>
          <img
            src={COMIC_SRC}
            alt="Comic — from realtor frustration and flying blind to transparent dialogue in a unified workspace"
            className="w-full h-auto block"
            loading="lazy"
            decoding="async"
          />
        </div>

        <p className="text-center text-sm text-gray-500 italic mt-8 md:mt-10 leading-relaxed max-w-xl mx-auto">
          {t('problemClassic.caption')}
        </p>
      </div>
    </section>
  );
}