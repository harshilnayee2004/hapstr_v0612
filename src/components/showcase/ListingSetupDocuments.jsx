import { Loader2, ImagePlus, X, AlertTriangle, RotateCw } from 'lucide-react';

export default function ListingSetupDocuments({
  businessCardPreview,
  onBusinessCard,
  flyers,
  onFlyers,
  onRemoveFlyer,
  parsingUpload,
  cardState = 'idle',
  cardError = '',
  onRetryCard,
  onRemoveCard,
}) {
  return (
    <section className="space-y-5">
      <div>
        <h3 className="text-[20px] font-bold tracking-tight text-slate-900">
          Add your business card
        </h3>
        <p className="mt-1.5 text-[14px] leading-snug text-slate-500">
          Buyers see this so they know who you are. Flyers are optional — you can skip them.
        </p>
      </div>

      {parsingUpload && (
        <p role="status" className="flex items-center gap-2 text-[14px] font-medium text-[#5B5666]">
          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Reading your image…
        </p>
      )}

      {cardState === 'upload_failed' ? (
        <div role="alert" data-testid="card-upload-error" className="hk-alert">
          <AlertTriangle aria-hidden="true" />
          <div className="min-w-0">
            <p className="hk-alert-title">Your card was not uploaded</p>
            <p className="hk-alert-body">{cardError || 'Please try again.'}</p>
          </div>
          <div className="hk-alert-actions">
            <button type="button" onClick={onRetryCard} className="hk-btn hk-btn-primary">
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
            <button type="button" onClick={onRemoveCard} className="hk-btn">
              Remove card
            </button>
          </div>
        </div>
      ) : null}
      {cardState === 'read_failed' ? (
        <p role="status" data-testid="card-read-notice" className="rounded-2xl border border-amber-100 bg-amber-50 px-3.5 py-3 text-[13px] leading-snug text-amber-900">
          Your card is saved, but we could not read the details from it. You can type them in on the next step.
        </p>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[14px] font-semibold text-slate-900">Business card</p>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Required
          </span>
        </div>
        <label
          className={`flex min-h-[9.5rem] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border bg-white p-4 transition-colors ${
            businessCardPreview
              ? 'border-black/[0.08] shadow-sm'
              : 'border-dashed border-black/[0.12] hover:border-slate-400 hover:bg-slate-50'
          } ${parsingUpload ? 'opacity-60 pointer-events-none' : ''}`}
        >
          {businessCardPreview ? (
            <>
              <img
                src={businessCardPreview}
                alt="Your business card"
                className="max-h-44 w-full rounded-2xl object-contain"
              />
              <span className="text-[13px] font-semibold text-slate-600">Tap to change</span>
            </>
          ) : (
            <>
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-white">
                <ImagePlus className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="text-[15px] font-semibold text-slate-900">Upload card photo</span>
              <span className="text-[12px] text-slate-500">Tap here · phone photo is fine</span>
            </>
          )}
          <input
            aria-label="Upload business card"
            type="file"
            accept="image/*"
            disabled={parsingUpload}
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onBusinessCard(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[14px] font-semibold text-slate-900">Open house flyers</p>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Optional
          </span>
        </div>
        {flyers.length > 0 && (
          <div className="grid grid-cols-2 gap-2">
            {flyers.map((flyer, index) => (
              <div
                key={flyer.id}
                className="relative overflow-hidden rounded-2xl border border-black/[0.06] bg-white"
              >
                <img
                  src={flyer.preview}
                  alt={`Flyer ${index + 1}`}
                  className="h-28 w-full object-contain"
                />
                <button
                  type="button"
                  aria-label={`Remove flyer ${index + 1}`}
                  disabled={parsingUpload}
                  onClick={() => onRemoveFlyer(flyer.id)}
                  className="absolute right-2 top-2 rounded-full bg-white/95 p-2 text-slate-700 shadow-sm border border-black/[0.06]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
        <label
          className={`flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed border-black/[0.12] bg-slate-50/80 p-3 text-slate-500 transition-colors hover:bg-slate-100 ${
            parsingUpload ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <ImagePlus className="h-5 w-5" />
          <span className="text-[14px] font-semibold text-slate-700">Add flyer photos</span>
          <span className="text-[12px] text-slate-500">You can skip this</span>
          <input
            aria-label="Upload open house flyers"
            type="file"
            accept="image/*"
            multiple
            disabled={parsingUpload}
            className="sr-only"
            onChange={(e) => {
              onFlyers(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </section>
  );
}
