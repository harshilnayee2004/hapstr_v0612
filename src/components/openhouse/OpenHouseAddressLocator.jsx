import { useState } from 'react';
import { Loader2, LocateFixed, MapPin, Pencil, Check, X } from 'lucide-react';
import { recordInteraction } from '@/lib/trafficTracking';

/** Build a concise title from a full address string:
 *  "123 Main St, San Francisco, CA 94101, USA" → "123 Main St, San Francisco, CA — Open House" */
function buildTitleFromAddress(addr) {
  const parts = (addr || '').split(',').map((p) => p.trim()).filter(Boolean);
  const head = parts.slice(0, 3).join(', ');
  return head ? `${head} — Open House` : 'Open House';
}

/** Turn a Nominatim `address` object into a human-readable full address. */
function formatAddressFromNominatim(a) {
  if (!a) return '';
  const road = [a.house_number, a.road].filter(Boolean).join(' ');
  const city = a.city || a.town || a.village || a.hamlet || a.suburb || a.neighbourhood || '';
  const state = a.state || a.region || '';
  const zip = a.postcode || '';
  const country = a.country || '';
  return [road, city, state, zip, country].filter(Boolean).join(', ');
}

/**
 * Pop-up that asks for GPS permission, reverse-geocodes the current location to
 * a street address, and saves it (renaming the open house title) so the visitor
 * remembers which home this was later.
 */
export default function OpenHouseAddressLocator({ open, onClose, onSave }) {
  const [stage, setStage] = useState('intro'); // intro | locating | resolved | manual
  const [resolved, setResolved] = useState('');
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState(null);

  if (!open) return null;

  const reset = () => {
    setStage('intro');
    setResolved('');
    setDraft('');
    setEditing(false);
    setError(null);
  };

  const close = () => { reset(); onClose?.(); };

  const requestLocation = () => {
    setStage('locating');
    setError(null);
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setError('Location is not supported on this device. Enter the address manually.');
      setStage('manual');
      recordInteraction('open_house_address_gps_error', { reason: 'unsupported' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=en`,
            { headers: { Accept: 'application/json' } },
          );
          const data = await res.json();
          const addr = formatAddressFromNominatim(data?.address);
          if (!addr) throw new Error('Could not parse address from your location.');
          setResolved(addr);
          setDraft(addr);
          setStage('resolved');
          recordInteraction('open_house_address_autofill', { source: 'gps' });
        } catch (err) {
          setError(err?.message || 'Could not resolve your location to an address.');
          setStage('manual');
          recordInteraction('open_house_address_gps_error', { reason: 'reverse_geocode' });
        }
      },
      (err) => {
        setError(err?.message || 'Location permission denied. Enter the address manually.');
        setStage('manual');
        recordInteraction('open_house_address_gps_error', { reason: 'geolocation', code: err?.code });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const handleSave = () => {
    const addr = (editing ? draft : resolved).trim();
    if (!addr) return;
    onSave?.(addr, buildTitleFromAddress(addr));
    reset();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center" onClick={close}>
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-[#F6F1EA] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="w-11 h-11 rounded-2xl bg-[#1A1A2E]/10 flex items-center justify-center shrink-0">
            <MapPin className="w-5 h-5 text-[#1A1A2E]" />
          </div>
          <button
            type="button"
            onClick={close}
            className="text-[#8A847C] hover:text-[#1A1A2E]"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2 className="text-lg font-semibold text-[#1A1A2E]">Remember this home's address</h2>
        <p className="text-sm text-[#6F6A63] mt-1.5">
          We'll use your current location to set this open house's address — so you remember
          which home this was when you revisit your photos & notes later.
        </p>

        {stage === 'intro' ? (
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={requestLocation}
              className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold"
            >
              <LocateFixed className="w-4 h-4" />
              Use my current location
            </button>
            <button
              type="button"
              onClick={() => { setStage('manual'); setDraft(resolved || ''); }}
              className="w-full text-center text-xs text-[#8A847C] hover:text-[#6F6A63] py-1"
            >
              Enter address manually
            </button>
          </div>
        ) : null}

        {stage === 'locating' ? (
          <div className="mt-5 flex items-center justify-center gap-2 py-6 text-sm text-[#6F6A63]">
            <Loader2 className="w-5 h-5 animate-spin text-[#1A1A2E]" />
            Finding your location…
          </div>
        ) : null}

        {stage === 'resolved' ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-[#E4DCD2] bg-white/[0.03] px-3 py-2.5">
              {editing ? (
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  autoFocus
                  className="w-full bg-transparent text-sm text-[#1A1A2E] focus:outline-none"
                />
              ) : (
                <p className="text-sm text-[#1A1A2E]">{resolved}</p>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSave}
                className="flex-1 h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold"
              >
                <Check className="w-4 h-4" />
                Save address
              </button>
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E4DCD2] px-3 text-sm text-[#6F6A63] hover:bg-white"
                title={editing ? 'Done editing' : 'Edit address'}
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={requestLocation}
              className="w-full text-center text-xs text-[#8A847C] hover:text-[#6F6A63] py-1"
            >
              Try again
            </button>
          </div>
        ) : null}

        {stage === 'manual' ? (
          <div className="mt-4 space-y-3">
            {error ? (
              <p className="text-xs text-[#8A847C]">{error}</p>
            ) : null}
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. 123 Main St, San Francisco, CA"
              autoFocus
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#E4DCD2] rounded-lg text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:ring-1 focus:ring-[#1A1A2E]/30"
            />
            <button
              type="button"
              onClick={handleSave}
              disabled={!draft.trim()}
              className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold disabled:opacity-50"
            >
              <MapPin className="w-4 h-4" />
              Save address
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}