import { Camera, Upload, X, Star } from 'lucide-react';
import { displayablePhotoUrl } from '@/lib/propertyPhotos';

export const ROOM_OPTIONS = ['Kitchen', 'Garage', 'Balcony', 'Master Bedroom', 'Guest Bedroom', 'Living Room', 'Garden', '2D Floor Plan', 'Other'];

export default function PhotoGalleryEditor({ photos, coverUrl, onAddPhotos, onRemove, onRoomChange, onCustomLabelChange, onSetCover }) {
  return (
    <div className="space-y-2 pt-1 border border-border/50 rounded-xl p-3 bg-secondary/30">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> Property Photos
          {photos.length > 0 && <span className="text-muted-foreground font-normal">({photos.length})</span>}
        </p>
        <label className="flex items-center gap-1 text-xs text-primary font-medium cursor-pointer hover:underline">
          <Upload className="w-3.5 h-3.5" /> Add Photos
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => { if (e.target.files?.length) onAddPhotos(e.target.files); e.target.value = ''; }}
          />
        </label>
      </div>

      {photos.length === 0 ? (
        <p className="text-xs text-muted-foreground">Upload photos — no listing gallery photos were imported.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {photos.map(p => {
            const previewSrc = displayablePhotoUrl(p.url) || p.url;
            const isCover = !!coverUrl && (coverUrl === p.url || coverUrl === previewSrc);
            return (
              <div key={p.id} className="rounded-lg overflow-hidden border border-border/50 bg-secondary">
                <div className="relative aspect-video bg-muted/40">
                  <img
                    src={previewSrc}
                    alt={p.caption || p.room}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const proxied = displayablePhotoUrl(p.url);
                      if (proxied && e.currentTarget.src !== proxied) {
                        e.currentTarget.src = proxied;
                        return;
                      }
                      e.currentTarget.style.opacity = '0.15';
                    }}
                  />
                  {isCover && (
                    <div className="absolute top-1 left-1 flex items-center gap-1 bg-primary text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full">
                      <Star className="w-2.5 h-2.5 fill-white" /> Cover
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemove(p.id)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center transition-colors"
                    aria-label="Remove photo"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>
                </div>
                <div className="p-1.5 space-y-1">
                  <select
                    value={p.room || ''}
                    onChange={e => onRoomChange(p.id, e.target.value)}
                    className="w-full text-[10px] px-1.5 py-1 bg-background border border-border rounded-md text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">Select label…</option>
                    {ROOM_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {p.room === 'Other' && (
                    <input
                      value={p.customLabel || ''}
                      onChange={e => onCustomLabelChange(p.id, e.target.value)}
                      placeholder="Enter custom label…"
                      className="w-full text-[10px] px-1.5 py-1 bg-background border border-border rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  )}
                  {!isCover && (
                    <button
                      type="button"
                      onClick={() => onSetCover(p)}
                      className="w-full text-[10px] py-1 rounded-md bg-background hover:bg-border text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Set as Cover
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}