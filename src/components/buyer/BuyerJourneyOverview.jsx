import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Search, Camera, Scale, FileSignature } from 'lucide-react';
import JourneyStageCard from '@/components/freestart-landing/JourneyStageCard';

const STAGES = [
  {
    n: 1,
    title: 'Browse homes',
    sub: 'Look through listings and save the ones you like.',
    cta: 'Browse listings',
    to: '/my-properties/collect',
    icon: Search,
    tasks: ['Browse available homes', 'Save favorites', 'Build your shortlist'],
  },
  {
    n: 2,
    title: 'Open houses',
    sub: 'Track homes you are going to — and ones you already toured.',
    cta: 'See open houses',
    to: '/my-properties/open-houses',
    icon: Camera,
    tasks: ['Going to attend', 'Attended tours', 'Photos, notes & flyers'],
  },
  {
    n: 3,
    title: 'Compare',
    sub: 'Line up to 3 homes. Check costs here. AI helps pick the best fit.',
    cta: 'Compare homes',
    to: '/my-properties/compare',
    icon: Scale,
    tasks: ['Up to 3 homes', 'Check monthly costs', 'AI fit from browse, questions & tour media'],
  },
  {
    n: 4,
    title: 'Generate offer',
    sub: 'When you are ready, draft an offer with your agent.',
    cta: 'Generate offer',
    to: '/my-properties/offer',
    icon: FileSignature,
    tasks: ['Pick your favorite', 'Review terms together', 'Share draft with your agent'],
  },
];

function inferStage({ homesSaved = 0, touredInPerson = 0 } = {}) {
  if (homesSaved >= 2 && touredInPerson >= 1) return 3;
  if (homesSaved >= 1 && touredInPerson >= 1) return 2;
  if (homesSaved >= 2) return 3;
  if (homesSaved >= 1) return 2;
  return 1;
}

function readManualStage(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw == null) return null;
    const saved = Number(raw);
    return saved >= 1 && saved <= 4 ? saved : null;
  } catch {
    return null;
  }
}

export default function BuyerJourneyOverview({
  user,
  homesSaved = 0,
  touredInPerson = 0,
}) {
  const storageKey = `hapstr-buyer-journey-stage:${user?.id || user?.email || 'anon'}`;
  const suggested = useMemo(
    () => inferStage({ homesSaved, touredInPerson }),
    [homesSaved, touredInPerson]
  );

  const [currentStage, setCurrentStage] = useState(() => readManualStage(storageKey) ?? suggested);
  const [manual, setManual] = useState(() => readManualStage(storageKey) != null);

  const activeStage = manual ? currentStage : suggested;
  const active = STAGES[activeStage - 1];

  const selectStage = (stage) => {
    setManual(true);
    setCurrentStage(stage);
    try {
      localStorage.setItem(storageKey, String(stage));
    } catch {
      /* Keep selection for this visit when storage is unavailable. */
    }
  };

  return (
    <section
      className="rounded-3xl border border-black/[0.06] bg-white p-5 text-slate-900 shadow-sm shadow-black/[0.02] sm:p-6"
      aria-labelledby="buyer-journey-title"
    >
      <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-slate-500">
        Your path
      </p>
      <h1 id="buyer-journey-title" className="text-[22px] font-bold tracking-tight text-slate-900">
        Home buying, step by step
      </h1>
      <p className="mt-1.5 text-[14px] leading-snug text-slate-500">
        Browse → tour → compare → offer. You&apos;re on step {activeStage}.
      </p>
      <p className="mt-3 text-[13px] font-semibold text-slate-700" aria-live="polite">
        Now: {active.title}
      </p>

      <div className="mt-4">
        <Link
          to={active.to}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 text-[14px] font-bold text-white shadow-sm transition-colors hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          {active.cta}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {STAGES.map(({ n, icon: Icon, tasks, cta, to, ...stage }) => {
          const isActive = activeStage === n;
          const isDone = n < activeStage;

          return (
            <JourneyStageCard
              key={n}
              n={n}
              {...stage}
              cta={cta}
              to={to}
              active={isActive}
              done={isDone}
              showCta={false}
              variant="calm"
            >
              <div
                className={`rounded-2xl border border-black/[0.06] p-3 ${
                  isActive ? 'bg-[#F5F5F7]' : 'bg-white'
                }`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <Icon className={`h-5 w-5 ${isActive ? 'text-slate-700' : 'text-slate-400'}`} />
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <Check className="h-3.5 w-3.5" /> Done
                    </span>
                  ) : isActive ? (
                    <span className="text-[11px] font-semibold text-slate-700">You are here</span>
                  ) : null}
                </div>
                <ul className="space-y-2">
                  {tasks.map((task) => (
                    <li
                      key={task}
                      className={`flex items-start gap-2 text-[12px] ${
                        isActive ? 'text-slate-500' : 'text-slate-500'
                      }`}
                    >
                      <ArrowRight className="mt-0.5 h-3 w-3 shrink-0" />
                      {task}
                    </li>
                  ))}
                </ul>
              </div>
              {!isActive ? (
                <button
                  type="button"
                  onClick={() => selectStage(n)}
                  aria-pressed={false}
                  className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full px-2 py-2 text-[12px] font-medium text-slate-500 underline-offset-2 hover:bg-slate-50 hover:text-slate-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  I&apos;m on this step
                </button>
              ) : (
                <p className="mt-2 text-center text-[12px] font-medium text-slate-500">
                  {manual ? 'You chose this step' : 'Suggested from your activity'}
                </p>
              )}
            </JourneyStageCard>
          );
        })}
      </div>
    </section>
  );
}
