import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useVisitorCount } from '@/hooks/useVisitorCount';
import { DEMO_OPEN_HOUSE_PATH, trackOpenHouseCtaClick } from '@/lib/openHouseCtaTracking';
import HomeFolderPreview from '@/components/freestart-landing/HomeFolderPreview';
import { REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';

export default function FreeStartLandingHero() {
  const visitorCount = useVisitorCount();

  return (
    <section className="relative overflow-hidden text-[#1A1A2E]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(26,26,46,0.07),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(184,149,106,0.18),_transparent_50%)]"
      />

      <div className="relative mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl items-center gap-10 px-5 py-10 sm:px-6 md:grid-cols-2 md:gap-12 md:py-14 lg:gap-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="max-w-xl"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8A847C]">
            HapSTR for buyers
          </p>
          <h1 className="mt-4 text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.25rem]">
            One home.
            <br />
            One folder.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#5C574F] sm:text-lg">
            Capture the open house as you walk — photos, notes, and details stay with that home until you’re ready to decide.
          </p>

          <div className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <Link
                to={DEMO_OPEN_HOUSE_PATH}
                onClick={() => trackOpenHouseCtaClick('hero')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-5 py-3.5 text-sm font-semibold text-[#F6F1EA] transition-opacity hover:opacity-90"
              >
                Start My Home Folder
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={REALTOR_LOGIN_HREF}
                className="inline-flex items-center justify-center px-1 py-3.5 text-sm font-semibold text-[#1A1A2E] underline-offset-4 transition-opacity hover:opacity-70 sm:px-0"
              >
                I’m a Realtor
              </Link>
            </div>

            <div className="mt-5 max-w-md border-t border-[#1A1A2E]/10 pt-4">
              <p className="text-[13px] leading-snug text-[#5C574F]">
                {visitorCount == null ? (
                  'Loved by home buyers exploring open houses'
                ) : (
                  <>
                    Loved by{' '}
                    <span className="font-semibold tabular-nums text-[#1A1A2E]">
                      {visitorCount.toLocaleString('en-US')}
                    </span>{' '}
                    buyers exploring open houses
                  </>
                )}
              </p>
            </div>
          </div>
        </motion.div>

        <HomeFolderPreview />
      </div>
    </section>
  );
}
