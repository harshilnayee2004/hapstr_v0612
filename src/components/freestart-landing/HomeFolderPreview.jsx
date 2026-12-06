import { Camera, FileText, LockKeyhole, MapPin, MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export default function HomeFolderPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-lg"
      aria-label="Illustrative home folder example"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-8 rounded-[48px] bg-[#1A1A2E]/[0.06] blur-3xl transition-opacity duration-500 group-hover:opacity-80"
      />

      <div className="relative pt-7" style={{ perspective: '1100px' }}>
        <motion.div
          className="group relative origin-bottom cursor-default"
          whileHover={{
            y: -8,
            rotateX: 4,
            rotateY: -5,
            scale: 1.015,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 22, mass: 0.7 }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div className="absolute left-5 top-0 h-9 w-32 rounded-t-2xl bg-[#C4A574] transition-transform duration-500 group-hover:-translate-y-0.5" />
          <div className="absolute left-5 top-0 h-9 w-32 rounded-t-2xl bg-gradient-to-b from-[#E8D5B5]/70 to-transparent" />

          <div className="relative rounded-[1.35rem] rounded-tl-md bg-[#B8956A] p-2.5 shadow-[0_28px_60px_-28px_rgba(26,26,46,0.45)] transition-[box-shadow] duration-500 group-hover:shadow-[0_40px_70px_-24px_rgba(26,26,46,0.5)] sm:p-3">
            <div className="absolute inset-x-10 top-0 h-5 -translate-y-1.5 rotate-[-1.2deg] rounded-t-md bg-[#F6F1EA] transition-transform duration-500 group-hover:-translate-y-2 group-hover:rotate-[-1.6deg]" />
            <div className="absolute inset-x-14 top-0 h-4 -translate-y-2.5 rotate-[0.8deg] rounded-t-md bg-white/90 transition-transform duration-500 group-hover:-translate-y-3.5 group-hover:rotate-[1.1deg]" />

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#E8D5B5] via-[#DFC9A8] to-[#D4BA90] p-3.5 text-[#1A1A2E] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5C4A32]">
                  Your home folder
                </p>
                <span className="rounded-md bg-[#1A1A2E] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6F1EA]">
                  Example
                </span>
              </div>

              <div className="overflow-hidden rounded-xl bg-white shadow-sm transition-transform duration-500 ease-out group-hover:-translate-y-0.5">
                <img
                  src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80"
                  alt="A light-filled home with a garden"
                  className="h-40 w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] sm:h-44"
                />
                <div className="px-4 py-3">
                  <h2 className="text-lg font-semibold tracking-tight">1204 Cedar Lane</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#6F6A63]">
                    <MapPin className="h-3 w-3" />
                    One home. All the details.
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-white/90 px-3 py-3 shadow-sm transition-transform duration-500 ease-out delay-75 group-hover:-translate-y-1">
                  <Camera className="mb-2 h-4 w-4 text-[#1A1A2E]" />
                  <p className="text-sm font-semibold">Tour photos</p>
                  <p className="mt-1 text-xs text-[#6F6A63]">The kitchen you loved</p>
                </div>
                <div className="rounded-xl bg-white/90 px-3 py-3 shadow-sm transition-transform duration-500 ease-out delay-100 group-hover:-translate-y-1">
                  <MessageCircle className="mb-2 h-4 w-4 text-[#1A1A2E]" />
                  <p className="text-sm font-semibold">Your notes</p>
                  <p className="mt-1 text-xs text-[#6F6A63]">Check the closet space</p>
                </div>
              </div>

              <div className="mt-2 flex items-start gap-3 rounded-xl bg-white/90 px-3 py-3 shadow-sm transition-transform duration-500 ease-out delay-150 group-hover:-translate-y-1">
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#1A1A2E]" />
                <div>
                  <p className="text-sm font-semibold">Reports, clear takeaways</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#6F6A63]">
                    Inspections and disclosures stay with the home — not lost in your camera roll.
                  </p>
                </div>
              </div>

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#5C4A32]">
                <LockKeyhole className="h-3.5 w-3.5" />
                Your notes. Your choice of who to invite.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
