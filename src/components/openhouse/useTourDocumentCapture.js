import { useRef, useState } from 'react';
import { uploadOpenHousePhoto } from '@/lib/openHouseApi';

export default function useTourDocumentCapture({ openHouseId, album, buyerName, onSaved }) {
  const inputRef = useRef(null);
  const albumRef = useRef(album);
  albumRef.current = album || albumRef.current;
  const [step, setStep] = useState('card');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [flyerCount, setFlyerCount] = useState(0);
  const capture = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || saving) return;
    if (!file.type.startsWith('image/')) { setError('Please choose a photo.'); return; }
    setSaving(true);
    setError('');
    try {
      const photo = await uploadOpenHousePhoto(openHouseId, file, {
        privateAlbum: albumRef.current, buyerName,
        caption: step === 'card' ? 'Business card (front)' : `Flyer ${flyerCount + 1}`,
      });
      albumRef.current = photo._album;
      onSaved(photo);
      if (step === 'card') setStep('flyers');
      else { setFlyerCount((count) => count + 1); setStep('done'); }
    } catch (err) {
      setError(err?.message || 'Could not save this photo. Please try again.');
    } finally { setSaving(false); }
  };
  const reset = (initialStep = 'card', existingFlyerCount = 0) => { setStep(initialStep); setFlyerCount(existingFlyerCount); setError(''); };
  return { inputRef, step, saving, error, capture, reset };
}