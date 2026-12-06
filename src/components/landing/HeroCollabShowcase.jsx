import HeroFeatureIcons from '@/components/landing/HeroFeatureIcons';
import { Link } from 'react-router-dom';
import RealtorInLoopBanner from '@/components/landing/RealtorInLoopBanner';

const HERO_IMG =
'https://media.base44.com/images/public/6a1d108cdafa3260a424898e/8f9105db1_generated_image.png';

const CALLOUTS = [
{
  id: 'think',
  title: 'AFTER THE SHOWING',
  subtitle: "Your Buyers Always Say, \"We'll Think About It.\"",
  accent: '#FF4A8B'
}];


export default function HeroCollabShowcase({ onBubbleClick }) {
  return (
    <div className="relative w-full">
      <style>{`
        @keyframes hero-spotlight-breathe {
          0%, 100% { opacity: 0.85; }
          50% { opacity: 1; }
        }
        .hero-spotlight { animation: hero-spotlight-breathe 5s ease-in-out infinite; }
        @keyframes hero-scrubber-drift {
          0% { left: 8%; }
          50% { left: 62%; }
          100% { left: 8%; }
        }
        .hero-scrubber-knob { animation: hero-scrubber-drift 9s ease-in-out infinite; }
      `}</style>

      {/* Spotlight halo behind the stage */}
      <div
        aria-hidden
        className="hero-spotlight pointer-events-none absolute left-[68%] top-[42%] -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[26rem] rounded-full"
        style={{
          background: 'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,179,71,0.22) 0%, rgba(255,179,71,0.06) 45%, transparent 72%)'
        }} />

      <div className="relative grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] items-center gap-8 lg:gap-12">
        {/* Left: three callouts + icon row + realtor banner */}
        <div className="order-2 lg:order-1 flex flex-col gap-8 text-left w-full max-w-none mx-0 my-1 py-10 lg:py-16">
          <Link
            to="/buyer-open-house"
            className="self-start inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-primary text-white hover:bg-primary/90 transition-colors whitespace-nowrap shadow-sm">
            Don't Just Tour a Home → Remember it.
          </Link>
          {CALLOUTS.map(({ id, title, subtitle, accent }) =>
          <button
            key={id}
            type="button"
            onClick={() => onBubbleClick?.(id)}
            aria-label={title}
            className="group flex gap-4 text-left focus:outline-none">
              <span
              className="shrink-0 w-[5px] rounded-full self-stretch transition-all group-hover:w-[7px]"
              style={{ background: accent, boxShadow: `0 0 10px ${accent}66` }} />
              <span className="min-w-0">
                <span
                className="block whitespace-nowrap text-[22px] font-bold uppercase tracking-[0.14em] leading-snug transition-colors"
                style={{ color: accent }}>
                  {title}
                </span>
                <span className="block mt-2 whitespace-pre-line leading-snug text-white/85 text-lg">
                  {subtitle}
                </span>
              </span>
            </button>
          )}

          <div className="mt-2">
            <HeroFeatureIcons />
          </div>

          <RealtorInLoopBanner />
        </div>

        {/* Right: stage image + film-scrubber line */}
        <div className="order-1 lg:order-2 relative">
          <div
            className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#050d2a]/95"
            style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.06), 0 24px 70px rgba(0,0,0,0.6), 0 0 60px -10px rgba(255,179,71,0.25)' }}>
            <img
              src={HERO_IMG}
              alt="Hapstr collaborative 3D property walkthrough with pinned chat bubbles and live buyer meeting"
              loading="lazy"
              className="w-full h-auto object-cover" />
          </div>

          {/* Film-scrubber line beneath the image, aligned to image width */}
          <div className="relative mt-4 w-full">
            <div className="relative h-[3px] w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="absolute top-0 h-full rounded-full"
                style={{ left: 0, width: '38%', background: 'linear-gradient(90deg, #ffb347 0%, #FF4A8B 100%)' }} />
            </div>
            <div
              className="hero-scrubber-knob absolute -top-[5px] w-3.5 h-3.5 rounded-full border-2 border-[#ffb347] bg-[#070b2c]"
              style={{ boxShadow: '0 0 12px rgba(255,179,71,0.8)' }}
              aria-hidden />
          </div>
        </div>
      </div>
    </div>);

}