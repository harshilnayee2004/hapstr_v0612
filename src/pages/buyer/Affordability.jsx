import { useState } from 'react';
import { Calculator, Link2, Loader2, Plus } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import BuyingCostCalculator from '@/components/buyer/BuyingCostCalculator';
import { parseListingPrice } from '@/lib/buyingCostCalc';

export default function Affordability() {
  const [urlInput, setUrlInput] = useState('');
  const [collecting, setCollecting] = useState(false);
  const [initialHomePrice, setInitialHomePrice] = useState(null);
  const [initialPropertyTaxRate, setInitialPropertyTaxRate] = useState(null);

  const handleCollect = async () => {
    const url = urlInput.trim();
    if (!url) {
      toast({ title: 'Invalid URL', description: 'Please paste a valid listing link.', variant: 'destructive' });
      return;
    }
    setCollecting(true);
    try {
      const res = await base44.functions.invoke('fetchListingMeta', { url });
      const meta = res?.data || null;
      const price = parseListingPrice(meta?.price);
      // Derive the actual local property-tax rate from the listing's annual tax
      // figure so the report reflects the home's real jurisdiction, not a default.
      const annualTax = Number(meta?.annual_property_tax) || 0;
      const localRate = price && annualTax > 0
        ? Number(((annualTax / price) * 100).toFixed(3))
        : null;
      setInitialPropertyTaxRate(localRate);
      if (price) {
        setInitialHomePrice(price);
        toast({ title: 'Listing loaded', description: 'Home price and local tax rate filled in from the listing.' });
      } else {
        toast({ title: 'Listing loaded', description: 'Could not detect a price — enter it manually.' });
      }
    } catch {
      toast({ title: 'Could not fetch listing', description: 'Enter the home price manually below.', variant: 'destructive' });
    } finally {
      setCollecting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient gradient backdrop for the frosted-glass effect */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-primary/25 blur-[120px]" />
        <div className="absolute top-1/3 -right-28 h-[26rem] w-[26rem] rounded-full bg-indigo-400/25 blur-[120px]" />
        <div className="absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-fuchsia-300/20 blur-[120px]" />
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
        {/* Header — frosted glass */}
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-white/50 bg-white/55 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] px-5 py-4">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-fuchsia-500 text-white shadow-lg shadow-primary/30">
            <Calculator className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-foreground">Affordability</h1>
            <p className="text-sm text-muted-foreground">The true monthly cost of owning a home — not just the mortgage.</p>
          </div>
        </div>

        {/* URL bar — frosted glass */}
        <div className="rounded-2xl border border-white/50 bg-white/55 backdrop-blur-xl shadow-[0_8px_30px_rgb(0,0,0,0.06)] p-5 space-y-3 mb-6">
          <label htmlFor="affordability-url" className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            Paste a listing URL to auto-fill the home price
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                id="affordability-url"
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!collecting) handleCollect();
                  }
                }}
                placeholder="Paste Zillow, Realtor, Redfin, MLS, or any property URL"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white/60 border border-white/60 rounded-xl text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:bg-white/80 transition-colors"
              />
            </div>
            <button
              type="button"
              onClick={handleCollect}
              disabled={collecting}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-fuchsia-500 text-white text-sm font-semibold shadow-lg shadow-primary/25 hover:brightness-110 disabled:opacity-50 transition"
            >
              {collecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Load price
            </button>
          </div>
        </div>

        {/* Calculator on a frosted-glass surface */}
        <div className="rounded-3xl border border-white/50 bg-white/40 backdrop-blur-2xl shadow-[0_12px_50px_rgb(0,0,0,0.08)] p-4 md:p-6">
          {initialHomePrice ? (
            <BuyingCostCalculator
              initialHomePrice={initialHomePrice}
              initialPropertyTaxRate={initialPropertyTaxRate}
            />
          ) : (
            <BuyingCostCalculator />
          )}
        </div>
      </div>
    </div>
  );
}