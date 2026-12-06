import { Link } from 'react-router-dom';
import { ArrowRight, Camera, FolderOpen, Smartphone, Users } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useVisitorCount } from '@/hooks/useVisitorCount';
import { DEMO_OPEN_HOUSE_PATH, trackOpenHouseCtaClick } from '@/lib/openHouseCtaTracking';
import HomeFolderPreview from '@/components/freestart-landing/HomeFolderPreview';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';
import { BTN_PRIMARY, BTN_TEXT, Eyebrow } from '@/components/freestart-landing/landingUi';

const AUDIENCES = ['Buyers touring homes', 'Realtors running open houses', 'Sellers pricing a home'];

export default function FreeStartLandingHero() {
  const visitorCount = useVisitorCount();
  const reduce = useReducedMotion();

  // Product facts only (from the app itself); the visitor figure is the live analytics count.
  const stats = [
    { icon: FolderOpen, value: '1', label: 'folder per home you tour' },
    { icon: Camera, value: '3', label: 'ways to capture: photo, video, note' },
    { icon: Smartphone, value: '0', label: 'apps to install, it runs in your browser' },
    visitorCount != null
      ? { icon: Users, value: visitorCount.toLocaleString('en-US'), label: 'visitors so far' }
      : null,
  ].filter(Boolean);

  return (
    <section className="relative overflow-hidden bg-[#FAF7F2] text-[#1A1A2E]" aria-labelledby="landing-hero-title">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(26,26,46,0.06),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(184,149,106,0.16),_transparent_50%)]"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-12 pt-12 sm:px-6 md:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-16 lg:pt-20">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl"
        >
          <Eyebrow>Open houses, organised</Eyebrow>
          <h1
            id="landing-hero-title"
            className="mt-4 text-[40px] font-extrabold leading-[1.05] tracking-tight md:text-[56px]"
          >
            Every home you tour, in one folder.
          </h1>
          <p className="mt-6 text-[16px] leading-relaxed text-[#5C574F] md:text-[20px]">
            HapSTR keeps the photos, notes and agent’s card from each open house together, so buyers can compare and decide. Realtors get a live open-house wall. Sellers get a pricing calculator.
          </p>

          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Who HapSTR is for">
            {AUDIENCES.map((a) => (
              <li
                key={a}
                className="rounded-full border border-[#E4DCD2] bg-white px-4 py-2 text-[14px] font-medium text-[#1A1A2E]"
              >
                {a}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              to={DEMO_OPEN_HOUSE_PATH}
              onClick={() => trackOpenHouseCtaClick('hero')}
              className={BTN_PRIMARY}
            >
              Start my home folder
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to={REALTOR_LOGIN_HREF} className={BTN_TEXT}>
              I’m a realtor
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </motion.div>

        <HomeFolderPreview />
      </div>

      <div className="relative border-t border-[#E4DCD2] bg-white/70">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-4 sm:px-6 md:grid-cols-4">
          {stats.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex items-start gap-4 py-6 md:py-8">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF7F2] ring-1 ring-[#E4DCD2]">
                <Icon className="h-5 w-5 text-[#1A1A2E]" aria-hidden />
              </span>
              <div className="min-w-0">
                <dt className="sr-only">{label}</dt>
                <dd className="text-[28px] font-extrabold leading-none tabular-nums tracking-tight">{value}</dd>
                <dd className="mt-2 text-[14px] leading-snug text-[#5C574F]">{label}</dd>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
