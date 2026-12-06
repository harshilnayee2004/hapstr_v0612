export default function PurchaseReadiness({ lead, compact = false, className = '' }) {
  return (
    <div className={`rounded-xl border border-primary/40 bg-primary/10 ${compact ? 'px-4 py-2' : 'px-4 py-3 mb-5'} ${className}`}>
      <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Purchase Readiness</p>
      <p className={`${compact ? 'text-2xl' : 'text-3xl'} font-bold text-foreground leading-none`}>
        {lead.buyer_intent_score || 0}
        <span className="text-sm font-normal text-muted-foreground"> / 100</span>
      </p>
      <p className={`text-xs text-foreground/80 ${compact ? 'mt-1' : 'mt-2'}`}>{lead.purchase_readiness || 'Browsing'}</p>
    </div>
  );
}