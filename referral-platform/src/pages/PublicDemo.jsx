import { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';

/**
 * Public no-sign-in entry — demo the product without Base44 login.
 * Visit /demo or /build (aliases). Does NOT open Base44 editor.
 */
export default function PublicDemo() {
  const { enterDemo } = useAuth();
  const { setVerticalSlug } = useVertical();
  const navigate = useNavigate();

  useEffect(() => {
    setVerticalSlug('real_estate');
    enterDemo();
    navigate('/app/referrals/new', { replace: true });
  }, [enterDemo, navigate, setVerticalSlug]);

  return (
    <div className="min-h-[100svh] bg-ink text-paper flex flex-col items-center justify-center px-6">
      <div className="max-w-md w-full text-center animate-fade-up">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-teal/20 text-teal-light flex items-center justify-center mb-6">
          <Sparkles className="h-7 w-7" />
        </div>
        <p className="font-display text-teal-light text-xl font-semibold tracking-tight mb-3">
          Referral Platform
        </p>
        <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight leading-tight">
          Opening demo — no sign-in
        </h1>
        <p className="mt-4 text-paper/65 text-sm leading-relaxed">
          Loading the product with sample data. No Base44 account required.
        </p>
        <Link
          to="/app/referrals/new"
          onClick={() => {
            setVerticalSlug('real_estate');
            enterDemo();
          }}
          className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-teal text-paper px-6 py-3.5 text-sm font-semibold hover:bg-teal/90 transition-colors shadow-sm"
        >
          Enter demo now
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
