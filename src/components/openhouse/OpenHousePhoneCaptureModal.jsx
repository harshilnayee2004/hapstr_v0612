import { useState } from 'react';
import { Loader2, MessageCircle, Phone, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

/**
 * Asks the buyer for their phone number so we can text them a link to this
 * open house — that way they can revisit their photos & notes even after
 * closing the browser. Optional (skip anytime).
 *
 * variant:
 *   - 'after_google'  : softer prompt right after Google check-in
 *   - 'after_capture' : prompt after the first photo / note is captured
 */
export default function OpenHousePhoneCaptureModal({
  open,
  token,
  albumToken = null,
  buyerName = '',
  variant = 'after_capture',
  mandatory = false,
  onClose,
  onSubmitted,
}) {
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);

  if (!open) return null;

  const link = albumToken
    ? `${window.location.origin}/open-house/${token}/album/${albumToken}`
    : `${window.location.origin}/open-house/${token}`;

  const isGoogleVariant = variant === 'after_google';
  const isTourCompleteVariant = variant === 'tour_complete';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = phone.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      const res = await base44.functions.invoke('openhouse/sendBuyerLink', {
        phone: trimmed,
        link,
        buyer_name: buyerName || '',
      });
      const data = res?.data || res;
      if (data?.error) throw new Error(data.error);
      toast({
        title: 'Link sent!',
        description: 'Check your text messages for the HapSTR link.',
      });
      onSubmitted?.(trimmed);
    } catch (err) {
      toast({
        title: 'Could not send link',
        description: err?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[#E4DCD2] bg-[#F6F1EA] p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1A1A2E]/10 flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5 text-[#1A1A2E]" />
          </div>
          {!mandatory ? (
            <button
              type="button"
              onClick={onClose}
              className="text-[#8A847C] hover:text-[#1A1A2E]"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          ) : null}
        </div>

        <h2 className="text-lg font-semibold text-[#1A1A2E]">
          {mandatory
            ? "Don't lose this link"
            : isGoogleVariant
              ? 'Want to save this link?'
              : isTourCompleteVariant
                ? "Don't lose this link"
                : "Don't lose your photos & notes"}
        </h2>
        <p className="text-sm text-[#6F6A63] mt-1.5">
          {mandatory
            ? 'Enter your phone number to text this link to yourself and keep discussing this home with your network.'
            : isGoogleVariant
              ? 'We can text you a link to this open house so you can come back anytime — even after you close this browser.'
              : isTourCompleteVariant
                ? "You've finished your tour. Text this link to your phone so you can reopen this home's album and add more photos or notes anytime."
                : 'You just captured your first photo. We can text you a link so you can revisit your notes and photos anytime.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="relative">
            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" />
            <input
              type="tel"
              placeholder="Your phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoFocus
              className="w-full h-12 rounded-xl bg-white border border-[#E4DCD2] pl-9 pr-3 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40"
            />
          </div>
          <button
            type="submit"
            disabled={sending || !phone.trim()}
            className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold disabled:opacity-60"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
            Text me the link
          </button>
          {!mandatory ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full text-center text-xs text-[#8A847C] hover:text-[#6F6A63] py-1"
            >
              Maybe later
            </button>
          ) : null}
        </form>
      </div>
    </div>
  );
}