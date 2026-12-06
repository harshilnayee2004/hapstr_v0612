import { Box, Calculator, Camera, CreditCard, DoorOpen, LayoutGrid } from 'lucide-react';
import { Reveal, SectionHeading } from '@/components/freestart-landing/landingUi';

/** Feature highlights. Every line describes something the app ships today. */
const FEATURES = [
  {
    icon: DoorOpen,
    title: 'Open-house tours',
    body: 'A QR sign-in for the door, a timer for each visit and a live wall of everyone who came, all from the realtor’s phone.',
    tag: 'Realtors & buyers',
  },
  {
    icon: Camera,
    title: 'Guest photos & notes',
    body: 'Photos, short videos and notes go straight into that home’s folder. Only you see them until you share.',
    tag: 'Buyers',
  },
  {
    icon: CreditCard,
    title: 'Business card capture',
    body: 'Snap the agent’s card and the flyers once. They stay attached to the home, so you never hunt for a contact again.',
    tag: 'Buyers',
  },
  {
    icon: Calculator,
    title: 'Seller calculator',
    body: 'Local comps, the true monthly payment (mortgage, tax, insurance, HOA) and buyer reach for any address.',
    tag: 'Sellers',
  },
  {
    icon: LayoutGrid,
    title: 'Buyer workspace',
    body: 'Compare homes side by side, check affordability, keep a tour calendar and message the host, all from one home base.',
    tag: 'Buyers',
  },
  {
    icon: Box,
    title: 'Maps & 3D',
    body: 'See every saved home on a 3D map and walk listings in an interactive 3D scene with pinned comments.',
    tag: 'Buyers & realtors',
  },
];

export default function FreeStartLandingJourney() {
  return (
    <section
      id="features"
      aria-labelledby="landing-features-title"
      className="scroll-mt-20 border-t border-[#E4DCD2] bg-[#FAF7F2] text-[#1A1A2E]"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <Reveal>
          <SectionHeading
            id="landing-features-title"
            eyebrow="What you get"
            title="Everything from the doorstep to the decision."
            lead="Six tools that share one idea: whatever you learn about a home stays with that home."
          />
        </Reveal>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {FEATURES.map(({ icon: Icon, title, body, tag }, i) => (
            <Reveal as="li" key={title} delay={(i % 3) * 0.06} className="h-full">
              <article className="group flex h-full flex-col rounded-2xl border border-[#E4DCD2] bg-white p-6 transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-1 hover:border-[#1A1A2E]/25 hover:shadow-[0_16px_40px_-24px_rgba(26,26,46,0.45)] motion-reduce:transform-none motion-reduce:transition-none">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1A1A2E] text-[#FAF7F2]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-6 text-[20px] font-bold leading-tight tracking-tight">{title}</h3>
                <p className="mt-2 flex-1 text-[16px] leading-relaxed text-[#5C574F]">{body}</p>
                <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#6F6A63]">{tag}</p>
              </article>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
