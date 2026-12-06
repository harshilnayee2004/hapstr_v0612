import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

export default function ConsentGate({ showcase, onAccept }) {
  const [checked, setChecked] = useState(false);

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
            Exclusive 3D Property Tour
          </p>
        </div>

        {/* Consent card */}
        <div className="bg-card border border-border/60 rounded-2xl p-5 mb-5 space-y-4">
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
              . Your visit data, interaction patterns, and contact details may be collected to provide personalized property insights and connect you with the listing agent.
            </span>
          </label>
        </div>

        <button
          onClick={() => checked && onAccept()}
          disabled={!checked}
          className={`w-full py-3 rounded-xl font-semibold text-sm transition-all ${
            checked
              ? 'bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/20'
              : 'bg-secondary text-muted-foreground cursor-not-allowed'
          }`}
        >
          Continue to Property Tour →
        </button>

        <p className="text-center text-xs text-muted-foreground mt-4">
          Powered by AI — 3D Property Intelligence
        </p>
      </div>
    </div>
  );
}