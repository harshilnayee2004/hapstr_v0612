import { useEffect, useMemo, useState } from 'react';
import { Home, Percent, ShieldCheck, Banknote, Building2, Calculator, Wrench, Zap, Droplets, Flame, Wifi, Plus, Briefcase } from 'lucide-react';
import {
  DEFAULT_INPUTS,
  DOWN_PAYMENT_PRESETS,
  LOAN_TERMS,
  computeBuyingCost,
  estimateMonthlyInsurance,
  formatCurrency,
} from '@/lib/buyingCostCalc';

function NumberField({ label, value, onChange, prefix, suffix, step, min = 0, icon: Icon }) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {Icon ? <Icon className="w-3.5 h-3.5" /> : null}
        {label}
      </span>
      <div className="mt-1.5 flex items-center rounded-xl border border-border bg-card px-3 focus-within:ring-2 focus-within:ring-primary/40 transition-shadow">
        {prefix ? <span className="text-sm font-semibold text-muted-foreground">{prefix}</span> : null}
        <input
          type="number"
          inputMode="decimal"
          value={Number.isFinite(value) ? value : ''}
          step={step}
          min={min}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          onFocus={(e) => e.target.select()}
          className="w-full bg-transparent py-2.5 text-sm font-semibold text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {suffix ? <span className="text-sm font-semibold text-muted-foreground">{suffix}</span> : null}
      </div>
    </label>
  );
}

function ResultRow({ label, value, accent }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-foreground/80">{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${accent ? 'text-foreground' : 'text-foreground/90'}`}>
        {value}
      </span>
    </div>
  );
}

