import { useCallback, useEffect, useState } from 'react';
import LandingProblemContext from '@/components/landing/LandingProblemContext';
import {
  BallHolderVisual,
  DecisionMakersVisual,
  DecisionsMadeVisual,
  ObstaclesVisual,
  UnresolvedTopicsVisual,
} from '@/components/landing/LandingIntelligenceSlides';
import {
  landingBodyClass,
  landingCardClass,
  landingEyebrowClass,
  landingHeadingClass,
  landingHeadingStyle,
  landingSectionClass,
  landingSectionClassMid,
  LANDING_COLORS,
} from '@/components/landing/landingTheme';
import { useI18n } from '@/lib/i18n';

const ROTATION_MS = 1000;
const SEGMENT_DEG = 360 / 5;

const JOURNEY_STEPS = [
  {
    id: 'decision-makers',
    step: 1,
    titleKey: 'roulette.step1.title',
    descKey: 'roulette.step1.desc',
    quoteKey: 'roulette.step1.quote',
    shortKey: 'roulette.step1.short',
    accent: '#6b3fa0',
    bg: 'from-[#F7F5FC] to-[#EDE9F8]',
    Visual: DecisionMakersVisual,
  },
  {
    id: 'unresolved',
    step: 2,
    titleKey: 'roulette.step2.title',
    descKey: 'roulette.step2.desc',
    quoteKey: null,
    shortKey: 'roulette.step2.short',
    accent: '#D97706',
    bg: 'from-[#FFFBF5] to-[#FEF3E2]',
    Visual: UnresolvedTopicsVisual,
  },
  {
    id: 'obstacles',
    step: 3,
    titleKey: 'roulette.step3.title',
    descKey: 'roulette.step3.desc',
    quoteKey: null,
    shortKey: 'roulette.step3.short',
    accent: '#EA580C',
    bg: 'from-white to-[#FFF7ED]',
    Visual: ObstaclesVisual,
  },
  {
    id: 'decisions',
    step: 4,
    titleKey: 'roulette.step4.title',
    descKey: 'roulette.step4.desc',
    quoteKey: null,
    shortKey: 'roulette.step4.short',
    accent: '#059669',
    bg: 'from-[#F6FBF8] to-[#ECFDF5]',
    Visual: DecisionsMadeVisual,
  },
  {
    id: 'action',
    step: 5,
    titleKey: 'roulette.step5.title',
    descKey: 'roulette.step5.desc',
    quoteKey: 'roulette.step5.quote',
    shortKey: 'roulette.step5.short',
    accent: '#1A1A2E',
    bg: 'from-[#FFF5F9] to-[#FFE4EF]',
    Visual: BallHolderVisual,
  },
];

function JourneyWheel({ activeIndex, onSelect, onHoverChange }) {
  const rotation = -activeIndex * SEGMENT_DEG;

  return (
    <div
      className="relative w-[220px] h-[220px] sm:w-[260px] sm:h-[260px] mx-auto shrink-0"
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
    >
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1 z-10 w-0 h-0"
        style={{
          borderLeft: '10px solid transparent',
          borderRight: '10px solid transparent',
          borderBottom: `14px solid ${JOURNEY_STEPS[activeIndex].accent}`,
        }}
        aria-hidden
      />

      <div
        className="absolute inset-4 rounded-full border-2 border-black/5 bg-white/60 shadow-inner"
        style={{
          transition: 'transform 0.9s cubic-bezier(0.34, 1.2, 0.64, 1)',
          transform: `rotate(${rotation}deg)`,
        }}
      >
        {JOURNEY_STEPS.map((step, index) => {
          const angle = index * SEGMENT_DEG;
          const isActive = index === activeIndex;
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelect(index)}
              className="absolute left-1/2 top-1/2 -ml-7 -mt-7 w-14 h-14 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
              style={{
                transform: `rotate(${angle}deg) translateY(-92px) rotate(${-angle}deg) scale(${isActive ? 1.15 : 1})`,
                background: isActive ? step.accent : 'white',
                color: isActive ? 'white' : '#6b7280',
                boxShadow: isActive
                  ? `0 8px 24px ${step.accent}55`
                  : '0 2px 8px rgba(0,0,0,0.08)',
                border: isActive ? 'none' : '1px solid rgba(0,0,0,0.08)',
              }}
              aria-label={`Step ${step.step}`}
              aria-current={isActive ? 'step' : undefined}
            >
              {step.step}
            </button>
          );
        })}

        {JOURNEY_STEPS.map((_, index) => (
          <div
            key={`seg-${index}`}
            className="absolute left-1/2 top-1/2 origin-bottom w-px h-[92px] bg-black/5"
            style={{ transform: `rotate(${index * SEGMENT_DEG + SEGMENT_DEG / 2}deg)` }}
            aria-hidden
          />
        ))}
      </div>

      <div
        className="absolute inset-[72px] sm:inset-[80px] rounded-full flex items-center justify-center border border-black/5 bg-white shadow-sm"
        aria-hidden
      >
        <div
          className="w-10 h-10 rounded-full"
          style={{ background: `radial-gradient(circle, ${JOURNEY_STEPS[activeIndex].accent}33 0%, transparent 70%)` }}
        />
      </div>
    </div>
  );
}

