import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { loadPortalPreference } from '@/lib/portalPreference';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { PRODUCTION_UPLOAD_HREF, REALTOR_LOGIN_HREF } from '@/lib/realtorUploadNav';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import TrustedPartnersMarquee from '@/components/landing/TrustedPartnersMarquee';
import LandingProblemSlide from '@/components/landing/LandingProblemSlide';
import DecisionJourneyRoulette from '@/components/landing/DecisionJourneyRoulette';
import DecisionJourneyMetrics from '@/components/landing/DecisionJourneyMetrics';
import LandingFreeStartStepper from '@/components/landing/LandingFreeStartStepper';
import LandingCesiumPreview from '@/components/landing/LandingCesiumPreview';
import HeroCollabShowcase from '@/components/landing/HeroCollabShowcase';
import HeroFeatureContext from '@/components/landing/HeroFeatureContext';
import HeroTabBar from '@/components/landing/HeroTabBar';
import FreeStartBuyerJourney from '@/components/free-start/FreeStartBuyerJourney';
import CreateWorkspaceButton from '@/components/landing/CreateWorkspaceButton';
import UploadPropertyModal from '@/components/showcase/UploadPropertyModal';
import {
  PurpleToWhiteTransition,
  WhiteToDarkTransition } from
'@/components/landing/LandingSlideTransition';
import { recordInteraction } from '@/lib/trafficTracking';
import { useI18n } from '@/lib/i18n';
import { preloadCesium } from '@/lib/preloadCesium';
import { DEMO_MOCKUP_LISTING_URL } from '@/lib/listingMockMeta';

const NAV_LINKS_MERGED = [
{ href: '#top', label: 'Main', key: 'nav.main' },
{ href: '#how-it-works', label: 'How it works', key: 'nav.howItWorks' },
{ href: '#decision-journey', label: 'Decision Journey', key: 'nav.decision' },
{ href: '#why-hapstr', label: 'The Problem', key: 'nav.why' }];


const NAV_LINKS_SEPARATE = [
{ href: '#top', label: 'Main', key: 'nav.main' },
{ href: '#how-it-works', label: 'How it works', key: 'nav.howItWorks' },
{ href: '#decision-journey', label: 'Decision Journey', key: 'nav.decision' },
{ href: '#why-hapstr', label: 'The Problem', key: 'nav.why' },
{ href: '#problem', label: 'Problem', key: 'nav.problem' }];


const shareListingsBtnClass =
'px-5 py-2 text-sm font-semibold rounded-full bg-primary text-white hover:bg-primary/90 transition-all whitespace-nowrap shadow-sm';

const demoBtnNavClass =
'px-5 py-2 text-sm font-semibold rounded-full bg-white text-black border border-black/10 hover:bg-black/5 transition-all whitespace-nowrap';

const freeStartBtnClass =
'px-5 py-2 text-sm font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-all whitespace-nowrap';

const demoBtnHeroClass =
'flex items-center justify-center px-8 py-4 font-semibold rounded-full text-base bg-white text-black hover:bg-white/90 transition-all shadow-sm';

