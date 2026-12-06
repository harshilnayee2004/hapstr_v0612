import { Link } from 'react-router-dom';
import { ArrowRight, Camera, MapPin, Share2 } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  DEMO_OPEN_HOUSE_PATH,
  trackOpenHouseCtaClick,
} from '@/lib/openHouseCtaTracking';

export default function FreeStartLandingSplit() {
  return (
    <section className="border-t border-[#E4DCD2] bg-[#F6F1EA] px-5 py-16 sm:px-6 md:py-20">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto flex max-w-5xl flex-col items-center rounded-[1.75rem] bg-[#1A1A2E] px-6 py-12 text-center text-[#F6F1EA] sm:px-10 md:px-16 md:py-14"
      >
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8C2B8]">
          For home buyers
        </p>
        <h3 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl">
          Your folder. Your people. Your pace.
        </h3>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#C8C2B8] sm:text-base">
          Keep your own impressions, then invite the people you trust when you want another perspective. Family discussions stay separate from conversations with your agent.
        </p>

        <div className="mt-8 flex items-center gap-3">
          {[Camera, MapPin, Share2].map((Icon) => (
            <span
              key={Icon.displayName || Icon.name}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5"
            >
              <Icon className="h-5 w-5 text-[#F6F1EA]" />
            </span>
          ))}
        </div>

        <Link
          to={DEMO_OPEN_HOUSE_PATH}
          onClick={() => trackOpenHouseCtaClick('split')}
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-[#F6F1EA] px-5 py-3.5 text-sm font-semibold text-[#1A1A2E] transition-opacity hover:opacity-90"
        >
          Start My Home Folder
          <ArrowRight className="h-4 w-4" />
        </Link>
      </motion.div>
    </section>
  );
}
