import { useMemo, useState, useCallback, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Map, Box, Home, Loader2, ArrowLeft, Scale, Link2, MapPin } from 'lucide-react';
import HapstrLogo from '@/components/brand/HapstrLogo';
import BuyerPropertiesCesiumMap from '@/components/buyer/BuyerPropertiesCesiumMap';
import BuyerPropertyMapView from '@/components/buyer/BuyerPropertyMapView';
import ExternalTourFrame from '@/components/buyer/ExternalTourFrame';
import { useBuyerSharedProperties } from '@/hooks/useBuyerSharedProperties';
import { buyerViewPath } from '@/lib/buyerViewNavigation';

const LISTING_TABS = [
  { id: 'shared_by_realtor', label: 'Shared listings', icon: Home },
  { id: 'visited_in_person', label: 'Viewed in person', icon: MapPin },
  { id: 'online_link', label: 'Imported from online links', icon: Link2 },
];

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

function PropertyListCard({ property, active, onSelect }) {
  const workspacePath = property.shareToken
    ? buyerViewPath(property.shareToken, { from: 'map' })
    : null;

  return (
    <div
      className={`w-full rounded-2xl border-2 overflow-hidden transition-all ${
        active
          ? 'border-primary bg-primary/5 shadow-sm'
          : 'border-border/60 bg-card hover:bg-secondary/40'
      }`}
    >
      <div className="flex items-stretch min-h-0">
        <button
          type="button"
          onClick={() => onSelect(property.id)}
          className="flex-1 flex gap-3 p-3 text-left min-w-0"
        >
          <div className="w-16 h-16 rounded-lg overflow-hidden bg-secondary shrink-0">
            {property.thumbnailUrl ? (
              <img src={property.thumbnailUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#F6F1EA]">
                <HapstrLogo height={22} variant="ink" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">{property.title}</p>
            {property.address && (
              <p className="text-[11px] text-muted-foreground truncate mt-0.5">{property.address}</p>
            )}
            {property.price && (
              <p className="text-xs text-primary font-semibold mt-1">{property.price}</p>
            )}
            {!property.onMap && (
              <p className="text-[10px] text-muted-foreground mt-1">No map coordinates</p>
            )}
          </div>
        </button>
        {workspacePath && (
          <Link
            to={workspacePath}
            className={`flex items-center justify-center px-3 shrink-0 border-l transition-colors ${
              active ? 'border-primary/20 hover:bg-primary/10' : 'border-border/40 hover:bg-secondary/60'
            } text-muted-foreground hover:text-primary`}
            aria-label={`Open Buyer View for ${property.title}`}
            title="Open Buyer View"
          >
            <Box className="w-4 h-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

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
  const isPropertyView = Boolean(focusedProperty?.showcase);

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

  return (
    <div className="flex flex-col h-full min-h-0">
      <ExternalTourFrame />
      <div className="flex flex-1 min-h-0">
      <div className="flex-1 relative min-w-0">
        {isPropertyView ? (
          <BuyerPropertyMapView
            showcase={focusedProperty.showcase}
            currentUser={user}
          />
        ) : (
          <BuyerPropertiesCesiumMap
            properties={mapProperties}
            selectedId={selected?.onMap ? selected.id : null}
            onSelect={handleSelectListing}
          />
        )}

        <div className="absolute top-4 left-4 z-10 pointer-events-none">
          <div className="bg-card/95 backdrop-blur-sm border border-border/60 rounded-xl px-4 py-3 shadow-sm max-w-xs pointer-events-auto">
            {isPropertyView ? (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleBackToOverview}
                  className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  All listings map
                </button>
                <div>
                  <p className="text-sm font-bold text-foreground truncate">{focusedProperty.title}</p>
                  {focusedProperty.address && (
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">{focusedProperty.address}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Map className="w-4 h-4 text-primary shrink-0" />
                  <div>
                    <h1 className="font-display text-sm font-bold text-foreground">3D map</h1>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Select a listing to explore its 3D map here
                    </p>
                  </div>
                </div>
                <Link
                  to="/my-properties/compare"
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary hover:underline"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Compare Homes
                </Link>
              </div>
            )}
          </div>
        </div>

        {isLoading && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/40 backdrop-blur-[1px]">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        )}

        {!isLoading && filteredProperties.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center p-6 pointer-events-none">
            <div className="bg-card border border-border/60 rounded-2xl p-8 text-center max-w-md shadow-lg pointer-events-auto">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-border/60 bg-[#F6F1EA]">
                <HapstrLogo height={28} variant="ink" />
              </div>
              <h2 className="font-display text-lg font-bold text-foreground">
                {allProperties.length === 0 ? 'No properties on the map yet' : 'No listings in this tab'}
              </h2>
              <p className="text-sm text-muted-foreground mt-2">
                {allProperties.length === 0
                  ? 'Open a link shared by your agent to explore a 3D tour. It will appear here automatically.'
                  : 'Switch tabs to see Shared listings, Viewed in person, or Imported from online links.'}
              </p>
              <Link
                to={activeTab === 'online_link' || activeTab === 'visited_in_person' ? '/my-properties/collect' : '/my-properties'}
                className="inline-flex items-center gap-2 mt-5 px-4 py-2 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                <Home className="w-4 h-4" />
                {activeTab === 'online_link' || activeTab === 'visited_in_person' ? 'Collect listings' : 'Go to My Property'}
              </Link>
            </div>
          </div>
        )}

        {isPropertyView && focusedProperty?.shareToken && (
          <div className="lg:hidden absolute bottom-20 inset-x-3 z-20">
            <button
              type="button"
              onClick={() => openFullWorkspace(focusedProperty.shareToken)}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-card border border-border/60 text-foreground text-xs font-semibold shadow-lg hover:bg-secondary/60 transition-colors"
            >
              <Box className="w-3.5 h-3.5" />
              Open full workspace
            </button>
          </div>
        )}
      </div>

      <aside className="hidden lg:flex w-full max-w-sm shrink-0 flex-col border-l border-border/60 bg-card min-h-0">
        <div className="p-4 border-b border-border/60 shrink-0 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {LISTING_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 text-[11px] font-bold transition-all ${
                    active
                      ? 'text-white'
                      : 'border-border/60 bg-secondary/30 text-muted-foreground hover:text-foreground hover:bg-secondary/50'
                  }`}
                  style={active ? { background: 'linear-gradient(135deg, #FF935B 0%, #FF6B6B 100%)', borderColor: 'transparent' } : undefined}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[9.5rem]">{tab.label}</span>
                  <span className={`tabular-nums ${active ? 'text-primary/80' : 'text-muted-foreground/80'}`}>
                    {tabCounts[tab.id] || 0}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-muted-foreground">
            {filteredProperties.length} propert{filteredProperties.length === 1 ? 'y' : 'ies'} · {mapProperties.length} on map
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
          {filteredProperties.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/60 bg-secondary/20 px-4 py-8 text-center">
              <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-border/50 bg-[#F6F1EA]">
                <HapstrLogo height={18} variant="ink" />
              </div>
              <p className="text-sm font-medium text-foreground">No listings here yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Switch tabs or collect more properties to fill this view.
              </p>
            </div>
          ) : (
            filteredProperties.map((property) => (
              <PropertyListCard
                key={property.id}
                property={property}
                active={selected?.id === property.id}
                onSelect={handleSelectListing}
              />
            ))
          )}
        </div>

        {focusedProperty?.shareToken && (
          <div className="p-4 border-t border-border/60 shrink-0">
            <button
              type="button"
              onClick={() => openFullWorkspace(focusedProperty.shareToken)}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-border/60 bg-secondary/40 text-foreground text-sm font-semibold hover:bg-secondary transition-colors"
            >
              <Box className="w-4 h-4" />
              Open full workspace
            </button>
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}