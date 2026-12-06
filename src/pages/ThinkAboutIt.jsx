import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { loadPortalPreference } from '@/lib/portalPreference';
import { ensureGuestClaim } from '@/lib/guestClaim';
import { PRODUCTION_UPLOAD_HREF } from '@/lib/realtorUploadNav';
import BuyerProfileMenu from '@/components/showcase/BuyerProfileMenu';
import LanguageToggle from '@/components/LanguageToggle';
import TrustedPartnersMarquee from '@/components/landing/TrustedPartnersMarquee';
import BuyerProblemHero from '@/components/buyer/BuyerProblemHero';
import DecisionJourneyRoulette from '@/components/landing/DecisionJourneyRoulette';
import DecisionJourneyMetrics from '@/components/landing/DecisionJourneyMetrics';
import LandingFreeStartStepper from '@/components/landing/LandingFreeStartStepper';
import LandingCesiumPreview from '@/components/landing/LandingCesiumPreview';
import FreeStartBuyerJourney from '@/components/free-start/FreeStartBuyerJourney';
import CreateWorkspaceButton from '@/components/landing/CreateWorkspaceButton';
import SoftNoEmailCapture from '@/components/landing/SoftNoEmailCapture';
import UploadPropertyModal from '@/components/showcase/UploadPropertyModal';
import RealtorAccountMenu from '@/components/landing/RealtorAccountMenu';
import RealtorEngagementValueSlide from '@/components/landing/RealtorEngagementValueSlide';
import { recordInteraction } from '@/lib/trafficTracking';
import { useI18n } from '@/lib/i18n';
import { preloadCesium } from '@/lib/preloadCesium';
import { getLandingDesignVersion, LANDING_DESIGN_EVENT } from '@/lib/landingDesignVersion';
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

/**
 * Dedicated "I'll think about it" page — the full FreeStart / decision-journey
 * flow that used to reveal inline on the landing hero. Keeps the landing page
 * clean (hero bubbles + How it works) and sends buyers here to dive in.
 */
