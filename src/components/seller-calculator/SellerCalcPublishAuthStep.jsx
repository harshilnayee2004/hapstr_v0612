import { useState } from 'react';
import { Loader2, Mail, Phone, ShieldCheck } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import {
  isValidEmail,
  isValidPhone,
  saveFsboListing,
  saveFsboSellerContact,
} from '@/lib/fsboListings';
import { formatCurrency } from '@/lib/sellerAffordabilityCalc';
import { PINK, INK } from './SellerCalcShell';

const inputCls =
  'w-full rounded-xl border border-[#E4DCD2] bg-white px-3 py-2.5 text-sm/[1.5] font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#1A1A2E]/40 focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/10';

/**
 * Gate publish behind email + phone so buyers can reach the seller.
 * Attempts Base44 register when a password is provided; always persists
 * the FSBO listing + contact locally so the flow works without backend.
 */
export default function SellerCalcPublishAuthStep({ listingDraft, market, onPublished }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [authNote, setAuthNote] = useState('');

  const publishLocal = (contact) => {
    const savedContact = saveFsboSellerContact(contact);
    const listing = saveFsboListing({
      ...listingDraft,
      marketId: market?.id || null,
      marketLabel: market?.label || null,
      seller: savedContact,
      publishedAt: new Date().toISOString(),
    });
    onPublished({ listing, contact: savedContact, authNote });
  };

  const handlePost = async (e) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(email)) {
      setError('Enter a valid email so buyers can reach you.');
      return;
    }
    if (!isValidPhone(phone)) {
      setError('Enter a valid phone number (at least 10 digits).');
      return;
    }

    setLoading(true);
    try {
      if (password.trim().length >= 6) {
        try {
          await base44.auth.register({ email: email.trim(), password });
          setAuthNote('Check your email for a verification code to finish creating your account.');
          setOtpMode(true);
          setLoading(false);
          return;
        } catch (err) {
          // Account may already exist — continue with contact publish.
          setAuthNote(err?.message || 'Account signup skipped; listing will still go live with your contact info.');
        }
      }

      publishLocal({ name, email, phone });
    } catch (err) {
      setError(err?.message || 'Could not publish. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndPublish = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (otpCode.trim()) {
        try {
          const result = await base44.auth.verifyOtp({ email: email.trim(), otpCode: otpCode.trim() });
          if (result?.access_token) {
            base44.auth.setToken(result.access_token);
          }
          setAuthNote('Account verified. Your listing is live.');
        } catch (err) {
          setError(err?.message || 'Invalid verification code.');
          setLoading(false);
          return;
        }
      }
      publishLocal({ name, email, phone });
    } catch (err) {
      setError(err?.message || 'Could not finish publishing.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Sign in so buyers can reach you
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          You’re about to post{' '}
          <span className="font-semibold text-slate-800">{listingDraft.address}</span> at{' '}
          <span className="font-semibold text-slate-800">
            {formatCurrency(listingDraft.askingPrice)}
          </span>
          . Email and phone are required — that’s how buyers contact you.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-2xl border border-[#E4DCD2] bg-[#FAF7F2]/80 p-5">
          <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Listing summary
          </p>
          <p className="mt-2 text-xl/[1.2] font-semibold text-slate-900">{listingDraft.address}</p>
          <p className="mt-1 text-xl/[1.2] font-semibold tabular-nums" style={{ color: PINK }}>
            {formatCurrency(listingDraft.askingPrice)}
          </p>
          <p className="mt-3 text-sm/[1.5] text-[#5B6577]">
            {listingDraft.beds} bed · {listingDraft.baths} bath
            {listingDraft.sqft ? ` · ${listingDraft.sqft.toLocaleString()} sq ft` : ''}
          </p>
          {listingDraft.concessionNote ? (
            <p className="mt-4 rounded-xl bg-white px-3 py-2 text-xs/[1.5] text-slate-600">
              {listingDraft.concessionNote}
            </p>
          ) : null}
        </div>

        {!otpMode ? (
          <form onSubmit={handlePost} className="space-y-4 rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-6">
            <div className="flex items-start gap-2 rounded-2xl bg-rose-50/80 px-3 py-2.5 text-xs/[1.5] text-rose-800">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Buyers will see your email and phone on the listing so they can reach out directly.
            </div>

            <label className="block">
              <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                Name
              </span>
              <input
                className={`${inputCls} mt-1.5`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
            </label>

            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                <Mail className="h-3.5 w-3.5" /> Email
              </span>
              <input
                type="email"
                required
                className={`${inputCls} mt-1.5`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </label>

            <label className="block">
              <span className="inline-flex items-center gap-1.5 text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                <Phone className="h-3.5 w-3.5" /> Phone
              </span>
              <input
                type="tel"
                required
                className={`${inputCls} mt-1.5`}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                autoComplete="tel"
              />
            </label>

            <label className="block">
              <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                Password (optional — creates a HapSTR account)
              </span>
              <input
                type="password"
                className={`${inputCls} mt-1.5`}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                minLength={password ? 6 : undefined}
              />
            </label>

            {error ? <p className="text-sm/[1.5] font-medium text-rose-600">{error}</p> : null}
            {authNote && !otpMode ? (
              <p className="text-xs/[1.5] text-[#5B6577]">{authNote}</p>
            ) : null}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:opacity-60"
              style={{ background: INK }}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Post my listing
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleVerifyAndPublish}
            className="space-y-4 rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-6"
          >
            <p className="text-sm/[1.5] text-slate-600">
              We sent a code to <span className="font-semibold text-slate-900">{email}</span>. Enter
              it to verify, then we’ll publish your listing with phone{' '}
              <span className="font-semibold text-slate-900">{phone}</span>.
            </p>
            <label className="block">
              <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
                Verification code
              </span>
              <input
                className={`${inputCls} mt-1.5 tracking-[0.3em]`}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit code"
                inputMode="numeric"
              />
            </label>
            {error ? <p className="text-sm/[1.5] font-medium text-rose-600">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 disabled:opacity-60"
                style={{ background: INK }}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Verify & publish
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => publishLocal({ name, email, phone })}
                className="rounded-full border border-[#E4DCD2] bg-white px-5 py-3.5 text-sm/[1.5] font-semibold text-slate-600 hover:bg-[#FAF7F2]"
              >
                Skip verify — publish with contact
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
