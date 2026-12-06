import { Link } from 'react-router-dom';
import { ArrowRight, Quote } from 'lucide-react';
import {
  DEMO_OPEN_HOUSE_PATH,
  trackOpenHouseCtaClick,
} from '@/lib/openHouseCtaTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';
import { BTN_PRIMARY_INVERSE, Eyebrow, Reveal } from '@/components/freestart-landing/landingUi';

/**
 * Placeholder quotes until real customer quotes exist. Each one is visibly labelled "Example".
 * Replace with real, attributed quotes (with permission) before launch.
 */
const EXAMPLE_QUOTES = [
  { quote: 'We saw six homes in one weekend. The folders were the only way we could tell them apart on Monday.', who: 'Example buyer quote' },
  { quote: 'Every visitor checked in by QR, so my follow-up list was ready before I locked the door.', who: 'Example realtor quote' },
];

export default function FreeStartLandingSplit() {
  return (
    <section aria-labelledby="landing-cta-title" className="border-t border-[#E4DCD2] bg-white px-4 py-16 sm:px-6 md:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
          {EXAMPLE_QUOTES.map(({ quote, who }, i) => (
            <Reveal key={who} delay={i * 0.08} className="h-full">
              <figure className="relative flex h-full flex-col rounded-2xl border border-dashed border-[#C9BFB1] bg-[#FAF7F2] p-6 md:p-8">
                <span className="absolute right-4 top-4 rounded-md bg-[#1A1A2E] px-2 py-1 text-[12px] font-semibold uppercase tracking-wide text-[#FAF7F2]">
                  Example
                </span>
                <Quote className="h-6 w-6 text-[#1A1A2E]" aria-hidden />
                <blockquote className="mt-4 flex-1 text-[20px] font-semibold leading-snug tracking-tight text-[#1A1A2E]">
                  “{quote}”
                </blockquote>
                <figcaption className="mt-4 text-[14px] text-[#6F6A63]">{who}, placeholder</figcaption>
              </figure>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-12">
          <div className="relative overflow-hidden rounded-3xl bg-[#1A1A2E] px-6 py-12 text-center text-[#FAF7F2] sm:px-12 md:py-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(250,247,242,0.10),_transparent_60%)]"
            />
            <div className="relative mx-auto max-w-2xl">
              <Eyebrow dark>Your next open house</Eyebrow>
              <h2 id="landing-cta-title" className="mt-4 text-[28px] font-extrabold leading-[1.15] tracking-tight md:text-[40px]">
                Walk in with a plan. Walk out with a folder.
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-[#C8C2B8]">
                Start with the sample open house. It takes a minute and needs no account.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  to={DEMO_OPEN_HOUSE_PATH}
                  onClick={() => trackOpenHouseCtaClick('split')}
                  className={BTN_PRIMARY_INVERSE}
                >
                  Start my home folder
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  to={REALTOR_LOGIN_HREF}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-2 text-[16px] font-semibold text-[#FAF7F2] underline-offset-4 transition-colors duration-150 hover:underline outline-none focus-visible:ring-2 focus-visible:ring-[#FAF7F2]"
                >
                  I’m a realtor
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