function Card({ title, icon: Icon, children }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
      {title ? (
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {Icon ? <Icon className="w-3.5 h-3.5" /> : null}
          {title}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/**
 * Interactive "true cost of owning a home" calculator.
 * Splits one-time purchase costs from monthly recurring costs, includes a
 * maintenance reserve and manual utility fields. Accepts an optional
 * `initialHomePrice` so listing cards can prefill it.
 */
export default function BuyingCostCalculator({ initialHomePrice = null, initialPropertyTaxRate = null }) {
  const [inputs, setInputs] = useState(() => {
    const base = { ...DEFAULT_INPUTS };
    if (initialHomePrice != null) {
      base.homePrice = initialHomePrice;
      // Insurance scales with home value (~0.4%/yr) so the report matches
      // real listing-site estimates instead of a flat $150.
      base.homeInsurance = estimateMonthlyInsurance(initialHomePrice);
    }
    // Use the actual local property-tax rate from the listing when available,
    // instead of the national default (~1.1%/yr).
    if (initialPropertyTaxRate != null && Number(initialPropertyTaxRate) > 0) {
      base.propertyTaxRate = Number(Number(initialPropertyTaxRate).toFixed(3));
    }
    return base;
  });

  // Sync when a new listing price is loaded by the parent (e.g. the Affordability
  // link paste bar). The useState initializer only runs once, so we re-apply here.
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

  const setDownPct = (pct) => {
    const next = Math.min(100, Math.max(0, pct));
    update({ downPaymentPct: next });
  };
  const setDownDollars = (dollars) => {
    const d = Math.max(0, Number(dollars) || 0);
    const pct = inputs.homePrice > 0 ? (d / inputs.homePrice) * 100 : 0;
    update({ downPaymentPct: Math.min(100, pct) });
  };

  const result = useMemo(() => computeBuyingCost(inputs), [inputs]);
  const downDollars = Math.round(result.downPayment);

  const monthlySegments = [
    { key: 'pi', label: 'Principal & Interest', value: result.monthlyPI, color: 'hsl(0 100% 71%)' },
    { key: 'tax', label: 'Property Tax', value: result.monthlyTax, color: 'hsl(25 100% 65%)' },
    { key: 'ins', label: 'Insurance', value: result.monthlyInsurance, color: 'hsl(45 100% 60%)' },
    { key: 'pmi', label: 'PMI', value: result.monthlyPMI, color: 'hsl(340 80% 65%)' },
    { key: 'hoa', label: 'HOA', value: result.monthlyHOA, color: 'hsl(280 50% 65%)' },
    { key: 'maint', label: 'Maintenance', value: result.monthlyMaintenance, color: 'hsl(200 70% 60%)' },
    { key: 'pm', label: 'Property Management', value: result.monthlyPropertyManagement, color: 'hsl(100 50% 50%)' },
    { key: 'util', label: 'Utilities', value: result.utilitiesTotal, color: 'hsl(160 60% 50%)' },
  ];
  const maxSegment = Math.max(...monthlySegments.map((b) => b.value), 0.0001);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
      {/* Inputs */}
      <div className="space-y-4">
        <Card title="Home & Loan" icon={Home}>
          <NumberField label="Home Price" value={inputs.homePrice} onChange={(v) => update({ homePrice: v })} prefix="$" step={10000} icon={Home} />
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Percent className="w-3.5 h-3.5" />
              Down Payment
            </span>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center rounded-xl border border-border bg-card px-3">
                <input
                  type="number"
                  inputMode="decimal"
                  value={Number.isFinite(inputs.downPaymentPct) ? inputs.downPaymentPct : ''}
                  min={0}
                  max={100}
                  step={1}
                  onChange={(e) => setDownPct(e.target.value === '' ? '' : Number(e.target.value))}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-transparent py-2.5 text-sm font-semibold text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-sm font-semibold text-muted-foreground">%</span>
              </div>
              <div className="flex-1 flex items-center rounded-xl border border-border bg-card px-3">
                <span className="text-sm font-semibold text-muted-foreground">$</span>
                <input
                  type="number"
                  inputMode="decimal"
                  value={downDollars || ''}
                  step={5000}
                  onChange={(e) => setDownDollars(e.target.value)}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-transparent py-2.5 text-sm font-semibold text-foreground focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
            </div>
            <div className="flex gap-1.5">
              {DOWN_PAYMENT_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setDownPct(p)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                    Math.round(inputs.downPaymentPct) === p
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'
                  }`}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Mortgage Rate" value={inputs.mortgageRate} onChange={(v) => update({ mortgageRate: v })} suffix="%" step={0.05} icon={Percent} />
            <div>
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Calculator className="w-3.5 h-3.5" />
                Loan Term
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {LOAN_TERMS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => update({ loanTermMonths: t.months })}
                    className={`rounded-xl py-2.5 text-xs font-semibold transition-colors ${
                      inputs.loanTermMonths === t.months
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'
                    }`}
                  >
                    {t.id}yr
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card title="Recurring Monthly Costs" icon={Banknote}>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Property Tax / yr" value={inputs.propertyTaxRate} onChange={(v) => update({ propertyTaxRate: v })} suffix="%" step={0.05} icon={Banknote} />
            <NumberField label="Insurance / mo" value={inputs.homeInsurance} onChange={(v) => update({ homeInsurance: v })} prefix="$" step={10} icon={ShieldCheck} />
            <NumberField label="HOA / mo" value={inputs.hoa} onChange={(v) => update({ hoa: v })} prefix="$" step={25} icon={Building2} />
            <NumberField label="PMI rate / yr" value={inputs.pmiRate} onChange={(v) => update({ pmiRate: v })} suffix="%" step={0.05} icon={ShieldCheck} />
          </div>
          <div className="rounded-xl bg-secondary/40 p-3 space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <NumberField
                label="Monthly Rent"
                value={inputs.monthlyRent}
                onChange={(v) => update({ monthlyRent: v })}
                prefix="$"
                step={50}
                icon={Briefcase}
              />
              <NumberField
                label="Property Mgmt %"
                value={inputs.propertyManagementPct}
                onChange={(v) => update({ propertyManagementPct: v })}
                suffix="%"
                step={0.5}
                icon={Percent}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              For rental purchases — {formatCurrency(result.monthlyPropertyManagement)}/mo ({formatCurrency(result.monthlyPropertyManagement * 12)}/yr). Leave blank if owner-managed.
            </p>
          </div>
          <div className="rounded-xl bg-secondary/40 p-3">
            <NumberField
              label="Maintenance Reserve (% of price / yr)"
              value={inputs.maintenanceReservePct}
              onChange={(v) => update({ maintenanceReservePct: v })}
              suffix="%"
              step={0.1}
              icon={Wrench}
            />
            <p className="mt-2 text-[11px] text-muted-foreground">
              Backup money for repairs — {formatCurrency(result.monthlyMaintenance)}/mo ({formatCurrency(result.annualMaintenance)}/yr).
            </p>
          </div>
          {inputs.downPaymentPct >= 20 ? (
            <p className="text-xs text-muted-foreground">Down payment is 20% or more — PMI is $0.</p>
          ) : null}
        </Card>

        <Card title="Utilities & Other (monthly)" icon={Zap}>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Electricity" value={inputs.electricity} onChange={(v) => update({ electricity: v })} prefix="$" step={5} icon={Zap} />
            <NumberField label="Water" value={inputs.water} onChange={(v) => update({ water: v })} prefix="$" step={5} icon={Droplets} />
            <NumberField label="Gas" value={inputs.gas} onChange={(v) => update({ gas: v })} prefix="$" step={5} icon={Flame} />
            <NumberField label="Internet" value={inputs.internet} onChange={(v) => update({ internet: v })} prefix="$" step={5} icon={Wifi} />
            <NumberField label="Other" value={inputs.otherMonthly} onChange={(v) => update({ otherMonthly: v })} prefix="$" step={5} icon={Plus} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Total utilities &amp; other: {formatCurrency(result.utilitiesTotal)}/mo
          </p>
        </Card>

        <Card title="One-Time Costs at Purchase" icon={Banknote}>
          <NumberField label="Closing Costs (% of price)" value={inputs.closingCostPct} onChange={(v) => update({ closingCostPct: v })} suffix="%" step={0.1} icon={Banknote} />
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-secondary/40 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Down Payment</p>
              <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">{formatCurrency(result.downPayment)}</p>
            </div>
            <div className="rounded-xl bg-secondary/40 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Closing Costs</p>
              <p className="mt-0.5 text-base font-bold text-foreground tabular-nums">{formatCurrency(result.closingCosts)}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Results */}
      <div className="lg:sticky lg:top-4 self-start">
        <div className="rounded-3xl border border-border bg-gradient-to-br from-card to-secondary/40 p-5 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">True Monthly Cost</p>
          <p className="mt-1 text-4xl font-bold text-foreground tabular-nums">
            {formatCurrency(result.monthlyTotal)}
            <span className="text-base font-semibold text-muted-foreground"> /mo</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Cash to close day one: <span className="font-semibold text-foreground">{formatCurrency(result.cashToClose)}</span>
          </p>

          <p className="mt-5 mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Monthly breakdown</p>
          <div className="divide-y divide-border/60">
            <ResultRow label="Principal & Interest" value={formatCurrency(result.monthlyPI)} accent />
            <ResultRow label="Property Tax" value={formatCurrency(result.monthlyTax)} />
            <ResultRow label="Home Insurance" value={formatCurrency(result.monthlyInsurance)} />
            <ResultRow label="PMI" value={formatCurrency(result.monthlyPMI)} />
            <ResultRow label="HOA" value={formatCurrency(result.monthlyHOA)} />
            <ResultRow label="Maintenance Reserve" value={formatCurrency(result.monthlyMaintenance)} />
            <ResultRow label="Property Management" value={formatCurrency(result.monthlyPropertyManagement)} />
            <ResultRow label="Utilities & Other" value={formatCurrency(result.utilitiesTotal)} />
          </div>

          <div className="mt-4">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary/60">
              {monthlySegments.map((b) => (
                <div
                  key={b.key}
                  className="h-full"
                  style={{ width: `${(b.value / maxSegment) * 100}%`, background: b.color, opacity: b.value > 0 ? 1 : 0.2 }}
                />
              ))}
            </div>
          </div>

          <p className="mt-5 mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">One-time at purchase</p>
          <div className="divide-y divide-border/60">
            <ResultRow label="Down Payment" value={formatCurrency(result.downPayment)} />
            <ResultRow label="Closing Costs" value={formatCurrency(result.closingCosts)} />
            <ResultRow label="Cash to Close" value={formatCurrency(result.cashToClose)} accent />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-card border border-border/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Loan Amount</p>
              <p className="mt-0.5 text-lg font-bold text-foreground tabular-nums">{formatCurrency(result.loanAmount)}</p>
            </div>
            <div className="rounded-2xl bg-card border border-border/60 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Annual Reserve</p>
              <p className="mt-0.5 text-lg font-bold text-foreground tabular-nums">{formatCurrency(result.annualMaintenance)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}