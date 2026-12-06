import { Download } from 'lucide-react';

export default function SpzModelDownload({ modelUrl, className = '' }) {
  return (
    <div className={`flex items-center justify-center bg-card p-6 ${className}`}>
      <div className="max-w-sm text-center space-y-3">
        <h3 className="font-semibold text-card-foreground">SPZ Gaussian Splat</h3>
        <p className="text-sm text-muted-foreground">This SPZ file is saved. Live preview and map alignment are not available for this format yet.</p>
        <a href={modelUrl} download="model.spz" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Download className="h-4 w-4" /> Download SPZ
        </a>
      </div>
    </div>
  );
}