import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function needsEmailVerification(message = '') {
  return /verify your email|verification code|not verified|email before logging/i.test(message);
}

export default function Login() {
  const { login, loginGoogle, enterDemo, enterDemoAs, verifyOtp, resendOtp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState('login'); // login | verify
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await login(email, password);
      navigate('/app');
    } catch (err) {
      const msg = err.message || 'Login failed';
      if (needsEmailVerification(msg)) {
        setStep('verify');
        setInfo('Enter the 6-digit code from your email to verify this account, then we will sign you in.');
        try {
          await resendOtp(email);
          setInfo('We sent a fresh verification code to your email.');
        } catch {
          // keep the prior info if resend fails (code may already be active)
        }
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await verifyOtp(email, otpCode.trim());
      await login(email, password);
      navigate('/app');
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await resendOtp(email);
      setInfo('A new verification code was sent to your email.');
    } catch (err) {
      setError(err.message || 'Could not resend code');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    try {
      await loginGoogle();
      navigate('/app');
    } catch (err) {
      setError(err.message || 'Google login failed');
    }
  };

  const handleDemo = () => {
    enterDemo();
    navigate('/app');
  };

  const handleQuickPersona = (persona) => {
    enterDemoAs(persona);
    navigate('/app');
  };

  return (
    <div className="min-h-screen bg-soft flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="font-display text-2xl font-bold text-ink">
            Referral<span className="text-teal">Platform</span>
          </Link>
          <p className="text-sm text-ink/60 mt-2">
            {step === 'verify' ? 'Verify your email to continue' : 'Production sign-in — live agents & MLS data'}
          </p>
        </div>

        <div className="bg-paper rounded-2xl border border-ink/8 p-8 shadow-sm">
          {step === 'login' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-ink/70">Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@brokerage.com"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-ink/70">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1"
                  required
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" variant="teal" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              <p className="text-sm text-ink/60">
                Code sent to <span className="font-medium text-ink">{email}</span>
              </p>
              <div>
                <label className="text-sm font-medium text-ink/70">Verification code</label>
                <Input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit code"
                  className="mt-1 tracking-widest"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  minLength={4}
                  maxLength={8}
                />
              </div>
              {info && <p className="text-sm text-teal">{info}</p>}
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" variant="teal" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify & sign in'}
              </Button>
              <button
                type="button"
                onClick={handleResend}
                disabled={loading}
                className="w-full text-sm text-teal font-medium hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('login');
                  setOtpCode('');
                  setError('');
                  setInfo('');
                }}
                className="w-full text-sm text-ink/50 hover:underline"
              >
                Back to sign in
              </button>
            </form>
          )}

          {step === 'login' && (
            <>
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-ink/10" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="bg-paper px-2 text-ink/40">or</span>
                </div>
              </div>

              <Button variant="outline" className="w-full" onClick={handleGoogle}>
                Continue with Google
              </Button>

              <div className="mt-4 rounded-xl border border-dashed border-teal/35 bg-teal/[0.03] p-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-teal/80 text-center">
                  Quick test login
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="teal"
                    className="w-full"
                    onClick={() => handleQuickPersona('referrer')}
                  >
                    Referrer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-teal/40 text-teal hover:bg-teal/5"
                    onClick={() => handleQuickPersona('receiver')}
                  >
                    Receiver
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full border-ink/20 text-ink/70 hover:bg-ink/5 col-span-2"
                    onClick={() => handleQuickPersona('admin')}
                  >
                    Admin
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full gap-2 border-ink/15 text-ink/60"
                  onClick={handleDemo}
                >
                  <Sparkles className="h-4 w-4" />
                  General demo
                </Button>
                <p className="text-center text-[11px] text-ink/40 leading-relaxed">
                  No email or code. In-memory only — switch roles in the banner to test the full
                  handoff without logging out.
                </p>
              </div>
            </>
          )}

          <p className="text-center text-sm text-ink/50 mt-6">
            No account?{' '}
            <Link to="/register" className="text-teal font-medium hover:underline">
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
