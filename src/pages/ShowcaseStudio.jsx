import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { Share2, Eye, X, Maximize2, Minimize2, Box, MapPin, Move, Users, SlidersHorizontal, BedDouble, Bath, Ruler } from 'lucide-react';
import FamilyWorkspaceModal from '../components/showcase/FamilyWorkspaceModal';
import CesiumScene from '../components/showcase/CesiumScene';
import SmartModelViewer from '../components/showcase/SmartModelViewer';
import PropertySidebar from '../components/showcase/PropertySidebar';
import UploadPropertyModal from '../components/showcase/UploadPropertyModal';
import ShareModal from '../components/showcase/ShareModal';
import ListingBuyerIntel from '../components/showcase/ListingBuyerIntel';
import PositionAdjustmentPanel from '../components/showcase/PositionAdjustmentPanel';
import GizmoOverlay from '../components/showcase/GizmoOverlay';
import BingControls from '../components/showcase/BingControls';
import { useWorkspaceShowcases } from '@/hooks/useWorkspaceData';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import { useAuth } from '@/lib/AuthContext';
import { savePortalPreference } from '@/lib/portalPreference';
import { ensureGuestClaim } from '@/lib/guestClaim';
import {
  PRODUCTION_UPLOAD_HREF,
} from '@/lib/realtorUploadNav';
import {
  updateDemoShowcase,
  DEMO_SHOWCASES_QUERY_KEY,
  getDemoShowcases,
} from '@/lib/demoShowcaseOverrides';
import { buyerViewUrl } from '@/lib/buyerViewNavigation';
import { track } from '@/lib/analytics';

