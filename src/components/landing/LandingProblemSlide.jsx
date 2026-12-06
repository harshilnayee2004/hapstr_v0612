import { MessageSquare, EyeOff } from 'lucide-react';
import {
  landingEyebrowClass,
  landingHeadingClass,
  landingHeadingStyle,
  landingSectionClass,
  LANDING_COLORS,
} from '@/components/landing/landingTheme';
import { useI18n } from '@/lib/i18n';

const SCATTERED_CHANNELS = ['iMessage / SMS', 'WhatsApp / Messenger', 'Screenshots / Maps', 'Email'];

export default function LandingProblemSlide() {
  const { t } = useI18n();
  return (
    <section id="problem" className={`${landingSectionClass} bg-[#F5F0E8]`}>
      <div className="max-w-4xl mx-auto text-center">
        <p className={`${landingEyebrowClass} mb-4`} style={{ color: LANDING_COLORS.pink }}>
          {t('problem.eyebrow')}
        </p>
        <h2 className={`${landingHeadingClass} mb-4`} style={landingHeadingStyle}>
          {t('problem.heading1')}
        </h2>
        <p className="text-xl font-semibold mb-12" style={{ color: LANDING_COLORS.pink }}>
          {t('problem.heading2')}
        </p>

        <div className="flex flex-wrap justify-center gap-3 mb-14">
          {SCATTERED_CHANNELS.map((ch) => (
            <div
              key={ch}
              className="flex items-center gap-2 px-4 py-2.5 bg-white rounded-2xl shadow-sm border border-black/5 text-sm font-medium text-gray-600"
            >
              <MessageSquare className="w-4 h-4" style={{ color: '#6b3fa0' }} />
              {ch}
            </div>
          ))}
        </div>

        <div className="max-w-lg mx-auto rounded-3xl bg-white border border-black/5 p-8 shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-5">
            <EyeOff className="w-7 h-7 text-gray-400" />
          </div>
          <p className="text-gray-600 leading-relaxed">
            {t('problem.body')}
          </p>
        </div>
      </div>
    </section>
  );
}