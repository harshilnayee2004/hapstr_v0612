import { useState } from 'react';
import { AlertCircle, CheckCircle2, Link2, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import AffordabilityCalculator from '@/components/buyer/affordability/AffordabilityCalculator';
import { parseListingPrice } from '@/lib/buyingCostCalc';

export default function Affordability() {
  const [urlInput, setUrlInput] = useState('');
  const [collecting, setCollecting] = useState(false);
  // Inline status for the link box (the toasts below are unchanged): 'idle' | 'ok' | 'nopr' | 'error'
  const [linkStatus, setLinkStatus] = useState('idle');
  const [initialHomePrice, setInitialHomePrice] = useState(null);
  const [initialPropertyTaxRate, setInitialPropertyTaxRate] = useState(null);

  const handleCollect = async () => {
    const url = urlInput.trim();
    if (!url) {
      toast({ title: 'Invalid URL', description: 'Please paste a valid listing link.', variant: 'destructive' });
      return;
    }
    setCollecting(true);
    setLinkStatus('idle');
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
        setLinkStatus('ok');
        toast({ title: 'Listing loaded', description: 'Home price and local tax rate filled in from the listing.' });
      } else {
        setLinkStatus('nopr');
        toast({ title: 'Listing loaded', description: 'Could not detect a price — enter it manually.' });
      }
    } catch {
      setLinkStatus('error');
      toast({ title: 'Could not fetch listing', description: 'Enter the home price manually below.', variant: 'destructive' });
    } finally {
      setCollecting(false);
    }
  };

  const status = {
    ok: { Icon: CheckCircle2, text: 'Price filled in from the listing. Check it below.', cls: 'text-[#0F6B45]' },
    nopr: { Icon: AlertCircle, text: 'We opened the listing but could not find a price. Type it in below.', cls: 'text-[#8A5A00]' },
    error: { Icon: AlertCircle, text: 'We could not read that link. Check it, or type the home price below.', cls: 'text-[#B42318]' },
  }[linkStatus];

  return (
    <div
      className="ds min-h-screen bg-[#FAF7F2] text-base/[1.5] text-[#1A1A2E]"
    >
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        <header className="ds-enter mb-6">
          <h1 className="text-[28px]/[1.2] font-semibold tracking-tight">Affordability</h1>
          <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
            See what a home really costs each month, not just the mortgage.
          </p>
        </header>

        <form
          onSubmit={(e) => { e.preventDefault(); if (!collecting) handleCollect(); }}
          className="ds-enter mb-6 rounded-2xl border border-[#E4DCD2] bg-white p-5 shadow-[0_1px_2px_rgba(26,26,46,0.06)] sm:p-6"
          style={{ '--ds-i': 1 }}
        >
          <label htmlFor="affordability-listing-url" className="block text-sm/[1.5] font-semibold">
            Have a listing? Paste its link <span className="font-medium text-[#5B6577]">(optional)</span>
          </label>
          <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
            <div className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-[#E4DCD2] bg-white px-3.5 transition-[border-color,box-shadow] duration-200 hover:border-[#C9BFB1] focus-within:border-[#1A1A2E] focus-within:ring-4 focus-within:ring-[#1A1A2E]/10 motion-reduce:transition-none">
              <Link2 aria-hidden className="h-4 w-4 shrink-0 text-[#5B6577]" />
              <input
                id="affordability-listing-url"
                type="text"
                inputMode="url"
                enterKeyHint="go"
                autoComplete="off"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                disabled={collecting}
                aria-invalid={linkStatus === 'error' || undefined}
                aria-describedby="affordability-link-note"
                placeholder="Zillow, Realtor.com, Redfin or any listing link"
                className="min-w-0 flex-1 bg-transparent py-3 text-base/[1.5] font-medium text-[#1A1A2E] placeholder:font-normal placeholder:text-[#5B6577] focus:outline-none focus-visible:outline-none disabled:opacity-70"
              />
            </div>
            <button
              type="submit"
              disabled={collecting}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#1A1A2E] px-6 text-sm/[1.5] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-[#2B2B47] active:scale-[0.98] disabled:cursor-wait disabled:bg-[#3A3A52] motion-reduce:transition-none motion-reduce:active:scale-100 sm:min-w-[152px]"
            >
              {collecting ? <Loader2 aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : null}
              {collecting ? 'Loading price…' : 'Load price'}
            </button>
          </div>
          <p id="affordability-link-note" role={linkStatus === 'error' ? 'alert' : 'status'} className={`mt-2 flex items-start gap-1.5 text-xs/[1.5] ${status ? `font-medium ${status.cls}` : 'text-[#5B6577]'}`}>
            {status ? <status.Icon aria-hidden className="mt-[3px] h-3.5 w-3.5 shrink-0" /> : null}
            {collecting ? 'Reading the listing. This can take a few seconds.' : status ? status.text : 'We fill in the home price and the local tax rate. You can still change every number.'}
          </p>
        </form>

        {initialHomePrice ? (
          <AffordabilityCalculator
            initialHomePrice={initialHomePrice}
            initialPropertyTaxRate={initialPropertyTaxRate}
          />
        ) : (
          <AffordabilityCalculator />
        )}
      </div>
    </div>
  );
}