export default function ShowcaseStudio() {
  const navigate = useNavigate();
  const { isDemo } = useWorkspaceMode();
  const { isAuthenticated, isLoadingAuth, user, refreshGuestClaim } = useAuth();
  const [selectedShowcase, setSelectedShowcase] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [shareTarget, setShareTarget] = useState(null);
  const [workspaceTarget, setWorkspaceTarget] = useState(null);
  const [viewMode, setViewMode] = useState('map'); // 'map' | '3d'
  const [expanded, setExpanded] = useState(false);
  const [flyToTarget, setFlyToTarget] = useState(null);

  // Position edit state
  const [positionEditMode, setPositionEditMode] = useState(false);
  const [editPosition, setEditPosition] = useState(null);
  const [originalPosition, setOriginalPosition] = useState(null);
  const [isSavingPosition, setIsSavingPosition] = useState(false);
  const [activeTool, setActiveTool] = useState('move');
  const [cesiumViewer, setCesiumViewer] = useState(null);
  const [tileOpacity, setTileOpacity] = useState(1);
  const qc = useQueryClient();

  const { data: showcases = [], isLoading } = useWorkspaceShowcases();

  const handleSelect = (sc) => {
    setSelectedShowcase(sc);
    setViewMode('map');
    if (positionEditMode) cancelPositionEdit();
  };

  const enterPositionEdit = () => {
    if (!selectedShowcase) return;
    const pos = {
      lat: selectedShowcase.lat || 0,
      lng: selectedShowcase.lng || 0,
      rotation: selectedShowcase.rotation || 0,
      scale: selectedShowcase.scale || 1,
      elevationOffset: selectedShowcase.elevation_offset || 0,
    };
    setEditPosition(pos);
    setOriginalPosition(pos);
    setActiveTool('move');
    setPositionEditMode(true);
  };

  const cancelPositionEdit = () => {
    setPositionEditMode(false);
    setEditPosition(null);
    setOriginalPosition(null);
    setTileOpacity(1); // restore full building opacity
  };

  const savePositionEdit = async () => {
    if (!editPosition || !selectedShowcase) return;
    if (isDemo) {
      updateDemoShowcase(selectedShowcase.id, {
        lat: editPosition.lat,
        lng: editPosition.lng,
        rotation: editPosition.rotation,
        scale: editPosition.scale,
        elevation_offset: editPosition.elevationOffset,
      });
      qc.setQueryData(DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases());
      setSelectedShowcase(prev => ({
        ...prev,
        lat: editPosition.lat,
        lng: editPosition.lng,
        rotation: editPosition.rotation,
        scale: editPosition.scale,
        elevation_offset: editPosition.elevationOffset,
      }));
      setTileOpacity(1);
      cancelPositionEdit();
      toast({
        title: "Position saved",
        description: "Saved for this demo session. Create your workspace to persist permanently.",
      });
      return;
    }
    setIsSavingPosition(true);
    try {
      await base44.entities.Showcase.update(selectedShowcase.id, {
        lat: editPosition.lat,
        lng: editPosition.lng,
        rotation: editPosition.rotation,
        scale: editPosition.scale,
        elevation_offset: editPosition.elevationOffset,
      });
      track('listing_position_saved', { showcase_id: selectedShowcase.id });
      qc.invalidateQueries({ queryKey: ['showcases'] });
      setSelectedShowcase(prev => ({
        ...prev,
        lat: editPosition.lat,
        lng: editPosition.lng,
        rotation: editPosition.rotation,
        scale: editPosition.scale,
        elevation_offset: editPosition.elevationOffset,
      }));
      setTileOpacity(1);
      cancelPositionEdit();
    } catch (err) {
      console.error('Failed to save position:', err);
    } finally {
      setIsSavingPosition(false);
    }
  };

  const publicUrl = buyerViewUrl(selectedShowcase?.share_token);

  const handleUploadClick = () => {
    if (isDemo) {
      if (user) savePortalPreference(user, 'realtor');
      if (isLoadingAuth) return;
      if (!isAuthenticated) {
        ensureGuestClaim();
        refreshGuestClaim?.();
      }
      navigate(PRODUCTION_UPLOAD_HREF);
      return;
    }
    setShowUpload(true);
  };

  return (
    <div className="absolute inset-x-0 top-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] flex flex-col overflow-hidden bg-background md:flex-row lg:bottom-0">
      {/* Sidebar */}
      {!expanded && (
        <PropertySidebar
          showcases={showcases}
          selectedId={selectedShowcase?.id}
          onSelect={handleSelect}
          onUpload={handleUploadClick}
          onEdit={(sc) => setEditTarget(sc)}
          onEditPosition={(sc) => { setViewMode('map'); setTimeout(() => enterPositionEdit(), 150); }}
          isLoading={isLoading}
        />
      )}

      {/* Main view */}
      <div className="flex-1 min-h-0 relative flex flex-col">
        {/* Top toolbar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            {/* View toggles */}
            <div className="flex gap-1 bg-card/90 backdrop-blur border border-border/50 rounded-xl p-1">
              <button onClick={() => setViewMode(viewMode === '3d' ? 'map' : '3d')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${viewMode === '3d' ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'}`}>
                <Box className="w-3.5 h-3.5" /> 3D
              </button>
            </div>

            {/* Right actions */}
            <div className="flex gap-2">
              {positionEditMode && (
                <div className="flex items-center gap-2 px-3 py-2 bg-blue-500/10 border border-blue-500/30 backdrop-blur rounded-xl text-xs font-medium text-blue-300">
                  <Move className="w-3.5 h-3.5 animate-pulse" /> Editing on 3D Map
                </div>
              )}
              {selectedShowcase && !positionEditMode && (
                <a href={publicUrl} target="_blank" rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 bg-card/90 backdrop-blur border border-border/50 rounded-xl text-xs font-medium text-muted-foreground hover:text-foreground transition-all">
                  <Eye className="w-3.5 h-3.5" /> Buyer View
                </a>
              )}
              <button onClick={() => setExpanded(!expanded)}
                className="p-2 bg-card/90 backdrop-blur border border-border/50 rounded-xl text-muted-foreground hover:text-foreground transition-colors">
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Building Fade slider — always visible on map */}
          {viewMode === 'map' && (
            <div className="self-end flex items-center gap-2 px-3 py-2 bg-card/90 backdrop-blur border border-border/50 rounded-xl text-xs text-muted-foreground">
              <span className="text-[10px]">Building fade</span>
              <input
                type="range" min="0.05" max="1" step="0.05"
                value={tileOpacity}
                onChange={e => setTileOpacity(parseFloat(e.target.value))}
                className="w-24 accent-blue-400"
                title="Fade surrounding buildings"
              />
              <span className="text-[10px] w-7 text-right">{Math.round(tileOpacity * 100)}%</span>
            </div>
          )}
        </div>

        {/* Map view — hidden while upload modal is open to avoid dual Cesium context conflict */}
        {viewMode === 'map' && !showUpload && !editTarget && (
          <div className="absolute inset-0">
            <CesiumScene
              showcases={showcases}
              selectedId={selectedShowcase?.id}
              onSelect={handleSelect}
              onDoubleClickModel={enterPositionEdit}
              flyToTarget={flyToTarget}
              onFlyToComplete={() => setFlyToTarget(null)}
              positionEditMode={positionEditMode}
              editPosition={editPosition}
              activeTool={activeTool}
              onEditPositionChange={setEditPosition}
              onViewerReady={setCesiumViewer}
              tileOpacity={tileOpacity}
            />
            {/* Bing-style map controls */}
            {!showUpload && !editTarget && <BingControls viewerRef={{ current: cesiumViewer }} showcase={selectedShowcase} />}


            {/* SVG gizmo overlay — sits on top of Cesium canvas */}
            {positionEditMode && (
              <GizmoOverlay
                viewer={cesiumViewer}
                editPosition={editPosition}
                activeTool={activeTool}
                onChange={setEditPosition}
              />
            )}
          </div>
        )}

        {/* Position adjustment panel — centered floating overlay */}
        {positionEditMode && (
          <div className="absolute bottom-4 left-0 right-0 z-30 flex justify-center pointer-events-none px-4">
            <div className="pointer-events-auto w-full max-w-[520px]">
              <PositionAdjustmentPanel
                editPosition={editPosition}
                originalPosition={originalPosition}
                activeTool={activeTool}
                onToolChange={setActiveTool}
                onChange={setEditPosition}
                onSave={savePositionEdit}
                onCancel={cancelPositionEdit}
                isSaving={isSavingPosition}
              />
            </div>
          </div>
        )}

        {/* 3D model view */}
        {viewMode === '3d' && (
          <div className="absolute inset-0">
            {selectedShowcase?.model_url ? (
              <SmartModelViewer
                key={selectedShowcase.id}
                modelUrl={selectedShowcase.model_url}
                modelType={selectedShowcase.model_type || null}
                className="w-full h-full"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-center px-6">
                <Box className="w-12 h-12 text-muted-foreground/30" />
                <p className="text-sm font-medium text-muted-foreground">No 3D model uploaded for this property.</p>
                <p className="text-xs text-muted-foreground/60">Edit the listing to upload a GLB, GLTF, OBJ, or FBX file.</p>
              </div>
            )}
          </div>
        )}

        {/* Property info card — shown in both map and 3D mode */}
        {selectedShowcase && !positionEditMode && (
          <div className="absolute bottom-4 left-4 right-4 z-10 flex justify-center pointer-events-none">
            <div
              className="w-full max-w-xl pointer-events-auto rounded-2xl p-5"
              style={{ background: 'rgba(15,18,35,0.82)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 8px 40px rgba(0,0,0,0.5)' }}
            >
              {/* Title + price row */}
              <div className="flex items-start justify-between gap-3 mb-1">
                <h3 className="font-display font-bold text-white text-lg leading-tight flex-1 min-w-0">{selectedShowcase.title}</h3>
                <div className="flex items-center gap-2 shrink-0">
                  {selectedShowcase.price && (
                    <span className="text-base font-bold text-primary">{selectedShowcase.price}</span>
                  )}
                  <button onClick={() => setSelectedShowcase(null)} className="p-1 rounded-lg hover:bg-white/10 transition-colors ml-1">
                    <X className="w-4 h-4 text-white/50" />
                  </button>
                </div>
              </div>

              {/* Address */}
              {selectedShowcase.address && (
                <p className="flex items-center gap-1 text-xs text-white/50 mb-3">
                  <MapPin className="w-3 h-3 shrink-0" />{selectedShowcase.address}
                </p>
              )}

              {/* Stats row */}
              {(selectedShowcase.beds || selectedShowcase.baths || selectedShowcase.sqft) && (
                <div className="flex gap-4 text-sm text-white/70 mb-3">
                  {selectedShowcase.beds && <span className="flex items-center gap-1.5"><BedDouble className="w-3.5 h-3.5" /> {selectedShowcase.beds} Beds</span>}
                  {selectedShowcase.baths && <span className="flex items-center gap-1.5"><Bath className="w-3.5 h-3.5" /> {selectedShowcase.baths} Baths</span>}
                  {selectedShowcase.sqft && <span className="flex items-center gap-1.5"><Ruler className="w-3.5 h-3.5" /> {selectedShowcase.sqft.toLocaleString()} sqft</span>}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-2 flex-wrap">
                {selectedShowcase.model_url && viewMode === 'map' && (
                  <button onClick={() => setViewMode('3d')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white/80 hover:text-white transition-colors"
                    style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}>
                    <Box className="w-3.5 h-3.5 text-primary" /> 3D Model
                  </button>
                )}
                {viewMode === '3d' && (
                  <button onClick={() => setViewMode('map')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white/80 hover:text-white transition-colors"
                    style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}>
                    <MapPin className="w-3.5 h-3.5 text-primary" /> Map View
                  </button>
                )}
                <button onClick={() => setWorkspaceTarget(selectedShowcase)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white/80 hover:text-white transition-colors"
                  style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}>
                  <Users className="w-3.5 h-3.5 text-primary" /> Workspace
                </button>
                {selectedShowcase.model_url && selectedShowcase.lat && selectedShowcase.lng && viewMode === 'map' && !positionEditMode && (
                  <button onClick={enterPositionEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-blue-300 hover:text-white transition-colors"
                    style={{ background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)' }}>
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Open 3D Map
                  </button>
                )}
                <button onClick={() => setShareTarget(selectedShowcase)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90 ml-auto"
                  style={{ background: 'linear-gradient(135deg, #1A1A2E 0%, #2A2A3C 100%)', boxShadow: '0 4px 16px rgba(255,61,139,0.35)' }}>
                  <Share2 className="w-3.5 h-3.5" /> Share Listing
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Empty state */}
        {!selectedShowcase && showcases.length === 0 && !isLoading && viewMode === 'map' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center pointer-events-auto">
              <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-8 h-8 text-primary" />
              </div>
              <h3 className="font-display font-bold text-foreground">Pin Your First Property</h3>
              <p className="text-sm text-muted-foreground mt-1">Upload a CAD/3D model and place it on the map</p>
            </div>
          </div>
        )}
      </div>

      {showUpload && !isDemo && <UploadPropertyModal onClose={() => setShowUpload(false)} />}
      {editTarget && <UploadPropertyModal showcase={editTarget} onClose={() => setEditTarget(null)} />}
      {shareTarget && <ShareModal showcase={shareTarget} onClose={() => setShareTarget(null)} />}
      {workspaceTarget && <FamilyWorkspaceModal showcase={workspaceTarget} onClose={() => setWorkspaceTarget(null)} />}
    </div>
  );
}