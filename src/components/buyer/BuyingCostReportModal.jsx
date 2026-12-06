import { X } from 'lucide-react';
import BuyingCostCalculator from './BuyingCostCalculator';
import { parseListingPrice } from '@/lib/buyingCostCalc';

/**
 * Affordability report modal — pre-fills the calculator with a collected
 * listing's price and shows the property as a report header.
 */
export default function BuyingCostReportModal({ open, item, onClose }) {
  if (!open || !item) return null;
  const price = parseListingPrice(item.price);
  const annualTax = Number(item.annual_property_tax) || 0;
  const effectiveTaxRate = price && annualTax > 0
    ? Number(((annualTax / price) * 100).toFixed(3))
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-border bg-background shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-background/95 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            {item.image_url ? (
              <img src={item.image_url} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0" />
            ) : null}
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-primary">Affordability Report</p>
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
          {price ? (
            <BuyingCostCalculator
              initialHomePrice={price}
              initialPropertyTaxRate={effectiveTaxRate}
            />
          ) : (
            <BuyingCostCalculator />
          )}
          {!price ? (
            <p className="mt-3 text-xs text-muted-foreground">
              No listing price detected — enter the home price above to build your report.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}