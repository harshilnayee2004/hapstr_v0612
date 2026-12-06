import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { track } from '@/lib/analytics';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import GoogleIcon from '@/components/GoogleIcon';
import { clearExplicitLogout } from '@/lib/authSession';

/**
 * Google login gate shown in front of the Open House wall for buyers.
 * Everyone must sign in before reaching the wall; realtors who already own
 * the listing are tagged as realtor once inside (handled by the wall).
 */
export default function BuyerOpenHouseGate({ openHouse, showcase }) {
  const handleGoogle = () => {
    clearExplicitLogout();
    track('buyer_open_house_login_started', { method: 'google' });
    const returnTo = window.location.pathname + (window.location.search || '');
    base44.auth.loginWithProvider('google', returnTo);
  };

  const title = openHouse?.title || showcase?.title || 'Open House';
  const address = showcase?.address || '';

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F1EA] text-[#1A1A2E]">
      <header className="px-5 py-4">
        <HapstrLogo to={HAPSTR_HOME_PATH} height={30} variant="ink" />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A847C]">Open House</p>
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        {address ? <p className="mt-1 text-sm text-[#6F6A63]">{address}</p> : null}
        <p className="mt-6 max-w-xs text-sm text-[#6F6A63]">
          Sign in with Google to see the agent’s card and flyers, then capture photos and videos.
        </p>
        <button
          type="button"
          onClick={handleGoogle}
          className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#1A1A2E] py-3.5 font-semibold text-[#F6F1EA] transition-colors hover:bg-[#2A2A3C]"
        >
          <GoogleIcon className="h-5 w-5" />
          Continue with Google
        </button>
        <p className="mt-5 max-w-xs text-xs leading-relaxed text-[#8A847C]">
          Buyer and realtor accounts are separate. Use a buyer Google account to tour homes — if you're the listing agent, sign in with your realtor account to manage this open house.
        </p>
        <Link to="/" className="mt-6 inline-flex items-center gap-1.5 text-sm text-[#6F6A63] hover:text-[#1A1A2E]">
          <ArrowLeft className="h-4 w-4" /> Back to Hapstr
        </Link>
      </main>
    </div>
  );
}
