import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Register() {
  const { register, verifyOtp, resendOtp, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '', full_name: '' });
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState('register'); // register | verify
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await register({ email: form.email, password: form.password, full_name: form.full_name });
      setStep('verify');
      setInfo('We sent a 6-digit code to your email. Enter it below to finish signup.');
    } catch (err) {
      const msg = err.message || 'Registration failed';
      // Account may already exist but still need verification
      if (/already|exist|registered|verify/i.test(msg)) {
        setStep('verify');
        setInfo('Enter the verification code from your email, or resend a new one.');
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
      await verifyOtp(form.email, otpCode.trim());
      await login(form.email, form.password);
      navigate('/onboarding');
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
      await resendOtp(form.email);
      setInfo('A new verification code was sent to your email.');
    } catch (err) {
      setError(err.message || 'Could not resend code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-soft flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link to="/" className="font-display text-2xl font-bold text-ink">
            Referral<span className="text-teal">Platform</span>
          </Link>
          <p className="text-sm text-ink/60 mt-2">
            {step === 'verify' ? 'Verify your email' : 'Create your agent account'}
          </p>
        </div>

        <div className="bg-paper rounded-2xl border border-ink/8 p-8 shadow-sm">
          {step === 'register' ? (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-ink/70">Full Name</label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Jane Smith"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-ink/70">Email</label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@brokerage.com"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-ink/70">Password</label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 8 characters"
                  className="mt-1"
                  required
                  minLength={8}
                />
              </div>
              {error && <p className="text-sm text-red-600">{error}</p>}
              <Button type="submit" variant="teal" className="w-full" disabled={loading}>
                {loading ? 'Creating account...' : 'Create account'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4">
              <p className="text-sm text-ink/60">
                Code sent to <span className="font-medium text-ink">{form.email}</span>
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
                {loading ? 'Verifying...' : 'Verify & continue'}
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
                  setStep('register');
                  setOtpCode('');
                  setError('');
                  setInfo('');
                }}
                className="w-full text-sm text-ink/50 hover:underline"
              >
                Back
              </button>
            </form>
          )}
          <p className="text-center text-sm text-ink/50 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-teal font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
