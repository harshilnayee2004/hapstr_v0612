import { useState } from 'react';
import { Loader2, Phone, User } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import GoogleIcon from '@/components/GoogleIcon';
import { toast } from '@/components/ui/use-toast';
import { clearExplicitLogout } from '@/lib/authSession';

export default function OpenHouseCheckIn({ openHouse, showcase, token, onCheckedIn }) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const title = openHouse?.title || showcase?.title || 'Open House';
  const address = showcase?.address || '';

  const handleGoogle = () => {
    clearExplicitLogout();
    const returnTo = window.location.href;
    base44.auth.loginWithProvider('google', returnTo);
  };

  const handlePhone = async (e) => {
    e.preventDefault();
    setError('');
    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter your first and last name.');
      return;
    }
    if (!phone.trim()) {
      setError('Please enter your phone number.');
      return;
    }
    setSubmitting(true);
    try {
      try {
        await base44.entities.BuyerLead.create({
          lead_name: `${firstName.trim()} ${lastName.trim()}`,
          phone: phone.trim(),
          showcase_id: openHouse?.showcase_id || undefined,
          source: 'QR Code',
          first_touch_source: 'QR Code',
          status: 'New',
          property_viewed: title,
        });
      } catch {
        // Lead capture is best-effort — don't block the check-in.
      }
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      try {
        sessionStorage.setItem(`oh-checkin:${token}`, '1');
        sessionStorage.setItem(`oh-buyer-name:${token}`, fullName);
      } catch {
        // ignore private mode
      }
      onCheckedIn?.(fullName);
    } catch (err) {
      setError(err?.message || 'Could not check in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F1EA] text-[#1A1A2E] flex flex-col">
      <header className="px-5 pt-10 pb-4 text-center">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#1A1A2E] font-semibold">Open House</p>
        <h1 className="text-xl font-semibold mt-1">{title}</h1>
        {address ? <p className="text-sm text-[#6F6A63] mt-0.5">{address}</p> : null}
      </header>

      <main className="flex-1 flex flex-col justify-center px-5 pb-10 max-w-md mx-auto w-full">
        <div className="rounded-3xl border border-[#E4DCD2] bg-white p-6 space-y-5">
          <div className="text-center">
            <h2 className="text-lg font-semibold">Check in to start</h2>
            <p className="text-xs text-[#6F6A63] mt-1">Quick check-in so your agent can follow up. Continue with Google or your phone.</p>
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E4DCD2] bg-white text-[#1A1A2E] text-sm font-semibold hover:bg-[#F6F1EA]"
          >
            <GoogleIcon className="w-5 h-5" />
            Continue with Google
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E4DCD2]" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-[#F6F1EA] px-3 text-[#8A847C]">or</span>
            </div>
          </div>

          {error ? (
            <div className="rounded-xl bg-[#1A1A2E]/5 border border-[#E4DCD2] text-[#6F6A63] text-xs px-3 py-2">{error}</div>
          ) : null}

          <form onSubmit={handlePhone} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" />
                <input
                  type="text"
                  placeholder="First name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F6F1EA] border border-[#E4DCD2] pl-9 pr-3 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40"
                />
              </div>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" />
                <input
                  type="text"
                  placeholder="Last name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full h-11 rounded-xl bg-[#F6F1EA] border border-[#E4DCD2] pl-9 pr-3 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40"
                />
              </div>
            </div>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" />
              <input
                type="tel"
                placeholder="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#F6F1EA] border border-[#E4DCD2] pl-9 pr-3 text-sm text-[#1A1A2E] placeholder:text-[#8A847C] focus:outline-none focus:border-[#1A1A2E]/40"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] hover:bg-[#2A2A3C] text-[#F6F1EA] text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Check in & continue
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}