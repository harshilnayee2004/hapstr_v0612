import { useState, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, MapPin } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import ListingUploadMap, {
  ListingUploadAlignControls,
  useListingUploadMapControls,
  isPreviewableModelType,
} from '../showcase/ListingUploadMap';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';
import SpzModelDownload from '@/components/showcase/SpzModelDownload';
import {
  updateDemoShowcase,
  DEMO_SHOWCASES_QUERY_KEY,
  getDemoShowcases,
} from '@/lib/demoShowcaseOverrides';
import { listingDisplayTitle } from '@/lib/listingDetails';

export default function ListingMapModal({ showcase, onClose }) {
  const { isDemo } = useWorkspaceMode();
  const qc = useQueryClient();
  const hasCoords = Boolean(showcase?.lat && showcase?.lng);
  const [saving, setSaving] = useState(false);
  const [activeTool, setActiveTool] = useState(null);
  const [tileOpacity, setTileOpacity] = useState(1);
  const [moveStep, setMoveStep] = useState(1);
  const [position, setPosition] = useState(() => ({
    lat: Number(showcase?.lat) || 0,
    lng: Number(showcase?.lng) || 0,
    rotation: showcase?.rotation || 0,
    elevationOffset: showcase?.elevation_offset || 0,
    scale: showcase?.scale || 1,
  }));
  const [initialPosition] = useState(() => ({
    lat: Number(showcase?.lat) || 0,
    lng: Number(showcase?.lng) || 0,
    rotation: showcase?.rotation || 0,
    elevationOffset: showcase?.elevation_offset || 0,
    scale: showcase?.scale || 1,
  }));

  const handlePositionChange = useCallback((next) => {
    setPosition(next);
  }, []);

  const { onMove, onRotate, onElevation, onScale, onReset } = useListingUploadMapControls({
    position,
    onPositionChange: handlePositionChange,
    moveStep,
    initialPosition,
  });

  // Escape AppLayout/sidebar stacking so the modal covers the Realtor chrome.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  if (!hasCoords) return null;

  const listingLabel = listingDisplayTitle(showcase, 'Listing placement');

  const hasModel = Boolean(
    showcase.model_url && isPreviewableModelType(showcase.model_type || 'glb'),
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        lat: position.lat,
        lng: position.lng,
        rotation: position.rotation,
        scale: position.scale,
        elevation_offset: position.elevationOffset,
        last_position_update: new Date().toISOString(),
      };
      if (isDemo) {
        updateDemoShowcase(showcase.id, payload);
        qc.setQueryData(DEMO_SHOWCASES_QUERY_KEY, getDemoShowcases());
      } else {
        await base44.entities.Showcase.update(showcase.id, payload);
        qc.invalidateQueries({ queryKey: ['showcases'] });
      }
      toast({
        title: 'Map placement saved',
        description: 'Location and model alignment are updated.',
      });
      onClose();
    } catch (err) {
      console.error('Failed to save position:', err);
      toast({
        title: 'Save failed',
        description: err.message || 'Could not save the model position. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="realtor-shell fixed inset-0 z-[200] flex flex-col bg-background text-slate-900">
      <div className="flex shrink-0 items-center justify-between border-b border-border/50 bg-card px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-display font-bold text-foreground">3D Map</h2>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{listingLabel}</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1.5 transition-colors hover:bg-secondary" aria-label="Close">
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="flex max-h-[45vh] min-h-0 shrink-0 flex-col border-b border-border/50 md:max-h-none md:w-[360px] md:border-b-0 md:border-r">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/10 p-3 text-xs text-primary">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              Adjust the pin and model on the map, then save to return to Listings.
            </div>
            {(String(showcase.model_type || '').toLowerCase() === 'spz' || /\.spz(?:[?#]|$)/i.test(showcase.model_url || '')) && (
              <SpzModelDownload modelUrl={showcase.model_url} className="rounded-lg border border-border" />
            )}
            <ListingUploadAlignControls
              position={position}
              activeTool={activeTool}
              onActiveToolChange={setActiveTool}
              moveStep={moveStep}
              onMoveStepChange={setMoveStep}
              onMove={onMove}
              onRotate={onRotate}
              onScale={onScale}
              onElevation={onElevation}
              onReset={onReset}
              hasModel={hasModel}
            />
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border/50 bg-card px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : 'Save & close'}
            </button>
          </div>
        </div>

        <div className="relative h-[45vh] min-h-[45vh] flex-1 md:h-auto md:min-h-0">
          <ListingUploadMap
            className="h-full w-full"
            position={position}
            onPositionChange={handlePositionChange}
            showcase={showcase}
            activeTool={activeTool}
            onActiveToolChange={setActiveTool}
            tileOpacity={tileOpacity}
            onTileOpacityChange={setTileOpacity}
            moveStep={moveStep}
            onMoveStepChange={setMoveStep}
            instantCamera
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}