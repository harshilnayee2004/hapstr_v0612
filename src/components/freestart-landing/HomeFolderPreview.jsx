import { Camera, CreditCard, LockKeyhole, MapPin, MessageCircle } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';

/** Illustrative folder (labelled "Example"). Local image only, no third-party hotlinks. */
export default function HomeFolderPreview() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-md lg:max-w-lg"
      aria-label="Illustrative home folder example"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-4 rounded-[48px] bg-[#1A1A2E]/[0.06] blur-3xl sm:-inset-8"
      />

      <div className="relative pt-8" style={{ perspective: '1100px' }}>
        <motion.div
          className="group relative origin-bottom cursor-default"
          whileHover={reduce ? undefined : { y: -8, rotateX: 3, rotateY: -4, scale: 1.01 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22, mass: 0.7 }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute left-6 top-0 h-8 w-32 rounded-t-2xl bg-[#C4A574]" />

          <div className="relative rounded-3xl rounded-tl-md bg-[#B8956A] p-2 shadow-[0_28px_60px_-28px_rgba(26,26,46,0.45)] transition-shadow duration-200 group-hover:shadow-[0_40px_72px_-24px_rgba(26,26,46,0.5)] sm:p-4">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#E8D5B5] via-[#DFC9A8] to-[#D4BA90] p-4 text-[#1A1A2E] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
              <div className="mb-4 flex items-center justify-between gap-4">
                <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-[#5C4A32]">
                  Your home folder
                </p>
                <span className="rounded-md bg-[#1A1A2E] px-2 py-1 text-[12px] font-semibold uppercase tracking-wide text-[#FAF7F2]">
                  Example
                </span>
              </div>

              <div className="overflow-hidden rounded-xl bg-white shadow-sm">
                <img
                  src="/images/porch-door.jpg"
                  alt="Front porch of an example home"
                  className="h-40 w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02] motion-reduce:transform-none sm:h-48"
                />
                <div className="px-4 py-4">
                  <p className="text-[20px] font-semibold leading-tight tracking-tight">1204 Cedar Lane</p>
                  <p className="mt-2 flex items-center gap-2 text-[14px] text-[#6F6A63]">
                    <MapPin className="h-4 w-4" aria-hidden />
                    Toured Saturday · 12 photos
                  </p>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-white/90 p-4 shadow-sm">
                  <Camera className="mb-2 h-4 w-4 text-[#1A1A2E]" aria-hidden />
                  <p className="text-[14px] font-semibold">Tour photos</p>
                  <p className="mt-1 text-[12px] text-[#5C574F]">The kitchen you loved</p>
                </div>
                <div className="rounded-xl bg-white/90 p-4 shadow-sm">
                  <MessageCircle className="mb-2 h-4 w-4 text-[#1A1A2E]" aria-hidden />
                  <p className="text-[14px] font-semibold">Your notes</p>
                  <p className="mt-1 text-[12px] text-[#5C574F]">Check the closet space</p>
                </div>
              </div>

              <div className="mt-2 flex items-start gap-4 rounded-xl bg-white/90 p-4 shadow-sm">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A2E]" aria-hidden />
                <div>
                  <p className="text-[14px] font-semibold">Agent’s card &amp; flyers</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#5C574F]">
                    Snapped once, saved with this home.
                  </p>
                </div>
              </div>

              <p className="mt-4 flex items-center gap-2 text-[12px] text-[#5C4A32]">
                <LockKeyhole className="h-4 w-4" aria-hidden />
                Private until you choose to share.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
