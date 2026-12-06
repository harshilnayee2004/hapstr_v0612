import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Home } from 'lucide-react';
import TourLinkPhoneForm from '@/components/openhouse/TourLinkPhoneForm';
import FolderSignInPrompt from '@/components/openhouse/FolderSignInPrompt';
import FolderShareTools from '@/components/openhouse/FolderShareTools';

/**
 * Shown after a buyer clicks "Done with this home", and on every revisit while
 * the tour is marked done. The buyer must click "Open this home's album" to get
 * back into the wall and add more photos or notes — they cannot start a fresh
 * album for the same home.
 */
export default function OpenHouseTourComplete({
  openHouse,
  showcase,
  token,
  album,
  buyerName = '',
  dashboardHref,
  isAuthenticated = false,
  onReopen
}) {
  const title = openHouse?.title || showcase?.title || 'this home';
  const [promptOpen, setPromptOpen] = useState(true);
  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1A1A2E] flex flex-col">
      <div className="max-w-2xl w-full mx-auto px-5 pt-20 pb-10 flex-1 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-full bg-[#1A1A2E]/10 flex items-center justify-center mb-5">
          <CheckCircle2 className="w-8 h-8 text-[#1A1A2E]" />
        </div>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#1A1A2E] font-semibold mb-2">Tour saved</p>
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight">Send this website to your </h1>
        <TourLinkPhoneForm token={token} albumToken={album?.access_token} buyerName={buyerName} />
        <p className="text-sm text-[#6F6A63] mt-3 max-w-md hidden">
          Your photos, videos, and notes are saved in this home's album. Reopen it to add more anytime.
        </p>

        {album?.access_token ? (
          <div className="mt-6 w-full max-w-sm space-y-3">
            {!isAuthenticated && promptOpen ? (
              <FolderSignInPrompt href={dashboardHref} onDismiss={() => setPromptOpen(false)} />
            ) : null}
            <FolderShareTools
              albumToken={album.access_token}
              title={album.title || title}
              isAuthenticated={isAuthenticated}
              onNeedSignIn={() => setPromptOpen(true)}
            />
          </div>
        ) : null}

        <div className="mt-8 w-full max-w-sm">
          <Link
            to="/buyer-open-house"
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] font-semibold py-4">
            
            <Home className="w-5 h-5" />
            Back to Home
          </Link>
        </div>
      </div>

    </div>);

}