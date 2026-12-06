import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { MapPin, Images } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import PublicCesiumScene from '@/components/showcase/PublicCesiumScene';
import BingControls from '@/components/showcase/BingControls';
import WorkspacePinMarkers from '@/components/showcase/WorkspacePinMarkers';
import WorkspacePinCallouts from '@/components/showcase/WorkspacePinCallouts';
import PendingPinMarker from '@/components/showcase/PendingPinMarker';
import PendingPinNoteBar from '@/components/workspace/PendingPinNoteBar';
import InviteModal from '@/components/workspace/InviteModal';
import HomeHubCapturePanel from '@/components/workspace/HomeHubCapturePanel';
import BuyerWorkspaceHeader from '@/components/workspace/buyer-workspace/BuyerWorkspaceHeader';
import BuyerWorkspaceSidebar from '@/components/workspace/buyer-workspace/BuyerWorkspaceSidebar';
import { useCesiumPinMode } from '@/hooks/useCesiumPinMode';
import { useClassicWorkspaceAccess } from '@/hooks/useShowcaseComments';
import { buildWorkspacePinPayload, isPendingPinReady, mergePinMediaFields, buildPhotoPinPending, roomFromPhoto } from '@/lib/workspacePins';
import InteriorWalkthroughControls from '@/components/workspace/buyer-workspace/InteriorWalkthroughControls';
import NeighborhoodExplorer from '@/components/showcase/NeighborhoodExplorer';
import { applyBuildingFade, readCameraFadePercent } from '@/lib/buildingFade';
import { useMessageMedia } from '@/hooks/useMessageMedia';
import { applyRecipientToContent, recipientMentions } from '@/lib/workspaceRecipients';
import { defaultContentForMedia } from '@/lib/messageMedia';
import { buildVoiceIntentContext } from '@/lib/voiceIntentSignals';
import { recordRoomEngagement } from '@/lib/roomEngagement';
import { roomLabel } from '@/lib/roomLabels';
import { resolveBuyerLeadAttribution } from '@/lib/buyerLeadAttribution';
import { getDemoInvitesForShowcase } from '@/data/demoBuyerIntelligence';
import { acceptClassicWorkspaceInvite, createClassicWorkspaceComment, isDemoShowcaseId, listClassicWorkspaceComments } from '@/lib/classicWorkspaceApi';
import { useRecordBusinessCardSave } from '@/hooks/useRecordBusinessCardSave';
import DemoWorkspaceHeadline from '@/components/demo/DemoWorkspaceHeadline';
import { trackHeatmapEvent } from '@/features/heatmap';

async function resetNeighborhoodBuildings(viewer) {
  await applyBuildingFade(viewer, 100);
}

