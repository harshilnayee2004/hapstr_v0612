import { QrCode, Camera, Scale } from 'lucide-react';
import { Reveal, SectionHeading } from '@/components/freestart-landing/landingUi';

const STEPS = [
  {
    icon: QrCode,
    title: 'Check in at the door',
    body: 'Scan the open-house QR code and continue with Google or your phone. Your folder for that home opens right away.',
  },
  {
    icon: Camera,
    title: 'Capture as you walk',
    body: 'Tap Photo, Video or Note in each room. Add the agent’s card and flyers. The tour timer keeps the visit together.',
  },
  {
    icon: Scale,
    title: 'Compare and decide',
    body: 'Back home, open your folders side by side, invite family for a second opinion and send questions to the agent.',
  },
];

export default function FreeStartLandingProcess() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="landing-how-title"
      className="scroll-mt-20 border-t border-[#E4DCD2] bg-white text-[#1A1A2E]"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-16">
          <Reveal>
            <SectionHeading
              id="landing-how-title"
              eyebrow="How it works"
              title="Three steps. One tidy folder per home."
              lead="From the front door to your kitchen table."
            />
            <div className="relative mt-8 hidden overflow-hidden rounded-2xl bg-[#1A1A2E] lg:block">
              <img
                src="/images/home-viewing-editorial-v2.webp"
                alt="Buyers looking around a sunlit kitchen at an open house"
                loading="lazy"
                className="h-72 w-full object-cover object-right"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A2E]/80 via-transparent to-transparent" />
              <p className="absolute bottom-6 left-6 right-6 text-[20px] font-semibold leading-snug text-[#FAF7F2]">
                The details fade. Your folder doesn’t.
              </p>
            </div>
          </Reveal>

          <ol className="relative space-y-4">
            {STEPS.map(({ icon: Icon, title, body }, i) => (
              <Reveal as="li" key={title} delay={i * 0.08}>
                <div className="flex gap-6 rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2] p-6">
                  <div className="flex shrink-0 flex-col items-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1A1A2E] text-[20px] font-extrabold text-[#FAF7F2]">
                      {i + 1}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[#6F6A63]">
                      <Icon className="h-4 w-4" aria-hidden />
                      <span className="text-[12px] font-semibold uppercase tracking-[0.16em]">Step {i + 1}</span>
                    </div>
                    <h3 className="mt-2 text-[20px] font-bold leading-tight tracking-tight">{title}</h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-[#5C574F]">{body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
