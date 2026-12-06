import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, FolderOpen, Loader2 } from 'lucide-react';
import { tourFolderLabel } from '@/lib/tourFolderCount';
import TourAddressInput from '@/components/openhouse/TourAddressInput';

function formatDate(d) {
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(d) {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/**
 * Shown right after the camera is switched on and the buyer's private album is
 * created. Celebrates the new folder, stamps it with the current date & time and
 * lets the buyer write the home's address onto the folder label.
 */
export default function OpenHouseFolderReady({
  title,
  initialAddress = '',
  saving = false,
  folderNumber = 0,
  onContinue,
  onBack,
}) {
  const [address, setAddress] = useState(initialAddress);
  const [locating, setLocating] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const label = address.trim() || 'New tour folder';
  const ordinal = tourFolderLabel(folderNumber);
  const heading =
    folderNumber === 1
      ? 'We’ve created a folder for your first home tour.'
      : ordinal
        ? `Your ${ordinal} home tour is ready`
        : 'Your folder is ready';

  return (
    <div className="fixed inset-0 z-40 bg-[#F6F1EA] text-[#1A1A2E]">
      <div className="h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-5 pb-8 pt-10">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex items-center gap-1.5 self-start text-sm font-medium text-[#6F6A63] transition-colors hover:text-[#1A1A2E]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        ) : null}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="mb-6 text-center"
        >
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A847C]">
            Camera ready
          </p>
          <h1 className="mt-2 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{heading}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6F6A63]">
            Add the address so you can find this home later.
          </p>
        </motion.div>

        <div className="mb-7">
          <label
            htmlFor="folder-address"
            className="mb-2 block text-xs font-semibold uppercase tracking-[0.14em] text-[#8A847C]"
          >
            Address of this open house
          </label>
          <div className="rounded-2xl border border-[#E4DCD2] bg-white p-1 shadow-sm [&_input]:border-0 [&_input]:bg-transparent [&_input]:text-[#1A1A2E] [&_input]:placeholder:text-[#8A847C] [&_button]:text-[#1A1A2E] [&_p]:text-[#6F6A63]">
            <TourAddressInput
              value={address}
              onChange={setAddress}
              disabled={saving}
              onLocatingChange={setLocating}
            />
          </div>
        </div>

        <div className="relative mx-auto mb-8 mt-2 w-full max-w-[330px]" style={{ perspective: '900px' }}>
          <motion.div
            aria-hidden
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 0.35, scale: 1 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="absolute -inset-6 rounded-[40px] bg-[#1A1A2E]/10 blur-2xl"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, rotate: -2 }}
            animate={{ opacity: 1, y: 0, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 190, damping: 18 }}
            className="relative pt-6"
          >
            <div className="absolute left-5 top-0 h-9 w-28 rounded-t-xl bg-[#C4A574]" />
            <div className="absolute left-5 top-0 h-9 w-28 rounded-t-xl bg-gradient-to-b from-[#E8D5B5]/80 to-transparent" />

            <div className="relative rounded-2xl rounded-tl-sm bg-[#B8956A] px-2.5 pb-2.5 pt-2.5 shadow-[0_24px_50px_-20px_rgba(26,26,46,0.35)]">
              <div className="absolute inset-x-8 top-0 h-6 -translate-y-2 rotate-[-1.5deg] rounded-t-md bg-[#F6F1EA]" />
              <div className="absolute inset-x-12 top-0 h-5 -translate-y-3 rotate-[1deg] rounded-t-md bg-white/90" />

              <motion.div
                initial={{ rotateX: 28 }}
                animate={{ rotateX: 0 }}
                transition={{ delay: 0.15, type: 'spring', stiffness: 120, damping: 16 }}
                style={{ transformOrigin: 'top center' }}
                className="relative rounded-xl bg-gradient-to-br from-[#E8D5B5] via-[#DFC9A8] to-[#D4BA90] px-3.5 pb-5 pt-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]"
              >
                <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#1A1A2E] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F6F1EA]">
                  <Check className="h-3 w-3" />
                  Ready
                </div>

                <div className="flex items-center gap-2 text-[#5C4A32]">
                  <FolderOpen className="h-4 w-4" />
                  <span className="text-[10px] font-semibold uppercase tracking-[0.16em]">
                    {folderNumber > 0 ? `Home ${folderNumber}` : 'My tour folder'}
                  </span>
                </div>

                <div className="mt-2.5 -rotate-1 rounded-md border border-[#1A1A2E]/10 bg-white px-3 py-3 shadow-sm">
                  <p className="line-clamp-2 break-words text-[15px] font-semibold leading-snug text-[#1A1A2E]">
                    {label}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#E4DCD2] pt-2">
                    <span className="text-[11px] text-[#6F6A63]">{formatDate(now)}</span>
                    <span className="text-[11px] font-semibold tabular-nums text-[#1A1A2E]">{formatTime(now)}</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>

        <div className="mt-auto">
          <button
            type="button"
            onClick={() => onContinue(address)}
            disabled={saving || locating}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] py-3.5 font-semibold text-[#F6F1EA] transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Start my tour
            {!saving ? <ArrowRight className="h-4 w-4" /> : null}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
