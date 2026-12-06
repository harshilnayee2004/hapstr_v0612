import { Camera, ArrowRight, ArrowLeft, Loader2, DoorOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import PreviousOpenHousesSelector from './PreviousOpenHousesSelector';

const ENTRY_STORAGE_KEY = 'oh-entry-completed';

export function hasCompletedEntry(token) {
  try {
    return sessionStorage.getItem(`${ENTRY_STORAGE_KEY}:${token}`) === '1';
  } catch {
    return false;
  }
}

export function markEntryCompleted(token) {
  try {
    sessionStorage.setItem(`${ENTRY_STORAGE_KEY}:${token}`, '1');
  } catch {
    // private mode — ignore
  }
}

export function resetEntry(token) {
  try {
    sessionStorage.removeItem(`${ENTRY_STORAGE_KEY}:${token}`);
  } catch {
    // ignore
  }
}

/**
 * Full-screen entry chooser presented when a visitor first opens the open house wall.
 * Paths:
 *   1. Start a tour — capture the realtor's business card & flyers, then take photos/videos
 *   2. Scroll down to reopen any open house already toured
 *
 * (Saved-homes selection is hidden for now; the props stay wired from the wall.)
 *
 * @param {{
 *   openHouse: object,
 *   showcase: object | null,
 *   previousTours: array,
 *   previousLoading: boolean,
 *   previousSelecting: boolean,
 *   selectedShowcaseId: string | null,
 *   snapOnlyStarting: boolean,
 *   onStartSnapping: () => void,
 *   onSelectPreviousOpenHouse: (tour: object) => void,
 * }} props
 */
export default function OpenHouseEntryChooser({
  openHouse,
  showcase,
  previousTours = [],
  previousLoading = false,
  previousSelecting = false,
  selectedShowcaseId,
  snapOnlyStarting = false,
  onStartSnapping,
  onSelectPreviousOpenHouse,
  onDeletePreviousOpenHouse,
}) {
  const address = showcase?.address || openHouse?.address || openHouse?.title || null;

  return (
    <div className="fixed inset-0 z-40 bg-[#F6F1EA] text-[#1A1A2E]">
      {/* Full-width scroller so the bar sits on the viewport edge, not beside the column. */}
      <div className="h-full overflow-y-auto">
        <div className="mx-auto w-full max-w-xl px-5 pb-10 pt-10">
          <Link
            to={HAPSTR_HOME_PATH}
            aria-label="Back to HapSTR home"
            className="mb-6 -ml-2 inline-flex min-h-[44px] items-center gap-2 self-start rounded-lg px-2 text-sm font-medium text-[#6F6A63] outline-none transition-colors hover:text-[#1A1A2E] focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F1EA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            <HapstrLogo height={18} variant="ink" />
            <span className="h-4 w-px bg-[#D9D1C6]" aria-hidden />
            Back to home
          </Link>

          <div className="mb-8">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#6F6A63]">
              Your home folder
            </p>
            <h1 className="text-3xl font-semibold tracking-tight leading-tight sm:text-4xl">
              Start capturing this open house
            </h1>
            {address ? (
              <p className="mt-3 text-sm leading-relaxed text-[#6F6A63]">{address}</p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#6F6A63]">
                One folder for photos, flyers, and notes from this visit.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={onStartSnapping}
              disabled={snapOnlyStarting}
              className="group flex w-full items-center gap-4 rounded-3xl border border-[#1A1A2E] bg-[#1A1A2E] p-5 text-left text-[#F6F1EA] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                {snapOnlyStarting ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#F6F1EA]" />
                ) : (
                  <Camera className="h-6 w-6 text-[#F6F1EA]" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">Start my folder</span>
                <span className="mt-1 block text-sm leading-snug text-[#C8C2B8]">
                  {snapOnlyStarting
                    ? 'Getting your private album ready…'
                    : 'Photograph the business card and flyers, then add rooms as you walk.'}
                </span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-[#C8C2B8] transition-colors group-hover:text-[#F6F1EA]" />
            </button>

            <ol className="space-y-2 rounded-3xl border border-[#E4DCD2] bg-white px-5 py-4 text-sm text-[#6F6A63]">
              <li className="flex gap-3">
                <span className="font-semibold text-[#1A1A2E]">1.</span>
                <span>Snap the realtor card and any flyers.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-semibold text-[#1A1A2E]">2.</span>
                <span>Take photos or short videos room by room.</span>
              </li>
              <li className="flex gap-3">
                <span className="font-semibold text-[#1A1A2E]">3.</span>
                <span>Add notes so you remember what mattered.</span>
              </li>
            </ol>

            {previousLoading || previousTours.length ? (
              <div className="mt-2 border-t border-[#E4DCD2] pt-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1A1A2E]">
                  <DoorOpen className="h-4 w-4 text-[#8A847C]" />
                  Homes you’ve toured
                </h2>
                <p className="mt-1 mb-3 text-xs text-[#6F6A63]">
                  Open a folder from an earlier visit.
                </p>
                {previousLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-[#8A847C]" />
                  </div>
                ) : (
                  <div className="relative">
                    <PreviousOpenHousesSelector
                      tours={previousTours}
                      selectedId={selectedShowcaseId}
                      onSelect={onSelectPreviousOpenHouse}
                      onDelete={onDeletePreviousOpenHouse}
                    />
                    {previousSelecting ? (
                      <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-[#F6F1EA]/70">
                        <Loader2 className="h-6 w-6 animate-spin text-[#1A1A2E]" />
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
