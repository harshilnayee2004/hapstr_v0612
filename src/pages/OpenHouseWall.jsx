import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import HapstrLogo, { HAPSTR_HOME_PATH } from '@/components/brand/HapstrLogo';
import { Camera, LayoutDashboard, Loader2, Upload, Video, Home, X, ArrowLeft, MapPin, Users, Globe, GitCompare, Pencil, Check, StickyNote, ImageIcon } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import OpenHousePhotoCard from '@/components/openhouse/OpenHousePhotoCard';
import OpenHousePhotoLightbox from '@/components/openhouse/OpenHousePhotoLightbox';
import BuyerOpenHouseGate from '@/components/BuyerOpenHouseGate';
import { isDemoOpenHouseToken } from '@/lib/openHouseCtaTracking';
import { openHouseTokenFromQr } from '@/lib/qrDecode';
import OpenHouseEntryChooser, { hasCompletedEntry, markEntryCompleted, resetEntry } from '@/components/openhouse/OpenHouseEntryChooser';
import SavedPropertiesSelector from '@/components/openhouse/SavedPropertiesSelector';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { useAuth } from '@/lib/AuthContext';
import { ensureGuestClaim, getGuestClaimId } from '@/lib/guestClaim';
import {
  buyerDashboardHref,
  buyerDashboardLoginHref,
  enrichOpenHouseTours,
  filterEligiblePreviousTours,
  listOpenHouseTours,
  recordOpenHouseTour } from
'@/lib/openHouseBuyer';
import {
  createOpenHouseAlbum,
  deleteOpenHousePhoto,
  isOwnedOpenHousePhoto,
  listAlbumPhotos,
  updateOpenHouseAlbum,
  uploadOpenHousePhoto } from
'@/lib/openHouseApi';
import {
  clearPhotoHash,
  findPhotoInList,
  getStoredAlbum,
  parsePhotoHash,
  setPhotoHash,
  storeAlbum } from
'@/lib/openHouseNavigation';
import OpenHouseCheckIn from '@/components/openhouse/OpenHouseCheckIn';
import OpenHouseFolderReady from '@/components/openhouse/OpenHouseFolderReady';
import TourDocumentsSection from '@/components/openhouse/TourDocumentsSection';
import TourPhotoWithNotes from '@/components/openhouse/TourPhotoWithNotes';
import isTourDocument from '@/lib/isTourDocument';
import OpenHouseNoteComposer from '@/components/openhouse/OpenHouseNoteComposer';
import OpenHouseNoteDetailModal from '@/components/openhouse/OpenHouseNoteDetailModal';
import OpenHousePhoneCaptureModal from '@/components/openhouse/OpenHousePhoneCaptureModal';
import OpenHouseInviteModal from '@/components/openhouse/OpenHouseInviteModal';
import OpenHouseAddressLocator from '@/components/openhouse/OpenHouseAddressLocator';
import { detectTrafficSource } from '@/lib/trafficSource';
import { recordPageViewTraffic, recordInteraction } from '@/lib/trafficTracking';
import { toast } from '@/components/ui/use-toast';

import OpenHouseTourComplete from '@/components/openhouse/OpenHouseTourComplete';
import OpenHouseTourTimer from '@/components/openhouse/OpenHouseTourTimer';
import GuestCaptureLanding from '@/components/openhouse/GuestCaptureLanding';
import { markGuestTourProgress } from '@/lib/guestTourProgress';
import deleteTourFolder from '@/lib/deleteTourFolder';
import { restoreOpenHouseTour } from '@/lib/openHouseBuyer';

const POLL_MS = 8000;

function buildSnapOnlyAlbumTitle(openHouse, showcase) {
  const address = showcase?.address?.trim();
  const title = showcase?.title?.trim() || openHouse?.title?.trim() || 'Open House';
  const when = new Date().toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
  return [title, address, when].filter(Boolean).join(' · ').slice(0, 120);
}

function PhotoMasonry({ photos, emptyLabel, emptyHint, renderPhoto, onOpenPhoto }) {
  if (!photos.length) {
    if (!emptyLabel) return null;
    return (
      <div className="rounded-2xl border border-[#E4DCD2] bg-white px-6 py-8 text-center shadow-[0_1px_2px_rgba(26,26,46,0.06)]">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EEE6]">
          <Camera className="h-6 w-6 text-[#1A1A2E]" aria-hidden />
        </span>
        <p className="text-base font-semibold text-[#1A1A2E]">{emptyLabel}</p>
        {emptyHint ? <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#6F6A63]">{emptyHint}</p> : null}
      </div>
    );
  }
  return (
    <div className="columns-2 sm:columns-3 gap-3 space-y-3">
      {photos.map((photo) =>
      <div key={photo.id} className="break-inside-avoid">
          {renderPhoto ? renderPhoto(photo) :
        <button
          type="button"
          onClick={() => onOpenPhoto?.(photo)}
          className="w-full overflow-hidden rounded-2xl border border-[#E4DCD2] bg-white text-left">
          
              {photo.image_url ?
          <img
            src={photo.image_url}
            alt={photo.caption || 'Open house photo'}
            className="w-full object-cover"
            loading="lazy" /> :

          null}
            </button>
        }
        </div>
      )}
    </div>);

}

function PhotoSection({ title, subtitle, children }) {
  return (
    <section className="ds-enter mb-8" style={{ '--ds-i': 1 }}>
      <div className="mb-3">
        <h2 className="text-base font-semibold text-[#1A1A2E]">{title}</h2>
        {subtitle ? <p className="text-xs text-[#8A847C] mt-0.5 hidden">{subtitle}</p> : null}
      </div>
      {children}
    </section>);

}

