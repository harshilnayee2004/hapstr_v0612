import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

export default function OpenHouseMediaModal({ openHouse, showcase, onClose, onUpdated }) {
  const [busy, setBusy] = useState(null);
  const [cardUrl, setCardUrl] = useState(showcase?.business_card_url || '');
  const [flyers, setFlyers] = useState(Array.isArray(openHouse?.flyers) ? openHouse.flyers : []);
  const cardRef = useRef(null);
  const flyerRef = useRef(null);

  const uploadBusinessCard = async (file) => {
    if (!file || !showcase?.id) return;
    setBusy('card');
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (!file_url) throw new Error('Upload failed');
      await base44.entities.Showcase.update(showcase.id, { business_card_url: file_url });
      setCardUrl(file_url);
      onUpdated?.({ ...showcase, business_card_url: file_url }, openHouse);
      toast({ title: 'Business card updated' });
    } catch (err) {
      toast({ title: 'Upload failed', description: err?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
      if (cardRef.current) cardRef.current.value = '';
    }
  };

  const uploadFlyer = async (file) => {
    if (!file || !openHouse?.id) return;
    setBusy('flyer');
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      if (!file_url) throw new Error('Upload failed');
      const next = [...flyers, file_url];
      await base44.entities.OpenHouse.update(openHouse.id, { flyers: next });
      setFlyers(next);
      onUpdated?.(showcase, { ...openHouse, flyers: next });
      toast({ title: 'Flyer added' });
    } catch (err) {
      toast({ title: 'Upload failed', description: err?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
      if (flyerRef.current) flyerRef.current.value = '';
    }
  };

  const removeFlyer = async (idx) => {
    if (!openHouse?.id) return;
    setBusy(`rm-${idx}`);
    try {
      const next = flyers.filter((_, i) => i !== idx);
      await base44.entities.OpenHouse.update(openHouse.id, { flyers: next });
      setFlyers(next);
      onUpdated?.(showcase, { ...openHouse, flyers: next });
      toast({ title: 'Flyer removed' });
    } catch (err) {
      toast({ title: 'Could not remove flyer', description: err?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.72)' }}>
      <div
        className="w-full max-w-lg rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
        style={{ backgroundColor: '#F6F1EA', border: '1px solid #E4DCD2' }}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4DCD2] shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#1A1A2E] font-semibold">Open House Media</p>
            <h2 className="text-base font-semibold text-[#1A1A2E] truncate">{showcase?.title || openHouse?.title || 'Listing'}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-[#8A847C] hover:text-[#1A1A2E] hover:bg-white" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5 space-y-6 overflow-y-auto">
          {/* Business card */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm font-semibold text-[#1A1A2E]">Business card</h3>
                <p className="text-xs text-[#8A847C]">Shown to buyers at the top of the welcome screen.</p>
              </div>
              <button
                type="button"
                onClick={() => cardRef.current?.click()}
                disabled={Boolean(busy)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-950 bg-white disabled:opacity-60"
              >
                {busy === 'card' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                {cardUrl ? 'Replace' : 'Upload'}
              </button>
              <input
                ref={cardRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => uploadBusinessCard(e.target.files?.[0] || null)}
              />
            </div>
            {cardUrl ? (
              <img src={cardUrl} alt="Business card" className="w-full rounded-xl border border-[#E4DCD2] max-h-48 object-contain bg-white" />
            ) : (
              <div className="rounded-xl border border-dashed border-[#E4DCD2] p-6 text-center text-xs text-[#8A847C]">
                No business card yet. Buyers will see your profile photo and contact info instead.
              </div>
            )}
          </section>

          {/* Flyers */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="text-sm font-semibold text-[#1A1A2E]">Flyers</h3>
                <p className="text-xs text-[#8A847C]">Marketing flyers shown below the business card.</p>
              </div>
              <button
                type="button"
                onClick={() => flyerRef.current?.click()}
                disabled={Boolean(busy)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-950 bg-white disabled:opacity-60"
              >
                {busy === 'flyer' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
                Add flyer
              </button>
              <input
                ref={flyerRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => uploadFlyer(e.target.files?.[0] || null)}
              />
            </div>
            {flyers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E4DCD2] p-6 text-center text-xs text-[#8A847C]">
                No flyers yet.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {flyers.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative rounded-xl overflow-hidden border border-[#E4DCD2] bg-white">
                    <img src={url} alt={`Flyer ${idx + 1}`} className="w-full max-h-40 object-contain" />
                    <button
                      type="button"
                      onClick={() => removeFlyer(idx)}
                      disabled={busy === `rm-${idx}`}
                      className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-[#1A1A2E] flex items-center justify-center hover:bg-[#1A1A2E] disabled:opacity-60"
                      aria-label="Remove flyer"
                    >
                      {busy === `rm-${idx}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="px-5 py-3 border-t border-[#E4DCD2] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-[#E4DCD2] bg-white py-2.5 text-sm font-semibold text-[#1A1A2E] hover:bg-[#F6F1EA]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}