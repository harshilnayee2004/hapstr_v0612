import {
  landingBodyClass,
  landingEyebrowClass,
  landingHeadingClass,
  landingHeadingStyle,
  LANDING_COLORS,
} from '@/components/landing/landingTheme';
import { useI18n } from '@/lib/i18n';

export default function BuyerProblemHero() {
  const { t } = useI18n();
  return (
    <section className="px-4 sm:px-6 py-10 sm:py-14" style={{ background: '#ffffff' }}>
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10 md:mb-12">
          <p className={`${landingEyebrowClass} mb-4`} style={{ color: LANDING_COLORS.pink }}>
            {t('problem.eyebrow')}
          </p>
          <h2 className={`${landingHeadingClass} mb-4`} style={landingHeadingStyle}>
            {t('problem.heading1')}<br />{t('problem.heading2')}
          </h2>
          <p className={`max-w-2xl mx-auto ${landingBodyClass}`}>
            {t('problem.body')}
          </p>
        </div>

        <img
          src="https://media.base44.com/images/public/6a1d108cdafa3260a424898e/54a20a11f_Screenshot2026-08-17at113846PM.png"
          alt="The Problem — buyers say 'we will think about it' comic"
          className="w-full h-auto rounded-2xl"
        />
      </div>
    </section>
  );
}