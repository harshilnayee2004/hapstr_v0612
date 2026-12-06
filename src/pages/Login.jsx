import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from '@/lib/AuthContext';
import SignInTransition from '@/components/SignInTransition';
import { Link, useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { track } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, Lock, Loader2 } from "lucide-react";
import AuthLayout from "@/components/AuthLayout";
import GoogleIcon from "@/components/GoogleIcon";
import { POST_LOGIN_PATH, savePortalPreference } from '@/lib/portalPreference';
import { recordLoginTraffic } from '@/lib/trafficTracking';
import { clearExplicitLogout, clearStoredAccessTokens } from '@/lib/authSession';
import { saveLoginHandoff } from '@/lib/loginHandoff';
import { safeReturnTo } from "@/lib/authReturnTo";

export default function Login() {
  const [searchParams] = useSearchParams();
  const redirectTo = useMemo(() => {
    // OAuth consent sends ?returnTo= (open-redirect-safe); legacy flows use ?redirect=
    if (searchParams.get('returnTo')) return safeReturnTo();
    const raw = searchParams.get('redirect') || '';
    if (!raw.startsWith('/')) return POST_LOGIN_PATH;
    return raw;
  }, [searchParams]);
  const [area, setArea] = useState(null);
  const isRealtor = area === 'realtor';
  const destination = isRealtor
    ? (redirectTo.startsWith('/app') ? redirectTo : '/app')
    : (redirectTo.startsWith('/my-properties') ? redirectTo : '/my-properties/dashboard');
  const registerHref = useMemo(() => {
    const returnTo = searchParams.get('returnTo');
    return returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register';
  }, [searchParams]);

  const { isAuthenticated, isLoadingAuth, authChecked } = useAuth();
  const [googlePending, setGooglePending] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (authChecked && !isLoadingAuth && isAuthenticated && !loading && !googlePending) {
      window.location.replace(redirectTo);
    }
  }, [authChecked, isLoadingAuth, isAuthenticated, redirectTo, loading, googlePending]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!area || loading || googlePending) return;
    setError("");
    setLoading(true);
    try {
      clearExplicitLogout();
      const result = await base44.auth.loginViaEmailPassword(email.trim(), password);
      if (!result?.access_token) {
        throw new Error('Sign-in did not complete. Please sign in again.');
      }
      base44.auth.setToken(result.access_token);
      const signedInUser = await base44.auth.me();
      if (signedInUser?.email?.trim().toLowerCase() !== email.trim().toLowerCase()) {
        clearStoredAccessTokens();
        throw new Error('The signed-in account does not match this email. Please sign in again.');
      }
      track('auth_login', { method: 'email', area });
      await recordLoginTraffic({ method: 'email' });
      savePortalPreference(signedInUser, area);
      saveLoginHandoff(result.access_token);
      window.location.replace(destination);
    } catch (err) {
      setError(err.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = () => {
    if (!area || loading || googlePending) return;
    setError("");
    setGooglePending(true);
    try {
      clearExplicitLogout();
      track('auth_login_started', { method: 'google', area });
      base44.auth.loginWithProvider("google", destination);
    } catch (err) {
      setGooglePending(false);
      setError(err.message || "Could not start Google sign-in. Please try again.");
    }
  };

  // Keep the form hidden while the Google popup completes and the SDK redirects.
  // A restored session on /login also goes straight to its original destination.
  if (googlePending || isLoadingAuth || !authChecked || isAuthenticated) {
    return <SignInTransition onCancel={googlePending && !isAuthenticated ? () => setGooglePending(false) : undefined} />;
  }

  return (
    <AuthLayout
      light
      tone={area || 'buyer'}
      title={!area ? 'Sign in' : isRealtor ? 'Sign in as a realtor' : 'Sign in as a buyer'}
      subtitle={!area ? 'Choose Buyer or Realtor to enable sign-in.' : isRealtor
        ? 'Your listings, open houses, and buyers.'
        : 'Your saved homes, tours, and notes.'}
      footer={
        <>
          <Link to="/buyer-open-house" className={`font-medium hover:underline ${isRealtor ? 'text-[#F6F1EA]' : 'text-[#1A1A2E]'}`}>
            Back to home page
          </Link>
          <span className={`mx-2 ${isRealtor ? 'text-[#6F6A63]' : 'text-[#C8C2B8]'}`}>·</span>
          Need an account?{" "}
          <Link to={registerHref} className={`font-medium underline underline-offset-2 ${isRealtor ? 'text-[#F6F1EA]' : 'text-[#1A1A2E]'}`}>
            Create one
          </Link>
        </>
      }
    >
      <div className="mb-6">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8A847C]">Log in as</p>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'buyer', label: 'Buyer' },
            { id: 'realtor', label: 'Realtor' },
          ].map((item) => {
            const selected = item.id === area;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                disabled={loading}
                onClick={() => setArea(item.id)}
                className={`h-11 rounded-full text-sm font-medium tracking-wide transition-colors duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  selected
                    ? 'bg-[#1A1A2E] text-[#F6F1EA]'
                    : 'border border-[#E4DCD2] bg-transparent text-[#1A1A2E] hover:bg-[#F6F1EA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <Button
        variant="outline"
        className="w-full h-12 text-sm font-medium mb-6 border-[#E4DCD2] bg-white text-[#1A1A2E] hover:bg-[#F6F1EA]"
        onClick={handleGoogle}
        disabled={!area || loading}
      >
        <GoogleIcon className="w-5 h-5 mr-2" />
        Continue with Google
      </Button>

      <div className="relative mb-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#E4DCD2]" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-3 text-[#8A847C]">or</span>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email" className="text-[#1A1A2E]">Email</Label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              disabled={!area}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-10 h-12 border-[#E4DCD2] bg-white text-[#1A1A2E] placeholder:text-[#8A847C]"
              required
            />
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password" className="text-[#1A1A2E]">Password</Label>
            <Link to="/forgot-password" className="text-xs text-[#6F6A63] hover:text-[#1A1A2E] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A847C]" aria-hidden="true" />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              disabled={!area}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-10 h-12 border-[#E4DCD2] bg-white text-[#1A1A2E] placeholder:text-[#8A847C]"
              required
            />
          </div>
        </div>
        <Button
          type="submit"
          className="w-full h-12 font-medium bg-[#1A1A2E] text-[#F6F1EA] hover:bg-[#2A2A3C]"
          disabled={!area || loading}
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Logging in...
            </>
          ) : (
            "Log in"
          )}
        </Button>
        <p className="text-center text-[11px] text-[#6F6A63] leading-relaxed pt-1">
          By signing in, you agree to the{' '}
          <Link to="/hapstr-privacy-policy.html" className="font-medium text-[#1A1A2E] underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
    </AuthLayout>
  );
}