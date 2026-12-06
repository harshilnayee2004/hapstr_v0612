import { useMemo } from 'react';
import { LOAN_TERMS, DOWN_PAYMENT_PRESETS, estimateMonthlyInsurance } from '@/lib/buyingCostCalc';
import {
  computeSellerHousingPayment,
  formatCurrency,
  formatPct,
} from '@/lib/sellerAffordabilityCalc';
import { PINK, INK, STICKY_BAR } from './SellerCalcShell';

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function MoneyInput({ value, onChange, prefix = '$', suffix }) {
  return (
    <div className="flex items-center rounded-xl border border-[#E4DCD2] bg-white px-3 focus-within:ring-2 focus-within:ring-[#1A1A2E]/10">
      {prefix ? <span className="text-sm/[1.5] font-semibold text-[#5B6577]">{prefix}</span> : null}
      <input
        type="number"
        inputMode="decimal"
        value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
        onFocus={(e) => e.target.select()}
        className="w-full bg-transparent py-2.5 text-sm/[1.5] font-semibold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      {suffix ? <span className="text-sm/[1.5] font-semibold text-[#5B6577]">{suffix}</span> : null}
    </div>
  );
}

export default function SellerCalcPaymentStep({ inputs, update, onContinue }) {
  const result = useMemo(() => computeSellerHousingPayment(inputs), [inputs]);

  const setAsking = (askingPrice) => {
    update({
      askingPrice,
      homeInsurance:
        inputs.homeInsuranceLocked
          ? inputs.homeInsurance
          : estimateMonthlyInsurance(askingPrice),
    });
  };

  return (
    <div className="space-y-6">
      <header>
        <h2
          className="text-xl/[1.2] font-semibold tracking-tight sm:text-[28px]/[1.2]"
          style={{ color: INK }}
        >
          Calculate buyer affordability
        </h2>
        <p className="mt-2 max-w-2xl text-sm/[1.5] text-[#5B6577] sm:text-base/[1.5]">
          Adjust asking price and ownership costs. Required income uses a{' '}
          <span className="font-semibold text-slate-700">
            {formatPct(inputs.housingIncomeRatio, 0)} housing-cost-to-income
          </span>{' '}
          rule of thumb — not lender qualification.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4 rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-6">
          <Field label="Asking price">
            <MoneyInput value={inputs.askingPrice} onChange={setAsking} />
          </Field>

          <div>
            <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
              Down payment · {formatPct(inputs.downPaymentPct, 0)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {DOWN_PAYMENT_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => update({ downPaymentPct: pct })}
                  className="rounded-full border px-3 py-1.5 text-xs/[1.5] font-semibold"
                  style={{
                    borderColor: inputs.downPaymentPct === pct ? PINK : '#e2e8f0',
                    background: inputs.downPaymentPct === pct ? 'rgba(26,26,46,0.06)' : '#fff',
                    color: inputs.downPaymentPct === pct ? PINK : '#475569',
                  }}
                >
                  {pct}%
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={inputs.downPaymentPct}
              onChange={(e) => update({ downPaymentPct: Number(e.target.value) })}
              className="mt-3 w-full accent-[#1A1A2E]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Mortgage rate">
              <MoneyInput
                value={inputs.mortgageRate}
                onChange={(v) => update({ mortgageRate: v })}
                prefix=""
                suffix="%"
              />
            </Field>
            <Field label="Term">
              <select
                value={inputs.loanTermMonths}
                onChange={(e) => update({ loanTermMonths: Number(e.target.value) })}
                className="w-full rounded-xl border border-[#E4DCD2] bg-white px-3 py-2.5 text-sm/[1.5] font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1A1A2E]/10"
              >
                {LOAN_TERMS.map((t) => (
                  <option key={t.id} value={t.months}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Property tax rate / yr">
              <MoneyInput
                value={inputs.propertyTaxRate}
                onChange={(v) => update({ propertyTaxRate: v })}
                prefix=""
                suffix="%"
              />
            </Field>
            <Field label="Home insurance / mo">
              <MoneyInput
                value={inputs.homeInsurance}
                onChange={(v) => update({ homeInsurance: v, homeInsuranceLocked: true })}
              />
            </Field>
            <Field label="HOA fees / mo (optional)">
              <MoneyInput value={inputs.hoa} onChange={(v) => update({ hoa: v })} />
            </Field>
            <Field label="Other monthly debt (optional)">
              <MoneyInput value={inputs.monthlyDebt} onChange={(v) => update({ monthlyDebt: v })} />
            </Field>
          </div>

          <Field label={`Housing cost / income ratio · ${formatPct(inputs.housingIncomeRatio, 0)}`}>
            <input
              type="range"
              min={20}
              max={40}
              step={1}
              value={inputs.housingIncomeRatio}
              onChange={(e) => update({ housingIncomeRatio: Number(e.target.value) })}
              className="w-full accent-[#1A1A2E]"
            />
          </Field>
        </div>

        <div className="rounded-2xl border border-[#E4DCD2] bg-white p-5 sm:p-6">
          <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
            Estimated monthly housing
          </p>
          <p
            className="mt-2 text-[40px]/[1.2] font-semibold tabular-nums"
            style={{ color: PINK }}
          >
            {formatCurrency(result.monthlyHousing)}
          </p>
          <div className="mt-4 divide-y divide-slate-100">
            {[
              { label: 'Loan amount', value: formatCurrency(result.loanAmount) },
              { label: 'Principal & interest', value: formatCurrency(result.monthlyPI) },
              { label: 'Property taxes', value: formatCurrency(result.monthlyTax) },
              { label: 'Home insurance', value: formatCurrency(result.monthlyInsurance) },
              { label: 'HOA', value: formatCurrency(result.monthlyHOA) },
              ...(result.monthlyPMI > 0
                ? [{ label: 'PMI (est.)', value: formatCurrency(result.monthlyPMI) }]
                : []),
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5 text-sm/[1.5]">
                <span className="text-[#5B6577]">{row.label}</span>
                <span className="font-semibold tabular-nums text-slate-900">{row.value}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-[#FAF7F2] p-4">
            <p className="text-xs/[1.5] font-semibold uppercase tracking-wider text-[#5B6577]">
              Est. annual household income required
            </p>
            <p className="mt-1 text-xl/[1.2] font-semibold tabular-nums text-slate-900">
              {formatCurrency(result.requiredAnnualIncome)}
            </p>
            <p className="mt-2 text-xs/[1.5] text-[#5B6577]">
              Income-based affordability estimate only. Actual lender qualification depends on
              credit, reserves, debt-to-income rules, and underwriting.
            </p>
          </div>
        </div>
      </div>

      <div className={STICKY_BAR}>
        <button
          type="button"
          onClick={onContinue}
          className="w-full rounded-full px-5 py-3.5 text-sm/[1.5] font-semibold text-white transition duration-200 ease-out hover:brightness-125 active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100 sm:w-auto sm:px-10"
          style={{ background: INK }}
        >
          See who can afford this
        </button>
      </div>
    </div>
  );
}
