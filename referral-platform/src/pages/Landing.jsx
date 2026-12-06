import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  LineChart,
  Building2,
  Target,
  Home,
  Send,
  Brain,
  UserCheck,
  Handshake,
  BadgeDollarSign,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PublicNav } from '@/components/layout/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useVertical } from '@/lib/verticalContext';

const FLOW = [
  { label: 'Opportunity', icon: Send },
  { label: 'AI Network Search', icon: Brain },
  { label: 'Relationship Path', icon: UserCheck },
  { label: 'Successful Outcome', icon: Handshake },
  { label: 'Referral Reward', icon: BadgeDollarSign },
];

const HOW = [
  'Create an opportunity',
  'AI searches your network first',
  'See the relationship path',
  'Introduce or unlock with credits',
  'Track to a successful outcome',
  'Eligible connectors earn rewards',
];

const START_CHOICES = [
  {
    slug: 'real_estate',
    label: 'Real Estate',
    description: 'Buyer and listing referrals across residential markets.',
    icon: Home,
  },
];

export default function Landing() {
  const { enterDemo } = useAuth();
  const { setVerticalSlug } = useVertical();
  const navigate = useNavigate();

  const startVertical = (slug) => {
    setVerticalSlug(slug);
    navigate('/login');
  };

  const startDemo = (slug) => {
    setVerticalSlug(slug);
    enterDemo();
    navigate('/app/referrals/new');
  };

  return (
    <div className="min-h-screen bg-paper text-ink overflow-x-hidden">
      <header className="relative min-h-[100svh] flex flex-col">
        <div className="absolute inset-0">
          <img
            src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=2400&q=80"
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-ink/75 via-ink/70 to-ink/92" />
          <div
            className="absolute inset-0 opacity-30"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 60% 50% at 70% 20%, rgba(15,118,110,0.55), transparent), radial-gradient(ellipse 40% 40% at 15% 80%, rgba(217,119,6,0.25), transparent)',
            }}
          />
        </div>

        <PublicNav />

        <div className="relative z-10 flex-1 flex flex-col justify-center px-6 md:px-10 pb-16 pt-28">
          <div className="max-w-3xl mx-auto w-full text-center animate-fade-up">
            <p className="font-display text-teal-light text-2xl md:text-3xl font-semibold tracking-tight mb-6">
              Referral Platform
            </p>
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold text-paper leading-[1.05] tracking-tight">
              The Referral Network That Finds the Way In.
            </h1>
            <p className="mt-6 text-base md:text-lg text-paper/75 max-w-xl mx-auto leading-relaxed">
              Choose how you want to start.
            </p>

            <div className="mt-10 max-w-md mx-auto text-left">
              {START_CHOICES.map((choice) => {
                const Icon = choice.icon;
                return (
                  <button
                    key={choice.slug}
                    type="button"
                    onClick={() => startVertical(choice.slug)}
                    className="w-full group flex flex-col gap-3 rounded-2xl border border-paper/20 bg-paper/10 backdrop-blur-md p-5 text-left hover:bg-paper/15 hover:border-teal-light/50 transition-colors"
                  >
                    <div className="h-11 w-11 rounded-xl bg-teal/20 text-teal-light flex items-center justify-center group-hover:bg-teal group-hover:text-paper transition-colors">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-display text-xl font-semibold text-paper flex items-center gap-2">
                        {choice.label}
                        <ArrowRight className="h-4 w-4 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
                      </p>
                      <p className="mt-1 text-sm text-paper/60 leading-snug">{choice.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <p className="mt-6 text-sm text-paper/45">
              Or{' '}
              <Link to="/login" className="text-teal-light hover:underline underline-offset-4">
                sign in
              </Link>{' '}
              with an existing account
            </p>

            <div className="mt-8 pt-6 border-t border-paper/10">
              <button
                type="button"
                onClick={() => startDemo('real_estate')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-light hover:text-paper transition-colors"
              >
                Try demo — no sign-in
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-1 text-xs text-paper/40">
                Or open{' '}
                <Link to="/demo" className="underline underline-offset-4 hover:text-paper">
                  /demo
                </Link>{' '}
                anytime
              </p>
            </div>
          </div>
        </div>
      </header>

      <section className="px-6 md:px-10 py-16 md:py-20 bg-ink text-paper border-t border-paper/5">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 md:gap-0">
            {FLOW.map((step, i) => (
              <div key={step.label} className="flex md:flex-col items-center gap-3 md:gap-2 flex-1">
                <div className="flex items-center gap-3 md:flex-col md:gap-2 w-full md:w-auto">
                  <div className="h-11 w-11 rounded-full bg-paper/10 border border-paper/15 flex items-center justify-center text-teal-light shrink-0">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm font-medium text-paper/90">{step.label}</span>
                </div>
                {i < FLOW.length - 1 && (
                  <div className="hidden md:block h-px flex-1 bg-paper/20 w-full mt-[-1.75rem] mx-2 relative top-[-1.4rem]" />
                )}
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/login"
              className="inline-flex items-center justify-center rounded-lg bg-teal px-5 py-2.5 text-sm font-semibold text-paper hover:bg-teal/90"
            >
              Sign in to production
            </Link>
            <button
              type="button"
              onClick={() => startDemo('real_estate')}
              className="text-sm text-paper/70 hover:text-paper underline underline-offset-4"
            >
              Or try the demo (sample data)
            </button>
          </div>
        </div>
      </section>

      <section className="px-6 md:px-10 py-20 md:py-28 bg-paper">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <div className="animate-fade-up">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-teal mb-3">
              For Referring Pros
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-ink leading-tight">
              Don&rsquo;t let good opportunities slip away.
            </h2>
            <p className="mt-4 text-ink/60 leading-relaxed max-w-md">
              When you can&rsquo;t take a deal or a hire, refer it — and earn when it closes.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                'Refer across real estate or recruiting',
                'Find the right person in your network',
                'Track every introduction',
                'Earn when the outcome succeeds',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-ink/80">
                  <CheckCircle2 className="h-5 w-5 text-teal shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative rounded-2xl overflow-hidden min-h-[320px] lg:min-h-[400px] shadow-xl">
            <img
              src="https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1200&q=80"
              alt="Modern home exterior"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-paper">
              <p className="text-xs uppercase tracking-wider text-teal-light font-semibold">Success-based</p>
              <p className="font-display text-xl font-semibold mt-1">Pay only when you close.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="px-6 md:px-10 py-20 md:py-28 bg-soft">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <div className="relative rounded-2xl overflow-hidden min-h-[320px] lg:min-h-[400px] shadow-xl order-2 lg:order-1">
            <img
              src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=80"
              alt="Luxury interior"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-transparent to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 text-paper">
              <p className="text-xs uppercase tracking-wider text-amber font-semibold">Not another lead mill</p>
              <p className="font-display text-xl font-semibold mt-1">You are not paying for a lead.</p>
            </div>
          </div>
          <div className="order-1 lg:order-2 animate-fade-up">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-amber mb-3">
              For Receiving Pros
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold text-ink leading-tight">
              Get better opportunities, not more leads.
            </h2>
            <p className="mt-4 text-ink/60 leading-relaxed max-w-md">
              AI-matched referrals with clear requirements — and fees only after a successful outcome.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                'AI-matched introductions',
                'Qualified opportunities',
                'Clear success requirements',
                'Performance tracking',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-ink/80">
                  <Target className="h-5 w-5 text-amber shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="px-6 md:px-10 py-20 md:py-28 bg-ink text-paper">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-teal-light mb-3">
              How it works
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-bold leading-tight">
              From introduction to fee — one transparent loop.
            </h2>
          </div>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {HOW.map((step, i) => (
              <li key={step} className="relative">
                <span className="font-display text-4xl font-bold text-teal/40 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="mt-2 text-lg font-medium text-paper/95">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-6 md:px-10 py-20 md:py-24 bg-paper border-t border-ink/5">
        <div className="max-w-3xl mx-auto text-center">
          <Building2 className="h-8 w-8 text-teal mx-auto mb-4" />
          <h2 className="font-display text-3xl md:text-4xl font-bold text-ink">
            Ready to start?
          </h2>
          <p className="mt-4 text-ink/60">Pick your vertical and submit your first referral.</p>
          <div className="mt-8 max-w-sm mx-auto">
            {START_CHOICES.map((choice) => (
              <Button
                key={choice.slug}
                variant="teal"
                size="lg"
                className="gap-2 w-full"
                onClick={() => startVertical(choice.slug)}
              >
                Start with {choice.label} <ArrowRight className="h-4 w-4" />
              </Button>
            ))}
          </div>
          <p className="mt-10 text-xs text-ink/40 flex items-center justify-center gap-2">
            <LineChart className="h-3.5 w-3.5" />
            Success-based referral marketplace · Verified outcomes · Transparent fees
          </p>
        </div>
      </section>

      <footer className="px-6 py-8 bg-soft text-center text-xs text-ink/40">
        © {new Date().getFullYear()} Referral Platform
      </footer>
    </div>
  );
}
