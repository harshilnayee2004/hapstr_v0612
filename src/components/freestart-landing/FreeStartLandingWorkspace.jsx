import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';
import { Reveal, SectionHeading } from '@/components/freestart-landing/landingUi';

/** Value props per audience. */
const AUDIENCES = [
  {
    id: 'for-buyers',
    who: 'For buyers',
    title: 'Remember every home clearly.',
    points: [
      'One private folder per home, never mixed into your camera roll',
      'Invite family for a second opinion, separate from your agent chat',
      'Turn your notes into clear questions for your agent',
    ],
    cta: { label: 'Start my home folder', to: DEMO_OPEN_HOUSE_PATH },
    dark: false,
  },
  {
    id: 'for-realtors',
    who: 'For realtors',
    title: 'Run open houses that follow up for you.',
    points: [
      'Every check-in lands in one buyer list you can follow up from',
      'Buyer interest scores show who is ready to talk',
      'Publish listings with a 3D scene buyers can explore',
    ],
    cta: { label: 'Realtor sign in', to: REALTOR_LOGIN_HREF },
    dark: true,
  },
  {
    id: 'for-sellers',
    who: 'For sellers',
    title: 'Price with real numbers.',
    points: [
      'Know what homes near you actually sold for',
      'See your price the way buyers do: as a monthly payment',
      'Find the price that reaches the most buyers',
    ],
    cta: { label: 'Open the seller calculator', to: '/seller-calculator' },
    dark: false,
  },
];

export default function FreeStartLandingWorkspace() {
  return (
    <section
      aria-labelledby="landing-audience-title"
      className="border-t border-[#E4DCD2] bg-[#FAF7F2] text-[#1A1A2E]"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <Reveal>
          <SectionHeading
            id="landing-audience-title"
            eyebrow="Built for every side of the sale"
            title="One open house. Three people who win."
            align="center"
          />
        </Reveal>

        <div className="mt-12 grid gap-4 lg:grid-cols-3 lg:gap-6">
          {AUDIENCES.map(({ id, who, title, points, cta, dark }, i) => (
            <Reveal key={id} delay={i * 0.08} className="h-full">
              <article
                id={id}
                className={`flex h-full scroll-mt-24 flex-col rounded-2xl border p-6 md:p-8 ${
                  dark
                    ? 'border-[#1A1A2E] bg-[#1A1A2E] text-[#FAF7F2]'
                    : 'border-[#E4DCD2] bg-white text-[#1A1A2E]'
                }`}
              >
                <p className={`text-[12px] font-semibold uppercase tracking-[0.16em] ${dark ? 'text-[#C8C2B8]' : 'text-[#6F6A63]'}`}>
                  {who}
                </p>
                <h3 className="mt-2 text-[20px] font-bold leading-tight tracking-tight lg:text-[28px]">{title}</h3>
                <ul className="mt-6 flex-1 space-y-4">
                  {points.map((p) => (
                    <li key={p} className="flex items-start gap-2 text-[16px] leading-relaxed">
                      <Check className={`mt-1 h-4 w-4 shrink-0 ${dark ? 'text-[#FAF7F2]' : 'text-[#1A1A2E]'}`} aria-hidden />
                      <span className={dark ? 'text-[#C8C2B8]' : 'text-[#5C574F]'}>{p}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to={cta.to}
                  className={`mt-8 inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg text-[16px] font-semibold underline-offset-4 transition-colors duration-150 hover:underline outline-none focus-visible:ring-2 ${
                    dark ? 'text-[#FAF7F2] focus-visible:ring-[#FAF7F2]' : 'text-[#1A1A2E] focus-visible:ring-[#1A1A2E]'
                  }`}
                >
                  {cta.label}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
