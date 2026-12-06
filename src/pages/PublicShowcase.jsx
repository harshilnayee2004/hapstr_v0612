import { useCallback, useEffect, useState, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Loader2, MapPin } from 'lucide-react';
import PublicCesiumScene from '../components/showcase/PublicCesiumScene';
import BingControls from '../components/showcase/BingControls';
import BuildingFadeBar from '../components/showcase/BuildingFadeBar';
import MapDiscussionPanel from '../components/showcase/MapDiscussionPanel';
import PropertyWorkspaceDrawer from '../components/showcase/PropertyWorkspaceDrawer';
import WorkspacePinMarkers from '../components/showcase/WorkspacePinMarkers';
import WorkspacePinCallouts from '../components/showcase/WorkspacePinCallouts';
import NeighborhoodExplorer from '../components/showcase/NeighborhoodExplorer';
import BuyerAuthGate from '../components/showcase/BuyerAuthGate';
import BuyerTopNav from '../components/showcase/BuyerTopNav';
import { detectTrafficSource } from '../lib/trafficSource';
import { detectVisitorGeo } from '../lib/visitorGeo';
import { track } from '@/lib/analytics';
import { isBuyerConsentCached } from '../lib/buyerConsent';
import { useCesiumPinMode } from '@/hooks/useCesiumPinMode';
import { findDemoShowcaseByToken, DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases } from '@/lib/demoShowcaseOverrides';
import { recordRoomEngagement } from '@/lib/roomEngagement';
import { acceptClassicWorkspaceInvite } from '@/lib/classicWorkspaceApi';
import { useClassicWorkspaceAccess } from '@/hooks/useShowcaseComments';
import { nextLeadStatus } from '@/lib/leadLifecycle';

