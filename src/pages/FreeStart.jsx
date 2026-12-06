import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { track } from '@/lib/analytics';
import {
  consumeResumeRealtorWorkspace,
  markResumeRealtorWorkspace,
  RESUME_OPEN_INTRO,
  RESUME_SHOW_LOGIN_PROMPT,
} from '@/lib/realtorWorkspaceGate';
import { REALTOR_DASHBOARD_PATH, REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';
import UploadPropertyModal from '@/components/showcase/UploadPropertyModal';
import FreeStartLandingNav from '@/components/freestart-landing/FreeStartLandingNav';
import FreeStartLandingHero from '@/components/freestart-landing/FreeStartLandingHero';
import FreeStartLandingJourney from '@/components/freestart-landing/FreeStartLandingJourney';
import FreeStartLandingProcess from '@/components/freestart-landing/FreeStartLandingProcess';
import FreeStartLandingWorkspace from '@/components/freestart-landing/FreeStartLandingWorkspace';
import FreeStartLandingSplit from '@/components/freestart-landing/FreeStartLandingSplit';
import FreeStartLandingFooter from '@/components/freestart-landing/FreeStartLandingFooter';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

export default function FreeStart() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout, refreshGuestClaim } = useAuth();
  // Leave empty so Understand opens setup for the user to paste a URL or click Import Mockup.
  const [url] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [showRealtorLogoutDialog, setShowRealtorLogoutDialog] = useState(false);
  const [showRealtorLoginPrompt, setShowRealtorLoginPrompt] = useState(false);
  const loginPromptHandledRef = useRef(false);
  const leftPortalRef = useRef(null);
  const mapPortalRef = useRef(null);

  const startGuest = useCallback(() => {
    ensureGuestClaim();
    refreshGuestClaim?.();
  }, [refreshGuestClaim]);

  const openRealtorIntro = useCallback(() => {
    startGuest();
    setShowRealtorLoginPrompt(false);
    navigate(REALTOR_DASHBOARD_PATH);
  }, [startGuest, navigate]);

  // After forced buyer→realtor logout (or realtor login), resume in-page.
  useEffect(() => {
    const resume = consumeResumeRealtorWorkspace();
    if (!resume) return;
    startGuest();
    if (resume === RESUME_OPEN_INTRO) {
      openRealtorIntro();
      return;
    }
    loginPromptHandledRef.current = false;
    track('realtor_login_prompt_shown', { source: 'buyer_landing' });
    setShowRealtorLoginPrompt(true);
  }, [startGuest, openRealtorIntro]);

  const handleRealtorCta = useCallback(() => {
    navigate(REALTOR_LOGIN_HREF);
  }, [navigate]);

  const confirmRealtorLogout = useCallback(() => {
    track('realtor_logout_gate_confirmed', { source: 'buyer_landing' });
    markResumeRealtorWorkspace(RESUME_SHOW_LOGIN_PROMPT);
    setShowRealtorLogoutDialog(false);
    // Full Base44 logout clears JWT + cookies; resume flag reopens the optional login prompt.
    logout();
  }, [logout]);

  const skipRealtorLogin = useCallback(() => {
    if (loginPromptHandledRef.current) return;
    loginPromptHandledRef.current = true;
    track('realtor_login_prompt_skipped', { source: 'buyer_landing' });
    setShowRealtorLoginPrompt(false);
    startGuest();
    openRealtorIntro();
  }, [startGuest, openRealtorIntro]);

  const chooseRealtorLogin = useCallback(() => {
    if (loginPromptHandledRef.current) return;
    loginPromptHandledRef.current = true;
    track('realtor_login_prompt_login', { source: 'buyer_landing' });
    // After login, open workspace intro under the new (realtor) account — no second logout gate.
    markResumeRealtorWorkspace(RESUME_OPEN_INTRO);
    setShowRealtorLoginPrompt(false);
    navigate(REALTOR_LOGIN_HREF);
  }, [navigate]);

  const closeUpload = useCallback(() => {
    setShowUpload(false);
  }, []);

  const finishUpload = useCallback(() => {
    closeUpload();
    startGuest();
  }, [closeUpload, startGuest]);

  const showLanding = !showUpload;

  return (
    <div
      className="min-h-screen overflow-x-hidden bg-[#F6F1EA] text-[#1A1A2E]"
      style={{ fontFamily: "'Manrope', ui-sans-serif, system-ui, sans-serif" }}
    >
      {showLanding ? (
        <FreeStartLandingNav onGetStarted={handleRealtorCta} isAuthenticated={isAuthenticated} />
      ) : null}

      {/*
        Mount portal hosts as soon as upload opens (not only in spatial phase).
        Otherwise Import Mockup / parse → spatial races ahead of the hosts and
        portals into null (blank white page).
      */}
      {showUpload ? (
        <main className="max-w-7xl mx-auto w-full px-4 md:px-6 py-4 md:py-6 h-[calc(100vh-1.5rem)] max-h-[100dvh] flex flex-col md:flex-row gap-5 md:gap-6 items-stretch">
          {/* Left publish / controls — stretch to match map height */}
          <div
            ref={leftPortalRef}
            className="order-1 w-full md:w-[360px] lg:w-[400px] shrink-0 min-w-0 min-h-[560px] md:min-h-0 h-full flex flex-col self-stretch"
          />
          {/* Map — same stretched height as left panel */}
          <div
            ref={mapPortalRef}
            className="order-2 relative flex-1 min-w-0 min-h-[560px] md:min-h-0 h-full flex flex-col self-stretch"
          />
        </main>
      ) : null}

      {showLanding ? (
        <>
          <main>
            <FreeStartLandingHero onGetStarted={handleRealtorCta} />
            <FreeStartLandingJourney />
            <FreeStartLandingProcess />
            <FreeStartLandingWorkspace />
            <FreeStartLandingSplit />
          </main>
          <FreeStartLandingFooter />
        </>
      ) : null}

      {showUpload && (
        <UploadPropertyModal
          initialListingUrl={url}
          spatialMode="embedded"
          leftPortalTarget={leftPortalRef}
          mapPortalTarget={mapPortalRef}
          onClose={closeUpload}
          onFirstListingPublished={finishUpload}
        />
      )}

      <AlertDialog open={showRealtorLogoutDialog} onOpenChange={setShowRealtorLogoutDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>You are now logging out</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                You need a separate account to log in as a realtor. Buyer and realtor accounts are
                not the same.
              </span>
              <span className="block">
                After logout you can still paste your listing link and finish publishing without
                signing in.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRealtorLogout}>
              Log out &amp; continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={showRealtorLoginPrompt}
        onOpenChange={(open) => {
          if (!open) skipRealtorLogin();
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ready to log in as a realtor?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                There&rsquo;s no obligation to log in. You can paste your listing link and finish
                publishing without signing in.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-col gap-2 sm:space-x-0">
            <AlertDialogAction onClick={chooseRealtorLogin}>
              Log in as realtor
            </AlertDialogAction>
            <AlertDialogCancel onClick={skipRealtorLogin}>Skip for now</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}