export default function OpenHouseWall() {
  const { token } = useParams();
  const navigationType = useNavigationType();
  const demoGuestAllowed = isDemoOpenHouseToken(token);
  // Printed open-house QR (?utm_source=qr) or any live wall: guests can start a
  // private folder without Google first. Soft auth still prompts after first action;
  // guest/claimAssets keeps the folder when they sign in later.
  const utmSource = (() => {
    try { return new URLSearchParams(window.location.search).get('utm_source') || ''; } catch { return ''; }
  })();
  const qrTour = utmSource === 'qr';
  /** Realtor "Preview as guest" or printed QR — first-time wall, no account history. */
  const cleanGuestMode = qrTour || utmSource === 'realtor_preview';
  const guestTourAllowed = true;
  const { user, isAuthenticated, checkUserAuth } = useAuth();
  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const videoRef = useRef(null);
  const roomTagRef = useRef(null);

  const [openHouse, setOpenHouse] = useState(null);
  const [showcase, setShowcase] = useState(null);
  const [guestPhotos, setGuestPhotos] = useState([]);
  const [showGuestAuthPrompt, setShowGuestAuthPrompt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [album, setAlbum] = useState(null);
  const [myClaim, setMyClaim] = useState(null);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [selectedShowcaseId, setSelectedShowcaseId] = useState(null);
  const [listingPhotos, setListingPhotos] = useState([]);
  const [loadingListingPhotos, setLoadingListingPhotos] = useState(false);
  const [showEntry, setShowEntry] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'tours') return true;
      // Realtor preview: always land on a clean first-time chooser (no history).
      if (params.get('utm_source') === 'realtor_preview') return true;
      if (params.get('utm_source') === 'qr') return false;
      if (sessionStorage.getItem(`oh-from-album:${token}`) === '1') return false;
      return navigationType === 'PUSH' || !hasCompletedEntry(token);
    } catch {
      return true;
    }
  });
  const [showFolderReady, setShowFolderReady] = useState(false);
  const [savingFolder, setSavingFolder] = useState(false);
  const [showTourDocuments, setShowTourDocuments] = useState(false);
  const [folderNumber, setFolderNumber] = useState(0);
  const [showSavedPicker, setShowSavedPicker] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [checkedIn, setCheckedIn] = useState(() => {
    try {return sessionStorage.getItem(`oh-checkin:${token}`) === '1';} catch {return false;}
  });
  const [welcomed, setWelcomed] = useState(() => {
    try {return sessionStorage.getItem(`oh-welcomed:${token}`) === '1';} catch {return false;}
  });
  const [buyerName, setBuyerName] = useState(() => {
    try {return sessionStorage.getItem(`oh-buyer-name:${token}`) || '';} catch {return '';}
  });
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  // Session-only: a fresh visit to the open house always starts a new tour.
  const [tourDone, setTourDone] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [activeNote, setActiveNote] = useState(null);
  const [phoneModalVariant, setPhoneModalVariant] = useState('after_capture');
  const phoneSubmittedKey = `oh-phone-submitted:${token}`;
  const googlePromptKey = `oh-google-phone-asked:${token}`;
  const capturePromptKey = `oh-capture-phone-asked:${token}`;
  const { entries: savedEntries, isLoading: savedLoading } = useBuyerSharedProperties();
  const [previousTours, setPreviousTours] = useState([]);
  const [previousLoading, setPreviousLoading] = useState(true);
  const [previousSelecting, setPreviousSelecting] = useState(false);
  const creatingSnapAlbum = false;
  const deletedToursRef = useRef(new Set());
  const qrFolderRequests = useRef(new Map());
  const qrScannedAt = useRef(Date.now());
  const navigate = useNavigate();

  useEffect(() => {
    if (cleanGuestMode) {
      setPreviousTours([]);
      setPreviousLoading(false);
      return undefined;
    }
    let cancelled = false;
    async function loadPrevious() {
      setPreviousLoading(true);
      try {
        const rows = await listOpenHouseTours(isAuthenticated ? user : null);
        // Show what local storage already knows immediately — enrichment below is
        // best-effort and only fills in missing listing details.
        const eligible = filterEligiblePreviousTours(rows || [], token);
        if (cancelled) return;
        setPreviousTours(eligible.filter((tour) => !deletedToursRef.current.has(tour.album_id || tour.open_house_token)));

        const enriched = await enrichOpenHouseTours(eligible);
        if (cancelled) return;
        setPreviousTours(filterEligiblePreviousTours(enriched, token).filter((tour) => !deletedToursRef.current.has(tour.album_id || tour.open_house_token)));

      } catch {
        // Keep whatever we already resolved instead of blanking the section.
      } finally {if (!cancelled) setPreviousLoading(false);}
    }
    loadPrevious();
    return () => {cancelled = true;};
  }, [user?.id, user?.email, isAuthenticated, token, cleanGuestMode]);

  const dashboardHref = isAuthenticated ?
  buyerDashboardHref({ redirectOpenHouseToken: token }) :
  buyerDashboardLoginHref({ redirectOpenHouseToken: token });

  useEffect(() => {
    ensureGuestClaim();
    getGuestClaimId().then((id) => setMyClaim(id)).catch(() => setMyClaim(null));
    const traffic = detectTrafficSource();
    recordPageViewTraffic(`/open-house/${token}`);
    if (traffic.normalizedSource === 'QR Code') {
      recordInteraction('open_house_qr_visit', { path: `/open-house/${token}` });
    }
  }, [token]);

  useEffect(() => {
    if (!guestTourAllowed || isAuthenticated) return;
    // Seed a guest claim so demo capture/album APIs have an identity.
    try {
      ensureGuestClaim();
      recordInteraction('guest_demo_view', { path: `/open-house/${token}` });
    } catch {





      // non-blocking
    }}, [guestTourAllowed, isAuthenticated, token]); // demo-guest-claim
  const loadGuestPhotos = useCallback(async (openHouseId, albumToken = null) => {if (!openHouseId) return;try {
        // All visitor photos are private — load from this contributor's private album.
        if (albumToken) {
          const data = await listAlbumPhotos(albumToken, { openHouseId, limit: 120 });
          const rows = data?.photos || [];
          setGuestPhotos(rows.filter((p) => p.source !== 'listing'));
          return;
        }
        setGuestPhotos([]);
      } catch {





        // keep existing guest photos on poll failure
      }}, []);useEffect(() => {let cancelled = false;async function load() {
        if (!token) return;
        setLoading(true);
        setError(null);
        try {
          const houses = await base44.entities.OpenHouse.filter(
            { share_token: token },
            '-created_date',
            1
          );
          const oh = houses?.[0];
          if (!oh) {
            if (!cancelled) setError('This open house link is invalid or has ended.');
            return;
          }
          if (!cancelled) setOpenHouse(oh);

          const stored = getStoredAlbum(oh.id);
          if (stored && !cancelled) setAlbum(stored);
          // After login on a new device, reclaim private album via owner_user_id.
          if (!stored && isAuthenticated && !qrTour) {
            try {
              const data = await createOpenHouseAlbum(oh.id, { existingOnly: true });
              const recovered = data?.album || data;
              if (!cancelled && !deletedToursRef.current.has(token) && recovered?.id && recovered?.access_token) {
                storeAlbum(oh.id, recovered);
                if (!cancelled) setAlbum(recovered);
              }
            } catch {





              // best-effort
            }}let sc = null;if (oh.showcase_id) {try {
              const rows = await base44.entities.Showcase.filter({ id: oh.showcase_id }, '-created_date', 1);
              sc = rows?.[0] || null;
            } catch {
              sc = null;
            }
          }
          if (!cancelled) setShowcase(sc);

          // QR visit: reopen an existing folder if one exists. Do not auto-create
          // a new album on every scan — "Start my folder" creates exactly one.
          let albumTokenForPhotos = stored?.access_token || null;
          if (qrTour && !stored?.id) {
            markEntryCompleted(token);
            try { sessionStorage.setItem(`oh-welcomed:${token}`, '1'); } catch { /* ignore */ }
            try {
              if (!qrFolderRequests.current.has(token)) {
                qrFolderRequests.current.set(token, createOpenHouseAlbum(oh.id, {
                  existingOnly: true,
                  qrVisit: true,
                  qrScannedAt: qrScannedAt.current,
                }));
              }
              const data = await qrFolderRequests.current.get(token);
              const existing = data?.album || data;
              if (existing?.id && existing?.access_token) {
                storeAlbum(oh.id, existing);
                albumTokenForPhotos = existing.access_token;
                if (!cancelled) setAlbum(existing);
              }
            } catch {
              // No folder yet — entry chooser / Start my folder will create one.
              qrFolderRequests.current.delete(token);
            }
          }

          await loadGuestPhotos(oh.id, albumTokenForPhotos);
        } catch (err) {
          if (!cancelled) setError(err?.message || 'Failed to load open house');
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
      load();
      return () => {cancelled = true;};
    }, [token, loadGuestPhotos, isAuthenticated, qrTour]);

  // Open-house visitors are buyers — record once per token/session (avoid Strict Mode double-bump).
  useEffect(() => {
    if (loading || !token || !openHouse?.id) return;
    const sessionKey = `oh-tour-recorded:${token}:${user?.id || user?.email || 'guest'}`;
    try {
      if (sessionStorage.getItem(sessionKey)) return;
      sessionStorage.setItem(sessionKey, '1');
    } catch {





      // private mode — still record
    }recordOpenHouseTour(user, { token, openHouse, showcase }).catch(() => {});}, [loading, token, openHouse?.id, user?.id, user?.email]); // Google check-in: when the buyer returns authenticated, mark them checked in.
  useEffect(() => {if (!isAuthenticated || !user) return;
      setCheckedIn(true);
      try {sessionStorage.setItem(`oh-checkin:${token}`, '1');} catch {/* ignore */}
      const name = user.full_name || user.email || '';
      if (name) {
        setBuyerName((prev) => prev || name);
        try {sessionStorage.setItem(`oh-buyer-name:${token}`, name);} catch {/* ignore */}
      }
      // Best-effort BuyerLead for Google check-in (avoid duplicates per session)
      const leadKey = `oh-lead-google:${token}:${user.id}`;
      try {
        if (!qrTour && !sessionStorage.getItem(leadKey)) {
          sessionStorage.setItem(leadKey, '1');
          base44.entities.BuyerLead.create({
            lead_name: user.full_name || user.email || 'Google visitor',
            email: user.email || undefined,
            showcase_id: openHouse?.showcase_id || undefined,
            source: 'QR Code',
            first_touch_source: 'QR Code',
            auth_method: 'Google',
            status: 'New',
            property_viewed: openHouse?.title || showcase?.title || ''
          }).catch(() => {});
        }
      } catch {/* ignore */}
      // Optional phone prompt after Google check-in — not mandatory.
      try {
        if (sessionStorage.getItem(phoneSubmittedKey) !== '1' && sessionStorage.getItem(googlePromptKey) !== '1') {
          sessionStorage.setItem(googlePromptKey, '1');
          setPhoneModalVariant('after_google');
          setShowPhoneModal(true);
        }
      } catch {/* ignore */}
    }, [isAuthenticated, user, token, openHouse?.showcase_id, openHouse?.title, showcase?.title, phoneSubmittedKey, googlePromptKey]);

  useEffect(() => {
    if (!openHouse?.id) return undefined;
    const id = setInterval(() => loadGuestPhotos(openHouse.id, album?.access_token || null), POLL_MS);
    return () => clearInterval(id);
  }, [openHouse?.id, album?.access_token, loadGuestPhotos]);

  // Landing-page Open House starts at the choice screen: start a tour, or
  // reopen a folder. QR scans skip it and go straight to the tour.
  useEffect(() => {
    if (loading || !openHouse?.id) return;
    if (new URLSearchParams(window.location.search).get('view') === 'tours') {
      setShowEntry(true);
      return;
    }
    if (qrTour) {
      markEntryCompleted(token);
      return;
    }
    // Coming back from your own album continues the tour. A fresh visit,
    // including tapping Open House on the landing page, starts at the chooser.
    const fromAlbumKey = `oh-from-album:${token}`;
    let fromAlbum = false;
    try {
      fromAlbum = sessionStorage.getItem(fromAlbumKey) === '1';
      sessionStorage.removeItem(fromAlbumKey);
    } catch {/* ignore */}
    if (fromAlbum) return;
    if (navigationType === 'PUSH' || !hasCompletedEntry(token)) {
      resetEntry(token);
      setShowEntry(true);
    }
  }, [loading, openHouse?.id, token, qrTour, navigationType]);

  // Auto-prompt for the open-house address when none is set (once per session).
  useEffect(() => {
    if (loading || !welcomed || !showcase || !openHouse?.id) return;
    if (showcase.address?.trim()) return;
    const key = `oh-address-prompted:${token}`;
    try {
      if (sessionStorage.getItem(key) === '1') return;
      sessionStorage.setItem(key, '1');
    } catch {/* ignore */}
    setShowAddAddress(true);
  }, [loading, welcomed, showcase, openHouse?.id, token]);

  const dismissEntry = useCallback(() => {
    markEntryCompleted(token);
    setShowEntry(false);
  }, [token]);

  const handleCheckedIn = useCallback((name) => {
    setCheckedIn(true);
    if (name) {
      setBuyerName(name);
      try {sessionStorage.setItem(`oh-buyer-name:${token}`, name);} catch {/* ignore */}
    }
  }, [token]);

  const isListingRealtor = Boolean(
    user?.id && (
    openHouse?.created_by_id === user.id ||
    showcase?.created_by_id === user.id)

  );

  // Stamp this account's portal on first open-house entry: realtor if they own
  // the listing, otherwise buyer. Once set, the portal is sticky and keeps the
  // same Google account from acting as both buyer and realtor.
  useEffect(() => {
    if (loading || !isAuthenticated || !user || !openHouse) return;
    if (user.portal) return;
    const portal = isListingRealtor ? 'realtor' : 'buyer';
    let cancelled = false;
    base44.auth.updateMe({ portal }).
    then(() => {if (!cancelled) checkUserAuth();}).
    catch(() => {});
    return () => {cancelled = true;};
  }, [loading, isAuthenticated, user, openHouse, isListingRealtor, checkUserAuth]);

  // Opening setup is not a saved tour. Back/cancel must leave deleted folders deleted.
  const handleStartSnapping = useCallback(() => {
    if (!openHouse?.id || savingFolder) return;
    setSelectedShowcaseId(null);
    setFolderNumber(previousTours.length + (album?.id && !previousTours.some((tour) => tour.album_id === album.id) ? 1 : 0) + 1);
    setShowFolderReady(true);
  }, [openHouse?.id, savingFolder, previousTours, token, album?.id]);

  // Only confirming setup creates a new album; merely opening the camera does not.
  const handleFolderReadyBack = useCallback(() => {
    setShowFolderReady(false);
  }, []);

  const handleFolderReadyContinue = useCallback(async (address) => {
    if (!openHouse?.id || savingFolder) return;
    const trimmed = String(address || '').trim().slice(0, 120);
    setSavingFolder(true);
    try {
      const data = await createOpenHouseAlbum(openHouse.id, {
        title: trimmed || buildSnapOnlyAlbumTitle(openHouse, showcase), forceNew: true
      });
      const created = data?.album || data;
      if (!created?.id || !created?.access_token) throw new Error('Could not create your folder');
      const savedAlbum = { ...created, folder_number: folderNumber || 1 };
      await restoreOpenHouseTour(isAuthenticated ? user : null, {
        token, openHouse: { ...openHouse, title: savedAlbum.title },
        showcase: { ...showcase, address: trimmed || showcase?.address || '' }
      });
      deletedToursRef.current.delete(token);
      storeAlbum(openHouse.id, savedAlbum);
      setAlbum(savedAlbum);
      setPreviousTours((previous) => [{
        id: `album-${savedAlbum.id}`, album_id: savedAlbum.id,
        album_access_token: savedAlbum.access_token, open_house_token: token,
        open_house_id: openHouse.id, showcase_id: openHouse.showcase_id,
        title: savedAlbum.title, address: trimmed, photo_count: 0, video_count: 0,
        collected_at: new Date().toISOString(),
      }, ...previous.filter((tour) => tour.album_id !== savedAlbum.id)]);
      setGuestPhotos([]);
      setShowFolderReady(false);
      setShowTourDocuments(true);
      dismissEntry();
      setCheckedIn(true);
      setWelcomed(true);
      sessionStorage.setItem(`oh-checkin:${token}`, '1');
      sessionStorage.setItem(`oh-welcomed:${token}`, '1');
      if (!isAuthenticated && demoGuestAllowed) {
        recordInteraction('guest_first_action', { path: `/open-house/${token}` });
        markGuestTourProgress(token, { open_house_id: openHouse.id, album_id: created.id, first_action: 'start_snapping' });
      }
    } catch (err) {
      toast({ title: 'Could not start a new album', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setSavingFolder(false);
    }
  }, [openHouse, showcase, savingFolder, folderNumber, isAuthenticated, user, token, dismissEntry, demoGuestAllowed]);

  const handleSelectCurrentListing = useCallback(() => {
    if (openHouse?.showcase_id) {
      setSelectedShowcaseId(openHouse.showcase_id);
    }
    dismissEntry();
  }, [openHouse?.showcase_id, dismissEntry]);

  // The QR code at the open house is printed on the realtor's business card and
  // flyers, so photographing either one during the welcome step activates it.
  const handleWelcomeQrDetected = useCallback((text) => {
    const scannedToken = openHouseTokenFromQr(text);
    if (scannedToken && scannedToken !== openHouse?.share_token) {
      window.location.href = `/open-house/${scannedToken}`;
      return;
    }
    if (openHouse?.showcase_id) setSelectedShowcaseId(openHouse.showcase_id);
    try {recordInteraction('qr_activated', { path: `/open-house/${token}`, source: 'welcome_capture' });} catch {/* ignore */}
    toast({ title: 'QR code activated', description: 'Your tour is now linked to this listing.' });
  }, [openHouse?.share_token, openHouse?.showcase_id, token]);

  const handleSelectSavedProperty = useCallback((entry) => {
    const sc = entry.showcase || {};
    const id = sc.id || entry.collected?.id || null;
    setSelectedShowcaseId(id);
    setShowSavedPicker(false);
    dismissEntry();
  }, [dismissEntry]);

  const handleSelectPreviousOpenHouse = useCallback(async (tour) => {
    if (!tour?.open_house_token) return;
    setPreviousSelecting(true);
    try {
      let openHouseId = tour.open_house_id;
      if (!openHouseId) {
        const rows = await base44.entities.OpenHouse.filter(
          { share_token: tour.open_house_token },
          '-created_date',
          1
        );
        openHouseId = rows?.[0]?.id || null;
      }
      if (!openHouseId) throw new Error('This open house is no longer available');

      let opened = null;
      if (tour.album_access_token && tour.album_id) {
        opened = {
          id: tour.album_id,
          access_token: tour.album_access_token,
          open_house_id: openHouseId,
          title: tour.title || 'My private album',
        };
      } else {
        const stored = getStoredAlbum(openHouseId);
        if (stored?.access_token) opened = stored;
      }
      if (!opened?.access_token) {
        const data = await createOpenHouseAlbum(openHouseId, { existingOnly: true });
        opened = data?.album || data;
      }
      if (!opened?.id || !opened?.access_token) {
        throw new Error('Could not find that folder');
      }

      storeAlbum(openHouseId, opened);

      // Same open-house wall: reopen this album in place (navigate alone is a no-op).
      if (tour.open_house_token === token) {
        setAlbum(opened);
        setSelectedShowcaseId(tour.showcase_id || openHouse?.showcase_id || null);
        setGuestPhotos([]);
        await loadGuestPhotos(openHouseId, opened.access_token);
        setShowFolderReady(false);
        setShowTourDocuments(false);
        dismissEntry();
        setCheckedIn(true);
        setWelcomed(true);
        try {
          sessionStorage.setItem(`oh-checkin:${token}`, '1');
          sessionStorage.setItem(`oh-welcomed:${token}`, '1');
        } catch { /* ignore */ }
        toast({ title: 'Folder opened', description: opened.title || 'Your private album' });
        return;
      }

      resetEntry(token);
      navigate(`/open-house/${tour.open_house_token}`);
    } catch (err) {
      toast({
        title: 'Could not open album',
        description: err?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setPreviousSelecting(false);
    }
  }, [navigate, token, openHouse?.showcase_id, loadGuestPhotos, dismissEntry]);

  const handleClearListing = useCallback(() => {
    setSelectedShowcaseId(null);
  }, []);

  const handleBackToChoices = useCallback(() => {
    navigate('/buyer-open-house');
  }, [navigate]);

  const handleDoneWithHome = useCallback(() => {
    setTourDone(true);
    resetEntry(token);
    try {window.scrollTo(0, 0);} catch {/* ignore */}
    toast({ title: 'Tour saved', description: 'Reopen this home anytime to add more photos or notes.' });
  }, [token]);

  const handleReopenTour = useCallback(() => {
    setTourDone(false);
    setCheckedIn(true);
    setWelcomed(true);
    markEntryCompleted(token);
    try {
      sessionStorage.setItem(`oh-checkin:${token}`, '1');
      sessionStorage.setItem(`oh-welcomed:${token}`, '1');
    } catch {/* ignore */}
    if (openHouse?.id) loadGuestPhotos(openHouse.id, album?.access_token || null);
  }, [token, openHouse?.id, album?.access_token, loadGuestPhotos]);

  const currentTitle = showcase?.address?.trim() || openHouse?.title || showcase?.title || 'Open House';

  const handleStartEditTitle = useCallback(() => {
    setTitleInput(currentTitle);
    setEditingTitle(true);
  }, [currentTitle]);

  const handleSaveTitle = useCallback(async () => {
    const trimmed = titleInput.trim();
    if (!trimmed || trimmed === currentTitle) {
      setEditingTitle(false);
      return;
    }
    setSavingTitle(true);
    try {
      // Buyers own the album, not the OpenHouse/Showcase rows (those 403).
      if (album?.access_token) {
        const data = await updateOpenHouseAlbum(album.access_token, { title: trimmed });
        const nextAlbum = data?.album || data;
        const saved = { ...album, ...(nextAlbum || {}), title: nextAlbum?.title || trimmed };
        storeAlbum(openHouse?.id || album.open_house_id, saved);
        setAlbum(saved);
      } else if (isListingRealtor && openHouse?.id) {
        await base44.entities.OpenHouse.update(openHouse.id, { title: trimmed });
        if (showcase?.id) {
          await base44.entities.Showcase.update(showcase.id, { title: trimmed });
        }
        setOpenHouse((prev) => (prev ? { ...prev, title: trimmed } : prev));
        setShowcase((prev) => (prev ? { ...prev, title: trimmed } : prev));
      } else {
        throw new Error('Open your folder first, then rename it.');
      }
      setEditingTitle(false);
      toast({ title: 'Title updated' });
    } catch (err) {
      toast({ title: 'Could not save title', description: err?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setSavingTitle(false);
    }
  }, [titleInput, currentTitle, album, openHouse?.id, showcase?.id, isListingRealtor]);

  const handleLocatorSave = useCallback(async (addr, newTitle) => {
    const trimmed = (addr || '').trim();
    if (!trimmed || !showcase?.id) return;
    try {
      await base44.entities.Showcase.update(showcase.id, { address: trimmed, title: newTitle });
      if (openHouse?.id) {
        await base44.entities.OpenHouse.update(openHouse.id, { title: newTitle }).catch(() => {});
      }
      setShowcase((prev) => ({ ...prev, address: trimmed, title: newTitle }));
      setOpenHouse((prev) => prev ? { ...prev, title: newTitle } : prev);
      setShowAddAddress(false);
      toast({ title: 'Address saved', description: 'This open house is now categorized so you remember it later.' });
    } catch (err) {
      toast({ title: 'Could not save address', description: err?.message || 'Please try again.', variant: 'destructive' });
    }
  }, [showcase?.id, openHouse?.id]);

  const authPromptKey = `oh-auth-prompt-shown:${token}`;
  const maybeShowAuthPrompt = useCallback(() => {
    if (isAuthenticated) return;
    try {
      if (sessionStorage.getItem(authPromptKey) === '1') return;
      sessionStorage.setItem(authPromptKey, '1');
    } catch {/* ignore */}
    try {
      recordInteraction('auth_prompt_shown', { path: `/open-house/${token}` });
    } catch {/* ignore */}
    setShowGuestAuthPrompt(true);
  }, [authPromptKey, isAuthenticated, token]);

  const maybeShowCapturePhonePrompt = useCallback(() => {
    try {
      if (sessionStorage.getItem(phoneSubmittedKey) === '1') return;
      if (sessionStorage.getItem(capturePromptKey) === '1') return;
      sessionStorage.setItem(capturePromptKey, '1');
      setPhoneModalVariant('after_capture');
      setShowPhoneModal(true);
    } catch {/* ignore */}
  }, [capturePromptKey, phoneSubmittedKey]);

  const handleClosePhoneModal = useCallback(() => setShowPhoneModal(false), []);

  const handlePhoneSubmitted = useCallback(() => {
    setShowPhoneModal(false);
    try {sessionStorage.setItem(phoneSubmittedKey, '1');} catch {/* ignore */}
  }, [phoneSubmittedKey]);

  // Pull images from the selected saved property's showcase (DesignIdea images).
  // Merge in any existing OpenHousePhoto listing rows (with pinned comments) for this open house.
  useEffect(() => {
    if (!selectedShowcaseId || String(selectedShowcaseId).startsWith('collected-')) {
      setListingPhotos([]);
      return;
    }
    let cancelled = false;
    setLoadingListingPhotos(true);
    const existingP = openHouse?.id ?
    base44.entities.OpenHousePhoto.filter(
      { open_house_id: openHouse.id, source: 'listing' },
      '-created_date',
      60
    ).catch(() => []) :
    Promise.resolve([]);
    Promise.all([
    base44.entities.DesignIdea.filter({ showcase_id: selectedShowcaseId }, '-created_date', 60),
    existingP]
    ).
    then(([ideas, existingPhotos]) => {
      if (cancelled) return;
      const byDesignId = new Map();
      const byImageUrl = new Map();
      (existingPhotos || []).forEach((p) => {
        if (p.design_idea_id) byDesignId.set(p.design_idea_id, p);
        if (p.image_url) byImageUrl.set(p.image_url, p);
      });
      const photos = (ideas || []).
      filter((d) => d.image_url).
      map((d) => {
        const existing = byDesignId.get(d.id) || byImageUrl.get(d.image_url);
        if (existing) {
          return {
            ...existing,
            caption: d.title || d.room || existing.caption || 'Listing photo',
            source: 'listing',
            design_idea_id: d.id,
            _is_listing_placeholder: false
          };
        }
        return {
          id: `listing-${d.id}`,
          image_url: d.image_url,
          caption: d.title || d.room || 'Listing photo',
          source: 'listing',
          design_idea_id: d.id,
          media_type: 'image',
          comments: [],
          _is_listing_placeholder: true
        };
      });
      setListingPhotos(photos);
    }).
    catch(() => {
      if (!cancelled) setListingPhotos([]);
    }).
    finally(() => {
      if (!cancelled) setLoadingListingPhotos(false);
    });
    return () => {cancelled = true;};
  }, [selectedShowcaseId, openHouse?.id]);

  const visitorPhotos = useMemo(() => guestPhotos.filter((p) => p.image_url && !p.parent_note_id), [guestPhotos]);
  const documentPhotos = useMemo(() => visitorPhotos.filter(isTourDocument), [visitorPhotos]);
  const personalPhotos = useMemo(() => visitorPhotos.filter((photo) => !isTourDocument(photo)), [visitorPhotos]);
  const visitorNotes = useMemo(() => guestPhotos.filter((p) => !p.image_url), [guestPhotos]);
  const notesByPhoto = useMemo(() => {
    const map = new Map();
    visitorNotes.forEach((n) => {
      if (n.parent_photo_id) {
        const arr = map.get(n.parent_photo_id) || [];
        arr.push(n);
        map.set(n.parent_photo_id, arr);
      }
    });
    return map;
  }, [visitorNotes]);
  const standaloneNotes = useMemo(() => visitorNotes.filter((n) => !n.parent_photo_id), [visitorNotes]);
  const activeNoteMedia = useMemo(
    () => activeNote ? guestPhotos.filter((p) => p.parent_note_id === activeNote.id && p.image_url) : [],
    [guestPhotos, activeNote]
  );
  const allPhotos = useMemo(() => [...listingPhotos, ...visitorPhotos], [listingPhotos, visitorPhotos]);

  // Once a folder (album) has been created for the current open house, include it
  // in the "Homes you've toured" list so the buyer sees it when they go back.
  const previousToursWithCurrent = useMemo(() => {
    if (!album?.id || !openHouse?.share_token) return previousTours;
    const currentTour = {
      id: `album-${album.id}`,
      album_id: album.id,
      album_access_token: album.access_token,
      open_house_token: token,
      open_house_id: openHouse.id,
      showcase_id: openHouse.showcase_id || showcase?.id || null,
      share_token: showcase?.share_token || null,
      title: album.title || openHouse.title || showcase?.title || 'Open House',
      address: album.title && !album.title.includes(' · ') && album.title !== 'My private album' ? album.title : showcase?.address || '',
      price: showcase?.price || '',
      beds: showcase?.beds ?? null,
      baths: showcase?.baths ?? null,
      sqft: showcase?.sqft ?? null,
      thumbnail_url: showcase?.thumbnail_url || '',
      image_url: showcase?.thumbnail_url || '',
      last_visited_at: new Date().toISOString()
    };
    return [currentTour, ...previousTours.filter((t) => t.album_id !== album.id)];
  }, [album?.id, album?.title, openHouse, showcase, token, previousTours]);

  const openLightbox = useCallback((photo) => {
    if (!photo) return;
    setLightboxPhoto(photo);
    setPhotoHash(photo);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxPhoto(null);
    clearPhotoHash();
  }, []);

  const navigateLightbox = useCallback((index) => {
    const next = allPhotos[index];
    if (!next) return;
    openLightbox(next);
  }, [allPhotos, openLightbox]);

  // Restore / sync lightbox from URL hash (#photo/agent|visitor/<id>)
  useEffect(() => {
    if (!allPhotos.length) return undefined;

    const applyHash = () => {
      const parsed = parsePhotoHash(window.location.hash);
      if (!parsed) {
        setLightboxPhoto(null);
        return;
      }
      const found = findPhotoInList(allPhotos, parsed);
      if (found) setLightboxPhoto(found);
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [allPhotos]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter(
      (f) => f.type?.startsWith('image/') || f.type?.startsWith('video/')
    );
    if (!files.length || !openHouse?.id) return;

    setUploading(true);
    try {
      ensureGuestClaim();
      let privateAlbum = album;
      let activeToken = album?.access_token || null;
      for (const file of files.slice(0, 8)) {
        const isVideo = file.type?.startsWith('video/');
        const result = await uploadOpenHousePhoto(openHouse.id, file, {
          privateAlbum,
          mediaType: isVideo ? 'video' : 'image',
          buyerName,
          caption: roomTagRef.current || '',
        });
        // Keep the complete album, including its access token, for refreshes and later uploads.
        if (result?._album) {
          privateAlbum = { ...privateAlbum, ...result._album };
          storeAlbum(openHouse.id, privateAlbum);
          setAlbum(privateAlbum);
          activeToken = privateAlbum.access_token;
        }
        if (result?.id) {
          setGuestPhotos((prev) => [result, ...prev.filter((photo) => photo.id !== result.id)]);
        }
      }

      await loadGuestPhotos(openHouse.id, activeToken);
      roomTagRef.current = null;
      toast({
        title: 'Photo saved',
        description: 'It is on this open house tour.'
      });

      recordInteraction('open_house_photo_upload', { path: `/open-house/${token}` });

      maybeShowAuthPrompt();
      maybeShowCapturePhonePrompt();
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: err?.message || 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setUploading(false);
      if (cameraRef.current) cameraRef.current.value = '';
      if (galleryRef.current) galleryRef.current.value = '';
      if (videoRef.current) videoRef.current.value = '';
    }
  };

  const handleDeleteGuestPhoto = async (photo) => {
    if (!confirm('Delete this photo from the open house wall?')) return;
    await deleteOpenHousePhoto(photo.id);
    setGuestPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    toast({ title: 'Photo deleted' });
  };

  const albumAddress = album?.title && album.title !== 'My private album' && !/sample home/i.test(album.title) && !album.title.includes(' · ') ? album.title : '';
  const showcaseAddress = showcase?.address?.trim() || '';
  const address = showcaseAddress || albumAddress || '';
  const rawTitle = (showcase?.title?.trim() || openHouse?.title?.trim() || '').trim();
  const streetOnly = address.split(',')[0]?.trim() || '';
  const titleIsAddress = !rawTitle || rawTitle === address || (
    Boolean(streetOnly) && (rawTitle === streetOnly || address.startsWith(rawTitle) || rawTitle.startsWith(streetOnly))
  );
  // One line when the listing title is just the street — avoids "1600…" under "1600…"
  const title = titleIsAddress ? address || 'Open House' : rawTitle;
  const showAddressLine = Boolean(address) && !titleIsAddress && title !== address;
  const has3D = Boolean(showcase?.model_url) || showcase?.lat != null && showcase?.lng != null;
  const compareHref = isAuthenticated ?
  '/my-properties/compare' :
  `/login?redirect=${encodeURIComponent('/my-properties/compare')}`;
  const ownershipOpts = { ownerClaim: myClaim, userId: user?.id };

  // Landing sample open house: let visitors tour before Google login.
  // First meaningful action still prompts soft auth (see handleStartSnapping).
  if (!isAuthenticated && !guestTourAllowed) {
    return <BuyerOpenHouseGate openHouse={openHouse} showcase={showcase} token={token} />;
  }

  if (loading) {
    return (
      <div className="home-editorial min-h-screen bg-[#FAF7F2] text-[#1A1A2E]" aria-busy="true" aria-label="Loading open house">
        <div className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
          <div className="h-11 animate-pulse rounded-xl bg-white motion-reduce:animate-none" />
          <div className="space-y-2">
            <div className="h-3 w-24 animate-pulse rounded bg-[#EFE9E0] motion-reduce:animate-none" />
            <div className="h-7 w-3/5 animate-pulse rounded-lg bg-[#EFE9E0] motion-reduce:animate-none" />
            <div className="h-4 w-2/5 animate-pulse rounded bg-[#EFE9E0] motion-reduce:animate-none" />
          </div>
          <div className="h-[72px] animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
          <div className="h-48 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
          <p className="pt-2 text-center text-sm text-[#6F6A63]">Getting your tour ready…</p>
        </div>
      </div>);

  }

  if (error || !openHouse) {
    return (
      <div className="home-editorial min-h-screen flex items-center justify-center bg-[#FAF7F2] text-[#1A1A2E] px-6">
        <div className="ds-enter w-full max-w-sm rounded-2xl border border-[#E4DCD2] bg-white p-6 text-center shadow-[0_8px_24px_-12px_rgba(26,26,46,0.18)]">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#F3EEE6]">
            <Home className="h-6 w-6 text-[#1A1A2E]" aria-hidden />
          </span>
          <h1 className="text-xl font-semibold">We couldn’t open this tour</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#6F6A63]">{error || 'This open house link is invalid or has ended.'} Ask the host for a fresh QR code.</p>
          <Link to="/" className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#1A1A2E] text-sm font-semibold text-[#F6F1EA] transition-colors duration-200 hover:bg-[#2A2A3C]">Back to HapSTR</Link>
        </div>
      </div>);

  }

  const isCheckedIn = checkedIn || isAuthenticated || guestTourAllowed;

  const guestAuthBanner = null;

  if (tourDone) {
    return (
      <OpenHouseTourComplete
        openHouse={openHouse}
        showcase={showcase}
        token={token}
        album={album}
        buyerName={buyerName}
        dashboardHref={dashboardHref}
        isAuthenticated={isAuthenticated}
        onReopen={handleReopenTour} />);


  }

  if (showFolderReady) {
    return (
      <>
      {guestAuthBanner}
      <OpenHouseFolderReady
          title={openHouse?.title || showcase?.title || 'this home'}
          initialAddress={showcase?.address || ''}
          saving={savingFolder}
          folderNumber={folderNumber}
          onContinue={handleFolderReadyContinue}
          onBack={handleFolderReadyBack} />
        
      </>);

  }

  if (showEntry) {
    return (
      <>
      {guestAuthBanner}
      <OpenHouseEntryChooser
          openHouse={openHouse}
          showcase={showcase}
          savedEntries={cleanGuestMode ? [] : savedEntries}
          savedLoading={cleanGuestMode ? false : savedLoading}
          canUseSaved={cleanGuestMode ? false : isAuthenticated}
          selectedShowcaseId={selectedShowcaseId}
          previousTours={cleanGuestMode ? [] : previousToursWithCurrent}
          previousLoading={cleanGuestMode ? false : previousLoading}
          previousSelecting={previousSelecting}
          snapOnlyStarting={creatingSnapAlbum}
          onStartSnapping={handleStartSnapping}
          onSelectCurrentListing={handleSelectCurrentListing}
          onSelectSavedProperty={handleSelectSavedProperty}
          onSelectPreviousOpenHouse={handleSelectPreviousOpenHouse}
          onDeletePreviousOpenHouse={cleanGuestMode ? undefined : async (tour) => {
            await deleteTourFolder(tour, isAuthenticated ? user : null);
            const deletedId = tour.album_id || tour.open_house_token;
            deletedToursRef.current.add(deletedId);
            setPreviousTours((prev) => prev.filter((item) => (item.album_id || item.open_house_token) !== deletedId));
            if (tour.album_id ? tour.album_id === album?.id : tour.open_house_token === token) {
              setAlbum(null);
              setGuestPhotos([]);
            }
          }} />
        
      </>);

  }

  if (!isCheckedIn) {
    return (
      <>
      {guestAuthBanner}
      <OpenHouseCheckIn
          openHouse={openHouse}
          showcase={showcase}
          token={token}
          onCheckedIn={handleCheckedIn} />
        
      </>);

  }

  const captureInputs = (
    <>
      <input
        ref={cameraRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)} />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)} />
      <input
        ref={videoRef}
        type="file"
        accept="video/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)} />
    </>
  );

  const sharedModals = (
    <>
      {openHouse.status !== 'ended' ?
      <OpenHouseNoteComposer
        openHouseId={openHouse.id}
        buyerName={buyerName}
        album={album}
        open={noteOpen}
        onOpenChange={setNoteOpen}
        onNoteAdded={() => {
          loadGuestPhotos(openHouse.id, album?.access_token || null);
          maybeShowAuthPrompt();
          maybeShowCapturePhonePrompt();
        }} /> :
      null}

      {activeNote ?
      <OpenHouseNoteDetailModal
        note={activeNote}
        openHouseId={openHouse.id}
        album={album}
        buyerName={buyerName}
        attachedMedia={activeNoteMedia}
        onClose={() => setActiveNote(null)}
        onMediaChanged={() => loadGuestPhotos(openHouse.id, album?.access_token || null)} /> :
      null}

      {lightboxPhoto ?
      <OpenHousePhotoLightbox
        photo={lightboxPhoto}
        photos={allPhotos}
        onNavigate={navigateLightbox}
        openHouseId={openHouse?.id}
        onClose={closeLightbox}
        canComment
        albumAccessToken={album?.access_token || null}
        visibilityLabel={lightboxPhoto.source === 'listing' ? 'Listing photo' : 'Private'}
        notes={visitorNotes}
        album={album}
        buyerName={buyerName}
        onNoteAdded={() => loadGuestPhotos(openHouse.id, album?.access_token || null)}
        onPhotoUpdated={(updated) => {
          const next = {
            ...lightboxPhoto,
            ...updated,
            source: updated.source || lightboxPhoto.source,
            _is_listing_placeholder: false
          };
          setLightboxPhoto(next);
          setPhotoHash(next);
          setGuestPhotos((prev) => prev.map((p) => p.id === updated.id || p.id === lightboxPhoto.id ? { ...p, ...updated } : p));
          setListingPhotos((prev) => prev.map((p) => p.id === lightboxPhoto.id || p.id === updated.id ? { ...p, ...next } : p));
        }} /> :
      null}

      <OpenHousePhoneCaptureModal
        open={false && showPhoneModal}
        token={token}
        albumToken={album?.access_token || null}
        buyerName={buyerName}
        variant={phoneModalVariant}
        onClose={handleClosePhoneModal}
        onSubmitted={handlePhoneSubmitted} />

      <OpenHouseInviteModal
        open={showInviteModal}
        openHouse={openHouse}
        showcase={showcase}
        buyerName={buyerName}
        user={user}
        onClose={() => setShowInviteModal(false)}
        onSent={() => setShowInviteModal(false)} />
    </>
  );

  if (cleanGuestMode) {
    return (
      <>
        {guestAuthBanner}
        {captureInputs}
        <GuestCaptureLanding
          openHouse={openHouse}
          showcase={showcase}
          album={album}
          personalPhotos={personalPhotos}
          standaloneNotes={standaloneNotes}
          notesByPhoto={notesByPhoto}
          uploading={uploading}
          ended={openHouse.status === 'ended'}
          canGoBack={false}
          onDoneTouring={handleDoneWithHome}
          onTakePhoto={() => cameraRef.current?.click()}
          onUpload={() => galleryRef.current?.click()}
          onVideo={() => videoRef.current?.click()}
          onAddNote={() => setNoteOpen(true)}
          onOpenPhoto={openLightbox}
          onOpenNote={setActiveNote}
          onRoomTagChange={(tag) => { roomTagRef.current = tag; }}
          renderPhoto={(photo) => (
            <TourPhotoWithNotes
              photo={photo}
              notes={notesByPhoto.get(photo.id) || []}
              canDelete={isOwnedOpenHousePhoto(photo, ownershipOpts) || isListingRealtor}
              onDelete={handleDeleteGuestPhoto}
              onOpen={openLightbox}
              onNote={setActiveNote}
              albumAccessToken={album?.access_token || null} />
          )} />
        {sharedModals}
      </>
    );
  }

  return (
    <div className="home-editorial min-h-screen bg-[#FAF7F2] text-[#1A1A2E]">
      {guestAuthBanner}
      <header className="sticky top-0 z-20 border-b border-[#E4DCD2] bg-[#FAF7F2]/90 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 py-4">
          {openHouse.status !== 'ended' && <OpenHouseTourTimer key={token} />}
          <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <HapstrLogo height={20} variant="ink" to={HAPSTR_HOME_PATH} linkClassName="-my-3 -ml-1 px-1" />
              <span aria-hidden className="text-xs text-[#C9C1B6]">·</span>
              <p className="text-xs uppercase tracking-[0.16em] text-[#6F6A63] font-semibold">Open house</p>
            </div>
            {editingTitle ?
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveTitle();
                    if (e.key === 'Escape') setEditingTitle(false);
                  }}
                  autoFocus
                  maxLength={120}
                  className="flex-1 min-w-0 text-lg sm:text-xl font-semibold bg-white border border-[#1A1A2E]/40 rounded-lg px-2 py-0.5 text-[#1A1A2E] focus:outline-none focus:border-[#1A1A2E]" />
                
                <button
                  type="button"
                  onClick={handleSaveTitle}
                  disabled={savingTitle || !titleInput.trim()}
                  className="shrink-0 w-8 h-8 rounded-lg bg-[#1A1A2E] hover:bg-[#2A2A3C] flex items-center justify-center text-[#F6F1EA] disabled:opacity-50">
                  
                  {savingTitle ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTitle(false)}
                  className="shrink-0 w-8 h-8 rounded-lg border border-[#E4DCD2] flex items-center justify-center text-[#8A847C] hover:bg-white">
                  
                  <X className="w-4 h-4" />
                </button>
              </div> :

              <div className="flex items-center gap-1.5 group">
                <h1 className="mt-1 text-xl font-semibold leading-tight truncate">{title}</h1>
                {!cleanGuestMode ?
                <button
                  type="button"
                  onClick={handleStartEditTitle}
                  className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-[#8A847C] hover:text-[#1A1A2E]"
                  title="Edit title">
                  
                  <Pencil className="w-3.5 h-3.5" />
                </button> :
                null}
              </div>
              }
            {showAddressLine ?
              <p className="text-sm text-[#6F6A63] truncate mt-0.5">{address}</p> :
            !address && !cleanGuestMode ?
              <button
                type="button"
                onClick={() => setShowAddAddress(true)}
                className="inline-flex items-center gap-1.5 mt-0.5 text-sm text-[#1A1A2E] hover:text-[#6F6A63] font-medium">
                
                <MapPin className="w-3.5 h-3.5" />
                Add address
              </button> :
              null
              }
          </div>
          <div className="shrink-0 flex items-center gap-1">
            <button
                type="button"
                onClick={handleBackToChoices}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#4A4A5A] hover:bg-[#1A1A2E]/5 hover:text-[#1A1A2E] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
                title="Back to choices">
              <ArrowLeft className="w-4 h-4" aria-hidden />
              <span>Back</span>
            </button>
            <button
                type="button"
                onClick={handleDoneWithHome}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold border border-[#E4DCD2] bg-white text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] hover:border-[#D6CCBF] hover:bg-[#FFFDF9] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
                title="Finish touring this home">
              <Check className="w-4 h-4" aria-hidden />
              <span>Save</span>
            </button>
            <Link to={dashboardHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3 py-1.5 text-xs text-[#6F6A63] hover:bg-white hidden"
              title="Buyer dashboard">
                
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">My homes</span>
            </Link>
            {album?.access_token ? null :







              null}
          </div>
          </div>

          {showcase?.share_token && !cleanGuestMode ?
          <div className="mt-3 flex flex-wrap gap-2">
              <button
              type="button"
              onClick={() => setShowInviteModal(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold border border-[#E4DCD2] bg-white text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] hover:border-[#D6CCBF] hover:bg-[#FFFDF9] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100">
                <Users className="w-4 h-4" aria-hidden />
                Invite family & discuss
              </button>
              {has3D ?
            <Link
              to={`/workspace/${showcase.share_token}?from=map`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3.5 py-1.5 text-xs text-[#6F6A63] hover:bg-white">
              
                  <Globe className="w-3.5 h-3.5" />
                  View in 3D
                </Link> :
            null}
              <Link
              to={compareHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3.5 py-1.5 text-xs text-[#6F6A63] hover:bg-white">
              
                <GitCompare className="w-3.5 h-3.5" />
                Add to compare
              </Link>
            </div> :
          null}
          {cleanGuestMode && personalPhotos.length ? (
            <p className="mt-3 text-xs leading-snug text-[#6F6A63]">
              Private to you until you share.
            </p>
          ) : null}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pb-40 pt-6">
        {selectedShowcaseId ?
        <section className="mb-6 rounded-2xl border border-[#E4DCD2] bg-[#1A1A2E]/[0.04] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="shrink-0 w-9 h-9 rounded-xl bg-[#1A1A2E]/10 flex items-center justify-center">
                  <Home className="w-5 h-5 text-[#1A1A2E]" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1A1A2E] truncate">
                    {selectedShowcaseId === openHouse?.showcase_id ?
                  showcase?.title || 'This open house listing' :
                  listingPhotos[0]?.caption || 'Selected listing'}
                  </p>
                  <p className="text-xs text-[#8A847C] mt-0.5">Photos & videos you capture will affiliate with this listing.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {isAuthenticated ?
              <button
                type="button"
                onClick={() => setShowSavedPicker(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E4DCD2] px-3 py-1.5 text-xs text-[#6F6A63] hover:bg-white">
                
                    Switch
                  </button> :
              null}
                <button
                type="button"
                onClick={handleClearListing}
                className="inline-flex items-center justify-center rounded-full border border-[#E4DCD2] w-8 h-8 text-[#8A847C] hover:bg-white"
                title="Clear listing">
                
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section> :
        null}

        {listingPhotos.length > 0 ?
        <PhotoSection
          title="From the listing"
          subtitle="Images pulled from the selected property — tap to pin a comment">
          
            <div id="listing" />
            <PhotoMasonry
            photos={listingPhotos}
            emptyLabel={loadingListingPhotos ? 'Loading listing images…' : ''}
            renderPhoto={(photo) =>
            <OpenHousePhotoCard
              photo={photo}
              visibility="public"
              canManageVisibility={false}
              canDelete={false}
              onOpen={openLightbox} />

            } />
          
          </PhotoSection> :
        null}

        {!cleanGuestMode || documentPhotos.length > 0 ?
        <TourDocumentsSection photos={documentPhotos} notesByPhoto={notesByPhoto} ownershipOpts={ownershipOpts}
          isListingRealtor={isListingRealtor} onOpen={openLightbox} onDelete={handleDeleteGuestPhoto} onNote={setActiveNote}
          openHouseId={openHouse.id} album={album} buyerName={buyerName} autoOpen={cleanGuestMode ? false : showTourDocuments}
          onComplete={() => setShowTourDocuments(false)} disabled={openHouse.status === 'ended'}
          onSaved={(photo) => {
            if (photo._album) { storeAlbum(openHouse.id, photo._album); setAlbum(photo._album); }
            setGuestPhotos((previous) => [photo, ...previous.filter((item) => item.id !== photo.id)]);
          }} /> :
        null}
        <PhotoSection title="My photos" subtitle="Photos and videos from this tour">
          <div id="visitor" />
          <PhotoMasonry
            photos={personalPhotos}
            emptyLabel={cleanGuestMode ? 'Snap a room — or skip' : 'Your photos will show up here'}
            emptyHint={cleanGuestMode ?
            'Your private folder for this visit. Add a note or photo below — only you can see it until you share.' :
            'Snap rooms as you walk. Only you can see them until you share.'}
            renderPhoto={(photo) => <TourPhotoWithNotes photo={photo} notes={notesByPhoto.get(photo.id) || []}
              canDelete={isOwnedOpenHousePhoto(photo, ownershipOpts) || isListingRealtor} onDelete={handleDeleteGuestPhoto}
              onOpen={openLightbox} onNote={setActiveNote} albumAccessToken={album?.access_token || null} />} />
        </PhotoSection>
        {standaloneNotes.length > 0 ?
        <PhotoSection title="My notes" subtitle="Private notes not tied to a specific photo">
            <div className="space-y-2">
              {standaloneNotes.map((note) => {
              const mediaCount = guestPhotos.filter((p) => p.parent_note_id === note.id && p.image_url).length;
              const linkedPhoto = note.parent_photo_id ?
              guestPhotos.find((p) => p.id === note.parent_photo_id && p.image_url) :
              null;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setActiveNote(note)}
                  className="w-full text-left rounded-2xl border border-[#E4DCD2] bg-white p-3 hover:bg-[#F6F1EA] transition-colors">
                  
                    {linkedPhoto ?
                  <div className="flex gap-3 mb-2">
                        <img
                      src={linkedPhoto.image_url}
                      alt=""
                      className="w-14 h-14 rounded-lg object-cover border border-[#E4DCD2] shrink-0"
                      loading="lazy" />
                    
                        <p className="text-sm text-[#1A1A2E] whitespace-pre-wrap line-clamp-3 flex-1 min-w-0">{note.caption}</p>
                      </div> :

                  <p className="text-sm text-[#1A1A2E] whitespace-pre-wrap">{note.caption}</p>
                  }
                    <p className="text-[11px] text-[#8A847C] mt-1.5 flex items-center gap-2">
                      <span>
                        {note.buyer_name ? `${note.buyer_name} · ` : ''}{new Date(note.created_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {mediaCount > 0 ?
                    <span className="inline-flex items-center gap-1 text-[#1A1A2E]">
                          <Camera className="w-3 h-3" />
                          {mediaCount}
                        </span> :
                    null}
                      {linkedPhoto ?
                    <span className="inline-flex items-center gap-1 text-sky-400">
                          <ImageIcon className="w-3 h-3" />
                          Photo
                        </span> :
                    null}
                    </p>
                  </button>);

            })}
            </div>
          </PhotoSection> :
        null}
      </main>

      {showSavedPicker ?
      <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={() => setShowSavedPicker(false)}>
          <div
          className="w-full sm:max-w-md max-h-[80vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-white p-5"
          onClick={(e) => e.stopPropagation()}>
          
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-[#1A1A2E]">Pick a saved property</h2>
              <button
              type="button"
              onClick={() => setShowSavedPicker(false)}
              className="text-[#8A847C] hover:text-[#1A1A2E]">
              
                <X className="w-5 h-5" />
              </button>
            </div>
            {savedLoading ?
          <div className="flex items-center justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-[#1A1A2E]" />
              </div> :

          <SavedPropertiesSelector
            entries={savedEntries}
            selectedId={selectedShowcaseId}
            onSelect={handleSelectSavedProperty} />

          }
          </div>
        </div> :
      null}

      <OpenHouseAddressLocator
        open={showAddAddress}
        onClose={() => setShowAddAddress(false)}
        onSave={handleLocatorSave} />

      {captureInputs}

      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E4DCD2] bg-[#FAF7F2]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(26,26,46,0.18)]">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
          <button
            type="button"
            disabled={openHouse.status === 'ended'}
            onClick={() => setNoteOpen(true)}
            className="flex-1 min-w-0 inline-flex flex-col items-center justify-center gap-1 rounded-2xl h-16 px-2 text-[13px] font-semibold leading-none disabled:opacity-50 border border-[#E4DCD2] bg-white text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] hover:border-[#D6CCBF] hover:bg-[#FFFDF9] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            title="Add a note">
            <StickyNote className="w-[22px] h-[22px]" aria-hidden />
            <span className="sm:hidden">Note</span><span className="hidden sm:inline">Add a note</span>
          </button>
          <button
            type="button"
            disabled={uploading || openHouse.status === 'ended'}
            onClick={() => cameraRef.current?.click()}
            className="flex-1 min-w-0 inline-flex flex-col items-center justify-center gap-1 rounded-2xl h-16 px-2 text-[13px] font-semibold leading-none disabled:opacity-50 bg-[#1A1A2E] text-[#F6F1EA] shadow-[0_8px_20px_-10px_rgba(26,26,46,0.6)] hover:bg-[#2A2A3C] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            title="Take photo">
            {uploading ? <Loader2 className="w-[22px] h-[22px] animate-spin" aria-hidden /> : <Camera className="w-[22px] h-[22px]" aria-hidden />}
            <span className="sm:hidden">Photo</span><span className="hidden sm:inline">Take photo</span>
          </button>
          <button
            type="button"
            disabled={uploading || openHouse.status === 'ended'}
            onClick={() => videoRef.current?.click()}
            className="flex-1 min-w-0 inline-flex flex-col items-center justify-center gap-1 rounded-2xl h-16 px-2 text-[13px] font-semibold leading-none disabled:opacity-50 border border-[#E4DCD2] bg-white text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] hover:border-[#D6CCBF] hover:bg-[#FFFDF9] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            title="Record video">
            <Video className="w-[22px] h-[22px]" aria-hidden />
            <span className="sm:hidden">Video</span><span className="hidden sm:inline">Record video</span>
          </button>
          <button
            type="button"
            disabled={uploading || openHouse.status === 'ended'}
            onClick={() => galleryRef.current?.click()}
            className="inline-flex h-16 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-50 border border-[#E4DCD2] bg-white text-[#1A1A2E] shadow-[0_1px_2px_rgba(26,26,46,0.06)] hover:border-[#D6CCBF] hover:bg-[#FFFDF9] transition duration-200 ease-out active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100"
            title="Upload from gallery"
            aria-label="Upload from gallery">
            <Upload className="w-5 h-5" aria-hidden />
          </button>
        </div>
        {openHouse.status === 'ended' ?
        <p className="text-center text-xs text-[#6F6A63] pb-3">This open house has ended.</p> :
        null}
      </div>

      {sharedModals}
    </div>);

}