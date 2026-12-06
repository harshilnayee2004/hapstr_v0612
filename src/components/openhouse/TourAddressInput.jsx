import { useState } from 'react';
import { Loader2, LocateFixed } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function TourAddressInput({ value, onChange, disabled, onLocatingChange }) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [resolved, setResolved] = useState(false);
  const locate = async () => {
    setError(''); setResolved(false);
    if (!navigator.geolocation) { setError('Location is unavailable. Please enter the address manually.'); return; }
    setLocating(true); onLocatingChange(true);
    try {
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }));
      const openHouseToken = window.location.pathname.split('/')[2];
      const { data } = await base44.functions.invoke('resolveTourLocation', {
        latitude: position.coords.latitude, longitude: position.coords.longitude, open_house_token: openHouseToken,
      });
      if (!data.address) throw new Error(data.error || 'No address found. Please enter it manually.');
      onChange(data.address.slice(0, 120)); setResolved(true);
    } catch (err) {
      setError(err.code === 1 ? 'Location permission was denied. Allow location in your browser or enter the address manually.' : err.code === 2 || err.code === 3 ? 'Could not get your location. Try again or enter the address manually.' : err.response?.data?.error || err.message || 'Could not find your address. Please enter it manually.');
    } finally { setLocating(false); onLocatingChange(false); }
  };
  return (
    <div>
      <div className="relative">
        <input id="folder-address" type="text" value={value} disabled={disabled || locating} maxLength={120}
          onChange={e => { onChange(e.target.value); setResolved(false); setError(''); }}
          placeholder="e.g. 128 Palm Ave, San Diego"
          className="w-full rounded-2xl border border-border bg-muted/30 pl-4 pr-14 py-3.5 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none disabled:opacity-60" />
        <button type="button" onClick={locate} disabled={disabled || locating} aria-label="Use my current location" title="Use my current location"
          className="absolute right-1 top-1 bottom-1 w-11 inline-flex items-center justify-center rounded-xl text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60">
          {locating ? <Loader2 className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5" />}
        </button>
      </div>
      <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">{locating ? 'Finding your address…' : resolved ? 'Address found with Google Maps. Confirm or edit it before starting your tour.' : 'Tap the location icon to use your current address, with permission.'}</p>
      {error && <p role="alert" className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}