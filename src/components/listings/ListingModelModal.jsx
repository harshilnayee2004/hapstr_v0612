import { X, Box } from 'lucide-react';
import SmartModelViewer from '../showcase/SmartModelViewer';

export default function ListingModelModal({ showcase, onClose }) {
  if (!showcase?.model_url) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-card border border-border/60 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-border/50 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-primary mb-1">
              <Box className="w-4 h-4 shrink-0" />
              <span className="text-xs font-semibold uppercase tracking-wider">3D Model</span>
            </div>
            <h2 className="font-display font-bold text-foreground truncate">{showcase.title}</h2>
            {showcase.address && (
              <p className="text-sm text-muted-foreground truncate mt-0.5">{showcase.address}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-secondary transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        <div className="h-[480px] relative bg-background">
          <SmartModelViewer
            key={showcase.id}
            modelUrl={showcase.model_url}
            modelType={showcase.model_type || null}
            className="w-full h-full"
          />
        </div>
      </div>
    </div>
  );
}