export default function LandingPage({ design = 'merged' }) {
  const { isAuthenticated, user, isLoadingAuth, refreshGuestClaim } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const isMerged = design === 'merged';
  const navLinks = isMerged ? NAV_LINKS_MERGED : NAV_LINKS_SEPARATE;
  const preferredPortal = user ? loadPortalPreference(user) : null;
  const showDashboardCta = isAuthenticated && preferredPortal !== 'buyer';
  const primaryCtaHref = showDashboardCta ? '/app' : PRODUCTION_UPLOAD_HREF;
  // English label kept for analytics tracking; UI displays the translated label.
  const primaryCtaLabel = showDashboardCta ? 'Dashboard' : 'Share my listings';
  const primaryCtaLabelTx = showDashboardCta ? t('nav.dashboard') : t('nav.shareListings');
  const track = (label) => () => recordInteraction(label);

  const startGuestListings = useCallback(() => {
    if (!isAuthenticated) {
      ensureGuestClaim();
      refreshGuestClaim?.();
    }
  }, [isAuthenticated, refreshGuestClaim]);

  const [activeHash, setActiveHash] = useState('#top');
  const [listingUrl, setListingUrl] = useState(DEMO_MOCKUP_LISTING_URL);
  const [showUpload, setShowUpload] = useState(false);
  const [spatialUpload, setSpatialUpload] = useState(false);
  const [uploadMode, setUploadMode] = useState('embedded');
  const leftPortalRef = useRef(null);
  const mapPortalRef = useRef(null);

  // Lowest-priority warm of Cesium so the map after Parse is already cached.
  useEffect(() => {
    preloadCesium();
  }, []);

  const handlePhaseChange = useCallback((phase) => {
    setSpatialUpload(phase === 'spatial' || phase === 'success');
    if (phase === 'spatial' || phase === 'success') {
      document.getElementById('top')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const closeUpload = useCallback(() => {
    setShowUpload(false);
    setSpatialUpload(false);
  }, []);

  const finishUpload = useCallback(() => {
    closeUpload();
    if (!isAuthenticated) {
      ensureGuestClaim();
      refreshGuestClaim?.();
    }
  }, [closeUpload, isAuthenticated, refreshGuestClaim]);

  const openUpload = useCallback((url) => {
    if (!isAuthenticated) {
      ensureGuestClaim();
      refreshGuestClaim?.();
    }
    if (url) setListingUrl(url);
    setUploadMode('embedded');
    setShowUpload(true);
  }, [isAuthenticated, refreshGuestClaim]);

  // "Watch Demo" opens the same Upload Property Showcase modal as a standalone
  // overlay (the dark popup in the design mock) rather than navigating to /demo.
  const openWatchDemo = useCallback(() => {
    if (!isAuthenticated) {
      ensureGuestClaim();
      refreshGuestClaim?.();
    }
    setListingUrl('');
    setUploadMode('overlay');
    setShowUpload(true);
  }, [isAuthenticated, refreshGuestClaim]);

  useEffect(() => {
    const pendingOpen = sessionStorage.getItem('pendingCreateWorkspace');
    const pendingUrl = sessionStorage.getItem('pendingFreeStartUrl');
    if (!isAuthenticated || !pendingOpen && !pendingUrl) return;

    sessionStorage.removeItem('pendingCreateWorkspace');
    if (pendingUrl) {
      sessionStorage.removeItem('pendingFreeStartUrl');
      setListingUrl(pendingUrl);
    }
    setShowUpload(true);
  }, [isAuthenticated]);

  useEffect(() => {
    const ids = navLinks.map(({ href }) => href.slice(1));
    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length) {
          setActiveHash(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: '-45% 0px -45% 0px', threshold: 0 }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [navLinks]);

  return (
    <div className="min-h-screen overflow-x-hidden" style={{ fontFamily: "'Inter', sans-serif", background: '#F5F0E8' }}>
      <nav
        style={{ background: 'rgba(245,240,232,0.92)', backdropFilter: 'blur(12px)' }}
        className="fixed top-0 left-0 right-0 z-50 border-b border-black/5">
        
        <HeroTabBar
          onTabClick={(id) => {
            track('Hero Tab')();
            if (id === 'think') navigate(REALTOR_LOGIN_HREF);
            else if (id === 'seller-calc') navigate('/seller-calculator');
            else if (id === 'remote') navigate('/virtual-presence');
            else if (id === 'partner') navigate('/buyer-alignment');
            else navigate(REALTOR_LOGIN_HREF);
          }}
          user={user}
          isAuthenticated={isAuthenticated}
          isLoadingAuth={isLoadingAuth}
          track={track}
          t={t}
        />
      </nav>

      <section
        id="top"
        className="relative flex flex-col items-center justify-center text-center px-0 pt-24 pb-16 md:pb-18"
        style={{
          background: 'radial-gradient(ellipse 60% 45% at 50% 38%, rgba(255,179,71,0.18) 0%, rgba(10,14,28,0.6) 45%, #070b2c 78%, #05070f 100%)'
        }}>
        
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div
            className="absolute top-[30%] left-1/2 -translate-x-1/2 w-[34rem] h-[34rem] rounded-full opacity-40"
            style={{ background: 'radial-gradient(circle, rgba(255,179,71,0.35) 0%, transparent 62%)' }} />
          
        </div>

        <div className="relative w-full">

          <div className="mb-6 px-4 md:px-8">
            <HeroCollabShowcase onBubbleClick={(id) => {
              if (id === 'think') {
                navigate(REALTOR_LOGIN_HREF);
              } else if (id === 'remote') {
                navigate('/virtual-presence');
              } else if (id === 'shared') {
                navigate('/buyer-alignment');
              } else {
                openUpload('');
              }
            }} />
          </div>









          
          

          



        </div>

        <div
          className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none"
          style={{ background: 'linear-gradient(to bottom, transparent, #08081f)' }} />

      </section>

      <div className="flex justify-center py-10" style={{ background: '#08081f' }}>
        <CreateWorkspaceButton
          href={primaryCtaHref}
          onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined}
          className="inline-flex items-center justify-center px-8 py-4 font-semibold rounded-full text-base bg-primary text-white hover:bg-primary/90 transition-all shadow-sm"
        />
      </div>

      <HeroFeatureContext />

      <footer className="border-t border-black/5">
        <div className="py-10 px-6">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src="https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png"
                alt="Logo"
                className="w-10 h-10 object-contain" />
              
              <span className="text-gray-400 text-sm ml-2 hidden sm:inline">
                A Collaborative 3D Workspace for Real Estate
              </span>
            </div>
            <div className="text-xs text-gray-400">{t('footer.rights')}</div>
          </div>
        </div>
        <TrustedPartnersMarquee />
      </footer>

      {showUpload &&
      <UploadPropertyModal
        initialListingUrl={listingUrl}
        spatialMode={uploadMode}
        leftPortalTarget={uploadMode === 'embedded' ? leftPortalRef : null}
        mapPortalTarget={uploadMode === 'embedded' ? mapPortalRef : null}
        onPhaseChange={uploadMode === 'embedded' ? handlePhaseChange : null}
        onClose={closeUpload}
        onFirstListingPublished={finishUpload} />

      }
    </div>);

}