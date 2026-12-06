import { useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { recordInteraction } from '@/lib/trafficTracking';
import { track } from '@/lib/analytics';
import { enrollEmailDrip } from '@/lib/emailDrip';
import { DEMO_OPEN_HOUSE_PATH } from '@/lib/openHouseCtaTracking';

/**
 * Low-friction email capture for the "We'll think about it" soft-no page.
 * Does not require account creation.
 */
export default function SoftNoEmailCapture() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | saving | done | error
  const [message, setMessage] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    const trimmed = String(email || '').trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setStatus('error');
      setMessage('Enter a valid email.');
      return;
    }
    setStatus('saving');
    setMessage('');
    try {
      recordInteraction('soft_no_email_submit', { path: '/well-think-about-it' });
      track('soft_no_email_submit', { path: '/well-think-about-it' });
      const lead = await base44.entities.BuyerLead.create({
        email: trimmed,
        lead_name: trimmed.split('@')[0] || 'Soft-no lead',
        first_touch_source: 'Other',
        last_touch_source: 'Other',
        conversion_source: 'well_think_about_it',
        traffic_source: 'well_think_about_it',
        auth_method: 'Unknown',
        status: 'New',
      });
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      await enrollEmailDrip({
        email: trimmed,
        sequence: 'soft_no',
        reopenUrl: origin ? `${origin}${DEMO_OPEN_HOUSE_PATH}` : DEMO_OPEN_HOUSE_PATH,
        buyerLeadId: lead?.id,
        sourcePath: '/well-think-about-it',
      }).catch(() => null);
      setStatus('done');
      setMessage("Thanks — we'll follow up with a short demo link.");
      setEmail('');
    } catch (err) {
      console.error('Soft-no email capture failed', err);
      setStatus('error');
      setMessage(err?.message || 'Could not save. Please try again.');
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto rounded-2xl border border-black/10 bg-white/90 shadow-sm p-5 md:p-6">
      <p className="text-sm font-semibold text-slate-900">Not ready yet? Leave your email.</p>
      <p className="text-sm text-slate-600 mt-1">
        No account needed — we&apos;ll send a one-click sample open house when you want another look.
      </p>
      <form onSubmit={onSubmit} className="mt-4 flex flex-col sm:flex-row gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-rose-200"
          disabled={status === 'saving' || status === 'done'}
        />
        <button
          type="submit"
          disabled={status === 'saving' || status === 'done'}
          className="rounded-xl bg-slate-900 text-white text-sm font-semibold px-4 py-2.5 hover:bg-slate-800 disabled:opacity-60"
        >
          {status === 'saving' ? 'Saving…' : status === 'done' ? 'Saved' : 'Remind me'}
        </button>
      </form>
      {message ? (
        <p className={`mt-2 text-xs ${status === 'error' ? 'text-rose-600' : 'text-emerald-700'}`}>
          {message}
        </p>
      ) : null}
      {status === 'done' ? (
        <p className="mt-3 text-sm text-slate-600">
          Or{' '}
          <Link
            to={DEMO_OPEN_HOUSE_PATH}
            onClick={() => {
              try {
                recordInteraction('soft_no_sample_cta', { path: '/well-think-about-it' });
                track('soft_no_sample_cta', { path: '/well-think-about-it' });
              } catch { /* ignore */ }
            }}
            className="font-semibold text-slate-900 underline underline-offset-2 hover:text-rose-700"
          >
            try a sample open house
          </Link>
          {' '}now — no signup needed.
        </p>
      ) : (
        <p className="mt-3 text-xs text-slate-500">
          <Link
            to="/buyer-open-house"
            onClick={() => {
              try {
                recordInteraction('soft_no_back_buyer', { path: '/well-think-about-it' });
              } catch { /* ignore */ }
            }}
            className="font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900"
          >
            ← Back to HapSTR
          </Link>
        </p>
      )}
    </div>
  );
}