export default function BuyerWorkspacePage({ showcase, currentUser, token }) {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const isDemo = isDemoShowcaseId(showcase?.id);
  const isListingOwnerClient = Boolean(
    currentUser?.id && showcase?.created_by_id && currentUser.id === showcase.created_by_id,
  );
  const isAnonymousBrowser = !currentUser?.id && !currentUser?.email;
  // New buyers on /workspace need a BuyerLead before access resolves (PublicShowcase creates one; this page did not).
  // Anonymous share-link visitors browse read-only without a lead.
  const [buyerLeadReady, setBuyerLeadReady] = useState(
    isDemo || isListingOwnerClient || isAnonymousBrowser,
  );

  useEffect(() => {
    if (isDemo || isAnonymousBrowser) {
      setBuyerLeadReady(true);
      return;
    }
    if (!showcase?.id || !currentUser?.email) return;
    if (isListingOwnerClient) {
      setBuyerLeadReady(true);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const existing = await base44.entities.BuyerLead.filter({
          email: currentUser.email,
          showcase_id: showcase.id,
        });
        if (existing.length === 0) {
          const attribution = resolveBuyerLeadAttribution(Boolean(searchParams.get('invite')));
          await base44.entities.BuyerLead.create({
            lead_name: currentUser.full_name || currentUser.email,
            email: currentUser.email,
            showcase_id: showcase.id,
            property_viewed: showcase.title,
            source: attribution.source,
            first_touch_source: attribution.first_touch_source,
            last_touch_source: attribution.last_touch_source,
            traffic_source: attribution.traffic_source,
            auth_method: 'Google',
            buyer_intent_score: 20,
            status: 'New',
            number_of_visits: 1,
            first_visit_at: new Date().toISOString(),
            last_activity: new Date().toISOString(),
            consent_accepted: true,
            consent_accepted_at: new Date().toISOString(),
          });
        }
      } catch {
        // Access query may still fail; pin UI stays gated on canParticipate.
      }
      if (cancelled) return;
      setBuyerLeadReady(true);
      queryClient.invalidateQueries({ queryKey: ['workspace-access', showcase.id] });
    })();

    return () => { cancelled = true; };
  }, [isDemo, isAnonymousBrowser, isListingOwnerClient, showcase?.id, showcase?.title, currentUser?.email, currentUser?.full_name, currentUser?.id, searchParams, queryClient]);

  const { data: workspaceAccess } = useClassicWorkspaceAccess(showcase?.id, {
    enabled: !isDemo && !isAnonymousBrowser && !!showcase?.id && buyerLeadReady,
  });
  const canParticipate = isDemo || Boolean(workspaceAccess?.canParticipate);
  const isReadOnly = !isDemo && Boolean(workspaceAccess?.isListingOwner) && !canParticipate;

  const cardSource = searchParams.get('slug')
    ? 'Social media'
    : searchParams.get('invite')
      ? 'Agent share'
      : 'Shared listing';
  useRecordBusinessCardSave(showcase, currentUser, cardSource);

  const [viewMode, setViewMode] = useState('neighborhood');
  const [buildingFade, setBuildingFade] = useState(100);
  const [sidebarTab, setSidebarTab] = useState('photos');
  const [show3D, setShow3D] = useState(() => {
    if (searchParams.get('from') === 'map') return true;
    // Merged hub: land on the 3D map first on desktop; mobile stays capture/sidebar-first.
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) return true;
    return false;
  });
  const has3D = Boolean(showcase?.model_url) || (showcase?.lat != null && showcase?.lng != null);
  const [comments, setComments] = useState([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [activePinId, setActivePinId] = useState(null);
  const [pinsRefreshKey, setPinsRefreshKey] = useState(0);
  const [pendingPin, setPendingPin] = useState(null);
  const [pinContent, setPinContent] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [showRecipientMenu, setShowRecipientMenu] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [pendingTag, setPendingTag] = useState(null);
  const [saved, setSaved] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [invites, setInvites] = useState([]);
  const [activeChannel, setActiveChannel] = useState('family');

  // Realtor (read-only listing owner) only receives the realtor channel from
  // the backend; default the sidebar there so the discussion feed isn't empty.
  useEffect(() => {
    if (isReadOnly) setActiveChannel('realtor');
  }, [isReadOnly]);

  const pinMedia = useMessageMedia();
  const replyMedia = useMessageMedia();
  const [pinDraft, setPinDraft] = useState({ text: '', mediaFields: {} });
  const [pinRoom, setPinRoom] = useState('kitchen');
  const [pinStyleAttachment, setPinStyleAttachment] = useState(null);
  const cesiumViewerRef = useRef(null);
  const [cesiumViewer, setCesiumViewer] = useState(null);

  useEffect(() => {
    if (isDemo || !showcase?.id) return;
    trackHeatmapEvent({
      event_type: 'listing_view',
      user_id: currentUser?.email,
      listing_id: showcase.id,
      realtor_id: showcase.created_by_id,
      city: showcase.address,
      property_type: showcase.property_type,
      price: Number(String(showcase.price || '').replace(/[^0-9.]/g, '')) || undefined,
      bedrooms: showcase.beds,
      latitude: showcase.lat,
      longitude: showcase.lng,
    });
  }, [isDemo, showcase?.id]);

  useEffect(() => {
    if (!show3D) {
      setCesiumViewer(null);
      return;
    }
    let cancelled = false;
    const waitForViewer = () => {
      if (cancelled) return;
      if (cesiumViewerRef.current) {
        setCesiumViewer(cesiumViewerRef.current);
        return;
      }
      requestAnimationFrame(waitForViewer);
    };
    waitForViewer();
    return () => { cancelled = true; };
  }, [show3D, showcase?.id]);

  const handleCesiumPinDrop = useCallback((result) => {
    setPendingPin(result);
    setPendingTag(null);
    setSidebarTab('discussion');
    setTimeout(() => {
      document.getElementById('workspace-pin-input')?.focus({ preventScroll: true });
    }, 150);
  }, []);

  const { pinMode, setPinMode } = useCesiumPinMode(cesiumViewerRef, handleCesiumPinDrop);

  // Only clear pin UI once we know this user is owner analytics-only (not while access is still loading).
  useEffect(() => {
    if (!isReadOnly) return;
    setPinMode(false);
    setPendingPin(null);
    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPinStyleAttachment(null);
    setShowRecipientMenu(false);
  }, [isReadOnly, setPinMode, pinMedia.clear]);

  useEffect(() => {
    if (isDemo || !searchParams.get('invite')) return;
    acceptClassicWorkspaceInvite(searchParams.get('invite')).catch(() => {});
  }, [isDemo, searchParams]);

  const refreshComments = useCallback(async () => {
    if (!showcase?.id) return;
    setLoadingComments(true);
    // Listing owners have analytics-only access (canParticipate === false) but
    // the backend still lets them read every comment on their listing; load it
    // so they can confirm their own pin saved and watch buyer discussions.
    if (!canParticipate && workspaceAccess?.role !== 'owner_analytics') {
      setComments([]);
      setLoadingComments(false);
      return;
    }
    const { comments: data } = await listClassicWorkspaceComments({
      showcase_id: showcase.id,
      sort: 'created_date',
      limit: 200,
    });
    setComments(data ?? []);
    setLoadingComments(false);
  }, [showcase?.id, canParticipate, workspaceAccess?.role]);

  useEffect(() => {
    refreshComments();
  }, [refreshComments]);

  useEffect(() => {
    if (!showcase?.id) return;
    if (showcase.id.startsWith('demo-showcase')) {
      setInvites(getDemoInvitesForShowcase(showcase.id));
      return;
    }
    (async () => {
      try {
        const all = await base44.entities.ClassicWorkspaceInvite.filter({ showcase_id: showcase.id }, '-created_date', 50);
        setInvites(all);
      } catch {
        setInvites([]);
      }
    })();
  }, [showcase?.id, showInvite]);

  const handleViewModeChange = async (mode) => {
    setViewMode(mode);
    const viewer = cesiumViewerRef.current;
    if (!viewer) return;

    if (mode === 'interior') {
      const initialFade = await readCameraFadePercent(viewer);
      const fade = Math.min(initialFade, 35);
      setBuildingFade(fade);
      await applyBuildingFade(viewer, fade);
    } else {
      setBuildingFade(100);
      await resetNeighborhoodBuildings(viewer);
    }
  };

  const handleZoomWithFade = async () => {
    if (viewMode !== 'interior') return;
    const viewer = cesiumViewerRef.current;
    if (!viewer) return;
    const fade = await readCameraFadePercent(viewer);
    setBuildingFade(fade);
    await applyBuildingFade(viewer, fade);
  };

  useEffect(() => {
    if (!currentUser?.email || !showcase?.id) return;
    (async () => {
      if (showcase.id.startsWith('demo-showcase')) {
        setSaved(true);
        return;
      }
      try {
        const leads = await base44.entities.BuyerLead.filter({ email: currentUser.email });
        const lead = leads.find((l) => (l.saved_properties || []).includes(showcase.id));
        setSaved(Boolean(lead));
      } catch {
        setSaved(false);
      }
    })();
  }, [currentUser?.email, showcase?.id]);

  const handleStartPhotoPin = (photo) => {
    setPinMode(false);
    setPendingPin(buildPhotoPinPending(photo));
    setPinRoom(roomFromPhoto(photo));
    setSidebarTab('photos');
  };

  const handlePhotoPinPositionChange = ({ x, y }) => {
    setPendingPin((prev) => (
      prev?.context === 'photo' ? { ...prev, pinPhotoX: x, pinPhotoY: y } : prev
    ));
  };

  const cancelPendingPin = () => {
    setPendingPin(null);
    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPinStyleAttachment(null);
    setShowRecipientMenu(false);
    setPendingTag(null);
  };

  const cancelPhotoPin = cancelPendingPin;

  const photoPins = comments.filter((c) => c.pin_context === 'photo' && !c.parent_id);
  const channelComments = comments.filter((c) => (c.channel || 'family') === activeChannel);
  const isPhotoPin = pendingPin?.context === 'photo';
  const pinningPhoto = isPhotoPin ? {
    id: pendingPin.photoId,
    image_url: pendingPin.imageUrl,
    title: pendingPin.title,
    room: pendingPin.room,
  } : null;

  const handleSelectPin = (pinId) => {
    setActivePinId(pinId);
    if (pinId) {
      setSidebarTab('discussion');
      setTimeout(() => {
        document.getElementById(`workspace-comment-${pinId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  const submitPin = async (recipient, directText) => {
    const text = directText ?? (pinDraft.text || pinContent);
    const mediaFields = mergePinMediaFields(pinDraft.mediaFields || {}, pinStyleAttachment);
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody || !pendingPin || !isPendingPinReady(pendingPin)) return;
    setPinSubmitting(true);
    setShowRecipientMenu(false);
    const pinPayload = buildWorkspacePinPayload(pendingPin);
    const styleNote = pinStyleAttachment
      ? ` [${pinStyleAttachment.styleLabel} style — ${roomLabel(pinRoom)}]`
      : '';
    const content = applyRecipientToContent(
      (text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name)) + styleNote,
      recipient,
    );
    const mentions = recipientMentions(recipient);

    recordRoomEngagement({
      showcaseId: showcase.id,
      userEmail: currentUser?.email,
      room: pinRoom,
      seconds: 60,
    });

    if (showcase.id.startsWith('demo-showcase')) {
      const demoPin = {
        id: `demo-pin-${Date.now()}`,
        showcase_id: showcase.id,
        author_id: currentUser?.id || '',
        author_name: currentUser?.full_name || 'Guest',
        content,
        type: 'comment',
        attachment: pinRoom,
        mentions,
        channel: activeChannel,
        created_date: new Date().toISOString(),
        ...mediaFields,
        ...pinPayload,
      };
      setComments((prev) => [...prev, demoPin]);
      toast({ title: 'Pin saved', description: pendingPin?.context === 'photo' ? 'Photo pin saved with your note.' : `${roomLabel(pinRoom)} pin added with your note.` });
      setPinContent('');
      setPinDraft({ text: '', mediaFields: {} });
      pinMedia.clear();
      setPendingPin(null);
      setPinStyleAttachment(null);
      setPinSubmitting(false);
      setPinsRefreshKey((k) => k + 1);
      return;
    }

    try {
      await createClassicWorkspaceComment({
        showcase_id: showcase.id,
        content,
        type: 'comment',
        attachment: pinRoom,
        mentions,
        channel: activeChannel,
        ...mediaFields,
        ...pinPayload,
      });
    } catch (err) {
      setPinSubmitting(false);
      toast({
        title: 'Could not save pin',
        description: String(err?.message || err),
        variant: 'destructive',
      });
      return;
    }
    trackHeatmapEvent({
      event_type: 'pin',
      user_id: currentUser?.email,
      listing_id: showcase.id,
      realtor_id: showcase.created_by_id,
      room: pinRoom,
    });

    setPinContent('');
    setPinDraft({ text: '', mediaFields: {} });
    pinMedia.clear();
    setPendingPin(null);
    setPinStyleAttachment(null);
    setPinSubmitting(false);
    await refreshComments();
    setPinsRefreshKey((k) => k + 1);
  };

  // Floating note-bar send: skip the recipient menu and submit the note directly,
  // optionally @-tagging a chosen family member. (Works for listing owners too —
  // the sidebar composer / recipient menu are gated by canParticipate, so going
  // through them would silently fail for those users.)
  const handlePinNoteBarSend = async (text, recipient) => {
    if (!pendingPin || !isPendingPinReady(pendingPin) || pinSubmitting) return;
    if (!text || !text.trim()) return;
    setShowRecipientMenu(false);
    await submitPin(recipient, text.trim());
    setPendingTag(null);
  };

  const handlePinComposerSend = async (text, mediaFields) => {
    if (!pendingPin || !isPendingPinReady(pendingPin) || pinSubmitting) return;
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody) return;
    setPinDraft({
      text,
      mediaFields: mergePinMediaFields(mediaFields, pinStyleAttachment),
    });
    setShowRecipientMenu(true);
  };

  const submitReply = async (text, mediaFields = {}) => {
    if (!canParticipate && !isListingOwnerClient) return;
    const hasBody = text.trim() || mediaFields.media_url;
    if (!hasBody || !replyTo) return;
    setReplySubmitting(true);

    const content = text.trim() || defaultContentForMedia(mediaFields.media_type, mediaFields.file_name);

    if (showcase.id.startsWith('demo-showcase')) {
      setComments((prev) => [...prev, {
        id: `demo-reply-${Date.now()}`,
        showcase_id: showcase.id,
        author_id: currentUser?.id || '',
        author_name: currentUser?.full_name || 'Guest',
        content,
        type: 'comment',
        attachment: 'general',
        parent_id: replyTo.pinId,
        channel: activeChannel,
        created_date: new Date().toISOString(),
        ...mediaFields,
      }]);
    } else {
      await createClassicWorkspaceComment({
        showcase_id: showcase.id,
        content,
        type: 'comment',
        attachment: 'general',
        parent_id: replyTo.pinId,
        channel: activeChannel,
        ...mediaFields,
      });
      trackHeatmapEvent({
        event_type: 'discussion',
        user_id: currentUser?.email,
        listing_id: showcase.id,
        realtor_id: showcase.created_by_id,
      });
      await refreshComments();
    }

    setReplyContent('');
    replyMedia.clear();
    setReplyTo(null);
    setReplySubmitting(false);
  };

  const handleSave = async () => {
    if (showcase.id.startsWith('demo-showcase')) {
      setSaved((s) => !s);
      toast({ title: saved ? 'Removed from saved' : 'Saved to your profile' });
      return;
    }
    try {
      const leads = await base44.entities.BuyerLead.filter({ email: currentUser?.email });
      const lead = leads.find((l) => l.showcase_id === showcase.id) || leads[0];
      if (!lead) return;
      const savedIds = lead.saved_properties || [];
      const next = saved
        ? savedIds.filter((id) => id !== showcase.id)
        : [...new Set([...savedIds, showcase.id])];
      await base44.entities.BuyerLead.update(lead.id, { saved_properties: next });
      setSaved(!saved);
      if (!saved) {
        trackHeatmapEvent({
          event_type: 'listing_save',
          user_id: currentUser?.email,
          listing_id: showcase.id,
          realtor_id: showcase.created_by_id,
        });
      }
      toast({ title: saved ? 'Removed from saved' : 'Saved to your profile' });
    } catch {
      toast({ title: 'Could not update saved listings', variant: 'destructive' });
    }
  };

  const handleExport = () => {
    toast({ title: 'Export coming soon', description: 'PDF workspace summaries will be available in a future update.' });
  };

  const voiceIntent = (context) => buildVoiceIntentContext({
    showcase,
    user: currentUser,
    context,
  });

  return (
    <div className="workspace-light h-screen flex flex-col bg-background text-foreground overflow-hidden">
      {isDemo && <DemoWorkspaceHeadline />}
      <BuyerWorkspaceHeader
        showcase={showcase}
        currentUser={currentUser}
        saved={saved}
        onInvite={canParticipate ? () => setShowInvite(true) : undefined}
        onSave={handleSave}
        onExport={handleExport}
        show3D={show3D}
        has3D={has3D}
        onToggle3D={() => setShow3D((v) => !v)}
      />

      <div className="relative flex-1 flex flex-col md:flex-row min-h-0 p-2 sm:p-3 gap-2 sm:gap-3">
        {show3D && (
        <div className="relative h-[42vh] sm:h-[45vh] md:h-auto md:flex-1 rounded-2xl overflow-hidden border border-border/40 bg-card shadow-sm min-w-0 shrink-0 md:min-h-0">
          <PublicCesiumScene showcase={showcase} viewerRef={cesiumViewerRef} />
          <button
            type="button"
            onClick={() => setShow3D(false)}
            className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border/60 text-xs font-semibold text-foreground shadow-sm hover:bg-secondary transition-colors"
          >
            <Images className="w-3.5 h-3.5" />
            Back to photos
          </button>

          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <InteriorWalkthroughControls
              viewMode={viewMode}
              onViewModeChange={handleViewModeChange}
              buildingFade={buildingFade}
              onBuildingFadeChange={setBuildingFade}
              viewerRef={cesiumViewerRef}
            />
          </div>

          <BingControls
            viewerRef={cesiumViewerRef}
            showcase={showcase}
            pinMode={pinMode}
            onPinModeToggle={canParticipate ? () => setPinMode(!pinMode) : undefined}
            onZoom={viewMode === 'interior' ? handleZoomWithFade : undefined}
            variant="light"
          />

          <WorkspacePinMarkers
            viewerRef={cesiumViewerRef}
            showcase={showcase}
            canParticipate={canParticipate}
            canViewPins={canParticipate || isReadOnly}
            channelFilter={isReadOnly ? 'realtor' : undefined}
            refreshKey={pinsRefreshKey}
            activePinId={activePinId}
            onPinClick={handleSelectPin}
            hideVisual
          />
          <PendingPinMarker viewerRef={cesiumViewerRef} pendingPin={pendingPin} />
          <WorkspacePinCallouts
            viewerRef={cesiumViewerRef}
            showcase={showcase}
            refreshKey={pinsRefreshKey}
            activePinId={activePinId}
            onPinClick={handleSelectPin}
            channelFilter={isReadOnly ? 'realtor' : undefined}
          />

          <NeighborhoodExplorer
            showcase={showcase}
            viewer={cesiumViewer}
            open={viewMode === 'explore'}
            spotlightActive={viewMode === 'explore' && !pinMode && !pendingPin}
            onClose={() => handleViewModeChange('neighborhood')}
            onDestinationSelect={() => {}}
          />

          {pinMode && (
            <div className="absolute left-1/2 -translate-x-1/2 top-24 z-30 flex items-center gap-2 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-full shadow-lg pointer-events-none animate-pulse">
              <MapPin className="w-3.5 h-3.5" />
              Click on the model or map to drop a pin
            </div>
          )}

          {pendingPin && !isPhotoPin && !showRecipientMenu && (
            <PendingPinNoteBar
              room={pinRoom}
              onRoomChange={setPinRoom}
              onSend={handlePinNoteBarSend}
              onCancel={cancelPendingPin}
              submitting={pinSubmitting}
              invites={invites}
              showcase={showcase}
              tag={pendingTag}
              onTagChange={setPendingTag}
              onInviteFamily={() => setShowInvite(true)}
            />
          )}

          {!pinMode && !pendingPin && (
            <button
              type="button"
              onClick={() => setPinMode(true)}
              className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-bold rounded-full shadow-lg hover:bg-primary/90 transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Pin, Note & Discuss
            </button>
          )}

          <HomeHubCapturePanel
            showcase={showcase}
            buyerName={currentUser?.full_name || ''}
          />
        </div>
        )}

        <BuyerWorkspaceSidebar
          expanded={!show3D}
          showcase={showcase}
          activeTab={sidebarTab}
          onTabChange={setSidebarTab}
          activeChannel={activeChannel}
          onChannelChange={setActiveChannel}
          comments={channelComments}
          loading={loadingComments}
          canParticipate={canParticipate}
          readOnly={isReadOnly}
          activePinId={activePinId}
          onSelectPin={handleSelectPin}
          onReply={setReplyTo}
          replyTo={replyTo}
          replyContent={replyContent}
          setReplyContent={setReplyContent}
          replySubmitting={replySubmitting}
          onSubmitReply={submitReply}
          onCancelReply={() => setReplyTo(null)}
          replyMedia={replyMedia}
          onMessageRealtor={() => toast({ title: 'Message sent', description: 'Your realtor will be notified.' })}
          voiceIntentContext={voiceIntent('workspace_reply')}
          currentUser={currentUser}
          photoPins={photoPins}
          onPinPhoto={canParticipate || isListingOwnerClient ? handleStartPhotoPin : undefined}
          mapPinSession={canParticipate && pendingPin && !isPhotoPin ? {
            pendingPin,
            room: pinRoom,
            onRoomChange: setPinRoom,
            styleAttachment: pinStyleAttachment,
            onStyleAttachmentChange: setPinStyleAttachment,
            pinContent,
            onPinContentChange: setPinContent,
            pinMedia,
            onPinSend: handlePinComposerSend,
            pinSubmitting,
            onCancel: cancelPendingPin,
            intentContext: voiceIntent('workspace_pin'),
          } : null}
          photoPinSession={(canParticipate || isListingOwnerClient) && isPhotoPin ? {
            photo: pinningPhoto,
            position: { x: pendingPin.pinPhotoX ?? 0.5, y: pendingPin.pinPhotoY ?? 0.5 },
            onPositionChange: handlePhotoPinPositionChange,
            room: pinRoom,
            onRoomChange: setPinRoom,
            styleAttachment: pinStyleAttachment,
            onStyleAttachmentChange: setPinStyleAttachment,
            pinContent,
            onPinContentChange: setPinContent,
            pinMedia,
            onPinSend: handlePinComposerSend,
            pinSubmitting,
            onCancel: cancelPhotoPin,
            intentContext: voiceIntent('workspace_photo_pin'),
            existingPins: photoPins.filter((p) => p.photo_id === pendingPin.photoId),
          } : null}
          showRecipientMenu={showRecipientMenu}
          onCloseRecipientMenu={() => setShowRecipientMenu(false)}
          invites={invites}
          onRecipientSelect={submitPin}
          onInvite={() => setShowInvite(true)}
        />
      </div>

      {showInvite && (
        <InviteModal
          showcase={showcase}
          currentUser={currentUser}
          onClose={() => setShowInvite(false)}
          onInvited={(recipient) => setPendingTag(recipient)}
        />
      )}
    </div>
  );
}