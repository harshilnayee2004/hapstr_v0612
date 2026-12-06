import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import HapstrMoveHero from '@/components/hapstr-move/HapstrMoveHero';
import HapstrMoveIntro from '@/components/hapstr-move/HapstrMoveIntro';
import HapstrMoveProgress from '@/components/hapstr-move/HapstrMoveProgress';
import HapstrMoveCurrentHome from '@/components/hapstr-move/HapstrMoveCurrentHome';
import HapstrMoveFinances from '@/components/hapstr-move/HapstrMoveFinances';
import HapstrMoveGapSummary from '@/components/hapstr-move/HapstrMoveGapSummary';
import HapstrMoveOptions from '@/components/hapstr-move/HapstrMoveOptions';
import HapstrMoveTransition from '@/components/hapstr-move/HapstrMoveTransition';
import HapstrMoveContact from '@/components/hapstr-move/HapstrMoveContact';
import { parseCurrency, monthlyPayment } from '@/lib/hapstrMoveCalc';
import { trackMoveEvent, persistSession } from '@/lib/hapstrMoveSession';

const DEFAULT_DATA = {
  currentLocation: '',
  currentValue: '',
  mortgageBalance: '',
  currentRate: '',
  currentPayment: '',
  downPayment: '',
  newRate: 6.9,
  strategies: [],
  priceMin: 0,
  priceMax: 0,
  comfortablePayment: '',
};

const now = () => new Date().toISOString();

function snapshot(data) {
  const targetPrice = parseCurrency(data.priceMax) || parseCurrency(data.priceMin);
  const loan = Math.max(targetPrice - parseCurrency(data.downPayment), 0);
  const newPayment = monthlyPayment(loan, data.newRate || 6.9);
  const gap = Math.round(newPayment - parseCurrency(data.currentPayment));
  return {
    location: data.currentLocation,
    current_home_value: parseCurrency(data.currentValue),
    mortgage_balance: parseCurrency(data.mortgageBalance),
    current_mortgage_rate: parseFloat(data.currentRate) || 0,
    current_monthly_payment: parseCurrency(data.currentPayment),
    target_location: data.currentLocation,
    target_price_min: parseCurrency(data.priceMin),
    target_price_max: parseCurrency(data.priceMax),
    target_down_payment: parseCurrency(data.downPayment),
    target_monthly_payment: parseCurrency(data.comfortablePayment),
    assumed_new_rate: Number(data.newRate) || 6.9,
    estimated_new_payment: Math.round(newPayment),
    move_gap: gap,
  };
}

/** Map internal step → 4-stage progress (1 Home, 2 Finances, 3 Options, 4 Connect). */
function progressStepFor(step) {
  if (step === 2) return 1;
  if (step === 3 || step === 4) return 2;
  if (step === 5) return 3;
  if (step === 6 || step === 7) return 4;
  return 0;
}

export default function HapstrMove() {
  const [step, setStep] = useState(0); // 0 hero, 1 intro
  const [data, setData] = useState(DEFAULT_DATA);
  const update = (patch) => setData((d) => ({ ...d, ...patch }));

  if (step === 0) {
    return (
      <HapstrMoveHero
        onStart={() => {
          trackMoveEvent('move_calculate_started');
          persistSession({ ...snapshot(data), started_at: now() });
          setStep(1);
        }}
      />
    );
  }

  const progStep = progressStepFor(step);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50">
      <div className="max-w-2xl mx-auto px-6 py-10">
        {progStep > 0 && <HapstrMoveProgress step={progStep} />}

        <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-6 md:p-8">
          {step > 0 && (
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          )}

          {step === 1 && (
            <HapstrMoveIntro
              onStart={() => {
                persistSession({ ...snapshot(data), started_at: now() });
                setStep(2);
              }}
            />
          )}

          {step === 2 && (
            <HapstrMoveCurrentHome
              data={data}
              update={update}
              onNext={() => {
                trackMoveEvent('move_step1_complete');
                persistSession({ ...snapshot(data), step1_completed_at: now() });
                setStep(3);
              }}
              onBack={() => setStep(1)}
            />
          )}

          {step === 3 && (
            <HapstrMoveFinances
              data={data}
              update={update}
              onNext={() => {
                trackMoveEvent('move_step2_complete');
                persistSession({ ...snapshot(data), step2_completed_at: now() });
                setStep(4);
              }}
              onBack={() => setStep(2)}
            />
          )}

          {step === 4 && (
            <HapstrMoveGapSummary
              data={data}
              onNext={() => {
                trackMoveEvent('move_gap_viewed', { move_gap: snapshot(data).move_gap });
                persistSession({ ...snapshot(data), move_gap_viewed_at: now() });
                setStep(5);
              }}
              onBack={() => setStep(3)}
            />
          )}

          {step === 5 && (
            <HapstrMoveOptions
              data={data}
              update={update}
              onNext={() => {
                trackMoveEvent('strategy_selected', { strategies: data.strategies, count: (data.strategies || []).length });
                persistSession({ ...snapshot(data), selected_strategies: data.strategies, strategies_selected_at: now() });
                setStep(6);
              }}
              onBack={() => setStep(4)}
            />
          )}

          {step === 6 && (
            <HapstrMoveTransition
              onContinue={() => {
                trackMoveEvent('homes_viewed');
                persistSession({ ...snapshot(data), homes_viewed_at: now() });
                setStep(7);
              }}
            />
          )}

          {step === 7 && (
            <HapstrMoveContact
              data={data}
              onSave={(contact) => {
                trackMoveEvent('contact_submitted', { move_intent: 'yes' });
                persistSession({
                  ...snapshot(data),
                  selected_strategies: data.strategies,
                  name: contact.name,
                  email: contact.email,
                  phone: contact.phone,
                  move_intent: 'yes',
                  move_intent_at: now(),
                  contact_submitted_at: now(),
                });
              }}
              onBack={() => setStep(6)}
            />
          )}
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Illustrative estimate — not a mortgage quote.
        </p>
      </div>
    </div>
  );
}