export default function DecisionJourneyRoulette({ showProblemContext = true }) {
  const { t } = useI18n();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const advance = useCallback(() => {
    setActiveIndex((current) => (current + 1) % JOURNEY_STEPS.length);
  }, []);

  useEffect(() => {
    if (isHovered) return undefined;
    const timer = window.setInterval(advance, ROTATION_MS);
    return () => window.clearInterval(timer);
  }, [isHovered, advance]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (media.matches) setIsHovered(true);
  }, []);

  const active = JOURNEY_STEPS[activeIndex];
  const ActiveVisual = active.Visual;

  return (
    <section
      id="decision-journey"
      className={`${landingSectionClassMid} bg-[#F7F5FC]`}
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-10 md:mb-14">
          <p className={`${landingEyebrowClass} mb-3`} style={{ color: LANDING_COLORS.pink }}>
            {t('roulette.eyebrow')}
          </p>
          <h2 className={`${landingHeadingClass} mb-4`} style={landingHeadingStyle}>
            {t('roulette.heading')}
          </h2>
          <p className={`max-w-2xl mx-auto ${landingBodyClass}`}>
            {t('roulette.sub')}
          </p>
        </div>

        {showProblemContext && (
          <div className="mb-8">
            <LandingProblemContext />
          </div>
        )}

        <div
          className={`${landingCardClass} bg-white/90 backdrop-blur-sm`}
          role="region"
          aria-roledescription="carousel"
          aria-label={t('roulette.heading')}
        >
          <div className="px-5 sm:px-8 py-4 border-b border-black/5 bg-white/80">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: active.accent }}>
              {t('roulette.stepPrefix')} {active.step} {t('roulette.stepOf')}
            </p>
          </div>

          <div className="grid gap-8 lg:gap-10 p-6 sm:p-10 items-center lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.1fr)]">
            <div
              key={`copy-${active.id}`}
              className="space-y-5 order-2 lg:order-1 animate-in fade-in slide-in-from-left-4 duration-500"
            >
              <h3
                className="text-2xl md:text-4xl font-light leading-tight"
                style={{ fontFamily: "'Lora', serif", color: '#1a1a2e' }}
              >
                {t(active.titleKey)}
              </h3>
              <p className="text-gray-500 text-base md:text-lg leading-relaxed">{t(active.descKey)}</p>
              {active.quoteKey && (
                <blockquote
                  className="pl-4 border-l-4 text-sm italic leading-relaxed text-gray-600 py-3 pr-4 rounded-r-xl bg-black/[0.02]"
                  style={{ borderLeftColor: active.accent }}
                >
                  {t(active.quoteKey)}
                </blockquote>
              )}

              <div className="flex flex-wrap gap-2 pt-2">
                {JOURNEY_STEPS.map((step, index) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all"
                    style={{
                      background: index === activeIndex ? step.accent : 'rgba(0,0,0,0.04)',
                      color: index === activeIndex ? 'white' : '#6b7280',
                    }}
                  >
                    {step.step}. {t(step.shortKey)}
                  </button>
                ))}
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <JourneyWheel
                activeIndex={activeIndex}
                onSelect={setActiveIndex}
                onHoverChange={setIsHovered}
              />
            </div>

            <div
              key={`visual-${active.id}`}
              className="order-3 animate-in fade-in slide-in-from-right-4 duration-500"
            >
              <ActiveVisual />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}