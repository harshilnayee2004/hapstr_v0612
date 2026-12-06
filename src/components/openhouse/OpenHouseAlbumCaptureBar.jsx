import { Camera, Loader2, StickyNote, Upload, Video } from 'lucide-react';

export default function OpenHouseAlbumCaptureBar({ uploading, onNote, onFiles, cameraRef, videoRef, galleryRef }) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 backdrop-blur-md">
      <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-2">
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <input ref={videoRef} type="file" accept="video/*" capture="environment" className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <input ref={galleryRef} type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <button type="button" onClick={onNote} className="flex-1 inline-flex flex-col sm:flex-row items-center justify-center gap-2 rounded-2xl border border-border bg-secondary text-secondary-foreground font-semibold px-3 py-3.5">
          <StickyNote className="w-5 h-5" /><span className="text-xs sm:text-sm">Add a note</span>
        </button>
        <button type="button" disabled={uploading} onClick={() => cameraRef.current?.click()} className="flex-1 inline-flex flex-col sm:flex-row items-center justify-center gap-2 rounded-2xl border border-border bg-secondary px-3 py-3.5 text-secondary-foreground disabled:opacity-50">
          {uploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Camera className="w-6 h-6" />}<span className="text-xs sm:text-sm font-semibold">Take photo</span>
        </button>
        <button type="button" disabled={uploading} onClick={() => videoRef.current?.click()} className="flex-1 inline-flex flex-col sm:flex-row items-center justify-center gap-2 rounded-2xl border-2 border-primary bg-primary px-3 py-3.5 text-primary-foreground disabled:opacity-50">
          <Video className="w-6 h-6" /><span className="text-xs sm:text-sm font-semibold">Record video</span>
        </button>
        <button type="button" disabled={uploading} onClick={() => galleryRef.current?.click()} className="inline-flex items-center justify-center rounded-2xl border border-border px-4 py-3.5 text-foreground disabled:opacity-50" title="Upload from gallery" aria-label="Upload from gallery">
          <Upload className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}