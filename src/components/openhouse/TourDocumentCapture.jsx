import { Camera, Check, Loader2, X } from 'lucide-react';
import useTourDocumentCapture from '@/components/openhouse/useTourDocumentCapture';

export default function TourDocumentCapture({ openHouseId, album, buyerName, autoOpen, onComplete, onSaved }) {
  const flow = useTourDocumentCapture({ openHouseId, album, buyerName, onSaved });
  const close = () => { onComplete(); };
  const heading = flow.step === 'card' ? 'Take a picture of the business card' : flow.step === 'flyers' ? 'Next, take a picture of the flyers' : 'You’re ready to tour';
  return (
    <>
      {autoOpen ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-5 animate-in fade-in-0 duration-200 motion-reduce:animate-none" role="dialog" aria-modal="true" aria-labelledby="tour-documents-title">
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2] p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-[#1A1A2E] shadow-[0_24px_60px_-20px_rgba(26,26,46,0.45)] animate-in fade-in-0 slide-in-from-bottom-4 duration-200 ease-out motion-reduce:animate-none">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6F6A63]">{flow.step === 'card' ? 'Step 1 of 2' : flow.step === 'flyers' ? 'Step 2 of 2' : 'Photos saved'}</span>
              <button type="button" disabled={flow.saving} onClick={close} aria-label="Close document capture" className="-mr-2 rounded-lg p-2 text-[#6F6A63] transition-colors duration-150 hover:bg-white hover:text-[#1A1A2E] disabled:opacity-50"><X className="h-5 w-5" /></button>
            </div>
            <h2 id="tour-documents-title" className="text-xl font-semibold">{heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#6F6A63]">{flow.step === 'card' ? 'Photograph the realtor’s business card to keep it with this home.' : flow.step === 'flyers' ? 'Capture the open-house flyers to save the property details.' : 'Add more flyers, or start taking photos, recording videos, and adding notes.'}</p>
            <input ref={flow.inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={flow.capture} />
            {flow.error ? <p role="alert" className="mt-3 text-sm text-destructive">{flow.error}</p> : null}
            <button type="button" disabled={flow.saving} onClick={() => flow.inputRef.current?.click()} className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-4 font-semibold text-[#F6F1EA] transition duration-200 ease-out hover:bg-[#2A2A3C] active:scale-[0.98] disabled:opacity-60 motion-reduce:transition-none motion-reduce:active:scale-100">
              {flow.saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
              {flow.saving ? 'Saving photo…' : flow.step === 'card' ? 'Take business card photo' : flow.step === 'flyers' ? 'Take flyer photo' : 'Add another flyer'}
            </button>
            {flow.step === 'done' ? <button type="button" disabled={flow.saving} onClick={close} className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#E4DCD2] bg-white px-4 font-semibold text-[#1A1A2E] transition-colors duration-200 hover:bg-[#FFFDF9] disabled:opacity-50"><Check className="h-5 w-5" /> Start touring</button> : (
              <button type="button" disabled={flow.saving} onClick={close} className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-xl text-sm font-semibold text-[#4A4A5A] transition-colors duration-150 hover:text-[#1A1A2E] disabled:opacity-50">Skip for now</button>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}