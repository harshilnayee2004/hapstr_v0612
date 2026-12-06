import { Camera, Check, Loader2, X } from 'lucide-react';
import useTourDocumentCapture from '@/components/openhouse/useTourDocumentCapture';

export default function TourDocumentCapture({ openHouseId, album, buyerName, autoOpen, onComplete, onSaved }) {
  const flow = useTourDocumentCapture({ openHouseId, album, buyerName, onSaved });
  const close = () => { onComplete(); };
  const heading = flow.step === 'card' ? 'Take a picture of the business card' : flow.step === 'flyers' ? 'Next, take a picture of the flyers' : 'You’re ready to tour';
  return (
    <>
      {autoOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-5" role="dialog" aria-modal="true" aria-labelledby="tour-documents-title">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-card-foreground">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold text-primary">{flow.step === 'card' ? 'Step 1 of 2' : flow.step === 'flyers' ? 'Step 2 of 2' : 'Photos saved'}</span>
              <button type="button" disabled={flow.saving} onClick={close} aria-label="Close document capture" className="rounded-lg p-2 text-muted-foreground disabled:opacity-50"><X className="h-5 w-5" /></button>
            </div>
            <h2 id="tour-documents-title" className="text-xl font-semibold">{heading}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{flow.step === 'card' ? 'Photograph the realtor’s business card to keep it with this home.' : flow.step === 'flyers' ? 'Capture the open-house flyers to save the property details.' : 'Add more flyers, or start taking photos, recording videos, and adding notes.'}</p>
            <input ref={flow.inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={flow.capture} />
            {flow.error ? <p role="alert" className="mt-3 text-sm text-destructive">{flow.error}</p> : null}
            <button type="button" disabled={flow.saving} onClick={() => flow.inputRef.current?.click()} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground disabled:opacity-50">
              {flow.saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
              {flow.saving ? 'Saving photo…' : flow.step === 'card' ? 'Take business card photo' : flow.step === 'flyers' ? 'Take flyer photo' : 'Add another flyer'}
            </button>
            {flow.step === 'done' ? <button type="button" disabled={flow.saving} onClick={close} className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 font-semibold disabled:opacity-50"><Check className="h-5 w-5" /> Start touring</button> : null}
          </div>
        </div>
      ) : null}
    </>
  );
}