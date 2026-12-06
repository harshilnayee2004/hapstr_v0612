import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

const FEATURES = [
  'Photos, videos, and notes organized by home',
  'Pin questions to the details you want to revisit',
  'Invite family when you want another perspective',
  'Keep family discussions separate from your agent',
  'Compare homes and estimated buying costs',
];

export default function FreeStartLandingWorkspace() {
  return (
    <section className="home-editorial border-t border-[#E4DCD2] bg-[#F6F1EA] text-[#1A1A2E]">
      <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-5 py-16 sm:px-6 md:grid-cols-2 md:gap-12 md:py-20">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A847C]">
            Your home, beyond the walkthrough
          </p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Build understanding.
            <br />
            Not just a camera roll.
          </h2>

          <ul className="mt-8 divide-y divide-[#E4DCD2] border-y border-[#E4DCD2]">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-start gap-3 py-4 text-sm leading-relaxed">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A2E]" />
                {feature}
              </li>
            ))}
          </ul>

          <div className="mt-8">
            <h3 className="text-lg font-semibold">Know what’s available today</h3>
            <p className="mt-3 text-sm leading-relaxed text-[#5C574F]">
              Start with tour photos, notes, property details, and conversations. Inspection and disclosure management, plus AI document insights for buyers, are part of the direction we’re building toward.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#8A847C]">
              AI insights are guidance, not a substitute for an inspection, legal advice, or professional review.
            </p>
          </div>
        </div>

        <div className="relative flex min-h-[28rem] items-end overflow-hidden rounded-2xl bg-[#1A1A2E] md:min-h-full">
          <img
            src="/images/porch-door.jpg"
            alt="A welcoming front porch at an open house"
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A1A2E] via-[#1A1A2E]/70 to-[#1A1A2E]/10" />
          <div className="relative p-7 text-[#F6F1EA] md:p-8">
            <h3 className="text-3xl font-extrabold leading-tight tracking-tight">
              Helping buyers
              <br />
              as a realtor?
            </h3>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C8C2B8]">
              Keep your listing and open-house workflow, and help buyers revisit the details that matter.
            </p>
            <Link
              to={REALTOR_LOGIN_HREF}
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#F6F1EA] px-5 py-3 text-sm font-semibold text-[#1A1A2E] transition-opacity hover:opacity-90"
            >
              I’m a Realtor
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
