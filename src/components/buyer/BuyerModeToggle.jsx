import { useEffect, useState } from 'react';
import { FlaskConical, Building2 } from 'lucide-react';
import { getBuyerMode, setBuyerMode, BUYER_MODE } from '@/lib/buyerDemoMode';

/** Two-button toggle: Demo (mockup data) vs Production (live data). */
export default function BuyerModeToggle() {
  const [mode, setMode] = useState(getBuyerMode());

  useEffect(() => {
    const handler = (e) => setMode(e.detail.mode);
    window.addEventListener('hapstr-buyer-mode-change', handler);
    return () => window.removeEventListener('hapstr-buyer-mode-change', handler);
  }, []);

  const isDemo = mode === BUYER_MODE.DEMO;

  return (
    <div className="inline-flex items-center gap-1">
    <span className="rounded-full px-2 py-1 text-[12px] font-semibold" style={{ background: 'var(--ds-surface-2)', color: 'var(--ds-text-2)' }}>Admin preview</span>
    <div className="inline-flex items-center rounded-full border border-border/60 bg-secondary/30 p-1">
      <button
        type="button"
        onClick={() => setBuyerMode(BUYER_MODE.DEMO)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
          isDemo ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <FlaskConical className="w-3.5 h-3.5" />
        Sample data
      </button>
      <button
        type="button"
        onClick={() => setBuyerMode(BUYER_MODE.PRODUCTION)}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
          !isDemo ? 'bg-primary text-white' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <Building2 className="w-3.5 h-3.5" />
        Live data
      </button>
    </div>
    </div>
  );
}