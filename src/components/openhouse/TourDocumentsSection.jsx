import { Loader2, Plus } from 'lucide-react';
import TourDocumentCapture from '@/components/openhouse/TourDocumentCapture';
import TourPhotoWithNotes from '@/components/openhouse/TourPhotoWithNotes';
import useTourDocumentCapture from '@/components/openhouse/useTourDocumentCapture';
import { isOwnedOpenHousePhoto } from '@/lib/openHouseApi';

export default function TourDocumentsSection({ photos, notesByPhoto, ownershipOpts, isListingRealtor, onOpen, onDelete, onNote, ...captureProps }) {
  const flow = useTourDocumentCapture(captureProps);
  const addFlyer = () => {
    flow.reset('flyers', photos.filter((photo) => /^flyer\b/i.test(photo.caption || '')).length);
    flow.inputRef.current?.click();
  };
  return (
    <section className="mb-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-wide text-foreground">Business card & flyers</h2>
        <button type="button" onClick={addFlyer} disabled={captureProps.disabled || flow.saving} aria-label="Take more flyer photos" title="Take more flyer photos"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-secondary-foreground disabled:opacity-50">
          {flow.saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
        </button>
      </div>
      <input ref={flow.inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={flow.capture} />
      {flow.error ? <p role="alert" className="mb-3 text-sm text-destructive">{flow.error}</p> : null}
      <TourDocumentCapture {...captureProps} />
      <div className="columns-2 sm:columns-3 gap-3 space-y-3">
        {photos.map((photo) => <div key={photo.id} className="break-inside-avoid">
          <TourPhotoWithNotes photo={photo} notes={notesByPhoto.get(photo.id) || []}
            canDelete={isOwnedOpenHousePhoto(photo, ownershipOpts) || isListingRealtor}
            onDelete={onDelete} onOpen={onOpen} onNote={onNote} albumAccessToken={captureProps.album?.access_token || null} />
        </div>)}
      </div>
    </section>
  );
}