import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_INPUTS,
  DOWN_PAYMENT_PRESETS,
  LOAN_TERMS,
  computeBuyingCost,
  estimateMonthlyInsurance,
  formatCurrency,
} from '@/lib/buyingCostCalc';
import useAnimatedNumber, { prefersReducedMotion } from './useAnimatedNumber';
import { Field, Section, Segmented } from './fields';

/** Distinct, calm hues for the split bar (no purple). */
const COLORS = {
  pi: '#1A1A2E',
  tax: '#C2703D',
  ins: '#B8862B',
  pmi: '#A64B5B',
  hoa: '#5B8A72',
  maint: '#3E7CA6',
  pm: '#7A8B99',
  util: '#8A9A4B',
};

/**
 * How far a sticky bottom bar must sit above the scroll edge to clear a fixed bottom tab bar (phones).
 * Sticky offsets are measured inside the scroller's own bottom padding, so that padding is subtracted.
 */
function useBottomChrome(ref) {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    const measure = () => {
      const bar = document.querySelector('.hs-tabbar, nav.safe-area-pb');
      const shown = bar && getComputedStyle(bar).display !== 'none' && getComputedStyle(bar).position === 'fixed';
      if (!shown) { setOffset(0); return; }
      let sc = ref.current?.parentElement;
      while (sc && !['auto', 'scroll'].includes(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
      const pad = sc ? parseFloat(getComputedStyle(sc).paddingBottom) || 0 : 0;
      setOffset(Math.max(0, Math.round(bar.getBoundingClientRect().height - pad)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref]);
  return offset;
}

/** true while `ref`'s element is on screen. */
function useOnScreen(ref) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setOn(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

function Row({ dot, label, sub, value, share, strong }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <span className="flex min-w-0 items-start gap-2.5">
        {dot ? <span aria-hidden className="mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} /> : null}
        <span className="min-w-0">
          <span className={`block text-sm/[1.5] ${strong ? 'font-semibold' : ''} text-[#1A1A2E]`}>{label}</span>
          {sub ? <span className="block text-xs/[1.5] text-[#5B6577]">{sub}</span> : null}
        </span>
      </span>
      <span className="flex shrink-0 items-baseline gap-2">
        {share != null ? <span className="w-9 text-right text-xs/[1.5] tabular-nums text-[#5B6577]">{share}%</span> : null}
        <span className={`w-20 text-right text-sm/[1.5] tabular-nums ${strong ? 'font-semibold' : 'font-medium'} text-[#1A1A2E]`}>{value}</span>
      </span>
    </li>
  );
}

/**
 * The buyer Affordability calculator (page version).
 * Same maths as BuyingCostCalculator (computeBuyingCost); this file is layout and UX only.
 * Props mirror BuyingCostCalculator so the page wiring is unchanged.
 */
export default function AffordabilityCalculator({ initialHomePrice = null, initialPropertyTaxRate = null }) {
  const [inputs, setInputs] = useState(() => {
    const base = { ...DEFAULT_INPUTS };
    if (initialHomePrice != null) {
      base.homePrice = initialHomePrice;
      base.homeInsurance = estimateMonthlyInsurance(initialHomePrice);
    }
    if (initialPropertyTaxRate != null && Number(initialPropertyTaxRate) > 0) {
      base.propertyTaxRate = Number(Number(initialPropertyTaxRate).toFixed(3));
    }
    return base;
  });

  useEffect(() => {
    if (initialHomePrice == null) return;
    setInputs((prev) => ({
      ...prev,
      homePrice: initialHomePrice,
      homeInsurance: estimateMonthlyInsurance(initialHomePrice),
      ...(initialPropertyTaxRate != null && Number(initialPropertyTaxRate) > 0
        ? { propertyTaxRate: Number(Number(initialPropertyTaxRate).toFixed(3)) }
        : {}),
    }));
  }, [initialHomePrice, initialPropertyTaxRate]);

  const update = (patch) => setInputs((prev) => ({ ...prev, ...patch }));
  const setDownPct = (pct) => update({ downPaymentPct: Math.min(100, Math.max(0, Number(pct) || 0)) });
  const setDownDollars = (dollars) => {
    const d = Math.max(0, Number(dollars) || 0);
    const pct = inputs.homePrice > 0 ? (d / inputs.homePrice) * 100 : 0;
    update({ downPaymentPct: Math.min(100, pct) });
  };

  const result = useMemo(() => computeBuyingCost(inputs), [inputs]);
  const downDollars = Math.round(result.downPayment);
  const hasPrice = Number(inputs.homePrice) > 0;
  const total = useAnimatedNumber(result.monthlyTotal);
  const cash = useAnimatedNumber(result.cashToClose);

  const parts = [
    { key: 'pi', label: 'Principal & interest', value: result.monthlyPI },
    { key: 'tax', label: 'Property tax', value: result.monthlyTax },
    { key: 'ins', label: 'Home insurance', value: result.monthlyInsurance },
    { key: 'pmi', label: 'Mortgage insurance (PMI)', value: result.monthlyPMI, zeroNote: inputs.downPaymentPct >= 20 ? 'Not needed with 20% or more down' : null },
    { key: 'hoa', label: 'HOA fees', value: result.monthlyHOA },
    { key: 'maint', label: 'Repairs reserve', value: result.monthlyMaintenance },
    { key: 'pm', label: 'Property management', value: result.monthlyPropertyManagement },
    { key: 'util', label: 'Utilities & other', value: result.utilitiesTotal },
  ];
  const active = parts.filter((p) => p.value > 0.5);
  const hidden = parts.filter((p) => p.value <= 0.5);
  const sum = active.reduce((s, p) => s + p.value, 0) || 1;
  const share = (v) => Math.round((v / sum) * 100);
  const [showAll, setShowAll] = useState(false);

  const summaryRef = useRef(null);
  const summaryOnScreen = useOnScreen(summaryRef);
  const chrome = useBottomChrome(summaryRef);
  const goToSummary = () => summaryRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

  const utilitiesLine = result.utilitiesTotal > 0 ? `${formatCurrency(result.utilitiesTotal)}/mo` : 'None added';
  const barLabel = active.map((p) => `${p.label} ${share(p.value)}%`).join(', ');

  return (
    <>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:gap-x-8">
      {/* 1. The basics */}
      <Section title="The home and the loan" className="xl:col-start-1 xl:row-start-1">
        <div className="space-y-5">
          <Field
            label="Home price"
            prefix="$"
            kind="money"
            value={inputs.homePrice}
            onChange={(v) => update({ homePrice: v })}
            error={hasPrice ? null : 'Enter a home price to see your monthly cost.'}
          />

          <div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Down payment" hint="in %" suffix="%" max={100} value={inputs.downPaymentPct} onChange={(v) => setDownPct(v === '' ? 0 : v)} />
              <Field label="Or in dollars" prefix="$" kind="money" value={downDollars || ''} onChange={setDownDollars} />
            </div>
            <div className="mt-3">
              <Segmented
                label="Quick picks"
                value={DOWN_PAYMENT_PRESETS.includes(inputs.downPaymentPct) ? inputs.downPaymentPct : null}
                onChange={setDownPct}
                options={DOWN_PAYMENT_PRESETS.map((p) => ({ value: p, label: `${p}%` }))}
              />
            </div>
            <p className="mt-2 text-xs/[1.5] text-[#5B6577]">
              {inputs.downPaymentPct >= 20
                ? 'At 20% or more down, you skip mortgage insurance.'
                : `Under 20% down adds mortgage insurance, about ${formatCurrency(result.monthlyPMI)}/mo.`}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mortgage rate" suffix="%" value={inputs.mortgageRate} onChange={(v) => update({ mortgageRate: v })} />
            <Segmented
              label="Loan length"
              value={inputs.loanTermMonths}
              onChange={(v) => update({ loanTermMonths: v })}
              options={LOAN_TERMS.map((t) => ({ value: t.months, label: `${t.id} yrs` }))}
            />
          </div>

          <Field
            label="Closing costs"
            hint="% of price"
            suffix="%"
            value={inputs.closingCostPct}
            onChange={(v) => update({ closingCostPct: v })}
            helper="Usually 2% to 5% of the price."
          />
        </div>
      </Section>

      {/* 2. Result: right column on desktop, inline on smaller screens */}
      <aside
        ref={summaryRef}
        aria-label="Your monthly cost"
        className="ds-enter self-start rounded-2xl border border-[#E4DCD2] bg-white p-5 shadow-[0_1px_2px_rgba(26,26,46,0.06)] sm:p-6 xl:sticky xl:top-6 xl:max-h-[calc(100vh-3rem)] xl:overflow-y-auto xl:col-start-2 xl:row-span-2 xl:row-start-1"
        style={{ '--ds-i': 1 }}
      >
        <p className="text-sm/[1.5] font-semibold text-[#5B6577]">Your monthly cost</p>
        {hasPrice ? (
          <>
            <p className="relative mt-1 text-[40px]/[1.2] font-semibold tracking-tight tabular-nums text-[#1A1A2E]">
              <span aria-hidden>{formatCurrency(total)}</span>
              <span className="sr-only">{formatCurrency(result.monthlyTotal)}</span>
              <span className="ml-1 text-base/[1.5] font-medium text-[#5B6577]">/mo</span>
            </p>
            <p className="mt-1 text-sm/[1.5] text-[#5B6577]">On a {formatCurrency(result.loanAmount)} loan.</p>

            <div role="img" aria-label={`Monthly cost split: ${barLabel}`} className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-[#F3EEE6]">
              {active.map((p) => (
                <span
                  key={p.key}
                  className="h-full min-w-1 transition-[flex-grow] duration-300 ease-out motion-reduce:transition-none"
                  style={{ flexGrow: p.value, flexBasis: 0, background: COLORS[p.key] }}
                />
              ))}
            </div>

            <ul className="mt-3 divide-y divide-[#E4DCD2]/70">
              {active.map((p) => (
                <Row key={p.key} dot={COLORS[p.key]} label={p.label} value={formatCurrency(p.value)} share={share(p.value)} />
              ))}
              {showAll
                ? hidden.map((p) => (
                    <Row key={p.key} dot={COLORS[p.key]} label={p.label} sub={p.zeroNote} value={formatCurrency(0)} />
                  ))
                : null}
            </ul>
            {hidden.length ? (
              <button
                type="button"
                aria-expanded={showAll}
                onClick={() => setShowAll((v) => !v)}
                className="mt-1 min-h-10 rounded-lg text-sm/[1.5] font-semibold text-[#1A1A2E] underline decoration-[#E4DCD2] decoration-2 underline-offset-4 transition-colors duration-200 hover:decoration-[#1A1A2E] motion-reduce:transition-none"
              >
                {showAll ? 'Hide $0 items' : `Show ${hidden.length} more at $0`}
              </button>
            ) : null}

            <div className="mt-5 border-t border-[#E4DCD2] pt-4">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm/[1.5] font-semibold text-[#1A1A2E]">Cash to close</h3>
                <span className="text-base/[1.5] font-semibold tabular-nums text-[#1A1A2E]">{formatCurrency(cash)}</span>
              </div>
              <ul className="mt-1 divide-y divide-[#E4DCD2]/70">
                <Row label="Down payment" value={formatCurrency(result.downPayment)} />
                <Row label="Closing costs" value={formatCurrency(result.closingCosts)} />
              </ul>
            </div>
            <p className="mt-4 text-xs/[1.5] text-[#5B6577]">An estimate. Your lender's numbers will differ.</p>
          </>
        ) : (
          <p className="mt-2 text-sm/[1.5] text-[#5B6577]">Add a home price and your monthly cost shows up here.</p>
        )}
      </aside>

      {/* 3. Fine-tune (optional) */}
      <div className="space-y-6 xl:col-start-1 xl:row-start-2">
        <Section
          collapsible
          defaultOpen
          title="Ongoing costs"
          summary={`Tax ${inputs.propertyTaxRate || 0}% · Insurance ${formatCurrency(inputs.homeInsurance)}/mo · HOA ${formatCurrency(inputs.hoa)}/mo`}
          style={{ '--ds-i': 2 }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Property tax" hint="% of price, per year" suffix="%" value={inputs.propertyTaxRate} onChange={(v) => update({ propertyTaxRate: v })} />
            <Field label="Home insurance" hint="per month" prefix="$" kind="money" value={inputs.homeInsurance} onChange={(v) => update({ homeInsurance: v })} />
            <Field label="HOA fees" hint="per month" prefix="$" kind="money" value={inputs.hoa} onChange={(v) => update({ hoa: v })} />
            <Field
              label="Mortgage insurance rate"
              hint="% per year"
              suffix="%"
              value={inputs.pmiRate}
              onChange={(v) => update({ pmiRate: v })}
              helper={inputs.downPaymentPct >= 20 ? 'Not used with 20% or more down.' : null}
            />
            <Field
              className="sm:col-span-2"
              label="Repairs reserve"
              hint="% of price, per year"
              suffix="%"
              value={inputs.maintenanceReservePct}
              onChange={(v) => update({ maintenanceReservePct: v })}
              helper={`Backup money for repairs, about ${formatCurrency(result.annualMaintenance)} a year.`}
            />
          </div>
          <div className="mt-6 border-t border-[#E4DCD2] pt-5">
            <h3 className="text-base/[1.5] font-semibold text-[#1A1A2E]">Renting it out?</h3>
            <p className="text-sm/[1.5] text-[#5B6577]">Skip this if you will live there.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Monthly rent" prefix="$" kind="money" value={inputs.monthlyRent} onChange={(v) => update({ monthlyRent: v })} />
              <Field label="Management fee" hint="% of rent" suffix="%" max={100} value={inputs.propertyManagementPct} onChange={(v) => update({ propertyManagementPct: v })} />
            </div>
          </div>
        </Section>

        <Section collapsible defaultOpen={false} title="Utilities" summary={utilitiesLine} style={{ '--ds-i': 3 }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Electricity" hint="per month" prefix="$" kind="money" value={inputs.electricity} onChange={(v) => update({ electricity: v })} />
            <Field label="Water" hint="per month" prefix="$" kind="money" value={inputs.water} onChange={(v) => update({ water: v })} />
            <Field label="Gas" hint="per month" prefix="$" kind="money" value={inputs.gas} onChange={(v) => update({ gas: v })} />
            <Field label="Internet" hint="per month" prefix="$" kind="money" value={inputs.internet} onChange={(v) => update({ internet: v })} />
            <Field label="Other" hint="per month" prefix="$" kind="money" value={inputs.otherMonthly} onChange={(v) => update({ otherMonthly: v })} />
          </div>
        </Section>
      </div>
    </div>

      {/* Sticky summary bar: only when the result card is off screen, and not on wide desktops.
          Sibling of the grid (not a grid item) so it can stick across the whole page. */}
      <div
        aria-hidden={summaryOnScreen}
        className={`sticky z-20 -mx-4 border-t border-[#E4DCD2] bg-[#FAF7F2]/95 px-4 pt-3 shadow-[0_-8px_24px_-16px_rgba(26,26,46,0.25)] backdrop-blur-md transition-[transform,opacity] duration-200 motion-reduce:transition-none sm:-mx-6 sm:px-6 xl:hidden ${summaryOnScreen ? 'pointer-events-none translate-y-3 opacity-0' : 'translate-y-0 opacity-100'}`}
        style={{ bottom: chrome, paddingBottom: 12 }}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xl/[1.2] font-semibold tabular-nums text-[#1A1A2E]">
              {formatCurrency(result.monthlyTotal)}<span className="text-sm/[1.5] font-medium text-[#5B6577]"> /mo</span>
            </p>
            <p className="truncate text-xs/[1.5] text-[#5B6577]">Cash to close {formatCurrency(result.cashToClose)}</p>
          </div>
          <button
            type="button"
            tabIndex={summaryOnScreen ? -1 : 0}
            onClick={goToSummary}
            className="min-h-11 shrink-0 rounded-xl bg-[#1A1A2E] px-5 text-sm/[1.5] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-[#2B2B47] active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100"
          >
            See breakdown
          </button>
        </div>
      </div>
    </>
  );
}
