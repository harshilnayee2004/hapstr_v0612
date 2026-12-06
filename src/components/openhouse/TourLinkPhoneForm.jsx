import { useState } from 'react';
import { Loader2, Phone } from 'lucide-react';
import { base44 } from '@/api/base44Client';

export default function TourLinkPhoneForm({ token, albumToken, buyerName = '' }) {
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    if (!token) { setError('Please reopen your tour and try again.'); return; }
    setSent(false);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) { setError('Please enter a valid phone number, including country code.'); return; }
    setSending(true);
    setError('');
    try {
      const normalized = phone.trim().startsWith('+') ? `+${digits}` : digits.length === 10 ? `+1${digits}` : `+${digits}`;
      const path = albumToken ? `/open-house/${token}/album/${albumToken}` : `/open-house/${token}`;
      const { data } = await base44.functions.invoke('openhouse/sendBuyerLink', {
        phone: normalized, link: `${window.location.origin}${path}`, buyer_name: buyerName,
      });
      if (!data?.ok) throw new Error(data?.error || 'Could not send the link. Please try again.');
      setSent(true);
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not send the link. Please try again.');
    } finally { setSending(false); }
  };
  return (
    <form onSubmit={submit} className="mt-6 w-full max-w-sm space-y-3 text-left">
      <label htmlFor="tour-link-phone" className="block text-sm font-medium text-foreground">Phone number</label>
      <div className="relative">
        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <input id="tour-link-phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+1 555 123 4567" value={phone}
          onChange={(event) => { setPhone(event.target.value); setError(''); setSent(false); }} disabled={sending}
          className="h-12 w-full rounded-xl border border-input bg-secondary pl-10 pr-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60" />
      </div>
      <button type="submit" disabled={sending} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground font-semibold disabled:opacity-60">
        {sending && <Loader2 className="h-4 w-4 animate-spin" />}{sending ? 'Sending…' : sent ? 'Text me the link again' : 'Text me the link'}
      </button>
      {sent && <p role="status" className="text-sm text-foreground">Link sent. Check your text messages.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </form>
  );
}