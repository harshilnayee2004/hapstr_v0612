import { useMemo, useState, useCallback, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Map, Box, Home, ArrowLeft, Scale, MapPin, MapPinOff, ImageOff, Link2, Maximize2, Minimize2 } from 'lucide-react';
import BuyerPropertiesCesiumMap from '@/components/buyer/BuyerPropertiesCesiumMap';
import BuyerPropertyMapView from '@/components/buyer/BuyerPropertyMapView';
import ExternalTourFrame from '@/components/buyer/ExternalTourFrame';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { buyerViewPath } from '@/lib/buyerViewNavigation';
import { MAP_3D_CONFIGURED } from '@/lib/map3dConfig';

// Short labels keep the segmented control on one line; `full` is read by screen readers and shown as a tooltip.
const LISTING_TABS = [
  { id: 'shared_by_realtor', label: 'Shared', full: 'Shared listings', icon: Home },
  { id: 'visited_in_person', label: 'Visited', full: 'Viewed in person', icon: MapPin },
  { id: 'online_link', label: 'Imported', full: 'Imported from online links', icon: Link2 },
];

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A2E] focus-visible:ring-offset-2';

function buildPropertyEntry({ lead, showcase, sourceType }) {
  return {
    id: showcase?.id || lead.showcase_id,
    lat: showcase?.lat ?? null,
    lng: showcase?.lng ?? null,
    title: showcase?.title || lead.property_viewed || 'Property',
    address: showcase?.address || '',
    shareToken: showcase?.share_token || null,
    thumbnailUrl: showcase?.thumbnail_url,
    price: showcase?.price,
    onMap: showcase?.lat != null && showcase?.lng != null,
    sourceType: sourceType || 'shared_by_realtor',
    showcase,
  };
}

const EMPTY_TITLES = {
  shared_by_realtor: 'No shared homes yet',
  visited_in_person: 'No visited homes yet',
  online_link: 'No imported homes yet',
};

