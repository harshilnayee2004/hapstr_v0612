import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Lock, Sparkles, X } from 'lucide-react';
import { formatCurrency, parseListingPrice } from '@/lib/buyingCostCalc';
import { toast } from '@/components/ui/use-toast';
import {
  computeMortgageComparison,
  DEFAULT_CURRENT_RATE,
  DEFAULT_DISCOUNT_RATE,
  DEFAULT_DOWN_PCT,
  DEFAULT_TERM_YEARS,
} from '@/lib/mortgageComparison';
import { submitMortgageInquiry } from '@/lib/mortgageInquiry';

function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function Row({ label, value, hint }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2 border-b border-border/50 last:border-0">
      <div className="min-w-0">
        <p className="text-xs font-medium text-foreground">{label}</p>
        {hint ? <p className="text-[10px] text-muted-foreground">{hint}</p> : null}
      </div>
      <p className="text-sm font-bold text-foreground tabular-nums whitespace-nowrap">{value}</p>
    </div>
  );
}

function SectionLabel({ children }) {
  return <p className="mt-5 mb-1 text-[10px] font-bold uppercase tracking-wider text-primary">{children}</p>;
}

export default function MortgageComparisonModal({ open, item, onClose, user, onRequestLogin }) {
  const [downPct, setDownPct] = useState(DEFAULT_DOWN_PCT);
  const [newRate, setNewRate] = useState(DEFAULT_CURRENT_RATE);
  const [revealed, setRevealed] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState(null);

  const isAuthed = Boolean(user?.id || user?.email);

  useEffect(() => {
    setRevealed(false);
    setRevealError(null);
  }, [item?.id]);

  const askingPrice = item ? parseListingPrice(item.price) : null;
  const lastSoldPrice = item ? (Number(item.last_sold_price) || parseListingPrice(item.last_sold_price) || null) : null;
  const lastSoldDate = item?.last_sold_date || null;

  const model = useMemo(() => {
    if (!askingPrice) return null;
    return computeMortgageComparison({
      askingPrice,
      lastSoldPrice,
      lastSoldDate,
      downPct,
      currentRatePct: newRate,
      discountRatePct: DEFAULT_DISCOUNT_RATE,
      existingTermYears: DEFAULT_TERM_YEARS,
    });
  }, [askingPrice, lastSoldPrice, lastSoldDate, downPct, newRate]);

  if (!open || !item) return null;

  const handleReveal = async () => {
    setRevealing(true);
    setRevealError(null);
    try {
      await submitMortgageInquiry(user, item);
      setRevealed(true);
      toast({
        title: 'Inquiry sent',
        description: 'Your mortgage specialist has been notified.',
      });
    } catch (err) {
      setRevealError(err?.message || 'Could not submit your inquiry.');
    } finally {
      setRevealing(false);
    }
  };

  const termEndYear = model?.termEndYear || 'term';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background/95 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Mortgage Comparison</p>
                <span className="inline-flex items-center gap-1 px-1.5 py-px rounded-full bg-amber-100 text-amber-700 text-[9px] font-bold uppercase tracking-wide">
                  <Sparkles className="w-2.5 h-2.5" /> Demo
                </span>
              </div>
              <p className="text-sm font-bold text-foreground truncate">{item.title || 'Listing'}</p>
              {item.address ? <p className="text-xs text-muted-foreground truncate">{item.address}</p> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-muted-foreground hover:bg-secondary transition-colors shrink-0"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-4">
          {!askingPrice ? (
            <p className="text-sm text-muted-foreground">
              No listing price detected — add a price to this listing to compare mortgage costs.
            </p>
          ) : (
            <>
              <p className="text-[11px] text-muted-foreground bg-secondary/30 rounded-lg px-3 py-2">
                {isAuthed
                  ? "Owner's mortgage history is an estimate. Reveal your savings below to notify a specialist."
                  : "Demo estimate from listing data & Freddie Mac rates. Log in to compare your full numbers."}
              </p>

              {/* Inputs */}
              <div className="grid grid-cols-2 gap-2 mt-3 mb-2">
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Down payment %</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={downPct}
                    onChange={(e) => setDownPct(Number(e.target.value))}
                    className="mt-1 w-full px-2.5 py-1.5 text-sm bg-secondary/30 border border-border/60 rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">New mortgage rate %</span>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={newRate}
                    onChange={(e) => setNewRate(Number(e.target.value))}
                    className="mt-1 w-full px-2.5 py-1.5 text-sm bg-secondary/30 border border-border/60 rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </label>
              </div>

              {model.hasOwnerData ? (
                <>
                  <SectionLabel>Owner's mortgage history</SectionLabel>
                  <Row label="Purchase price (owner)" value={formatCurrency(model.existing.purchasePrice)} />
                  <Row label="Down payment (owner)" value={formatCurrency(model.existing.downPayment)} hint={`${downPct}% of purchase`} />
                  <Row label="Mortgage amount (existing)" value={formatCurrency(model.existing.principal)} />
                  <Row label="Origination date" value={formatDate(model.existing.originationDate)} />
                  <Row
                    label="Mortgage rate at purchase"
                    value={model.existing.rate != null ? `${model.existing.rate.toFixed(2)}%` : '—'}
                    hint="Est. from Freddie Mac rate at purchase date"
                  />
                  <Row label="Existing payment / month" value={formatCurrency(model.existing.payment)} />
                  <Row label="Current balance" value={formatCurrency(model.existing.currentBalance)} />
                  <Row label="Principal paid so far" value={formatCurrency(model.existing.principalPaid)} />
                  <Row label="Interest paid so far" value={formatCurrency(model.existing.interestPaidSoFar)} />
                  <Row
                    label={`Interest still owing thru ${termEndYear}`}
                    value={formatCurrency(model.existing.remainingInterest)}
                  />
                  <Row
                    label={`Interest at ${newRate.toFixed(2)}% thru ${termEndYear}`}
                    value={formatCurrency(model.buyer.totalInterest)}
                    hint="If financed with a new loan today"
                  />
                </>
              ) : (
                <div className="mt-3 rounded-xl border border-dashed border-border/70 bg-secondary/10 px-3 py-3">
                  <p className="text-xs font-semibold text-foreground">Owner's mortgage history unavailable</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    This listing didn't expose a prior sale price/date. Showing your purchase mortgage cost below.
                  </p>
                </div>
              )}

              <SectionLabel>If you purchase with a new mortgage</SectionLabel>
              <Row label="Purchase price" value={formatCurrency(model.buyer.purchasePrice)} />
              <Row label="Down payment" value={formatCurrency(model.buyer.downPayment)} hint={`${downPct}% of price`} />
              <Row label="Loan amount" value={formatCurrency(model.buyer.loanAmount)} />
              <Row label="New mortgage rate" value={`${model.buyer.rate.toFixed(2)}%`} />
              <Row label="New payment / month" value={formatCurrency(model.buyer.payment)} />
              <Row
                label={`Total interest thru ${termEndYear}`}
                value={formatCurrency(model.buyer.totalInterest)}
              />

              {/* Savings reveal gate */}
              {model.hasOwnerData ? (
                !revealed ? (
                  <div className="mt-4 rounded-2xl border border-primary/30 bg-primary/[0.05] px-4 py-4 text-center">
                    <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary/10 text-primary mb-2">
                      <Lock className="w-4 h-4" />
                    </div>
                    <p className="text-sm font-semibold text-foreground">Reveal your interest savings</p>
                    <p className="text-[11px] text-muted-foreground mt-1 mb-3">
                      See how much you'd save by assuming the owner's low-rate mortgage, plus the home's implied value.
                    </p>
                    {!isAuthed ? (
                      <button
                        type="button"
                        onClick={() => onRequestLogin?.(item)}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-sm font-semibold py-2.5 hover:bg-primary/90 transition-colors"
                      >
                        <ArrowLeftRight className="w-4 h-4" />
                        Compare & log in
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleReveal}
                        disabled={revealing}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-sm font-semibold py-2.5 hover:bg-primary/90 transition-colors disabled:opacity-60"
                      >
                        {revealing ? 'Sending…' : 'Click to reveal'}
                      </button>
                    )}
                    {revealError ? (
                      <p className="mt-2 text-[11px] text-destructive">{revealError}</p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 overflow-hidden">
                    <Row
                      label="Interest savings by assuming"
                      value={formatCurrency(model.interestSavings)}
                    />
                    <Row
                      label="Discounted value of savings"
                      value={formatCurrency(model.discountedSavings)}
                      hint={`NPV at ${DEFAULT_DISCOUNT_RATE}% through ${termEndYear}`}
                    />
                    <Row
                      label="Value of house + savings"
                      value={formatCurrency(model.impliedValueForOwner)}
                      hint="Implied value for owner"
                    />
                  </div>
                )
              ) : null}

              <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">
                {model.hasOwnerData
                  ? `Assumes house purchased at ${formatCurrency(lastSoldPrice)} on ${formatDate(lastSoldDate)}. `
                  : ''}
                Owner's rate estimated from Freddie Mac PMMS historical 30-yr averages — actual mortgage terms
                are not public record. Savings assume the existing low-rate loan is assumable (FHA/VA). Discounted
                value uses a {DEFAULT_DISCOUNT_RATE}% rate through {termEndYear} (end of original 30-yr mortgage).
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}