export default function PublicShowcase() {
  const { token, slug } = useParams();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get('preview') === '1';
  const staticDemoShowcase = findDemoShowcaseByToken(token);
  const isDemoToken = Boolean(staticDemoShowcase);
  const { data: demoShowcases } = useQuery({
    queryKey: DEMO_SHOWCASES_QUERY_KEY,
    queryFn: getDemoShowcases,
    enabled: isDemoToken,
    staleTime: Infinity,
    initialData: getDemoShowcases,
  });
  const demoShowcase = demoShowcases?.find((s) => s.share_token === token) ?? staticDemoShowcase;
  const [showcase, setShowcase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [consentGiven, setConsentGiven] = useState(false);
  const [activeTab, setActiveTab] = useState('property');
  const [showWorkspace, setShowWorkspace] = useState(false);
  const [initialPendingPin, setInitialPendingPin] = useState(null);
  const [pinsRefreshKey, setPinsRefreshKey] = useState(0);
  const [activePinId, setActivePinId] = useState(null);
  const cesiumViewerRef = useRef(null);

  const handleCesiumPinDrop = useCallback((result) => {
    setInitialPendingPin(result);
    setShowWorkspace(true);
  }, []);

  const { pinMode: mapPinMode, setPinMode: setMapPinMode } =
    useCesiumPinMode(cesiumViewerRef, handleCesiumPinDrop);
  const { data: workspaceAccess } = useClassicWorkspaceAccess(showcase?.id, {
    enabled: authed && consentGiven && !!showcase?.id && !isPreview && !isDemoToken,
  });
  const canParticipateInWorkspace = isDemoToken || isPreview || Boolean(workspaceAccess?.canParticipate);
  const trafficInfo = detectTrafficSource();
  const { normalizedSource, sharedBy, deviceType, browserType, rawReferrer, utmSource, utmMedium, utmCampaign } = trafficInfo;
  const visitorGeo = detectVisitorGeo();

  useEffect(() => {
    const inviteToken = searchParams.get('invite');
    if (!inviteToken || isPreview || isDemoToken) return;

    const storageKey = `hapstr-invite-click-${inviteToken}`;
    if (sessionStorage.getItem(storageKey)) return;
    sessionStorage.setItem(storageKey, '1');

    (async () => {
      try {
        const invites = await base44.entities.ClassicWorkspaceInvite.filter(
          { invite_token: inviteToken },
          '-created_date',
          1,
        );
        const invite = invites[0];
        if (!invite?.id) return;

        const now = new Date().toISOString();
        await base44.entities.ClassicWorkspaceInvite.update(invite.id, {
          link_click_count: (invite.link_click_count || 0) + 1,
          last_link_clicked_at: now,
        });
        track('workspace_invite_link_clicked', {
          showcase_id: invite.showcase_id,
          invite_id: invite.id,
        });
      } catch {
        // non-blocking
      }
    })();
  }, [searchParams, isPreview, isDemoToken]);

  useEffect(() => {
    (async () => {
      const isAuth = await base44.auth.isAuthenticated();
      setAuthed(isAuth);
      if (isAuth) {
        const me = await base44.auth.me().catch(() => null);
        if (me?.role === 'admin' || isBuyerConsentCached(me) || isPreview) {
          setConsentGiven(true);
        }
      } else if (isPreview && isDemoToken) {
        setAuthed(true);
        setConsentGiven(true);
      }
      setCheckingAuth(false);
    })();
  }, [isPreview, isDemoToken]);

  useEffect(() => {
    if (!authed || !consentGiven || isPreview || isDemoToken) return;
    const inviteToken = searchParams.get('invite');
    if (!inviteToken) return;
    acceptClassicWorkspaceInvite(inviteToken).catch(() => {});
  }, [authed, consentGiven, isPreview, isDemoToken, searchParams]);

  useEffect(() => {
    if (!token || !authed || !consentGiven) return;

    const load = async () => {
      try {
        if (demoShowcase) {
          setShowcase(demoShowcase);
          setLoading(false);
          return;
        }

        const results = await base44.entities.Showcase.filter({ share_token: token }, '-created_date', 1);
        if (!results || results.length === 0) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const sc = results[0];
        setShowcase(sc);
        setLoading(false);

        if (isPreview) return;

        const me = await base44.auth.me().catch(() => null);
        const now = new Date().toISOString();

      // Attribute click to trackable link if slug present
      if (slug) {
        const links = await base44.entities.TrackableLink.filter({ showcase_token: token, slug });
        if (links.length > 0) {
          await base44.entities.TrackableLink.update(links[0].id, {
            click_count: (links[0].click_count || 0) + 1,
            last_clicked_at: now,
          });
        }
      }

      const linkSource = slug || normalizedSource;
      await base44.entities.ShowcaseLead.create({
        showcase_id: sc.id,
        showcase_title: sc.title,
        visitor_name: me?.full_name || '',
        email: me?.email || '',
        platform_source: linkSource,
        referrer: rawReferrer,
        utm_source: slug || utmSource || undefined,
        utm_medium: utmMedium || undefined,
        utm_campaign: utmCampaign || undefined,
        visitor_country: visitorGeo.country !== 'Unknown' ? visitorGeo.country : undefined,
        visitor_region: visitorGeo.state || undefined,
        visitor_timezone: visitorGeo.timezone || undefined,
        device_type: deviceType,
        browser_type: browserType,
        viewed_at: now,
        converted: false,
      });

      if (me?.email && me.id !== sc.created_by_id) {
        const existing = await base44.entities.BuyerLead.filter({ email: me.email, showcase_id: sc.id });
        if (existing.length === 0) {
          await base44.entities.BuyerLead.create({
            lead_name: me.full_name || me.email,
            email: me.email,
            showcase_id: sc.id,
            property_viewed: sc.title,
            traffic_source: slug || normalizedSource,
            first_touch_source: normalizedSource,
            last_touch_source: normalizedSource,
            source: sharedBy ? 'Agent Invitation' : undefined,
            auth_method: 'Google',
            buyer_intent_score: 20,
            status: 'New',
            number_of_visits: 1,
            first_visit_at: now,
            last_activity: now,
            device_type: deviceType,
            browser_type: browserType,
            country: visitorGeo.country !== 'Unknown' ? visitorGeo.country : undefined,
            state: visitorGeo.state || undefined,
            city: visitorGeo.city || undefined,
            consent_accepted: true,
            consent_accepted_at: now,
          });
        } else {
          const lead = existing[0];
          const geoPatch = {};
          if (!lead.country && visitorGeo.country !== 'Unknown') geoPatch.country = visitorGeo.country;
          if (!lead.state && visitorGeo.state) geoPatch.state = visitorGeo.state;
          if (!lead.city && visitorGeo.city) geoPatch.city = visitorGeo.city;
          await base44.entities.BuyerLead.update(lead.id, {
            number_of_visits: (lead.number_of_visits || 0) + 1,
            last_activity: now,
            last_touch_source: normalizedSource,
            device_type: deviceType,
            browser_type: browserType,
            ...geoPatch,
          });
        }
      }

      await base44.entities.Showcase.update(sc.id, { view_count: (sc.view_count || 0) + 1 });

      track('showcase_viewed', {
        showcase_id: sc.id,
        showcase_title: sc.title,
        traffic_source: normalizedSource,
        device_type: deviceType,
        browser_type: browserType,
        shared_by: sharedBy,
        country: visitorGeo.country,
        timezone: visitorGeo.timezone,
      });
      } catch (err) {
        console.error('Failed to load showcase:', err);
        setNotFound(true);
        setLoading(false);
      }
    };
    load();
  }, [authed, consentGiven, token, isPreview, demoShowcase]);

  // Tab change handler — "Discussion" opens the workspace modal
  const handleTabChange = (tab) => {
    if (showcase?.id) {
      track('showcase_tab_changed', { tab, showcase_id: showcase.id });
    }
    if (tab === 'discussion') {
      if (!canParticipateInWorkspace) return;
      track('workspace_opened', { showcase_id: showcase?.id, source: 'tab' });
      setShowWorkspace(true);
    } else {
      setActiveTab(tab);
      setShowWorkspace(false);
      setMapPinMode(false);
    }
  };

  const closeWorkspace = () => {
    setShowWorkspace(false);
    setActiveTab('property');
    setInitialPendingPin(null);
    setMapPinMode(false);
  };

  const handleMapPinModeToggle = () => {
    if (mapPinMode) {
      setMapPinMode(false);
      return;
    }
    setShowWorkspace(false);
    setInitialPendingPin(null);
    setMapPinMode(true);
    track('map_pin_mode_enabled', { showcase_id: showcase?.id });
  };

  const handleEngagementSignal = async (signal) => {
    track('engagement_signal', { showcase_id: showcase?.id, ...signal });
    const me = await base44.auth.me().catch(() => null);
    if (!me || me.id === showcase?.created_by_id) return;

    if (signal?.room) {
      recordRoomEngagement({
        showcaseId: showcase.id,
        userEmail: me.email,
        room: signal.room,
        seconds: 30,
      });
    }

    const now = new Date().toISOString();
    const leads = await base44.entities.BuyerLead.filter({ showcase_id: showcase.id, email: me.email });
    if (leads.length > 0) {
      const lead = leads[0];
      const newScore = Math.min(100, (lead.buyer_intent_score || 40) + 4);
      await base44.entities.BuyerLead.update(lead.id, {
        ai_chat_messages: (lead.ai_chat_messages || 0) + 1,
        buyer_intent_score: newScore,
        last_activity: now,
        status: nextLeadStatus(lead.status, newScore),
      });
    } else {
      await base44.entities.BuyerLead.create({
        lead_name: me.full_name || me.email || 'Visitor',
        email: me.email || '',
        showcase_id: showcase.id,
        property_viewed: showcase.title,
        traffic_source: normalizedSource,
        first_touch_source: normalizedSource,
        last_touch_source: normalizedSource,
        source: sharedBy ? 'Agent Invitation' : undefined,
        auth_method: 'Google',
        ai_chat_messages: 1,
        buyer_intent_score: 44,
        status: 'Engaged',
        first_visit_at: now,
        last_activity: now,
        device_type: deviceType,
        browser_type: browserType,
        country: visitorGeo.country !== 'Unknown' ? visitorGeo.country : undefined,
        state: visitorGeo.state || undefined,
        city: visitorGeo.city || undefined,
        consent_accepted: true,
        consent_accepted_at: now,
      });
    }
  };

  const refreshAuth = async () => {
    const isAuth = await base44.auth.isAuthenticated();
    setAuthed(isAuth);
    if (isAuth) {
      const me = await base44.auth.me().catch(() => null);
      if (me?.role === 'admin' || isBuyerConsentCached(me) || isPreview) {
        setConsentGiven(true);
      }
    }
  };

  // — Auth / loading guards —
  if (checkingAuth) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  if (!authed && !(isPreview && isDemoToken)) {
    return <BuyerAuthGate showcase={demoShowcase} onComplete={refreshAuth} />;
  }

  if (!consentGiven) {
    return (
      <BuyerAuthGate
        showcase={demoShowcase}
        onComplete={() => setConsentGiven(true)}
        consentOnly={true}
      />
    );
  }

  if (loading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  if (notFound) return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center text-center px-4">
      <h1 className="font-display text-2xl font-bold text-foreground">Showcase Not Found</h1>
      <p className="text-muted-foreground mt-2">This link may have expired or been removed.</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-background overflow-hidden" style={{ height: '100svh' }}>
      {/* Full-screen Cesium — always rendered */}
      <div className="relative w-full h-full">
        <PublicCesiumScene showcase={showcase} viewerRef={cesiumViewerRef} />

        {/* Top nav with 3-tab navigation */}
        <BuyerTopNav
          showcase={showcase}
          activeTab={activeTab}
          onTabChange={handleTabChange}
          cesiumViewerRef={cesiumViewerRef}
          showDiscussionTab={canParticipateInWorkspace}
        />

        {/* Cesium map controls — always available */}
        <BuildingFadeBar viewerRef={cesiumViewerRef} />
        <BingControls
          viewerRef={cesiumViewerRef}
          showcase={showcase}
          pinMode={mapPinMode}
          onPinModeToggle={handleMapPinModeToggle}
        />

        {mapPinMode && (
          <div className="absolute left-1/2 -translate-x-1/2 top-24 z-30 flex items-center gap-2 px-4 py-2 bg-primary/90 text-white text-xs font-semibold rounded-full shadow-lg pointer-events-none animate-pulse">
            <MapPin className="w-3.5 h-3.5" />
            Click anywhere on the map to drop a pin
          </div>
        )}

        {/* Property card — always visible unless placing a map pin */}
        {!mapPinMode && (
          <PropertyWorkspaceDrawer
            showcase={showcase}
            expanded={showWorkspace}
            canParticipate={canParticipateInWorkspace}
            initialPendingPin={initialPendingPin}
            onExpand={() => {
              if (!canParticipateInWorkspace) return;
              track('workspace_opened', { showcase_id: showcase.id, source: 'property_cta' });
              setShowWorkspace(true);
            }}
            onCollapse={closeWorkspace}
            onStartPinDrop={handleMapPinModeToggle}
            onPinCreated={() => setPinsRefreshKey(k => k + 1)}
          />
        )}

        {/* NEIGHBORHOOD explorer — always mounted so spotlight applies on load */}
        <NeighborhoodExplorer
          showcase={showcase}
          viewer={cesiumViewerRef.current}
          open={activeTab === 'neighborhood'}
          spotlightActive={!mapPinMode && !showWorkspace}
          onClose={() => setActiveTab('property')}
          onDestinationSelect={() => {}}
        />

        {/* Renders every saved discussion pin back onto the map/model */}
        <WorkspacePinMarkers
          viewerRef={cesiumViewerRef}
          showcase={showcase}
          canParticipate={canParticipateInWorkspace}
          refreshKey={pinsRefreshKey}
          activePinId={activePinId}
          onPinClick={setActivePinId}
        />
        <WorkspacePinCallouts
          viewerRef={cesiumViewerRef}
          showcase={showcase}
          refreshKey={pinsRefreshKey}
          activePinId={activePinId}
          onPinClick={setActivePinId}
        />

        {/* Discussion panel (floating, always accessible) */}
        <MapDiscussionPanel
          showcase={showcase}
          canParticipate={canParticipateInWorkspace}
          onEngagementSignal={handleEngagementSignal}
        />
      </div>
    </div>
  );
}