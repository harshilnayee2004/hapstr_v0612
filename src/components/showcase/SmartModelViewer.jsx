import { Loader2 } from 'lucide-react';
import useZipModel from '@/hooks/useZipModel';
import ModelViewer3D from './ModelViewer3D';
import SpzModelDownload from '@/components/showcase/SpzModelDownload';

/**
 * Drop-in replacement for ModelViewer3D that automatically handles ZIP files
 * stored in the database by fetching + extracting them on-demand.
 */
export default function SmartModelViewer({ modelUrl, modelType, className = '' }) {
  const { modelUrl: resolvedUrl, modelType: resolvedType, zipBlobUrls, loading, error } = useZipModel(modelUrl, modelType);

  if (loading) {
    return (
      <div className={`relative flex items-center justify-center bg-card ${className}`}>
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-xs text-muted-foreground">Extracting 3D model...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`relative flex items-center justify-center bg-card ${className}`}>
        <p className="text-xs text-destructive">{error}</p>
      </div>
    );
  }

  if (resolvedType === 'spz' || /\.spz(?:[?#]|$)/i.test(resolvedUrl || '')) {
    return <SpzModelDownload modelUrl={resolvedUrl} className={className} />;
  }

  return (
    <ModelViewer3D
      modelUrl={resolvedUrl}
      modelType={resolvedType}
      zipBlobUrls={zipBlobUrls}
      className={className}
    />
  );
}