function Thumb({ src }) {
  const [broken, setBroken] = useState(false);
  if (src && !broken) {
    return <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />;
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-[#F3EEE6] text-[#5E5A68]">
      <ImageOff className="h-5 w-5" aria-hidden="true" />
      <span className="text-[12px] font-semibold leading-4">No photo</span>
    </div>
  );
}

function PropertyListCard({ property, active, hovered, index, onSelect, onHover }) {
  const workspacePath = property.shareToken
    ? buyerViewPath(property.shareToken, { from: 'map' })
    : null;

  return (
    <li
      data-listing={property.id}
      onMouseEnter={() => onHover(property.id)}
      onMouseLeave={() => onHover(null)}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className={`bm3d-row group relative flex min-h-[88px] gap-3 rounded-2xl border p-2 transition-colors duration-150 motion-reduce:transition-none ${
        active
          ? 'border-[#E4DCD2] bg-[#FAF7F2] before:absolute before:bottom-3 before:left-1 before:top-3 before:w-1 before:rounded-full before:bg-[#1A1A2E]'
          : hovered
            ? 'border-[#E4DCD2] bg-[#FAF7F2]/70'
            : 'border-transparent'
      }`}
    >
      <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-[#E4DCD2] bg-[#F3EEE6]">
        <Thumb src={property.thumbnailUrl} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="min-w-0">
          {/* Stretched button: the whole row selects the listing; the 3D link below sits above it. */}
          <button
            type="button"
            onClick={() => onSelect(property.id)}
            aria-current={active ? 'true' : undefined}
            className={`block w-full truncate rounded-md text-left text-[14px] font-bold leading-5 text-[#1A1A2E] after:absolute after:inset-0 after:rounded-2xl after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#1A1A2E]`}
          >
            {property.title}
          </button>
          <p className={`truncate text-[12px] leading-4 ${property.address ? 'text-[#5E5A68]' : 'text-[#6B6776] italic'}`}>
            {property.address || 'No address yet'}
          </p>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {property.price && (
              <span className="truncate text-[14px] font-bold leading-5 text-[#1A1A2E]">{property.price}</span>
            )}
            {!property.onMap && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F3EEE6] px-2 py-0.5 text-[12px] font-semibold leading-4 text-[#5E5A68]"
                title="This home has no map coordinates yet, so there is no pin for it."
              >
                <MapPinOff className="h-3 w-3" aria-hidden="true" />
                Not on map
              </span>
            )}
          </div>
          {workspacePath && (
            <Link
              to={workspacePath}
              className={`relative z-10 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#E4DCD2] bg-white px-2.5 text-[12px] font-semibold text-[#1A1A2E] transition-colors hover:border-[#1A1A2E] hover:bg-[#FAF7F2] motion-reduce:transition-none ${focusRing}`}
              aria-label={`Open Buyer View in 3D for ${property.title}`}
              title="Open Buyer View in 3D"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              View 3D
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-1 p-3" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex min-h-[88px] gap-3 rounded-2xl p-2">
          <div className="bm3d-shimmer h-[72px] w-[72px] shrink-0 rounded-xl bg-[#F3EEE6]" />
          <div className="flex-1 space-y-2 py-1">
            <div className="bm3d-shimmer h-4 w-3/4 rounded bg-[#F3EEE6]" />
            <div className="bm3d-shimmer h-3 w-1/2 rounded bg-[#F3EEE6]" />
            <div className="bm3d-shimmer h-4 w-1/3 rounded bg-[#F3EEE6]" />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Entrance + shimmer motion, only for people who have not asked for reduced motion.
const MOTION_CSS = `
@media (prefers-reduced-motion: no-preference) {
  .bm3d-row { animation: bm3d-in 320ms cubic-bezier(0.22,1,0.36,1) both; }
  .bm3d-shimmer { animation: bm3d-pulse 1.4s ease-in-out infinite; }
}
@keyframes bm3d-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@keyframes bm3d-pulse { 0%,100% { opacity: 1; } 50% { opacity: .55; } }
`;

export default function Buyer3DMap() {
  const navigate = useNavigate();
  const { entries, user, isLoading } = useBuyerSharedProperties();
  const [selectedId, setSelectedId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const [activeTab, setActiveTab] = useState('shared_by_realtor');

  const allProperties = useMemo(
    () => entries
      .filter(({ showcase, lead }) => showcase || lead?.showcase_id)
      .map(buildPropertyEntry),
    [entries],
  );

  const tabCounts = useMemo(() => ({
    shared_by_realtor: allProperties.filter((p) => p.sourceType === 'shared_by_realtor').length,
    visited_in_person: allProperties.filter((p) => p.sourceType === 'visited_in_person').length,
    online_link: allProperties.filter((p) => p.sourceType === 'online_link').length,
  }), [allProperties]);

  const filteredProperties = useMemo(
    () => allProperties.filter((p) => p.sourceType === activeTab),
    [allProperties, activeTab],
  );

  const mapProperties = useMemo(
    () => filteredProperties.filter((p) => p.onMap),
    [filteredProperties],
  );

  const selected = filteredProperties.find((p) => p.id === selectedId)
    || mapProperties[0]
    || filteredProperties[0]
    || null;

  const focusedProperty = filteredProperties.find((p) => p.id === focusedId) || null;
  // Without a map key the single-home 3D scene cannot load, so stay on the pin map; "Open full workspace" still works.
  const isPropertyView = MAP_3D_CONFIGURED && Boolean(focusedProperty?.showcase);

  useEffect(() => {
    setSelectedId(null);
    setFocusedId(null);
  }, [activeTab]);

  const handleSelectListing = useCallback((propertyId) => {
    setSelectedId(propertyId);
    setFocusedId(propertyId);
  }, []);

  const handleBackToOverview = useCallback(() => {
    setFocusedId(null);
  }, []);

  const openFullWorkspace = useCallback((shareToken) => {
    const path = buyerViewPath(shareToken, { from: 'map' });
    if (path) navigate(path);
  }, [navigate]);

  const [hoveredId, setHoveredId] = useState(null);
  const [mapExpanded, setMapExpanded] = useState(false); // phones/tablets: grow the map over the list
  const listRef = useRef(null);

  // When a pin on the map is clicked, bring its row into view in the list.
  useEffect(() => {
    if (!selectedId) return;
    const row = listRef.current?.querySelector(`[data-listing="${CSS.escape(String(selectedId))}"]`);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    row?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [selectedId]);

  const hasAny = allProperties.length > 0;

  return (
    <div className="absolute inset-x-0 top-0 bottom-[calc(4rem+1px+env(safe-area-inset-bottom))] flex min-h-0 flex-col bg-[#FAF7F2] lg:bottom-0">
      <style>{MOTION_CSS}</style>
      <ExternalTourFrame
        leading={(
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1A1A2E] text-white">
              <Map className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-[20px] font-bold leading-6 text-[#1A1A2E]">3D map</h1>
              <p className="hidden truncate text-[12px] leading-4 text-[#5E5A68] sm:block">
                {isPropertyView ? 'Exploring one home in 3D' : MAP_3D_CONFIGURED ? 'Pick a home to fly to it' : 'Pick a home to see where it is'}
              </p>
            </div>
          </div>
        )}
        trailing={(
          <Link
            to="/my-properties/compare"
            aria-label="Compare homes"
            className={`inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-[14px] font-semibold text-[#1A1A2E] transition-colors hover:bg-[#FAF7F2] motion-reduce:transition-none ${focusRing}`}
          >
            <Scale className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">Compare homes</span>
          </Link>
        )}
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section
          aria-label="Map"
          className={`relative min-h-[200px] min-w-0 transition-[flex-basis] duration-300 motion-reduce:transition-none lg:min-h-0 lg:flex-1 lg:basis-auto ${
            mapExpanded ? 'basis-[72%]' : 'basis-[42%]'
          }`}
        >
          {isPropertyView ? (
            <BuyerPropertyMapView
              showcase={focusedProperty.showcase}
              currentUser={user}
            />
          ) : (
            <BuyerPropertiesCesiumMap
              properties={mapProperties}
              selectedId={selected?.onMap ? selected.id : null}
              hoveredId={hoveredId}
              onSelect={handleSelectListing}
              onHover={setHoveredId}
            />
          )}

          {isPropertyView && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[calc(100%-5rem)] lg:left-4 lg:top-4 lg:max-w-xs">
              <div className="pointer-events-auto rounded-2xl border border-[#E4DCD2] bg-white/95 px-3 py-2.5 shadow-[0_4px_16px_rgba(26,26,46,0.10)] backdrop-blur">
                <button
                  type="button"
                  onClick={handleBackToOverview}
                  className={`inline-flex items-center gap-1.5 rounded-md text-[12px] font-semibold text-[#5E5A68] transition-colors hover:text-[#1A1A2E] ${focusRing}`}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  All listings map
                </button>
                <p className="mt-1 truncate text-[14px] font-bold leading-5 text-[#1A1A2E]">{focusedProperty.title}</p>
                {focusedProperty.address && (
                  <p className="truncate text-[12px] leading-4 text-[#5E5A68]">{focusedProperty.address}</p>
                )}
              </div>
            </div>
          )}

          {!isLoading && !hasAny && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#FAF7F2]/70 p-3 pr-16 backdrop-blur-[2px] lg:p-6">
              <div className="max-w-sm rounded-2xl border border-[#E4DCD2] bg-white p-4 text-center lg:p-6 shadow-[0_12px_32px_rgba(26,26,46,0.10)]">
                <div className="mx-auto mb-3 hidden h-12 w-12 items-center lg:mb-4 lg:flex justify-center rounded-xl bg-[#FAF7F2] text-[#1A1A2E]">
                  <Map className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-[20px] font-bold leading-6 text-[#1A1A2E]">No homes on the map yet</h2>
                <p className="mt-2 text-[14px] leading-5 text-[#5E5A68]">
                  Open a link your agent shared, or collect a listing yourself. It will appear here automatically.
                </p>
                <Link
                  to="/my-properties/collect"
                  className={`mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#2A2A44] ${focusRing}`}
                >
                  <Home className="h-4 w-4" aria-hidden="true" />
                  Collect listings
                </Link>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMapExpanded((v) => !v)}
            aria-pressed={mapExpanded}
            aria-label={mapExpanded ? 'Show more of the list' : 'Make the map bigger'}
            className={`absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4DCD2] bg-white/95 text-[#1A1A2E] shadow-[0_2px_8px_rgba(26,26,46,0.10)] backdrop-blur transition-colors hover:bg-[#FAF7F2] motion-reduce:transition-none lg:hidden ${focusRing}`}
          >
            {mapExpanded ? <Minimize2 className="h-4 w-4" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
          </button>
        </section>

        <aside
          aria-label="Your homes"
          className="relative z-10 flex min-h-0 flex-1 flex-col rounded-t-3xl border-t border-[#E4DCD2] bg-white shadow-[0_-8px_24px_rgba(26,26,46,0.06)] lg:mt-0 lg:w-[360px] lg:flex-none lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none xl:w-[400px]"
        >
          {/* Sticky header: title, count and the 3-way filter */}
          <div className="shrink-0 space-y-3 border-b border-[#E4DCD2] bg-white px-4 pb-3 pt-3 lg:rounded-none">
            <div className="mx-auto h-1 w-10 rounded-full bg-[#E4DCD2] lg:hidden" aria-hidden="true" />
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-[16px] font-bold leading-6 text-[#1A1A2E]">Your homes</h2>
              <p className="text-[12px] leading-4 text-[#5E5A68]" aria-live="polite">
                {filteredProperties.length} {filteredProperties.length === 1 ? 'home' : 'homes'} · {mapProperties.length} on map
              </p>
            </div>
            <div role="tablist" aria-label="Filter homes" className="grid grid-cols-3 gap-1 rounded-xl border border-[#E4DCD2] bg-[#FAF7F2] p-1">
              {LISTING_TABS.map((tab) => {
                const active = activeTab === tab.id;
                const count = tabCounts[tab.id] || 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`${tab.full}, ${count}`}
                    title={tab.full}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-[14px] font-semibold transition-colors duration-150 motion-reduce:transition-none ${focusRing} ${
                      active ? 'bg-[#1A1A2E] text-white shadow-sm' : 'text-[#5E5A68] hover:bg-white hover:text-[#1A1A2E]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`tabular-nums ${active ? 'text-white/80' : 'text-[#5E5A68]'}`}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {isLoading ? (
              <ListSkeleton />
            ) : filteredProperties.length === 0 ? (
              <div className="m-4 rounded-2xl border border-dashed border-[#E4DCD2] bg-[#FAF7F2] px-4 py-8 text-center">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1A1A2E]">
                  <Home className="h-5 w-5" aria-hidden="true" />
                </div>
                <p className="text-[14px] font-bold text-[#1A1A2E]">
                  {hasAny ? EMPTY_TITLES[activeTab] : 'Nothing here yet'}
                </p>
                <p className="mt-1 text-[12px] leading-4 text-[#5E5A68]">
                  {hasAny ? 'Try another filter above.' : 'Shared and collected homes will show up here.'}
                </p>
              </div>
            ) : (
              <ul className="space-y-1 p-3">
                {filteredProperties.map((property, i) => (
                  <PropertyListCard
                    key={property.id}
                    index={i}
                    property={property}
                    active={selected?.id === property.id}
                    hovered={hoveredId === property.id}
                    onSelect={handleSelectListing}
                    onHover={setHoveredId}
                  />
                ))}
              </ul>
            )}
          </div>

          {focusedProperty?.shareToken && (
            <div className="shrink-0 border-t border-[#E4DCD2] bg-white p-3">
              <button
                type="button"
                onClick={() => openFullWorkspace(focusedProperty.shareToken)}
                className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#2A2A44] motion-reduce:transition-none ${focusRing}`}
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                Open full workspace
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
