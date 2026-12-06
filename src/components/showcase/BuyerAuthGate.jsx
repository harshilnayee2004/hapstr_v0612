import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { CheckCircle2, Mail, ArrowRight, Loader2, ChevronLeft } from 'lucide-react';
import {
  getConsentUserKey,
  setBuyerConsent,
  setBuyerConsentPending,
} from '@/lib/buyerConsent';
import { track } from '@/lib/analytics';
import { recordRegistrationComplete } from '@/lib/trafficTracking';
import { clearExplicitLogout } from '@/lib/authSession';

// consentOnly=true → user already logged in, just show consent checkbox + continue
export default function BuyerAuthGate({ showcase, onComplete, consentOnly = false }) {
  const [checked, setChecked] = useState(false);
  const [mode, setMode] = useState('choose'); // 'choose' | 'email' | 'otp'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = () => {
    if (!checked) return;
    clearExplicitLogout();
    track('buyer_auth_started', { method: 'google', showcase_id: showcase?.id });
    setBuyerConsentPending();
    base44.auth.loginWithProvider('google', window.location.href);
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    if (!email.includes('@')) { setError('Please enter a valid email.'); return; }
    setError('');
    setLoading(true);
    try {
      try {
        await base44.auth.register({ email, password: Math.random().toString(36).slice(2) + 'A1!' });
      } catch {
        // User exists — fine
      }
      await base44.auth.resendOtp(email);
      track('buyer_auth_started', { method: 'email', showcase_id: showcase?.id });
      setMode('otp');
    } catch {
      setError('Could not send verification code. Please try again.');
    }
    setLoading(false);
  };

  const handleConsentContinue = async () => {
    if (!checked) return;
    const me = await base44.auth.me().catch(() => null);
    track('buyer_consent_given', { showcase_id: showcase?.id });
    setBuyerConsent(getConsentUserKey(me));
    onComplete();
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      clearExplicitLogout();
      const res = await base44.auth.verifyOtp({ email, otpCode: otp });
      base44.auth.setToken(res.access_token);
      await recordRegistrationComplete({ email, method: 'email_otp' });
      setBuyerConsent(email);
      window.location.reload();
    } catch {
      setError('Invalid or expired code. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/20 flex items-center justify-center mb-4">
            <span className="text-2xl font-bold text-primary">H</span>
          </div>
          <h1 className="font-display text-xl font-bold text-foreground text-center">
            {showcase?.title || 'Property Showcase'}
          </h1>
          <p className="text-sm text-muted-foreground mt-1 text-center">
            {consentOnly ? 'Exclusive 3D Property Tour' : 'Sign in to access your exclusive 3D property tour'}
          </p>
        </div>

        {/* Consent checkbox */}
        <div className="bg-card border border-border/60 rounded-2xl p-4 mb-5">
          <label className="flex items-start gap-3 cursor-pointer group">
            <div
              onClick={() => setChecked(c => !c)}
              className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-all ${
                checked ? 'bg-primary border-primary' : 'border-border group-hover:border-primary/50'
              }`}
            >
              {checked && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
            </div>
            <span className="text-xs text-muted-foreground leading-relaxed">
              I agree to the{' '}
              <a href="#" className="text-primary underline underline-offset-2">Privacy Policy</a>
              {' '}and{' '}
              <a href="#" className="text-primary underline underline-offset-2">Terms & Conditions</a>
              . Visit data and contact details may be collected to provide personalized property insights.
            </span>
          </label>
        </div>

        {/* Consent-only mode (already logged in) */}
        {consentOnly && (
          <button
            onClick={handleConsentContinue}
            disabled={!checked}
            className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${
              checked
                ? 'bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/20'
                : 'bg-secondary text-muted-foreground cursor-not-allowed'
            }`}
          >
            Continue to Property Tour →
          </button>
        )}

        {/* Login mode */}
        {!consentOnly && (
          <div className={`space-y-3 transition-all ${!checked ? 'opacity-40 pointer-events-none' : ''}`}>

            {mode === 'choose' && (
              <>
                <button
                  onClick={handleGoogle}
                  className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-white text-gray-800 font-semibold rounded-xl shadow hover:shadow-md transition-all text-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18">
                    <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
                    <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
                    <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
                    <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
                  </svg>
                  Continue with Google
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground">or</span>
                  <div className="flex-1 h-px bg-border" />
                </div>

                <button
                  onClick={() => setMode('email')}
                  className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-secondary border border-border text-foreground font-medium rounded-xl hover:bg-accent transition-all text-sm"
                >
                  <Mail className="w-4 h-4 text-primary" />
                  Continue with Email
                </button>
              </>
            )}

            {mode === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-3">
                <button type="button" onClick={() => { setMode('choose'); setError(''); }}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="w-3.5 h-3.5" /> Back
                </button>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">Email address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full px-4 py-3 bg-card border border-border rounded-xl text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
                {error && <p className="text-xs text-destructive">{error}</p>}
                <button type="submit" disabled={loading || !email}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 transition-all">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><ArrowRight className="w-4 h-4" /> Send Verification Code</>}
                </button>
              </form>
            )}

            {mode === 'otp' && (
              <form onSubmit={handleOtpSubmit} className="space-y-3">
                <button type="button" onClick={() => { setMode('email'); setError(''); setOtp(''); }}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="w-3.5 h-3.5" /> Back
                </button>
                <p className="text-xs text-muted-foreground text-center">
                  We sent a 6-digit code to <span className="text-foreground font-medium">{email}</span>
                </p>
                <input
                  type="text"
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  className="w-full px-4 py-3 bg-card border border-border rounded-xl text-foreground placeholder:text-muted-foreground text-sm text-center tracking-[0.5em] font-mono focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                {error && <p className="text-xs text-destructive text-center">{error}</p>}
                <button type="submit" disabled={loading || otp.length < 6}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary/90 disabled:opacity-50 transition-all">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verify & Enter Tour'}
                </button>
                <button type="button" onClick={() => base44.auth.resendOtp(email)}
                  className="w-full text-xs text-muted-foreground hover:text-primary transition-colors">
                  Resend code
                </button>
              </form>
            )}
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-6">
          Powered by AI — 3D Property Intelligence
        </p>
      </div>
    </div>
  );
}