export default function ThinkAboutIt({ pageTitle = "We'll think about it", heroTitle1, heroTitle2, heroSubtitle } = {}) {
  const { isAuthenticated, user, isLoadingAuth, refreshGuestClaim } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const loginHref = `/login?redirect=${encodeURIComponent(location.pathname + location.search + location.hash)}`;
  const [design, setDesign] = useState(getLandingDesignVersion);
  const isMerged = design === 'merged';
  const navLinks = isMerged ? NAV_LINKS_MERGED : NAV_LINKS_SEPARATE;
  const preferredPortal = user ? loadPortalPreference(user) : null;
  const showDashboardCta = isAuthenticated && preferredPortal !== 'buyer';
  const primaryCtaHref = showDashboardCta ? '/app' : PRODUCTION_UPLOAD_HREF;
  const primaryCtaLabel = showDashboardCta ? 'Dashboard' : 'Share my listings';
  const primaryCtaLabelTx = showDashboardCta ? t('nav.dashboard') : t('nav.shareListings');
  const track = (label) => () => recordInteraction(label);
  useEffect(() => {
    try {recordInteraction('soft_no_view', { path: '/well-think-about-it' });} catch {/* ignore */}
  }, []);


  useEffect(() => {
    const sync = () => setDesign(getLandingDesignVersion());
    window.addEventListener(LANDING_DESIGN_EVENT, sync);
    return () => window.removeEventListener(LANDING_DESIGN_EVENT, sync);
  }, []);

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

  useEffect(() => {
    preloadCesium();
  }, []);

  useEffect(() => {
    const prev = document.title;
    document.title = pageTitle;
    return () => {document.title = prev;};
  }, []);

  const handlePhaseChange = useCallback((phase) => {
    setSpatialUpload(phase === 'spatial' || phase === 'success');
    if (phase === 'spatial' || phase === 'success') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const openWatchDemo = useCallback(() => {
    if (!isAuthenticated) {
      ensureGuestClaim();
      refreshGuestClaim?.();
    }
    setListingUrl(DEMO_MOCKUP_LISTING_URL);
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
        className="sticky top-0 z-40 border-b border-black/5">

        <div className="w-full px-4 md:px-6 h-16 flex items-center gap-4">
            <div className="flex items-center gap-2 shrink-0">
              <Link
              to="/buyer-open-house"
              onClick={track('Back to HapSTR')}
              className="flex items-center gap-2 text-sm font-medium text-[#4a4a6a] hover:text-black transition-colors"
              aria-label="Back to HapSTR buyer page">
              
                <img
                src="https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png"
                alt=""
                className="w-12 h-12 object-contain" />
              
                <span className="hidden sm:inline">← Back to HapSTR</span>
              </Link>
            </div>
            <div className="hidden md:flex flex-1 items-center justify-center gap-8 text-sm font-medium" style={{ color: '#4a4a6a' }}>
              {navLinks.map(({ href, label, key }) =>
            href === '#top' ?
            <Link
              key={href}
              to="/buyer-open-house"
              onClick={track(label)}
              className="hover:text-black transition-colors"
              style={activeHash === href ? { color: '#1a1a2e', fontWeight: 700 } : undefined}>

                {t(key)}
              </Link> :

            <a
              key={href}
              href={href}
              onClick={track(label)}
              className="hover:text-black transition-colors"
              style={activeHash === href ? { color: '#1a1a2e', fontWeight: 700 } : undefined}>

                {t(key)}
              </a>
            )}
            </div>
            <div className="flex items-center gap-3 ml-auto">
              <Link
              to={primaryCtaHref}
              onClick={() => {
                track(primaryCtaLabel)();
                if (!showDashboardCta) startGuestListings();
              }}
              className={shareListingsBtnClass}>

                Create Workspace
              </Link>
              <button
              type="button"
              onClick={() => {
                track('Watch Demo')();
                openWatchDemo();
              }}
              className={demoBtnNavClass}>
                Try Demo
              </button>
            </div>
            <LanguageToggle variant="nav" />
            <div className="shrink-0">
              {isLoadingAuth || isAuthenticated && !user ?
            <div className="w-9 h-9" aria-hidden /> :
            isAuthenticated ?
            <BuyerProfileMenu
              variant="light"
              dashboardHref="/app"
              user={user}
              avatarOnly /> :


            <RealtorAccountMenu loginHref={loginHref} />
            }
            </div>
          </div>
      </nav>

      <section
        id="top"
        className="relative flex flex-col items-center justify-center px-4 md:px-6 pt-0 pb-16 md:pb-24"
        style={{
          background: 'linear-gradient(to bottom, #08081f 0%, #0a1040 40%, #070b2c 100%)'
        }}>

        <div className="relative max-w-6xl mx-auto w-full pt-10 md:pt-14">
          <div
            className={`flex flex-col md:flex-row gap-5 items-stretch ${
            spatialUpload ?
            'min-h-[620px] h-[min(78vh,860px)]' :
            'min-h-[480px] md:min-h-[540px]'}`
            }>

            <div
              ref={leftPortalRef}
              className="text-left w-full md:w-[400px] lg:w-[440px] shrink-0 h-full">

              {!spatialUpload &&
              <LandingFreeStartStepper
                listingUrl={listingUrl}
                onListingUrlChange={setListingUrl}
                onCreateWorkspace={(url) => openUpload(url)}
                heroTitle1={heroTitle1}
                heroTitle2={heroTitle2}
                heroSubtitle={heroSubtitle} />

              }
            </div>
            <div
              ref={mapPortalRef}
              className="flex-1 min-w-0 h-full">

              {!spatialUpload &&
              <div className="relative rounded-[26px] border border-white/15 bg-[#050d2a]/90 shadow-[0_18px_60px_rgba(0,0,0,0.5)] overflow-hidden h-full min-h-[300px] md:min-h-0">
                  <LandingCesiumPreview lat={35.6586} lng={139.7454} />
                </div>
              }
            </div>
          </div>
        </div>

        

        

        {!spatialUpload &&
        <div className="flex justify-center mt-8">
            <CreateWorkspaceButton
            href={primaryCtaHref}
            onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined}
            className="inline-flex items-center justify-center px-8 py-4 font-semibold rounded-full text-base bg-primary text-white hover:bg-primary/90 transition-all shadow-sm" />
          
          </div>
        }
      </section>

      <div id="why-hapstr" className="relative">
        <BuyerProblemHero />
        <div className="flex justify-center pb-10 -mt-4">
          <CreateWorkspaceButton href={primaryCtaHref} onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined} />
        </div>
      </div>

      <div className="relative">
        <RealtorEngagementValueSlide />
        <div className="flex justify-center pb-10">
          <CreateWorkspaceButton href={primaryCtaHref} onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined} />
        </div>
      </div>

      <div className="relative">
        <FreeStartBuyerJourney />
        <div className="flex justify-center pb-10">
          <CreateWorkspaceButton href={primaryCtaHref} onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined} />
        </div>
      </div>

      <div className="relative">
        <DecisionJourneyRoulette showProblemContext={false} />
        <div className="flex justify-center pb-10">
          <CreateWorkspaceButton href={primaryCtaHref} onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined} />
        </div>
      </div>

      <div className="relative">
        <DecisionJourneyMetrics />
        <div className="flex justify-center pb-10">
          <CreateWorkspaceButton href={primaryCtaHref} onBeforeNavigate={!showDashboardCta ? startGuestListings : undefined} />
        </div>
      </div>

      <section
        className="py-24 md:py-32 px-6 text-center"
        style={{ background: 'radial-gradient(ellipse at 50% 60%, #6b3fa0 0%, #2d3a7c 40%, #0d1635 100%)' }}>

        <div className="max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-light text-white mb-5" style={{ fontFamily: "'Lora', serif" }}>
            {t('cta.readyTitle')}
          </h2>
          <p className="text-white/50 mb-10 text-lg font-light">
            {t('cta.readySubtitle')}
          </p>
          <Link
            to={primaryCtaHref}
            onClick={() => {
              track(primaryCtaLabel)();
              if (!showDashboardCta) startGuestListings();
            }}
            className="inline-flex items-center justify-center px-8 py-4 font-semibold rounded-full text-base bg-primary text-white hover:bg-primary/90 transition-all shadow-sm">

            Create Workspace
          </Link>
        </div>
      </section>

      <footer className="border-t border-black/5">
        <div className="py-10 px-6">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <img
                src="https://media.base44.com/images/public/6a1d108cdafa3260a424898e/a8c56d077_HapSTR_Reverselogo_250120.png"
                alt="Logo"
                className="w-10 h-10 object-contain" />

              <span className="text-gray-400 text-sm ml-2 hidden sm:inline">
                {t('footer.tagline')}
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