import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Camera, Loader2, Plus, Sparkles, CheckCircle2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import HapstrLogo from '@/components/brand/HapstrLogo';
import { decodeQrFromFile } from '@/lib/qrDecode';
import { toast } from '@/components/ui/use-toast';

const HOUSE_INFO_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    address: { type: 'string' },
    price: { type: 'string' },
    beds: { type: 'number' },
    baths: { type: 'number' },
    sqft: { type: 'number' },
    description: { type: 'string' },
    property_type: { type: 'string' },
    year_built: { type: 'number' },
    realtor_name: { type: 'string' },
    realtor_phone: { type: 'string' },
    realtor_email: { type: 'string' },
    realtor_license_info: { type: 'string' }
  }
};

export default function OpenHouseWelcome({ openHouse, showcase, onContinue, onBack, onQrDetected }) {
  const title = openHouse?.title || showcase?.title || 'Open House';
  const address = showcase?.address || '';
  const businessCardUrl = showcase?.business_card_url || '';
  // Flyers live on the open house; fall back to the ones published on the listing.
  const flyers = Array.isArray(openHouse?.flyers) && openHouse.flyers.length
    ? openHouse.flyers
    : (Array.isArray(showcase?.flyers) ? showcase.flyers : []);

  const cameraRef = useRef(null);
  const flyerRef = useRef(null);
  const [uploadedCard, setUploadedCard] = useState({ front: '', back: '' });
  const [pendingSide, setPendingSide] = useState('front');
  const [uploadingCard, setUploadingCard] = useState(false);
  const [uploadedFlyers, setUploadedFlyers] = useState([]);
  const [uploadingFlyer, setUploadingFlyer] = useState(false);

  const handleScanClick = (side) => {
    setPendingSide(side);
    cameraRef.current?.click();
  };

  // The QR code at the open house is printed on the realtor's business card and
  // flyers, so taking a photo of either one can activate it.
  const activateQrIfPresent = async (file) => {
    if (!file || !onQrDetected) return;
    let text = null;
    try {
      text = await decodeQrFromFile(file);
    } catch {
      // ignore — the photo still uploads normally
    }
    if (text) onQrDetected(text);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (cameraRef.current) cameraRef.current.value = '';
    if (!file) return;
    setUploadingCard(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setUploadedCard((prev) => ({ ...prev, [pendingSide]: file_url }));
    } catch {
      // ignore — keep the scan button actionable for retry
    } finally {
      setUploadingCard(false);
    }
    activateQrIfPresent(file);
  };

  const handleFlyerClick = () => {
    flyerRef.current?.click();
  };

  const handleFlyerChange = async (e) => {
    const file = e.target.files?.[0];
    if (flyerRef.current) flyerRef.current.value = '';
    if (!file) return;
    setUploadingFlyer(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setUploadedFlyers((prev) => [...prev, file_url]);
    } catch {
      // ignore — keep the flyer button actionable for retry
    } finally {
      setUploadingFlyer(false);
    }
    activateQrIfPresent(file);
  };

  const cardFront = businessCardUrl || uploadedCard.front;
  const cardBack = uploadedCard.back;
  const hasCard = Boolean(cardFront || cardBack);
  const allFlyers = [...flyers, ...uploadedFlyers];

  const [parsing, setParsing] = useState(false);
  const [parsedInfo, setParsedInfo] = useState(null);

  const handleConfirm = async () => {
    const images = [cardFront, cardBack, ...allFlyers].filter(Boolean);
    if (!images.length) {
      onContinue();
      return;
    }
    setParsing(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Extract all property listing details from these open-house images (business card front/back and flyers). Return title, address, asking price (as a string), beds, baths, sqft, description, property_type, year_built, and the listing agent's realtor_name, realtor_phone, realtor_email, realtor_license_info. Use null for any field not visible.`,
        file_urls: images,
        response_json_schema: HOUSE_INFO_SCHEMA
      });
      setParsedInfo(result && typeof result === 'object' ? result : {});
      toast({ title: 'House info parsed', description: 'Review the details, then start capturing photos and videos.' });
    } catch (err) {
      console.error('House info parse failed:', err);
      toast({ title: 'Could not parse house info', description: 'You can still start capturing photos and videos.', variant: 'destructive' });
      setParsedInfo({});
    } finally {
      setParsing(false);
    }
  };

  const startCapturing = () => {
    onContinue({
      parsed: parsedInfo,
      media: {
        cardFront: uploadedCard.front || undefined,
        cardBack: uploadedCard.back || undefined,
        flyers: uploadedFlyers,
      },
    });
  };
  const hasFlyers = allFlyers.length > 0;

  // When the listing already carries property details (specs / agent info),
  // there is nothing to parse — the buyer can just confirm and continue.
  const infoAlreadyPopulated = Boolean(
    showcase &&
      (showcase.title || showcase.address) &&
      (showcase.beds != null ||
        showcase.baths != null ||
        showcase.price ||
        showcase.realtor_name ||
        showcase.realtor_phone ||
        showcase.realtor_email)
  );

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1A1A2E] flex flex-col">
      <header className="px-5 pt-6 pb-3">
        <div className="flex items-center justify-between gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm text-[#6F6A63] hover:text-[#1A1A2E] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          ) : (
            <span />
          )}
          <HapstrLogo to="/buyer-open-house" height={30} variant="ink" />
        </div>
        <div className="text-center mt-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#1A1A2E] font-semibold">Welcome to the open house</p>
          <h1 className="text-xl font-semibold mt-1">{title}</h1>
          {address ? <p className="text-sm text-[#6F6A63] mt-0.5">{address}</p> : null}
          {(showcase?.beds != null || showcase?.baths != null || showcase?.price) ? (
            <p className="text-sm text-[#1A1A2E]/80 mt-1 font-medium">
              {[
                showcase?.beds != null ? `${showcase.beds} bed${showcase.beds === 1 ? '' : 's'}` : null,
                showcase?.baths != null ? `${showcase.baths} bath${showcase.baths === 1 ? '' : 's'}` : null,
                showcase?.price ? showcase.price : null,
              ].filter(Boolean).join(' · ')}
            </p>
          ) : null}
          {(showcase?.realtor_name || showcase?.realtor_phone) ? (
            <p className="text-xs text-[#6F6A63] mt-1.5">
              {[
                showcase?.realtor_name || null,
                showcase?.realtor_phone || null,
              ].filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </div>
      </header>

      <main className="flex-1 px-4 pb-28 max-w-md mx-auto w-full space-y-5">
        {/* Business card */}
        <section>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          {hasCard ? (
            <div className="space-y-3">
              {cardFront ? (
                <div className="relative">
                  <p className="text-[11px] uppercase tracking-wider text-[#8A847C] mb-1.5">Front</p>
                  <img src={cardFront} alt="Business card front" className="w-full rounded-2xl border border-[#E4DCD2] bg-[#F6F1EA]" />
                  {!businessCardUrl && (
                    <button
                      type="button"
                      onClick={() => handleScanClick('front')}
                      className="absolute top-7 right-2 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium hover:bg-black/80 transition-colors"
                    >
                      Retake
                    </button>
                  )}
                </div>
              ) : null}
              {cardBack ? (
                <div className="relative">
                  <p className="text-[11px] uppercase tracking-wider text-[#8A847C] mb-1.5">Back</p>
                  <img src={cardBack} alt="Business card back" className="w-full rounded-2xl border border-[#E4DCD2] bg-[#F6F1EA]" />
                  <button
                    type="button"
                    onClick={() => handleScanClick('back')}
                    className="absolute top-7 right-2 px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-medium hover:bg-black/80 transition-colors"
                  >
                    Retake
                  </button>
                </div>
              ) : null}
              {!cardBack && (
                <button
                  type="button"
                  onClick={() => handleScanClick('back')}
                  disabled={uploadingCard}
                  className="w-full rounded-2xl border border-dashed border-[#E4DCD2] bg-white p-4 flex items-center justify-center gap-2 text-sm text-[#6F6A63] hover:bg-[#F6F1EA] disabled:opacity-50 transition-colors"
                >
                  {uploadingCard ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Add back side
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleScanClick('front')}
              disabled={uploadingCard}
              className="w-full rounded-2xl border border-[#E4DCD2] bg-white p-5 flex items-center gap-4 text-left hover:bg-[#F6F1EA] disabled:opacity-50 transition-colors"
            >
              <div className="w-16 h-16 rounded-full bg-[#1A1A2E]/10 overflow-hidden shrink-0 flex items-center justify-center">
                {uploadingCard ? <Loader2 className="w-7 h-7 text-[#6F6A63] animate-spin" /> : <Camera className="w-7 h-7 text-[#6F6A63]" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1A1A2E]">
                  {uploadingCard ? 'Uploading business card…' : "Realtor's Business Card"}
                </p>
                <p className="text-xs text-[#6F6A63] mt-1">Take photos to keep a record</p>
              </div>
            </button>
          )}
        </section>

        {/* Flyers */}
        <section>
          <input
            ref={flyerRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFlyerChange}
          />
          {hasFlyers ? (
            <div className="space-y-3">
              {allFlyers.map((url, idx) => (
                <img key={`${url}-${idx}`} src={url} alt={`Flyer ${idx + 1}`} className="w-full rounded-2xl border border-[#E4DCD2] bg-[#F6F1EA]" />
              ))}
              <button
                type="button"
                onClick={handleFlyerClick}
                disabled={uploadingFlyer}
                className="w-full rounded-2xl border border-dashed border-[#E4DCD2] bg-white p-4 flex items-center justify-center gap-2 text-sm text-[#6F6A63] hover:bg-[#F6F1EA] disabled:opacity-50 transition-colors"
              >
                {uploadingFlyer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                Add another flyer
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleFlyerClick}
              disabled={uploadingFlyer}
              className="w-full rounded-2xl border border-[#E4DCD2] bg-white p-5 flex items-center gap-4 text-left hover:bg-[#F6F1EA] disabled:opacity-50 transition-colors"
            >
              <div className="w-16 h-16 rounded-full bg-[#1A1A2E]/10 overflow-hidden shrink-0 flex items-center justify-center">
                {uploadingFlyer ? <Loader2 className="w-7 h-7 text-[#6F6A63] animate-spin" /> : <Camera className="w-7 h-7 text-[#6F6A63]" />}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1A1A2E]">Open House Flyers</p>
                <p className="text-xs text-[#6F6A63] mt-1">Take photos to keep a record</p>
              </div>
            </button>
          )}
        </section>
      </main>

      {parsing ? (
        <div className="fixed inset-0 z-40 bg-[#F6F1EA]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-4 px-6 text-center">
          <Loader2 className="w-10 h-10 text-[#1A1A2E] animate-spin" />
          <p className="text-[#1A1A2E] font-semibold">Parsing house info…</p>
          <p className="text-sm text-[#6F6A63]">Reading details from your business card and flyers.</p>
        </div>
      ) : null}

      {parsedInfo ? (
        <div className="fixed inset-0 z-40 bg-[#F6F1EA] flex flex-col">
          <header className="px-5 pt-6 pb-3 border-b border-[#E4DCD2]">
            <div className="flex items-center justify-between">
              <HapstrLogo to="/buyer-open-house" height={28} variant="ink" />
              <button
                type="button"
                onClick={() => setParsedInfo(null)}
                className="text-xs text-[#6F6A63] hover:text-[#1A1A2E]"
              >
                Back
              </button>
            </div>
            <div className="text-center mt-3">
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#1A1A2E] font-semibold">Confirm house details</p>
              <h1 className="text-lg font-semibold mt-1">Review before capturing</h1>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto px-4 py-5 max-w-md mx-auto w-full space-y-3">
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <p className="text-xs text-[#6F6A63]">
                We pulled these details from your photos. You can start capturing now — nothing is saved yet.
              </p>
            </div>
            <DetailRow label="Title" value={parsedInfo.title} />
            <DetailRow label="Address" value={parsedInfo.address} />
            <DetailRow label="Price" value={parsedInfo.price} />
            <DetailRow label="Beds" value={parsedInfo.beds} />
            <DetailRow label="Baths" value={parsedInfo.baths} />
            <DetailRow label="Sq Ft" value={parsedInfo.sqft} />
            <DetailRow label="Property Type" value={parsedInfo.property_type} />
            <DetailRow label="Year Built" value={parsedInfo.year_built} />
            {parsedInfo.description ? (
              <div className="rounded-2xl border border-[#E4DCD2] bg-white p-3">
                <p className="text-[11px] uppercase tracking-wider text-[#8A847C] mb-1">Description</p>
                <p className="text-sm text-[#1A1A2E]/85 whitespace-pre-wrap">{parsedInfo.description}</p>
              </div>
            ) : null}
            <div className="pt-2">
              <p className="text-[11px] uppercase tracking-wider text-[#8A847C] mb-2">Listing Agent</p>
              <DetailRow label="Name" value={parsedInfo.realtor_name} />
              <DetailRow label="Phone" value={parsedInfo.realtor_phone} />
              <DetailRow label="Email" value={parsedInfo.realtor_email} />
              <DetailRow label="License" value={parsedInfo.realtor_license_info} />
            </div>
          </main>

          <div className="border-t border-[#E4DCD2] bg-white/95 backdrop-blur-md">
            <div className="max-w-md mx-auto px-4 py-3">
              <button
                type="button"
                onClick={startCapturing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] font-semibold py-3.5"
              >
                Start capturing photos & videos
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="fixed bottom-0 inset-x-0 z-30 border-t border-[#E4DCD2] bg-white/95 backdrop-blur-md">
        <div className="max-w-md mx-auto px-4 py-3 space-y-2">
          {infoAlreadyPopulated ? (
            <button
              type="button"
              onClick={startCapturing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] font-semibold py-3.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              Continue to photos & videos
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={parsing || (!hasCard && !hasFlyers)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] font-semibold py-3.5 disabled:opacity-50"
            >
              {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {hasCard || hasFlyers ? 'Parse house info & continue' : 'Confirm & start capturing'}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onContinue()}
            disabled={parsing}
            className="w-full text-center text-sm text-[#6F6A63] hover:text-[#1A1A2E] font-medium py-1 disabled:opacity-50 transition-colors"
          >
            Skip — start taking pictures
          </button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#E4DCD2] bg-white px-3 py-2.5">
      <span className="text-[11px] uppercase tracking-wider text-[#8A847C] shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-[#1A1A2E] text-right break-words">{String(value)}</span>
    </div>
  );
}