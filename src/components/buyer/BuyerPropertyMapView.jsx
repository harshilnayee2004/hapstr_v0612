import { useCallback, useEffect, useRef, useState } from 'react';
import PublicCesiumScene from '@/components/showcase/PublicCesiumScene';
import BingControls from '@/components/showcase/BingControls';
import InteriorWalkthroughControls from '@/components/workspace/buyer-workspace/InteriorWalkthroughControls';
import NeighborhoodExplorer from '@/components/showcase/NeighborhoodExplorer';
import { applyBuildingFade, readCameraFadePercent } from '@/lib/buildingFade';
import { useRecordBusinessCardSave } from '@/hooks/useRecordBusinessCardSave';

async function resetNeighborhoodBuildings(viewer) {
  await applyBuildingFade(viewer, 100);
}

export default function BuyerPropertyMapView({ showcase, currentUser }) {
  useRecordBusinessCardSave(showcase, currentUser, '3D Map');

  const [viewMode, setViewMode] = useState('neighborhood');
  const [buildingFade, setBuildingFade] = useState(100);
  const cesiumViewerRef = useRef(null);
  const [cesiumViewer, setCesiumViewer] = useState(null);

  useEffect(() => {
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
  }, [showcase?.id]);

  const handleViewModeChange = useCallback(async (mode) => {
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
  }, []);

  const handleZoomWithFade = useCallback(async () => {
    if (viewMode !== 'interior') return;
    const viewer = cesiumViewerRef.current;
    if (!viewer) return;
    const fade = await readCameraFadePercent(viewer);
    setBuildingFade(fade);
    await applyBuildingFade(viewer, fade);
  }, [viewMode]);

  useEffect(() => {
    setViewMode('neighborhood');
    setBuildingFade(100);
  }, [showcase?.id]);

  if (!showcase?.lat || !showcase?.lng) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-secondary p-6">
        <p className="text-sm text-muted-foreground text-center max-w-xs">
          This listing does not have map coordinates yet.
        </p>
      </div>
    );
  }

  return (
    <div className="absolute inset-0">
      <PublicCesiumScene showcase={showcase} viewerRef={cesiumViewerRef} />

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
        onZoom={viewMode === 'interior' ? handleZoomWithFade : undefined}
        variant="light"
      />

      <NeighborhoodExplorer
        showcase={showcase}
        viewer={cesiumViewer}
        open={viewMode === 'explore'}
        spotlightActive={viewMode === 'explore'}
        onClose={() => handleViewModeChange('neighborhood')}
        onDestinationSelect={() => {}}
      />
    </div>
  );
}
